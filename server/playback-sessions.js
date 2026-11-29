import crypto from 'node:crypto'
import { readCookie } from './auth.js'

export const PLAYBACK_SESSION_COOKIE = '__Host-tiktool_playback'
export const PLAYBACK_SESSION_TTL_MS = 60 * 60 * 1000

function playbackCookie(token, maxAge) {
  return `${PLAYBACK_SESSION_COOKIE}=${token}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAge}`
}

export function createPlaybackSessions(now = Date.now) {
  const sessions = new Map()

  return {
    issue(shareId) {
      const token = crypto.randomBytes(32).toString('base64url')
      const expiresAt = now() + PLAYBACK_SESSION_TTL_MS
      sessions.set(token, { shareId, expiresAt })
      return {
        expiresAt,
        setCookie: playbackCookie(token, PLAYBACK_SESSION_TTL_MS / 1000),
      }
    },

    get(request) {
      const token = readCookie(request, PLAYBACK_SESSION_COOKIE)
      if (!token) return null

      const session = sessions.get(token)
      if (!session) return null
      if (now() >= session.expiresAt) {
        sessions.delete(token)
        return null
      }
      return session
    },

    clearCookie() {
      return playbackCookie('', 0)
    },
  }
}
