import crypto from 'node:crypto'

export const OWNER_SESSION_COOKIE = '__Host-tiktool_owner'
export const OWNER_SESSION_TTL_MS = 2 * 60 * 60 * 1000

export function readCookie(request, name) {
  const cookieHeader = request.headers.cookie
  if (!cookieHeader) return null

  for (const pair of cookieHeader.split(';')) {
    const separator = pair.indexOf('=')
    if (separator < 0) continue
    if (pair.slice(0, separator).trim() === name) return pair.slice(separator + 1).trim()
  }
  return null
}

function isPasswordMatch(candidate, expected) {
  if (typeof candidate !== 'string') return false
  const candidateHash = crypto.createHash('sha256').update(candidate).digest()
  const expectedHash = crypto.createHash('sha256').update(expected).digest()
  return crypto.timingSafeEqual(candidateHash, expectedHash)
}

function sessionCookie(token, maxAge) {
  return `${OWNER_SESSION_COOKIE}=${token}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${maxAge}`
}

export function createOwnerSessions(ownerPassword, now = Date.now) {
  const sessions = new Map()

  return {
    login(password) {
      if (!isPasswordMatch(password, ownerPassword)) return null
      const token = crypto.randomBytes(32).toString('base64url')
      const expiresAt = now() + OWNER_SESSION_TTL_MS
      sessions.set(token, expiresAt)
      return {
        token,
        expiresAt,
        setCookie: sessionCookie(token, OWNER_SESSION_TTL_MS / 1000),
      }
    },

    isAuthenticated(request) {
      const token = readCookie(request, OWNER_SESSION_COOKIE)
      if (!token) return false

      const expiresAt = sessions.get(token)
      if (!expiresAt) return false
      if (now() >= expiresAt) {
        sessions.delete(token)
        return false
      }
      return true
    },

    logout(request) {
      const token = readCookie(request, OWNER_SESSION_COOKIE)
      if (token) sessions.delete(token)
      return `${OWNER_SESSION_COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0`
    },
  }
}
