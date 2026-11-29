import { DatabaseSync } from 'node:sqlite'
import fs from 'node:fs'

const SHARE_COLUMNS = `
  id,
  video_id AS videoId,
  created_at AS createdAt,
  revoked_at AS revokedAt
`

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
  }

  createShare({ id, videoId, tokenDigest, createdAt }) {
    this.database
      .prepare(
        `INSERT INTO shares (id, video_id, token_digest, created_at)
         VALUES (?, ?, ?, ?)`,
      )
      .run(id, videoId, tokenDigest, createdAt)
    return this.findShare(id)
  }

  findShare(id) {
    return this.database.prepare(`SELECT ${SHARE_COLUMNS} FROM shares WHERE id = ?`).get(id)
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

  revokeShare(id, revokedAt) {
    const result = this.database
      .prepare(`UPDATE shares SET revoked_at = ? WHERE id = ? AND revoked_at IS NULL`)
      .run(revokedAt, id)
    return Number(result.changes) > 0 ? this.findShare(id) : null
  }

  recordEvent(shareId, eventType, occurredAt) {
    if (!['link_opened', 'playback_started'].includes(eventType)) {
      throw new Error('Unsupported share access event.')
    }
    const result = this.database
      .prepare(
        `INSERT INTO access_events (share_id, event_type, occurred_at)
         VALUES (?, ?, ?)`,
      )
      .run(shareId, eventType, occurredAt)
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
