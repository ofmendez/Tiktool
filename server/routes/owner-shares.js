import crypto from 'node:crypto'

export function createOwnerShareRoutes({ config, repository, videoLibrary, readJson, sendJson }) {
  return async function handleOwnerShareRoute(request, response, requestUrl) {
    if (request.method === 'GET' && requestUrl.pathname === '/api/shares') {
      const shares = repository.listShares().map((share) => {
        const video = videoLibrary.resolveVideoRef(share.videoId)
        return {
          id: share.id,
          videoId: share.videoId,
          videoName: video?.name || 'Unavailable video',
          status: share.revokedAt ? 'revoked' : 'active',
          createdAt: share.createdAt,
          revokedAt: share.revokedAt,
          events: repository.listEvents(share.id).map((event) => ({
            type: event.eventType,
            occurredAt: event.occurredAt,
          })),
        }
      })
      sendJson(response, 200, shares)
      return true
    }

    if (request.method === 'POST' && requestUrl.pathname === '/api/shares') {
      const body = await readJson(request)
      const video = videoLibrary.resolveVideoRef(body.videoId)
      if (!video) {
        sendJson(response, 404, { error: 'Video unavailable.' })
        return true
      }

      const rawToken = crypto.randomBytes(32).toString('base64url')
      const share = repository.createShare({
        id: crypto.randomUUID(),
        videoId: video.id,
        tokenDigest: crypto.createHash('sha256').update(rawToken).digest('hex'),
        createdAt: new Date().toISOString(),
      })
      sendJson(response, 201, {
        share: {
          id: share.id,
          videoId: share.videoId,
          videoName: video.name,
          status: 'active',
          createdAt: share.createdAt,
          revokedAt: null,
        },
        url: `${config.publicShareOrigin}/s/${rawToken}`,
      })
      return true
    }

    const shareIdMatch = requestUrl.pathname.match(/^\/api\/shares\/([0-9a-f-]{36})$/i)
    if (request.method === 'DELETE' && shareIdMatch) {
      const revokedShare = repository.revokeShare(shareIdMatch[1], new Date().toISOString())
      if (!revokedShare) {
        const share = repository.findShare(shareIdMatch[1])
        sendJson(response, share ? 409 : 404, {
          error: share ? 'Share is already revoked.' : 'Share not found.',
        })
        return true
      }

      sendJson(response, 200, {
        id: revokedShare.id,
        status: 'revoked',
        revokedAt: revokedShare.revokedAt,
      })
      return true
    }

    return false
  }
}
