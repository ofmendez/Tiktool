import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import {
  directorySize,
  HLS_PLAYLIST_FILENAME,
  HLS_SEGMENT_NAME,
  isWithin,
} from './hls-cache-utils.js'
import { HlsPackager } from './hls-packager.js'

const CACHE_METADATA = 'cache.json'
const PLAYLIST = HLS_PLAYLIST_FILENAME

function capacityError() {
  const error = new Error('HLS preparation capacity is currently unavailable.')
  error.code = 'HLS_CAPACITY'
  return error
}

export class HlsCache {
  constructor({
    directory,
    ffmpegPath,
    maxBytes,
    maxJobs,
    maxQueuedJobs = maxJobs,
    onMetric = () => {},
  }) {
    this.root = fs.realpathSync(directory)
    this.maxBytes = maxBytes
    this.maxJobs = maxJobs
    this.maxQueuedJobs = maxQueuedJobs
    this.onMetric = onMetric
    this.jobBudget = Math.floor(maxBytes / maxJobs)
    this.packager = new HlsPackager({ ffmpegPath, jobBudget: this.jobBudget })
    this.jobsById = new Map()
    this.entriesByVideoKey = new Map()
    this.pendingByVideoKey = new Map()
    this.activeDirectories = new Set()
    this.activeJobs = 0
    this.waiters = []
    this.loadExistingPackages()
  }

  recordMetric(metric) {
    try {
      this.onMetric(metric)
    } catch {
      // Diagnostics are best-effort and must never interrupt playback.
    }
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
    let queuedAt = null
    if (this.activeJobs >= this.maxJobs) {
      if (this.waiters.length >= this.maxQueuedJobs) throw capacityError()
      queuedAt = Date.now()
      await new Promise((resolve) => this.waiters.push(resolve))
    } else {
      this.activeJobs += 1
    }
    const queueWaitMs = queuedAt === null ? 0 : Math.max(0, Date.now() - queuedAt)
    try {
      return await operation(queueWaitMs)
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
      this.recordMetric({ stage: 'hls_cache', state: 'hit' })
      return cached
    }

    const pending = this.pendingByVideoKey.get(videoKey)
    if (pending) {
      this.recordMetric({ stage: 'hls_cache', state: 'preparing' })
      return pending.ready
    }
    this.recordMetric({ stage: 'hls_cache', state: 'miss' })

    let resolveReady
    let rejectReady
    const packageState = {
      ready: new Promise((resolve, reject) => {
        resolveReady = resolve
        rejectReady = reject
      }),
      resolveReady: (job) => {
        if (packageState.readySettled) return
        packageState.readySettled = true
        resolveReady(job)
      },
      rejectReady: (error) => {
        if (packageState.readySettled) return
        packageState.readySettled = true
        rejectReady(error)
      },
      readySettled: false,
    }

    this.pendingByVideoKey.set(videoKey, packageState)
    packageState.complete = Promise.resolve()
      .then(() =>
        this.withJobSlot((queueWaitMs) =>
          this.createPackage(video, stat, videoKey, packageState, queueWaitMs),
        ),
      )
      .catch((error) => {
        if (error?.code === 'HLS_CAPACITY') {
          this.recordMetric({
            stage: 'hls_prepare',
            state: 'capacity',
            queueDepth: this.waiters.length,
          })
        }
        packageState.rejectReady(error)
      })
      .finally(() => {
        if (this.pendingByVideoKey.get(videoKey) === packageState) {
          this.pendingByVideoKey.delete(videoKey)
        }
      })
    return packageState.ready
  }

  async createPackage(video, sourceStat, videoKey, packageState, queueWaitMs) {
    await this.ensureCapacity(this.jobBudget)
    const id = crypto.randomBytes(24).toString('hex')
    const directory = path.join(this.root, id)
    fs.mkdirSync(directory, { mode: 0o700 })
    this.activeDirectories.add(directory)
    const job = {
      id,
      directory,
      metadata: {
        version: 1,
        videoKey,
        sourceSize: sourceStat.size,
        sourceMtimeMs: sourceStat.mtimeMs,
        lastAccessedAt: Date.now(),
      },
    }

    try {
      await this.packager.run(video.filePath, directory, ({ firstSegmentMs }) => {
        this.jobsById.set(id, job)
        packageState.resolveReady(job)
        this.recordMetric({
          stage: 'hls_prepare',
          state: 'first_segment',
          queueWaitMs: Math.max(0, Math.round(queueWaitMs)),
          firstSegmentMs: Math.max(0, Math.round(firstSegmentMs)),
        })
      })
      const playlistPath = path.join(directory, PLAYLIST)
      if (!fs.statSync(playlistPath).isFile()) throw new Error('FFmpeg did not produce a playlist.')

      job.metadata.lastAccessedAt = Date.now()
      fs.writeFileSync(path.join(directory, CACHE_METADATA), JSON.stringify(job.metadata), {
        mode: 0o600,
      })
      this.jobsById.set(id, job)
      this.entriesByVideoKey.set(videoKey, job)
      return job
    } catch (error) {
      this.jobsById.delete(id)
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
      if (!candidate) throw capacityError()

      const size = directorySize(candidate.directory)
      fs.rmSync(candidate.directory, { recursive: true, force: true })
      this.jobsById.delete(candidate.id)
      if (this.entriesByVideoKey.get(candidate.metadata.videoKey)?.id === candidate.id) {
        this.entriesByVideoKey.delete(candidate.metadata.videoKey)
      }
      usage = Math.max(0, usage - size)
    }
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
    if (typeof name !== 'string' || !HLS_SEGMENT_NAME.test(name)) return null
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
    this.packager.close()
  }
}

export { directorySize as getDirectorySize }
