import crypto from 'node:crypto'
import { spawn } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'

const CACHE_METADATA = 'cache.json'
const PLAYLIST = 'index.m3u8'
const SEGMENT_NAME = /^seg-\d{5,}\.ts$/

function isWithin(parent, candidate) {
  const relative = path.relative(parent, candidate)
  return (
    relative === '' ||
    (!relative.startsWith(`..${path.sep}`) && relative !== '..' && !path.isAbsolute(relative))
  )
}

function directorySize(directory) {
  let total = 0
  let entries
  try {
    entries = fs.readdirSync(directory, { withFileTypes: true })
  } catch {
    return total
  }

  for (const entry of entries) {
    const current = path.join(directory, entry.name)
    try {
      if (entry.isDirectory()) total += directorySize(current)
      else if (entry.isFile()) total += fs.statSync(current).size
    } catch {
      // Ignore files removed while measuring cache usage.
    }
  }
  return total
}

export class HlsCache {
  constructor({ directory, ffmpegPath, maxBytes, maxJobs }) {
    this.root = fs.realpathSync(directory)
    this.ffmpegPath = ffmpegPath
    this.maxBytes = maxBytes
    this.maxJobs = maxJobs
    this.jobBudget = Math.floor(maxBytes / maxJobs)
    this.jobsById = new Map()
    this.entriesByVideoKey = new Map()
    this.pendingByVideoKey = new Map()
    this.activeDirectories = new Set()
    this.children = new Set()
    this.activeJobs = 0
    this.waiters = []
    this.loadExistingPackages()
  }

  loadExistingPackages() {
    for (const entry of fs.readdirSync(this.root, { withFileTypes: true })) {
      if (!entry.isDirectory() || !/^[a-f0-9]{48}$/.test(entry.name)) continue
      const directory = path.join(this.root, entry.name)
      const metadataPath = path.join(directory, CACHE_METADATA)
      try {
        const metadata = JSON.parse(fs.readFileSync(metadataPath, 'utf8'))
        const manifestPath = path.join(directory, PLAYLIST)
        if (
          metadata.version !== 1 ||
          !/^[a-f0-9]{64}$/.test(metadata.videoKey) ||
          !Number.isSafeInteger(metadata.sourceSize) ||
          !Number.isFinite(metadata.sourceMtimeMs) ||
          !Number.isFinite(metadata.lastAccessedAt) ||
          !fs.statSync(manifestPath).isFile()
        ) {
          fs.rmSync(directory, { recursive: true, force: true })
          continue
        }

        const job = { id: entry.name, directory, metadata }
        this.jobsById.set(job.id, job)
        const existing = this.entriesByVideoKey.get(metadata.videoKey)
        if (!existing || metadata.lastAccessedAt > existing.metadata.lastAccessedAt) {
          this.entriesByVideoKey.set(metadata.videoKey, job)
        }
      } catch {
        fs.rmSync(directory, { recursive: true, force: true })
      }
    }
  }

  async withJobSlot(operation) {
    if (this.activeJobs >= this.maxJobs) {
      await new Promise((resolve) => this.waiters.push(resolve))
    } else {
      this.activeJobs += 1
    }
    try {
      return await operation()
    } finally {
      const next = this.waiters.shift()
      if (next) next()
      else this.activeJobs -= 1
    }
  }

  videoKey(videoId) {
    return crypto.createHash('sha256').update(videoId).digest('hex')
  }

  async ensure(video) {
    const stat = fs.statSync(video.filePath)
    if (!stat.isFile()) throw new Error('Video is unavailable.')
    const videoKey = this.videoKey(video.id)
    const cached = this.entriesByVideoKey.get(videoKey)

    if (
      cached &&
      cached.metadata.sourceSize === stat.size &&
      cached.metadata.sourceMtimeMs === stat.mtimeMs &&
      fs.existsSync(path.join(cached.directory, PLAYLIST))
    ) {
      this.touch(cached)
      return cached
    }

    const pending = this.pendingByVideoKey.get(videoKey)
    if (pending) return pending

    const operation = this.withJobSlot(() => this.createPackage(video, stat, videoKey))
    this.pendingByVideoKey.set(videoKey, operation)
    try {
      return await operation
    } finally {
      if (this.pendingByVideoKey.get(videoKey) === operation) {
        this.pendingByVideoKey.delete(videoKey)
      }
    }
  }

  async createPackage(video, sourceStat, videoKey) {
    await this.ensureCapacity(this.jobBudget)
    const id = crypto.randomBytes(24).toString('hex')
    const directory = path.join(this.root, id)
    fs.mkdirSync(directory, { mode: 0o700 })
    this.activeDirectories.add(directory)

    try {
      await this.runFfmpeg(video.filePath, directory)
      const playlistPath = path.join(directory, PLAYLIST)
      if (!fs.statSync(playlistPath).isFile()) throw new Error('FFmpeg did not produce a playlist.')

      const metadata = {
        version: 1,
        videoKey,
        sourceSize: sourceStat.size,
        sourceMtimeMs: sourceStat.mtimeMs,
        lastAccessedAt: Date.now(),
      }
      fs.writeFileSync(path.join(directory, CACHE_METADATA), JSON.stringify(metadata), {
        mode: 0o600,
      })
      const job = { id, directory, metadata }
      this.jobsById.set(id, job)
      this.entriesByVideoKey.set(videoKey, job)
      return job
    } catch (error) {
      fs.rmSync(directory, { recursive: true, force: true })
      throw error
    } finally {
      this.activeDirectories.delete(directory)
    }
  }

