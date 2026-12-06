import { createOwnerSessions } from './auth.js'
import { readJson, sendJson, setSecurityHeaders } from './http.js'
import { createPlaybackSessions } from './playback-sessions.js'
import { createAuthRoutes } from './routes/auth.js'
import { createOwnerShareRoutes } from './routes/owner-shares.js'
import { createOwnerVideoRoutes } from './routes/owner-videos.js'
import { createPrivatePlaybackRoutes } from './routes/private-playback.js'
import { createPublicShareRoutes } from './routes/public-shares.js'
import { createOwnerApiGuard } from './security.js'

export function createApplication({ config, repository, videoLibrary, hlsCache }) {
  const ownerSessions = createOwnerSessions(config.ownerPassword)
  const playbackSessions = createPlaybackSessions()
  const ownerApiGuard = createOwnerApiGuard({ config, ownerSessions })

  const authRoutes = createAuthRoutes({ config, ownerSessions, readJson, sendJson })
  const publicShareRoutes = createPublicShareRoutes({
    config,
    repository,
    videoLibrary,
    hlsCache,
    playbackSessions,
    readJson,
    sendJson,
  })
  const ownerRoutes = [
    createOwnerVideoRoutes({ videoLibrary, sendJson }),
    createOwnerShareRoutes({ config, repository, videoLibrary, readJson, sendJson }),
    createPrivatePlaybackRoutes({ videoLibrary, hlsCache, sendJson }),
  ]

  return async function handleRequest(request, response) {
    setSecurityHeaders(response)

    try {
      const requestUrl = new URL(request.url || '/', 'http://localhost')

      if (await authRoutes(request, response, requestUrl)) return
      if (await publicShareRoutes(request, response, requestUrl)) return
      if (ownerApiGuard(request, response, requestUrl)) return

      for (const handleOwnerRoute of ownerRoutes) {
        if (await handleOwnerRoute(request, response, requestUrl)) return
      }

      sendJson(response, 404, { error: 'Not found.' })
    } catch (error) {
      sendJson(response, error.statusCode || 500, {
        error: error.statusCode ? error.message : 'Request could not be completed.',
      })
    }
  }
}
