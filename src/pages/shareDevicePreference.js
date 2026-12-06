export const SHARE_ANALYTICS_DEVICE_STORAGE_KEY = 'localstream:share-analytics:v1:browser'
export const SHARE_ANALYTICS_OPTOUT_STORAGE_KEY = 'localstream:share-analytics:v1:opt-out'
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const RETENTION_MS = 30 * 24 * 60 * 60 * 1000

function browserStorage() {
  try {
    return window.localStorage
  } catch {
    return null
  }
}

function createUuid(cryptoObject) {
  if (typeof cryptoObject?.randomUUID === 'function') return cryptoObject.randomUUID()
  if (typeof cryptoObject?.getRandomValues !== 'function') return null

  const bytes = cryptoObject.getRandomValues(new Uint8Array(16))
  bytes[6] = (bytes[6] & 0x0f) | 0x40
  bytes[8] = (bytes[8] & 0x3f) | 0x80
  const hex = [...bytes].map((value) => value.toString(16).padStart(2, '0')).join('')
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`
}

export function isShareAnalyticsOptedOut(storage = browserStorage()) {
  if (!storage) return true
  try {
    return storage.getItem(SHARE_ANALYTICS_OPTOUT_STORAGE_KEY) === '1'
  } catch {
    return true
  }
}

export function setShareAnalyticsOptOut(optedOut, storage = browserStorage()) {
  if (!storage) return false
  try {
    if (optedOut) {
      storage.setItem(SHARE_ANALYTICS_OPTOUT_STORAGE_KEY, '1')
      storage.removeItem(SHARE_ANALYTICS_DEVICE_STORAGE_KEY)
    } else {
      storage.removeItem(SHARE_ANALYTICS_OPTOUT_STORAGE_KEY)
    }
    return true
  } catch {
    return false
  }
}

export function getShareAnalyticsDeviceId({
  storage = browserStorage(),
  cryptoObject = globalThis.crypto,
  now = Date.now(),
} = {}) {
  if (!storage || isShareAnalyticsOptedOut(storage)) return null
  try {
    const stored = storage.getItem(SHARE_ANALYTICS_DEVICE_STORAGE_KEY)
    if (stored) {
      const value = JSON.parse(stored)
      if (
        UUID_PATTERN.test(value.id || '') &&
        Number.isFinite(value.expiresAt) &&
        value.expiresAt > now
      ) {
        return value.id
      }
      storage.removeItem(SHARE_ANALYTICS_DEVICE_STORAGE_KEY)
    }

    const id = createUuid(cryptoObject)
    if (!id || !UUID_PATTERN.test(id)) return null
    storage.setItem(
      SHARE_ANALYTICS_DEVICE_STORAGE_KEY,
      JSON.stringify({ id, expiresAt: now + RETENTION_MS }),
    )
    return id
  } catch {
    return null
  }
}
