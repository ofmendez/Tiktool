import assert from 'node:assert/strict'
import crypto from 'node:crypto'
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'
import test from 'node:test'
import { ShareRepository } from '../../repository.js'
import { decryptShareToken, encryptShareToken, shareTokenDigest } from '../../share-tokens.js'

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..')

function createShare(repository, token, key) {
  return repository.createShare({
    id: crypto.randomUUID(),
    videoId: 'f'.repeat(64),
    tokenDigest: shareTokenDigest(token),
    createdAt: new Date().toISOString(),
    encryptedToken: encryptShareToken(token, key),
  })
}

test('share-token key rotation re-encrypts records without changing public digests', () => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'share-key-rotation-'))
  const databasePath = path.join(directory, 'shares.sqlite')
  const oldKey = crypto.randomBytes(32)
  const newKey = crypto.randomBytes(32)
  const token = crypto.randomBytes(32).toString('base64url')
  let repository = new ShareRepository(databasePath)
  const share = createShare(repository, token, oldKey)
  repository.close()

  try {
    const result = spawnSync(
      process.execPath,
      [path.join(projectRoot, 'scripts/rotate-share-token-key.mjs')],
      {
        encoding: 'utf8',
        env: {
          ...process.env,
          APP_DATA_DIR: directory,
          SHARE_TOKEN_ENCRYPTION_KEY_OLD: oldKey.toString('base64url'),
          SHARE_TOKEN_ENCRYPTION_KEY_NEW: newKey.toString('base64url'),
        },
      },
    )
    assert.equal(result.status, 0, result.stderr)
    assert.match(result.stdout, /Re-encrypted 1 share links/)
    assert.equal(result.stdout.includes(token), false)

    repository = new ShareRepository(databasePath)
    const rotated = repository.findShareForTokenOperation(share.id)
    assert.equal(decryptShareToken(rotated, newKey), token)
    assert.equal(repository.findByTokenDigest(shareTokenDigest(token)).id, share.id)
    assert.throws(() => decryptShareToken(rotated, oldKey), /authenticated/)
  } finally {
    repository.close()
    fs.rmSync(directory, { recursive: true, force: true })
  }
})

test('failed share-token rotation rolls back every encrypted value', () => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'share-key-rotation-rollback-'))
  const databasePath = path.join(directory, 'shares.sqlite')
  const oldKey = crypto.randomBytes(32)
  const newKey = crypto.randomBytes(32)
  const token = crypto.randomBytes(32).toString('base64url')
  let repository = new ShareRepository(databasePath)
  const share = createShare(repository, token, oldKey)
  repository.close()

  try {
    const result = spawnSync(
      process.execPath,
      [path.join(projectRoot, 'scripts/rotate-share-token-key.mjs')],
      {
        encoding: 'utf8',
        env: {
          ...process.env,
          APP_DATA_DIR: directory,
          SHARE_TOKEN_ENCRYPTION_KEY_OLD: crypto.randomBytes(32).toString('base64url'),
          SHARE_TOKEN_ENCRYPTION_KEY_NEW: newKey.toString('base64url'),
        },
      },
    )
    assert.notEqual(result.status, 0)
    assert.match(result.stderr, /no changes were committed/)

    repository = new ShareRepository(databasePath)
    assert.equal(decryptShareToken(repository.findShareForTokenOperation(share.id), oldKey), token)
  } finally {
    repository.close()
    fs.rmSync(directory, { recursive: true, force: true })
  }
})

test('privacy rollback purges browser hashes but retains access-event counts', () => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'share-analytics-purge-'))
  const databasePath = path.join(directory, 'shares.sqlite')
  let repository = new ShareRepository(databasePath)
  const share = createShare(repository, 'purge-test-token', crypto.randomBytes(32))
  repository.recordEvent(share.id, 'playback_started', new Date().toISOString(), {
    deviceHash: 'a'.repeat(64),
    deviceHashKeyVersion: 'v1',
    deviceHashExpiresAt: new Date(Date.now() + 60_000).toISOString(),
  })
  repository.close()

  try {
    const result = spawnSync(
      process.execPath,
      [path.join(projectRoot, 'scripts/purge-device-analytics-hashes.mjs')],
      {
        encoding: 'utf8',
        env: { ...process.env, APP_DATA_DIR: directory },
      },
    )
    assert.equal(result.status, 0, result.stderr)
    assert.match(result.stdout, /Purged 1 browser hashes/)
    repository = new ShareRepository(databasePath)
    const stored = repository.database
      .prepare(
        `SELECT COUNT(*) AS total, MAX(device_hash) AS deviceHash
         FROM access_events WHERE share_id = ?`,
      )
      .get(share.id)
    assert.equal(Number(stored.total), 1)
    assert.equal(stored.deviceHash, null)
  } finally {
    repository.close()
    fs.rmSync(directory, { recursive: true, force: true })
  }
})
