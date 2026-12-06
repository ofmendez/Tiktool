import { sendJson } from '../http.js'
import {
  sendManifest,
  sendMediaFile,
  sendPlaybackFailure,
  sendVideoFile,
} from '../playback-responses.js'

export function createPrivatePlaybackRoutes({ videoLibrary, hlsCache }) {
  return async function handlePrivatePlaybackRoute(request, response, requestUrl) {
    const directStreamMatch = requestUrl.pathname.match(
      /^\/api\/private\/playback\/stream\/([a-f0-9]{64})$/,
    )
    if (['GET', 'HEAD'].includes(request.method) && directStreamMatch) {
      const video = videoLibrary.resolveVideoRef(directStreamMatch[1])
      if (!video) {
        sendJson(response, 404, { error: 'Video unavailable.' })
        return true
      }
      sendVideoFile(request, response, video.filePath)
      return true
    }

    if (request.method === 'GET' && requestUrl.pathname === '/api/private/playback/manifest.m3u8') {
      const video = videoLibrary.resolveVideoRef(requestUrl.searchParams.get('video'))
      if (!video) {
        sendJson(response, 404, { error: 'Video unavailable.' })
        return true
      }
      try {
        await sendManifest(response, hlsCache, video, 'private')
      } catch (error) {
        if (!response.headersSent) {
          sendPlaybackFailure(response, error?.code === 'HLS_CAPACITY' ? 'capacity' : undefined)
        } else response.destroy()
      }
      return true
    }

    const privateSegmentMatch = requestUrl.pathname.match(
      /^\/api\/private\/playback\/segments\/([a-f0-9]{48})\/(seg-\d{5,}\.ts)$/,
    )
    if (request.method === 'GET' && privateSegmentMatch) {
      const [, jobId, segmentName] = privateSegmentMatch
      sendMediaFile(response, hlsCache.getSegmentPath(jobId, segmentName))
      return true
    }

    return false
  }
}
