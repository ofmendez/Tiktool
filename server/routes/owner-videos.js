import path from 'node:path'
import { sendPrivateFile } from '../playback-responses.js'

export function createOwnerVideoRoutes({ videoLibrary, sendJson }) {
  return function handleOwnerVideoRoute(request, response, requestUrl) {
    if (request.method === 'GET' && requestUrl.pathname === '/api/videos') {
      const videos = videoLibrary.list().map((video) => ({
        id: video.id,
        name: video.name,
        folderPath:
          path.posix.dirname(video.relativePath) === '.'
            ? ''
            : path.posix.dirname(video.relativePath),
        size: video.size,
        mtime: video.mtime,
        thumbnailUrl: `/api/videos/${video.id}/thumbnail`,
        playbackUrl: `/api/private/playback/manifest.m3u8?video=${video.id}`,
        directPlaybackUrl: /\.(mp4|webm)$/i.test(video.name)
          ? `/api/private/playback/stream/${video.id}`
          : null,
      }))
      sendJson(response, 200, videos)
      return true
    }

    const thumbnailMatch = requestUrl.pathname.match(/^\/api\/videos\/([a-f0-9]{64})\/thumbnail$/)
    if (request.method === 'GET' && thumbnailMatch) {
      const thumbnailPath = videoLibrary.resolveThumbnailByRef(thumbnailMatch[1])
      if (!thumbnailPath) {
        sendJson(response, 404, { error: 'Thumbnail unavailable.' })
        return true
      }
      sendPrivateFile(response, thumbnailPath)
      return true
    }

    return false
  }
}
