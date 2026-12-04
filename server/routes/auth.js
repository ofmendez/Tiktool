import { isAllowedMutationOrigin } from '../security.js'

export function createAuthRoutes({ config, ownerSessions, readJson, sendJson }) {
  return async function handleAuthRoute(request, response, requestUrl) {
    if (request.method === 'POST' && requestUrl.pathname === '/api/auth/login') {
      if (!isAllowedMutationOrigin(request, config)) {
        sendJson(response, 403, { error: 'Request origin is not allowed.' })
        return true
      }
      const body = await readJson(request)
      const session = ownerSessions.login(body.password)
      if (!session) {
        sendJson(response, 401, { error: 'Invalid credentials.' })
        return true
      }

      sendJson(
        response,
        200,
        { authenticated: true, expiresAt: session.expiresAt },
        { 'Set-Cookie': session.setCookie },
      )
      return true
    }

    if (request.method === 'GET' && requestUrl.pathname === '/api/auth/session') {
      const authenticated = ownerSessions.isAuthenticated(request)
      sendJson(response, authenticated ? 200 : 401, { authenticated })
      return true
    }

    if (request.method === 'POST' && requestUrl.pathname === '/api/auth/logout') {
      if (!isAllowedMutationOrigin(request, config)) {
        sendJson(response, 403, { error: 'Request origin is not allowed.' })
        return true
      }
      const setCookie = ownerSessions.logout(request)
      sendJson(response, 200, { authenticated: false }, { 'Set-Cookie': setCookie })
      return true
    }

    return false
  }
}
