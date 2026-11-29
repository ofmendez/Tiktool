import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'

const VIDEO_EXTENSION = /\.(mp4|webm|mkv|avi|mov|m4v)$/i
const THUMBNAIL_HASH = 'md5'

function isInside(root, candidate) {
  const relative = path.relative(root, candidate)
  return (
    relative === '' ||
    (!relative.startsWith(`..${path.sep}`) && relative !== '..' && !path.isAbsolute(relative))
  )
}

export class VideoLibrary {
  constructor(videoRoot) {
    this.root = fs.realpathSync(videoRoot)
    this.videosById = new Map()
    this.hasListedVideos = false
  }

  list() {
    const videos = []

    const scan = (directory) => {
      let entries
      try {
        entries = fs.readdirSync(directory, { withFileTypes: true })
      } catch {
        return
      }

      for (const entry of entries) {
        if (entry.name === '.thumbnails') continue
        const candidate = path.join(directory, entry.name)

        if (entry.isDirectory()) {
          try {
            const resolvedDirectory = fs.realpathSync(candidate)
            if (isInside(this.root, resolvedDirectory)) scan(resolvedDirectory)
          } catch {
            // Ignore entries that disappear or cannot be resolved during a scan.
          }
          continue
        }

        if (!entry.isFile() || !VIDEO_EXTENSION.test(entry.name)) continue

        try {
          const filePath = fs.realpathSync(candidate)
          if (!isInside(this.root, filePath)) continue

          const stats = fs.statSync(filePath)
          const relativePath = path.relative(this.root, filePath).split(path.sep).join('/')
          const id = crypto.createHash('sha256').update(relativePath).digest('hex')
          const thumbnailHash = crypto.createHash(THUMBNAIL_HASH).update(relativePath).digest('hex')

          videos.push({
            id,
            name: entry.name,
            filePath,
            relativePath,
            thumbnailHash,
            size: stats.size,
            mtime: stats.mtime.toISOString(),
          })
        } catch {
          // Ignore entries that disappear or cannot be read during a scan.
        }
      }
    }

    scan(this.root)
    this.videosById = new Map(videos.map((video) => [video.id, video]))
    this.hasListedVideos = true
    return videos
  }

  resolveVideoRef(videoRef) {
    if (typeof videoRef !== 'string' || !/^[a-f0-9]{64}$/.test(videoRef)) return null
    return this.list().find((video) => video.id === videoRef) ?? null
  }

  resolveThumbnail(video) {
    if (!video || typeof video.thumbnailHash !== 'string') return null
    const thumbnailDirectory = path.join(this.root, '.thumbnails')
    for (const extension of ['webp', 'jpg', 'jpeg']) {
      const candidate = path.join(thumbnailDirectory, `${video.thumbnailHash}.${extension}`)
      try {
        const resolved = fs.realpathSync(candidate)
        if (isInside(thumbnailDirectory, resolved) && fs.statSync(resolved).isFile())
          return resolved
      } catch {
        // Try the next supported thumbnail format.
      }
    }
    return null
  }

  resolveThumbnailByRef(videoRef) {
    if (typeof videoRef !== 'string' || !/^[a-f0-9]{64}$/.test(videoRef)) return null
    if (!this.hasListedVideos) this.list()
    return this.resolveThumbnail(this.videosById.get(videoRef))
  }
}

export { isInside as isPathInsideVideoRoot }
