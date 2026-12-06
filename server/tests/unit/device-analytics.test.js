import assert from 'node:assert/strict'
import crypto from 'node:crypto'
import test from 'node:test'
import { DEVICE_ANALYTICS_RETENTION_MS, hashDeviceIdentifier } from '../../device-analytics.js'

test('device analytics creates a versioned keyed hash only when explicitly enabled', () => {
  const config = {
    deviceAnalyticsEnabled: true,
    deviceAnalyticsHmacKey: crypto.randomBytes(32),
    deviceAnalyticsKeyVersion: 'v3',
  }
  const now = Date.UTC(2026, 11, 5)
  const identifier = 'de305d54-75b4-431b-adb2-eb6b9e546014'
  const first = hashDeviceIdentifier(identifier, config, now)

  assert.deepEqual(first, hashDeviceIdentifier(identifier, config, now))
  assert.match(first.deviceHash, /^[a-f0-9]{64}$/)
  assert.equal(first.deviceHashKeyVersion, 'v3')
  assert.equal(
    first.deviceHashExpiresAt,
    new Date(now + DEVICE_ANALYTICS_RETENTION_MS).toISOString(),
  )
  assert.notEqual(
    first.deviceHash,
    hashDeviceIdentifier(identifier, { ...config, deviceAnalyticsKeyVersion: 'v4' }, now)
      .deviceHash,
  )
  assert.equal(hashDeviceIdentifier(identifier, { ...config, deviceAnalyticsEnabled: false }), null)
  assert.equal(hashDeviceIdentifier('not-a-uuid', config), null)
})
