import { DatabaseSync } from 'node:sqlite'
import { Buffer } from 'node:buffer'
import fs from 'node:fs'
import path from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'
import { decryptShareToken, encryptShareToken } from '../server/share-tokens.js'

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

function required(name) {
  const value = process.env[name]?.trim()
  if (!value) throw new Error(`Missing required setting: ${name}.`)
  return value
}

function decodeKey(name) {
  const value = required(name)
  if (!/^[A-Za-z0-9_-]{43}$/.test(value)) {
    throw new Error(`${name} must encode exactly 32 bytes as base64url.`)
  }
  const key = Buffer.from(value, 'base64url')
  if (key.length !== 32 || key.toString('base64url') !== value) {
    throw new Error(`${name} must encode exactly 32 bytes as base64url.`)
  }
  return key
}

const dataDirectory = path.resolve(projectRoot, required('APP_DATA_DIR'))
const databasePath = fs.realpathSync(path.join(dataDirectory, 'shares.sqlite'))
const oldKey = decodeKey('SHARE_TOKEN_ENCRYPTION_KEY_OLD')
const newKey = decodeKey('SHARE_TOKEN_ENCRYPTION_KEY_NEW')
if (oldKey.equals(newKey)) throw new Error('The new share-token key must differ from the old key.')

fs.chmodSync(databasePath, 0o600)
const database = new DatabaseSync(databasePath)
let inTransaction = false
try {
  database.exec('BEGIN IMMEDIATE')
  inTransaction = true
  const rows = database
    .prepare(
      `SELECT
         id,
         token_ciphertext AS ciphertext,
         token_nonce AS nonce,
         token_auth_tag AS authTag,
         token_key_version AS keyVersion
       FROM shares
       WHERE token_ciphertext IS NOT NULL`,
    )
    .all()
  const update = database.prepare(
    `UPDATE shares
     SET token_ciphertext = ?, token_nonce = ?, token_auth_tag = ?, token_key_version = ?
     WHERE id = ?`,
  )

  for (const row of rows) {
    const token = decryptShareToken(row, oldKey)
    const encrypted = encryptShareToken(token, newKey)
    update.run(
      encrypted.ciphertext,
      encrypted.nonce,
      encrypted.authTag,
      encrypted.keyVersion,
      row.id,
    )
  }
  database.exec('COMMIT')
  inTransaction = false
  process.stdout.write(`Re-encrypted ${rows.length} share links.\n`)
} catch {
  if (inTransaction) database.exec('ROLLBACK')
  throw new Error('Token-key rotation failed; no changes were committed.')
} finally {
  database.close()
}
