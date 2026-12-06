import crypto from 'node:crypto'
import { Buffer } from 'node:buffer'

export const DEVICE_ANALYTICS_RETENTION_MS = 30 * 24 * 60 * 60 * 1000

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export function hashDeviceIdentifier(identifier, config, now = Date.now()) {
  if (
    !config.deviceAnalyticsEnabled ||
    !Buffer.isBuffer(config.deviceAnalyticsHmacKey) ||
    config.deviceAnalyticsHmacKey.length !== 32 ||
    typeof identifier !== 'string' ||
    !UUID_PATTERN.test(identifier)
  ) {
    return null
  }

  const keyVersion = config.deviceAnalyticsKeyVersion
  const deviceHash = crypto
    .createHmac('sha256', config.deviceAnalyticsHmacKey)
    .update(`share-analytics:${keyVersion}:${identifier.toLowerCase()}`)
    .digest('hex')

  return {
    deviceHash,
    deviceHashKeyVersion: keyVersion,
    deviceHashExpiresAt: new Date(now + DEVICE_ANALYTICS_RETENTION_MS).toISOString(),
  }
}
