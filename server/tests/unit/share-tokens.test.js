import assert from 'node:assert/strict'
import crypto from 'node:crypto'
import test from 'node:test'
import { decryptShareToken, encryptShareToken, shareTokenDigest } from '../../share-tokens.js'

test('share tokens use authenticated encryption and preserve digest lookup', () => {
  const key = crypto.randomBytes(32)
  const token = crypto.randomBytes(32).toString('base64url')
  const encrypted = encryptShareToken(token, key)

  assert.equal(decryptShareToken(encrypted, key), token)
  assert.equal(encrypted.keyVersion, 1)
  assert.notEqual(encrypted.ciphertext, token)
  assert.equal(shareTokenDigest(token), crypto.createHash('sha256').update(token).digest('hex'))
  assert.notDeepEqual(encryptShareToken(token, key), encrypted)
})

test('share token encryption fails closed and rejects tampering', () => {
  const key = crypto.randomBytes(32)
  const encrypted = encryptShareToken('opaque-token', key)

  assert.throws(() => encryptShareToken('opaque-token', null), /not configured/)
  assert.throws(() => decryptShareToken(encrypted, null), /not configured/)
  assert.throws(
    () =>
      decryptShareToken({ ...encrypted, ciphertext: `${encrypted.ciphertext.slice(0, -1)}x` }, key),
    /unavailable|authenticated/,
  )
  assert.throws(() => decryptShareToken({ ...encrypted, keyVersion: 2 }, key), /unavailable/)
})
