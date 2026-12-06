import crypto from 'node:crypto'
import { isAllowedMutationOrigin } from '../security.js'
import { sendManifest, sendMediaFile, sendPlaybackFailure } from '../playback-responses.js'
import { hashDeviceIdentifier } from '../device-analytics.js'

function getPlaybackContext(request, repository, playbackSessions) {
  const session = playbackSessions.get(request)
  if (!session) return { state: 'invalid' }
  const share = repository.findShare(session.shareId)
  if (!share || share.revokedAt) return { state: 'revoked' }
  return { state: 'active', share }
}

function sendShareRedirect(response, location, setCookie) {
  response.writeHead(303, {
    'Cache-Control': 'no-store',
    Location: location,
    'Referrer-Policy': 'no-referrer',
    'Set-Cookie': setCookie,
    'X-Robots-Tag': 'noindex',
  })
  response.end()
}

export function createPublicShareRoutes({
  config,
  repository,
  videoLibrary,
  hlsCache,
  playbackSessions,
  readJson,
  sendJson,
}) {
  return async function handlePublicShareRoute(request, response, requestUrl) {
    const publicShareMatch = requestUrl.pathname.match(/^\/s\/([^/]+)\/?$/)
    if (request.method === 'GET' && publicShareMatch) {
      const token = publicShareMatch[1]
      const isWellFormed = /^[A-Za-z0-9_-]{43}$/.test(token)
      const share = isWellFormed
        ? repository.findByTokenDigest(crypto.createHash('sha256').update(token).digest('hex'))
        : null

      if (!share) {
        sendShareRedirect(response, '/watch?state=invalid', playbackSessions.clearCookie())
        return true
      }
      if (share.revokedAt) {
        sendShareRedirect(response, '/watch?state=revoked', playbackSessions.clearCookie())
        return true
      }

      repository.recordEvent(share.id, 'link_opened', new Date().toISOString())
      const playbackSession = playbackSessions.issue(share.id)
      sendShareRedirect(response, '/watch', playbackSession.setCookie)
      return true
    }

    if (!requestUrl.pathname.startsWith('/api/public/playback/')) return false

    const context = getPlaybackContext(request, repository, playbackSessions)
    if (context.state !== 'active') {
      sendJson(response, context.state === 'revoked' ? 410 : 401, {
        error:
          context.state === 'revoked'
            ? 'This share is no longer available.'
            : 'Playback session required.',
        state: context.state,
      })
      return true
    }

    if (request.method === 'GET' && requestUrl.pathname === '/api/public/playback/session') {
      const video = videoLibrary.resolveVideoRef(context.share.videoId)
      if (!video) {
        sendPlaybackFailure(response, 'offline')
        return true
      }
      if (config.hlsPublicWarmupEnabled) {
        Promise.resolve()
          .then(() => hlsCache.ensure(video))
          .catch(() => {})
      }
      sendJson(response, 200, {
        available: true,
        deviceAnalyticsEnabled: config.deviceAnalyticsEnabled,
      })
      return true
    }

    if (request.method === 'POST' && requestUrl.pathname === '/api/public/playback/start') {
      if (!isAllowedMutationOrigin(request, config, { allowShareOrigin: true })) {
        sendJson(response, 403, { error: 'Request origin is not allowed.' })
        return true
      }
      let body = {}
      try {
        body = await readJson(request)
      } catch {
        // Analytics are best effort; playback-start counts must still be recorded.
      }
      const now = Date.now()
      const deviceAnalytics = body.deviceAnalyticsOptOut
        ? null
        : hashDeviceIdentifier(body.deviceId, config, now)
      repository.recordEvent(
        context.share.id,
        'playback_started',
        new Date(now).toISOString(),
        deviceAnalytics,
      )
      sendJson(response, 200, { recorded: true })
      return true
    }

    if (request.method === 'GET' && requestUrl.pathname === '/api/public/playback/manifest.m3u8') {
      const video = videoLibrary.resolveVideoRef(context.share.videoId)
      if (!video) {
        sendPlaybackFailure(response, 'offline')
        return true
      }
      try {
        await sendManifest(response, hlsCache, video, 'public')
      } catch (error) {
        if (!response.headersSent) {
          sendPlaybackFailure(response, error?.code === 'HLS_CAPACITY' ? 'capacity' : undefined)
        } else response.destroy()
      }
      return true
    }

    const publicSegmentMatch = requestUrl.pathname.match(
      /^\/api\/public\/playback\/segments\/([a-f0-9]{48})\/(seg-\d{5,}\.ts)$/,
    )
    if (request.method === 'GET' && publicSegmentMatch) {
      const [jobId, segmentName] = publicSegmentMatch.slice(1)
      if (!hlsCache.belongsToVideo(jobId, context.share.videoId)) {
        sendJson(response, 404, { error: 'Media segment not found.' })
        return true
      }
      sendMediaFile(response, hlsCache.getSegmentPath(jobId, segmentName))
      return true
    }

    return false
  }
}
