import process from 'node:process'
import { sendJson } from './http.js'

export function isAllowedMutationOrigin(request, config, { allowShareOrigin = false } = {}) {
  const origin = request.headers.origin
  if (!origin || origin === 'null') return false

  if (origin === config.publicOrigin) return true
  if (allowShareOrigin && origin === config.publicShareOrigin) return true

  try {
    const parsed = new URL(origin)
    const localHosts = new Set(['localhost', '127.0.0.1', '[::1]'])
    return (
      process.env.NODE_ENV !== 'production' &&
      parsed.protocol === 'http:' &&
      localHosts.has(parsed.hostname)
    )
  } catch {
    return false
  }
}

export function createOwnerApiGuard({ config, ownerSessions }) {
  return function guardOwnerApi(request, response, requestUrl) {
    const pathname = requestUrl.pathname
    const isVideoRequest = pathname === '/api/videos' || pathname.startsWith('/api/videos/')
    const isPrivatePlaybackRequest = pathname.startsWith('/api/private/playback')
    const isShareManagementRequest =
      pathname === '/api/shares' || pathname.startsWith('/api/shares/')

    if (!isVideoRequest && !isPrivatePlaybackRequest && !isShareManagementRequest) return false

    if (!ownerSessions.isAuthenticated(request)) {
      sendJson(response, 401, { error: 'Authentication required.' })
      return true
    }

    if (
      (isShareManagementRequest || isPrivatePlaybackRequest) &&
      !['GET', 'HEAD'].includes(request.method) &&
      !isAllowedMutationOrigin(request, config)
    ) {
      sendJson(response, 403, { error: 'Request origin is not allowed.' })
      return true
    }

    return false
  }
}
