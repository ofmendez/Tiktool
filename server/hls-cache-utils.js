import fs from 'node:fs'
import path from 'node:path'

export const HLS_PLAYLIST_FILENAME = 'index.m3u8'
export const HLS_SEGMENT_FILENAME_PATTERN = 'seg-%05d.ts'
export const HLS_SEGMENT_NAME = /^seg-\d{5,}\.ts$/

export function isWithin(parent, candidate) {
  const relative = path.relative(parent, candidate)
  return (
    relative === '' ||
    (!relative.startsWith(`..${path.sep}`) && relative !== '..' && !path.isAbsolute(relative))
  )
}

export function directorySize(directory) {
  let total = 0
  let entries
  try {
    entries = fs.readdirSync(directory, { withFileTypes: true })
  } catch {
    return total
  }

  for (const entry of entries) {
    const current = path.join(directory, entry.name)
    try {
      if (entry.isDirectory()) total += directorySize(current)
      else if (entry.isFile()) total += fs.statSync(current).size
    } catch {
      // Ignore files removed while measuring cache usage.
    }
  }
  return total
}
