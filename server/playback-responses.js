import { Buffer } from 'node:buffer'
import fs from 'node:fs'
import path from 'node:path'
import { sendJson } from './http.js'

export function sendPrivateFile(response, filePath) {
  const contentType = {
    '.webp': 'image/webp',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.png': 'image/png',
  }[path.extname(filePath).toLowerCase()]

  if (!contentType) {
    sendJson(response, 404, { error: 'Not found.' })
    return
  }

  response.writeHead(200, {
    'Cache-Control': 'private, no-store',
    'Content-Length': fs.statSync(filePath).size,
    'Content-Type': contentType,
    'X-Content-Type-Options': 'nosniff',
  })
  const stream = fs.createReadStream(filePath)
  stream.on('error', () => response.destroy())
  stream.pipe(response)
}

export function sendMediaFile(response, filePath) {
  if (!filePath) {
    sendJson(response, 404, { error: 'Media segment not found.' })
    return
  }
  const stats = fs.statSync(filePath)
  response.writeHead(200, {
    'Cache-Control': 'private, no-store',
    'Content-Length': stats.size,
    'Content-Type': 'video/mp2t',
    'X-Content-Type-Options': 'nosniff',
  })
  const stream = fs.createReadStream(filePath)
  stream.on('error', () => response.destroy())
  stream.pipe(response)
}

function parseByteRange(rangeHeader, size) {
  if (!rangeHeader) return null
  const match = /^bytes=(\d*)-(\d*)$/.exec(rangeHeader.trim())
  if (!match || (!match[1] && !match[2]) || size === 0) return false

  let start
  let end
  if (!match[1]) {
    const suffixLength = Number(match[2])
    if (!Number.isSafeInteger(suffixLength) || suffixLength <= 0) return false
    start = Math.max(0, size - suffixLength)
    end = size - 1
  } else {
    start = Number(match[1])
    end = match[2] ? Number(match[2]) : size - 1
    if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end)) return false
    if (start >= size || start > end) return false
    end = Math.min(end, size - 1)
  }

  return { start, end }
}

export function sendVideoFile(request, response, filePath) {
  const contentType = {
    '.mp4': 'video/mp4',
    '.webm': 'video/webm',
  }[path.extname(filePath).toLowerCase()]

  if (!contentType) {
    sendJson(response, 404, { error: 'Video stream not found.' })
    return
  }

  const stats = fs.statSync(filePath)
  const range = parseByteRange(request.headers.range, stats.size)
  if (range === false) {
    response.writeHead(416, {
      'Accept-Ranges': 'bytes',
      'Cache-Control': 'private, no-store',
      'Content-Range': `bytes */${stats.size}`,
      'Content-Type': contentType,
      'X-Content-Type-Options': 'nosniff',
    })
    response.end()
    return
  }

  const statusCode = range ? 206 : 200
  const start = range?.start ?? 0
  const end = range?.end ?? Math.max(0, stats.size - 1)
  response.writeHead(statusCode, {
    'Accept-Ranges': 'bytes',
    'Cache-Control': 'private, no-store',
    'Content-Length': range ? end - start + 1 : stats.size,
    'Content-Type': contentType,
    ...(range ? { 'Content-Range': `bytes ${start}-${end}/${stats.size}` } : {}),
    'X-Content-Type-Options': 'nosniff',
  })

  if (request.method === 'HEAD' || stats.size === 0) {
    response.end()
    return
  }

  const stream = fs.createReadStream(filePath, range ? { start, end } : undefined)
  stream.on('error', () => response.destroy())
  response.on('close', () => {
    if (!response.writableEnded) stream.destroy()
  })
  stream.pipe(response)
}

export async function sendManifest(response, hlsCache, video, visibility) {
  const job = await hlsCache.ensure(video)
  const playlistPath = hlsCache.getPlaylistPath(job.id)
  if (!playlistPath) throw new Error('Manifest unavailable.')

  const playlist = await fs.promises.readFile(playlistPath, 'utf8')
  const prefix =
    visibility === 'public'
      ? `/api/public/playback/segments/${job.id}/`
      : `/api/private/playback/segments/${job.id}/`
  const lines = playlist.split(/\r?\n/).map((line) => {
    if (line.startsWith('#') || !line.trim()) return line
    if (!/^seg-\d{5,}\.ts$/.test(line)) throw new Error('Unexpected HLS segment.')
    return `${prefix}${line}`
  })
  const output = `${lines.join('\n')}\n`

  response.writeHead(200, {
    'Cache-Control': 'private, no-store',
    'Content-Length': Buffer.byteLength(output),
    'Content-Type': 'application/vnd.apple.mpegurl; charset=utf-8',
    'X-Content-Type-Options': 'nosniff',
  })
  response.end(output)
  return job
}

export function sendPlaybackFailure(response, state = 'playback_error') {
  sendJson(
    response,
    503,
    {
      error: 'Playback is temporarily unavailable. Try again later.',
      state,
    },
    state === 'capacity' ? { 'Retry-After': '2' } : {},
  )
}
