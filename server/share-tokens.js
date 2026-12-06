import crypto from 'node:crypto'
import { Buffer } from 'node:buffer'

export const SHARE_TOKEN_FORMAT_VERSION = 1

function requireKey(key) {
  if (!Buffer.isBuffer(key) || key.length !== 32) {
    throw new Error('Share token encryption is not configured.')
  }
}

function decodeCanonicalBase64Url(value, expectedLength) {
  if (typeof value !== 'string' || !/^[A-Za-z0-9_-]+$/.test(value)) return null
  const decoded = Buffer.from(value, 'base64url')
  if (decoded.length !== expectedLength || decoded.toString('base64url') !== value) return null
  return decoded
}

export function encryptShareToken(token, key) {
  requireKey(key)
  if (typeof token !== 'string' || token.length === 0) {
    throw new Error('A share token is required.')
  }

  const nonce = crypto.randomBytes(12)
  const cipher = crypto.createCipheriv('aes-256-gcm', key, nonce)
  const ciphertext = Buffer.concat([cipher.update(token, 'utf8'), cipher.final()])
  return {
    ciphertext: ciphertext.toString('base64url'),
    nonce: nonce.toString('base64url'),
    authTag: cipher.getAuthTag().toString('base64url'),
    keyVersion: SHARE_TOKEN_FORMAT_VERSION,
  }
}

export function decryptShareToken(encryptedToken, key) {
  requireKey(key)
  if (
    !encryptedToken ||
    encryptedToken.keyVersion !== SHARE_TOKEN_FORMAT_VERSION ||
    typeof encryptedToken.ciphertext !== 'string'
  ) {
    throw new Error('Encrypted share token is unavailable.')
  }

  const nonce = decodeCanonicalBase64Url(encryptedToken.nonce, 12)
  const authTag = decodeCanonicalBase64Url(encryptedToken.authTag, 16)
  const ciphertextValue = encryptedToken.ciphertext
  if (!nonce || !authTag || !/^[A-Za-z0-9_-]+$/.test(ciphertextValue)) {
    throw new Error('Encrypted share token is unavailable.')
  }
  const ciphertext = Buffer.from(ciphertextValue, 'base64url')
  if (ciphertext.toString('base64url') !== ciphertextValue) {
    throw new Error('Encrypted share token is unavailable.')
  }

  try {
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, nonce)
    decipher.setAuthTag(authTag)
    return Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString('utf8')
  } catch {
    throw new Error('Encrypted share token could not be authenticated.')
  }
}

export function shareTokenDigest(token) {
  return crypto.createHash('sha256').update(token).digest('hex')
}
