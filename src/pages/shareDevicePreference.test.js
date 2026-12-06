import assert from 'node:assert/strict'
import test from 'node:test'
import {
  getShareAnalyticsDeviceId,
  isShareAnalyticsOptedOut,
  setShareAnalyticsOptOut,
  SHARE_ANALYTICS_DEVICE_STORAGE_KEY,
  SHARE_ANALYTICS_OPTOUT_STORAGE_KEY,
} from './shareDevicePreference.js'

function createStorage() {
  const values = new Map()
  return {
    getItem(key) {
      return values.get(key) ?? null
    },
    setItem(key, value) {
      values.set(key, value)
    },
    removeItem(key) {
      values.delete(key)
    },
  }
}

test('browser UUID is first-party, reused for 30 days, and regenerated after expiry', () => {
  const storage = createStorage()
  let uuid = 'de305d54-75b4-431b-adb2-eb6b9e546014'
  const cryptoObject = { randomUUID: () => uuid }
  const now = Date.UTC(2026, 11, 5)

  assert.equal(getShareAnalyticsDeviceId({ storage, cryptoObject, now }), uuid)
  assert.equal(getShareAnalyticsDeviceId({ storage, cryptoObject, now: now + 1 }), uuid)
  uuid = 'de305d54-75b4-431b-adb2-eb6b9e546015'
  assert.equal(
    getShareAnalyticsDeviceId({ storage, cryptoObject, now: now + 30 * 24 * 60 * 60 * 1000 }),
    uuid,
  )
  const stored = JSON.parse(storage.getItem(SHARE_ANALYTICS_DEVICE_STORAGE_KEY))
  assert.equal(stored.id, uuid)
  assert.equal(stored.expiresAt, now + 60 * 24 * 60 * 60 * 1000)
})

test('opt-out removes the browser UUID and prevents future correlation identifiers', () => {
  const storage = createStorage()
  const cryptoObject = { randomUUID: () => 'de305d54-75b4-431b-adb2-eb6b9e546014' }
  assert.ok(getShareAnalyticsDeviceId({ storage, cryptoObject }))
  assert.equal(setShareAnalyticsOptOut(true, storage), true)
  assert.equal(isShareAnalyticsOptedOut(storage), true)
  assert.equal(storage.getItem(SHARE_ANALYTICS_DEVICE_STORAGE_KEY), null)
  assert.equal(storage.getItem(SHARE_ANALYTICS_OPTOUT_STORAGE_KEY), '1')
  assert.equal(getShareAnalyticsDeviceId({ storage, cryptoObject }), null)
})

test('storage failures fail closed without preventing playback events', () => {
  const unavailableStorage = {
    getItem() {
      throw new Error('storage unavailable')
    },
    setItem() {
      throw new Error('storage unavailable')
    },
  }
  assert.equal(isShareAnalyticsOptedOut(unavailableStorage), true)
  assert.equal(
    getShareAnalyticsDeviceId({
      storage: unavailableStorage,
      cryptoObject: { randomUUID: () => 'de305d54-75b4-431b-adb2-eb6b9e546014' },
    }),
    null,
  )
})
