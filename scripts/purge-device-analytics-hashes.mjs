import { DatabaseSync } from 'node:sqlite'
import fs from 'node:fs'
import path from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const dataDirectoryValue = process.env.APP_DATA_DIR?.trim()
if (!dataDirectoryValue) throw new Error('Missing required setting: APP_DATA_DIR.')

const databasePath = fs.realpathSync(path.resolve(projectRoot, dataDirectoryValue, 'shares.sqlite'))
fs.chmodSync(databasePath, 0o600)
const database = new DatabaseSync(databasePath)
let inTransaction = false
try {
  database.exec('BEGIN IMMEDIATE')
  inTransaction = true
  const result = database
    .prepare(
      `UPDATE access_events
       SET device_hash = NULL,
           device_hash_key_version = NULL,
           device_hash_expires_at = NULL
       WHERE device_hash IS NOT NULL`,
    )
    .run()
  database.exec('COMMIT')
  inTransaction = false
  process.stdout.write(`Purged ${Number(result.changes)} browser hashes.\n`)
} catch {
  if (inTransaction) database.exec('ROLLBACK')
  throw new Error('Browser-hash purge failed; no changes were committed.')
} finally {
  database.close()
}