  async ensureCapacity(requiredBytes) {
    const activeReserve = [...this.activeDirectories].reduce((total, directory) => {
      return total + Math.max(0, this.jobBudget - directorySize(directory))
    }, 0)
    let usage = directorySize(this.root)

    while (usage + activeReserve + requiredBytes > this.maxBytes) {
      const candidate = [...this.jobsById.values()]
        .filter((job) => !this.activeDirectories.has(job.directory))
        .sort((first, second) => first.metadata.lastAccessedAt - second.metadata.lastAccessedAt)[0]
      if (!candidate) throw new Error('HLS cache capacity is currently unavailable.')

      const size = directorySize(candidate.directory)
      fs.rmSync(candidate.directory, { recursive: true, force: true })
      this.jobsById.delete(candidate.id)
      if (this.entriesByVideoKey.get(candidate.metadata.videoKey)?.id === candidate.id) {
        this.entriesByVideoKey.delete(candidate.metadata.videoKey)
      }
      usage = Math.max(0, usage - size)
    }
  }

  runFfmpeg(sourcePath, outputDirectory) {
    const playlistPath = path.join(outputDirectory, PLAYLIST)
    const segmentPattern = path.join(outputDirectory, 'seg-%05d.ts')
    const args = [
      '-hide_banner',
      '-loglevel',
      'error',
      '-nostdin',
      '-i',
      sourcePath,
      '-map',
      '0:v:0?',
      '-map',
      '0:a:0?',
      '-c:v',
      'libx264',
      '-preset',
      'veryfast',
      '-crf',
      '23',
      '-c:a',
      'aac',
      '-b:a',
      '128k',
      '-f',
      'hls',
      '-hls_time',
      '6',
      '-hls_playlist_type',
      'vod',
      '-hls_segment_filename',
      segmentPattern,
      playlistPath,
    ]

    return new Promise((resolve, reject) => {
      let settled = false
      let timedOut = false
      let overLimit = false
      const child = spawn(this.ffmpegPath, args, { stdio: ['ignore', 'ignore', 'ignore'] })
      this.children.add(child)

      const finish = (error) => {
        if (settled) return
        settled = true
        clearInterval(sizeCheck)
        clearTimeout(timeout)
        this.children.delete(child)
        if (error) reject(error)
        else resolve()
      }

      const sizeCheck = setInterval(() => {
        if (directorySize(outputDirectory) > this.jobBudget) {
          overLimit = true
          child.kill('SIGKILL')
        }
      }, 1000)
      const timeout = setTimeout(
        () => {
          timedOut = true
          child.kill('SIGKILL')
        },
        60 * 60 * 1000,
      )
      sizeCheck.unref()
      timeout.unref()

      child.on('error', () => finish(new Error('Unable to package this video for playback.')))
      child.on('close', (code) => {
        if (overLimit) finish(new Error('Video exceeds the configured HLS cache limit.'))
        else if (timedOut) finish(new Error('Video packaging timed out.'))
        else if (code !== 0) finish(new Error('Unable to package this video for playback.'))
        else finish()
      })
    })
  }

  touch(job) {
    job.metadata.lastAccessedAt = Date.now()
    try {
      fs.writeFileSync(path.join(job.directory, CACHE_METADATA), JSON.stringify(job.metadata), {
        mode: 0o600,
      })
    } catch {
      // Cache access remains valid if updating its LRU timestamp fails.
    }
  }

  getPlaylistPath(jobId) {
    const job = this.jobsById.get(jobId)
    if (!job) return null
    const playlist = path.join(job.directory, PLAYLIST)
    try {
      const resolved = fs.realpathSync(playlist)
      return isWithin(this.root, resolved) && fs.statSync(resolved).isFile() ? resolved : null
    } catch {
      return null
    }
  }

  belongsToVideo(jobId, videoId) {
    return this.jobsById.get(jobId)?.metadata.videoKey === this.videoKey(videoId)
  }

  getSegmentPath(jobId, name) {
    if (typeof name !== 'string' || !SEGMENT_NAME.test(name)) return null
    const job = this.jobsById.get(jobId)
    if (!job) return null
    const segment = path.join(job.directory, name)
    try {
      const resolved = fs.realpathSync(segment)
      return isWithin(job.directory, resolved) &&
        fs.statSync(resolved).isFile() &&
        path.extname(resolved) === '.ts'
        ? resolved
        : null
    } catch {
      return null
    }
  }

  close() {
    for (const child of this.children) child.kill('SIGTERM')
  }
}

export { directorySize as getDirectorySize }
