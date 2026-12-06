import { DatabaseSync } from 'node:sqlite'
import fs from 'node:fs'

const SHARE_COLUMNS = `
  id,
  video_id AS videoId,
  created_at AS createdAt,
  revoked_at AS revokedAt,
  label,
  label_sequence AS labelSequence,
  token_ciphertext IS NOT NULL AS hasEncryptedToken
`

function formatShareLabel(sequence, createdAt) {
  const date = new Date(createdAt)
  const timestamp = Number.isNaN(date.valueOf())
    ? String(createdAt).slice(0, 16).replace('T', ' ')
    : date.toISOString().slice(0, 16).replace('T', ' ')
  return `Link ${String(sequence).padStart(2, '0')} · ${timestamp}`
}

export class ShareRepository {
  constructor(databasePath) {
    this.database = new DatabaseSync(databasePath)
    fs.chmodSync(databasePath, 0o600)
    this.closed = false
    this.database.exec(`
      PRAGMA foreign_keys = ON;
      PRAGMA journal_mode = WAL;

      CREATE TABLE IF NOT EXISTS shares (
        id TEXT PRIMARY KEY,
        video_id TEXT NOT NULL,
        token_digest TEXT NOT NULL UNIQUE CHECK(length(token_digest) = 64),
        created_at TEXT NOT NULL,
        revoked_at TEXT
      );

      CREATE INDEX IF NOT EXISTS shares_video_id_idx ON shares(video_id);

      CREATE TABLE IF NOT EXISTS access_events (
        id INTEGER PRIMARY KEY,
        share_id TEXT NOT NULL REFERENCES shares(id) ON DELETE CASCADE,
        event_type TEXT NOT NULL CHECK(event_type IN ('link_opened', 'playback_started')),
        occurred_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS access_events_share_time_idx
        ON access_events(share_id, occurred_at DESC);
    `)

    this.migrate()
  }

