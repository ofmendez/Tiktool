import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { ShareRepository } from '../../repository.js'

test('additive repository migration labels legacy shares and preserves history', () => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'share-repository-migration-'))
  const databasePath = path.join(directory, 'shares.sqlite')
  const legacyDatabase = new DatabaseSync(databasePath)
  legacyDatabase.exec(`
    CREATE TABLE shares (
      id TEXT PRIMARY KEY,
      video_id TEXT NOT NULL,
      token_digest TEXT NOT NULL UNIQUE CHECK(length(token_digest) = 64),
      created_at TEXT NOT NULL,
      revoked_at TEXT
    );
    CREATE TABLE access_events (
      id INTEGER PRIMARY KEY,
      share_id TEXT NOT NULL REFERENCES shares(id) ON DELETE CASCADE,
      event_type TEXT NOT NULL CHECK(event_type IN ('link_opened', 'playback_started')),
      occurred_at TEXT NOT NULL
    );
    INSERT INTO shares (id, video_id, token_digest, created_at)
      VALUES ('legacy-1', 'video-1', '${'a'.repeat(64)}', '2026-12-01T10:11:00.000Z');
    INSERT INTO access_events (share_id, event_type, occurred_at)
      VALUES ('legacy-1', 'playback_started', '2026-12-02T10:11:00.000Z');
  `)
  legacyDatabase.close()

  try {
    const repository = new ShareRepository(databasePath)
    const legacyShare = repository.findShare('legacy-1')
    assert.equal(legacyShare.labelSequence, 1)
    assert.equal(legacyShare.label, 'Link 01 · 2026-12-01 10:11')
    assert.equal(legacyShare.hasEncryptedToken, 0)
    assert.equal(repository.listEvents('legacy-1')[0].eventType, 'playback_started')

    const columns = repository.database
      .prepare('PRAGMA table_info(access_events)')
      .all()
      .map((column) => column.name)
    assert.ok(columns.includes('device_hash'))
    assert.ok(columns.includes('device_hash_key_version'))
    assert.ok(columns.includes('device_hash_expires_at'))
    repository.close()

    const reopened = new ShareRepository(databasePath)
    assert.equal(reopened.findShare('legacy-1').label, legacyShare.label)
    assert.equal(reopened.listEvents('legacy-1').length, 1)
    reopened.close()
  } finally {
    fs.rmSync(directory, { recursive: true, force: true })
  }
})

test('expired device hashes are purged idempotently while event aggregates remain', () => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'share-repository-retention-'))
  const databasePath = path.join(directory, 'shares.sqlite')
  const repository = new ShareRepository(databasePath)
  try {
    const share = repository.createShare({
      id: 'retention-share',
      videoId: 'retention-video',
      tokenDigest: 'b'.repeat(64),
      createdAt: '2026-12-01T00:00:00.000Z',
      encryptedToken: {
        ciphertext: 'encrypted',
        nonce: 'nonce',
        authTag: 'tag',
        keyVersion: 1,
      },
    })
    assert.ok(share)
    repository.recordEvent(share.id, 'playback_started', '2026-12-01T00:00:00.000Z', {
      deviceHash: 'c'.repeat(64),
      deviceHashKeyVersion: 'v1',
      deviceHashExpiresAt: '2026-12-30T00:00:00.000Z',
    })

    assert.equal(repository.cleanupExpiredDeviceHashes('2026-12-29T23:59:59.999Z'), 0)
    assert.equal(repository.cleanupExpiredDeviceHashes('2026-12-30T00:00:00.000Z'), 1)
    assert.equal(repository.cleanupExpiredDeviceHashes('2026-12-31T00:00:00.000Z'), 0)
    const event = repository.database
      .prepare(
        `SELECT event_type AS eventType, device_hash AS deviceHash,
                device_hash_key_version AS keyVersion,
                device_hash_expires_at AS expiresAt
         FROM access_events WHERE share_id = ?`,
      )
      .get(share.id)
    assert.equal(event.eventType, 'playback_started')
    assert.equal(event.deviceHash, null)
    assert.equal(event.keyVersion, null)
    assert.equal(event.expiresAt, null)
    assert.equal(repository.listEvents(share.id).length, 1)
  } finally {
    repository.close()
    fs.rmSync(directory, { recursive: true, force: true })
  }
})