  migrate() {
    const additions = {
      shares: [
        ['label', 'TEXT'],
        ['label_sequence', 'INTEGER'],
        ['token_ciphertext', 'TEXT'],
        ['token_nonce', 'TEXT'],
        ['token_auth_tag', 'TEXT'],
        ['token_key_version', 'INTEGER'],
      ],
      access_events: [
        ['device_hash', 'TEXT'],
        ['device_hash_key_version', 'TEXT'],
        ['device_hash_expires_at', 'TEXT'],
      ],
    }

    this.database.exec('BEGIN IMMEDIATE')
    try {
      for (const [table, columns] of Object.entries(additions)) {
        const present = new Set(
          this.database
            .prepare(`PRAGMA table_info(${table})`)
            .all()
            .map((column) => column.name),
        )
        for (const [column, type] of columns) {
          if (!present.has(column)) {
            this.database.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${type}`)
          }
        }
      }

      this.backfillShareLabels()
      this.database.exec(`
        CREATE UNIQUE INDEX IF NOT EXISTS shares_video_label_sequence_idx
          ON shares(video_id, label_sequence) WHERE label_sequence IS NOT NULL;
        CREATE INDEX IF NOT EXISTS shares_video_status_idx
          ON shares(video_id, revoked_at, created_at DESC);
        CREATE INDEX IF NOT EXISTS access_events_type_time_idx
          ON access_events(event_type, occurred_at DESC);
        CREATE INDEX IF NOT EXISTS access_events_device_retention_idx
          ON access_events(device_hash_key_version, device_hash, device_hash_expires_at);
      `)
      this.database.exec('COMMIT')
    } catch (error) {
      this.database.exec('ROLLBACK')
      throw error
    }
  }

  backfillShareLabels() {
    const rows = this.database
      .prepare(
        `SELECT id, video_id AS videoId, created_at AS createdAt
         FROM shares
         WHERE label IS NULL OR label_sequence IS NULL
         ORDER BY video_id, created_at, id`,
      )
      .all()
    const nextSequences = new Map()
    const getNextSequence = this.database.prepare(
      `SELECT COALESCE(MAX(label_sequence), 0) + 1 AS sequence
       FROM shares WHERE video_id = ?`,
    )
    const update = this.database.prepare(
      `UPDATE shares SET label = ?, label_sequence = ? WHERE id = ?`,
    )

    for (const row of rows) {
      const sequence =
        nextSequences.get(row.videoId) ?? Number(getNextSequence.get(row.videoId).sequence)
      update.run(formatShareLabel(sequence, row.createdAt), sequence, row.id)
      nextSequences.set(row.videoId, sequence + 1)
    }
  }

  createShare({ id, videoId, tokenDigest, createdAt, encryptedToken }) {
    this.database.exec('BEGIN IMMEDIATE')
    try {
      const sequence = Number(
        this.database
          .prepare(
            `SELECT COALESCE(MAX(label_sequence), 0) + 1 AS sequence
             FROM shares WHERE video_id = ?`,
          )
          .get(videoId).sequence,
      )
      const label = formatShareLabel(sequence, createdAt)
      this.database
        .prepare(
          `INSERT INTO shares (
             id, video_id, token_digest, created_at, label, label_sequence,
             token_ciphertext, token_nonce, token_auth_tag, token_key_version
           ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        )
        .run(
          id,
          videoId,
          tokenDigest,
          createdAt,
          label,
          sequence,
          encryptedToken.ciphertext,
          encryptedToken.nonce,
          encryptedToken.authTag,
          encryptedToken.keyVersion,
        )
      this.database.exec('COMMIT')
      return this.findShare(id)
    } catch (error) {
      this.database.exec('ROLLBACK')
      throw error
    }
  }

  findShare(id) {
    return this.database.prepare(`SELECT ${SHARE_COLUMNS} FROM shares WHERE id = ?`).get(id)
  }

  findShareForTokenOperation(id) {
    return this.database
      .prepare(
        `SELECT
           ${SHARE_COLUMNS},
           token_ciphertext AS ciphertext,
           token_nonce AS nonce,
           token_auth_tag AS authTag,
           token_key_version AS keyVersion
         FROM shares WHERE id = ?`,
      )
      .get(id)
  }

  findByTokenDigest(tokenDigest) {
    return this.database
      .prepare(`SELECT ${SHARE_COLUMNS} FROM shares WHERE token_digest = ?`)
      .get(tokenDigest)
  }

  listShares() {
    return this.database
      .prepare(`SELECT ${SHARE_COLUMNS} FROM shares ORDER BY created_at DESC`)
      .all()
  }

  getVideoReportMetrics({ from, through, now }) {
    const rows = this.database
      .prepare(
        `SELECT
           s.video_id AS videoId,
           COUNT(DISTINCT s.id) AS shareCount,
           COUNT(DISTINCT CASE WHEN s.revoked_at IS NULL THEN s.id END) AS activeShareCount,
           COUNT(DISTINCT CASE WHEN s.revoked_at IS NOT NULL THEN s.id END) AS revokedShareCount,
           COALESCE(SUM(CASE WHEN e.event_type = 'link_opened' THEN 1 ELSE 0 END), 0)
             AS linkOpens,
           COALESCE(SUM(CASE WHEN e.event_type = 'playback_started' THEN 1 ELSE 0 END), 0)
             AS playbackStarts,
           COUNT(DISTINCT CASE
             WHEN e.event_type = 'playback_started'
               AND e.device_hash IS NOT NULL
               AND e.device_hash_expires_at > ?
             THEN e.device_hash_key_version || ':' || e.device_hash
           END) AS estimatedDevices,
           MAX(e.occurred_at) AS lastActivity
         FROM shares s
         LEFT JOIN access_events e
           ON e.share_id = s.id AND e.occurred_at >= ? AND e.occurred_at <= ?
         GROUP BY s.video_id`,
      )
      .all(now, from, through)

    return new Map(
      rows.map((row) => [
        row.videoId,
        {
          shareCount: Number(row.shareCount),
          activeShareCount: Number(row.activeShareCount),
          revokedShareCount: Number(row.revokedShareCount),
          linkOpens: Number(row.linkOpens),
          playbackStarts: Number(row.playbackStarts),
          estimatedDevices: Number(row.estimatedDevices),
          lastActivity: row.lastActivity,
        },
      ]),
    )
  }

  getVideoShareIndex() {
    return new Map(
      this.database
        .prepare(
          `SELECT
             video_id AS videoId,
             COUNT(*) AS shareCount,
             SUM(CASE WHEN revoked_at IS NULL THEN 1 ELSE 0 END) AS activeShareCount
           FROM shares
           GROUP BY video_id`,
        )
        .all()
        .map((row) => [
          row.videoId,
          { shareCount: Number(row.shareCount), activeShareCount: Number(row.activeShareCount) },
        ]),
    )
  }

  getVideoDetailMetrics(videoId, { from, through, now }) {
    const row = this.database
      .prepare(
        `SELECT
           COUNT(DISTINCT s.id) AS shareCount,
           COUNT(DISTINCT CASE WHEN s.revoked_at IS NULL THEN s.id END) AS activeShareCount,
           COUNT(DISTINCT CASE WHEN s.revoked_at IS NOT NULL THEN s.id END) AS revokedShareCount,
           COALESCE(SUM(CASE WHEN e.event_type = 'link_opened' THEN 1 ELSE 0 END), 0)
             AS linkOpens,
           COALESCE(SUM(CASE WHEN e.event_type = 'playback_started' THEN 1 ELSE 0 END), 0)
             AS playbackStarts,
           COUNT(DISTINCT CASE
             WHEN e.event_type = 'playback_started'
               AND e.device_hash IS NOT NULL
               AND e.device_hash_expires_at > ?
             THEN e.device_hash_key_version || ':' || e.device_hash
           END) AS estimatedDevices,
           MAX(e.occurred_at) AS lastActivity
         FROM shares s
         LEFT JOIN access_events e
           ON e.share_id = s.id AND e.occurred_at >= ? AND e.occurred_at <= ?
         WHERE s.video_id = ?`,
      )
      .get(now, from, through, videoId)
    return {
      shareCount: Number(row.shareCount),
      activeShareCount: Number(row.activeShareCount),
      revokedShareCount: Number(row.revokedShareCount),
      linkOpens: Number(row.linkOpens),
      playbackStarts: Number(row.playbackStarts),
      estimatedDevices: Number(row.estimatedDevices),
      lastActivity: row.lastActivity,
    }
  }

  listVideoShares(videoId, { from, through, now, limit, offset }) {
    return this.database
      .prepare(
        `SELECT
           s.id,
           s.video_id AS videoId,
           s.created_at AS createdAt,
           s.revoked_at AS revokedAt,
           s.label,
           s.token_ciphertext IS NOT NULL AS hasEncryptedToken,
           COALESCE(SUM(CASE WHEN e.event_type = 'link_opened' THEN 1 ELSE 0 END), 0)
             AS linkOpens,
           COALESCE(SUM(CASE WHEN e.event_type = 'playback_started' THEN 1 ELSE 0 END), 0)
             AS playbackStarts,
           COUNT(DISTINCT CASE
             WHEN e.event_type = 'playback_started'
               AND e.device_hash IS NOT NULL
               AND e.device_hash_expires_at > ?
             THEN e.device_hash_key_version || ':' || e.device_hash
           END) AS estimatedDevices,
           MAX(e.occurred_at) AS lastActivity
         FROM shares s
         LEFT JOIN access_events e
           ON e.share_id = s.id AND e.occurred_at >= ? AND e.occurred_at <= ?
         WHERE s.video_id = ?
         GROUP BY s.id
         ORDER BY s.created_at DESC, s.id DESC
         LIMIT ? OFFSET ?`,
      )
      .all(now, from, through, videoId, limit, offset)
      .map((row) => ({
        ...row,
        hasEncryptedToken: Boolean(row.hasEncryptedToken),
        linkOpens: Number(row.linkOpens),
        playbackStarts: Number(row.playbackStarts),
        estimatedDevices: Number(row.estimatedDevices),
      }))
  }

  listVideoEvents(videoId, { from, through, limit, offset }) {
    return this.database
      .prepare(
        `SELECT
           e.id,
           e.share_id AS shareId,
           s.label AS shareLabel,
           e.event_type AS eventType,
           e.occurred_at AS occurredAt
         FROM access_events e
         INNER JOIN shares s ON s.id = e.share_id
         WHERE s.video_id = ? AND e.occurred_at >= ? AND e.occurred_at <= ?
         ORDER BY e.occurred_at DESC, e.id DESC
         LIMIT ? OFFSET ?`,
      )
      .all(videoId, from, through, limit, offset)
  }

  countVideoEvents(videoId, from, through) {
    return Number(
      this.database
        .prepare(
          `SELECT COUNT(*) AS total
           FROM access_events e
           INNER JOIN shares s ON s.id = e.share_id
           WHERE s.video_id = ? AND e.occurred_at >= ? AND e.occurred_at <= ?`,
        )
        .get(videoId, from, through).total,
    )
  }

  cleanupExpiredDeviceHashes(now = new Date().toISOString()) {
    const result = this.database
      .prepare(
        `UPDATE access_events
         SET device_hash = NULL,
             device_hash_key_version = NULL,
             device_hash_expires_at = NULL
         WHERE device_hash IS NOT NULL AND device_hash_expires_at <= ?`,
      )
      .run(now)
    return Number(result.changes)
  }

  revokeShare(id, revokedAt) {
    const result = this.database
      .prepare(`UPDATE shares SET revoked_at = ? WHERE id = ? AND revoked_at IS NULL`)
      .run(revokedAt, id)
    return Number(result.changes) > 0 ? this.findShare(id) : null
  }

  replaceLegacyShareToken(id, tokenDigest, encryptedToken) {
    this.database.exec('BEGIN IMMEDIATE')
    try {
      const result = this.database
        .prepare(
          `UPDATE shares
           SET token_digest = ?, token_ciphertext = ?, token_nonce = ?,
               token_auth_tag = ?, token_key_version = ?
           WHERE id = ? AND revoked_at IS NULL AND token_ciphertext IS NULL`,
        )
        .run(
          tokenDigest,
          encryptedToken.ciphertext,
          encryptedToken.nonce,
          encryptedToken.authTag,
          encryptedToken.keyVersion,
          id,
        )
      this.database.exec('COMMIT')
      return Number(result.changes) > 0 ? this.findShareForTokenOperation(id) : null
    } catch (error) {
      this.database.exec('ROLLBACK')
      throw error
    }
  }

  recordEvent(shareId, eventType, occurredAt, deviceAnalytics = null) {
    if (!['link_opened', 'playback_started'].includes(eventType)) {
      throw new Error('Unsupported share access event.')
    }
    const fingerprint =
      eventType === 'playback_started' &&
      deviceAnalytics &&
      /^[a-f0-9]{64}$/.test(deviceAnalytics.deviceHash || '') &&
      /^[A-Za-z0-9_-]{1,16}$/.test(deviceAnalytics.deviceHashKeyVersion || '')
        ? deviceAnalytics
        : null
    const result = this.database
      .prepare(
        `INSERT INTO access_events (
           share_id, event_type, occurred_at, device_hash,
           device_hash_key_version, device_hash_expires_at
         ) VALUES (?, ?, ?, ?, ?, ?)`,
      )
      .run(
        shareId,
        eventType,
        occurredAt,
        fingerprint?.deviceHash ?? null,
        fingerprint?.deviceHashKeyVersion ?? null,
        fingerprint?.deviceHashExpiresAt ?? null,
      )
    return {
      id: Number(result.lastInsertRowid),
      shareId,
      eventType,
      occurredAt,
    }
  }

  listEvents(shareId) {
    const statement = this.database.prepare(
      `SELECT
         id,
         share_id AS shareId,
         event_type AS eventType,
         occurred_at AS occurredAt
       FROM access_events
       WHERE share_id = ?
       ORDER BY occurred_at DESC, id DESC`,
    )
    return statement.all(shareId)
  }

  close() {
    if (this.closed) return
    this.closed = true
    this.database.close()
  }
}
