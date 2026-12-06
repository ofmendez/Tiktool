import assert from 'node:assert/strict'
import { Buffer } from 'node:buffer'
import crypto from 'node:crypto'
import { createServer } from 'node:http'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { createOwnerSessions } from '../../auth.js'
import { createApplication } from '../../app.js'
import { loadConfig } from '../../config.js'
import { HlsCache } from '../../hls-cache.js'
import { ShareRepository } from '../../repository.js'
import { VideoLibrary } from '../../videos.js'

export const PUBLIC_ORIGIN = 'https://videos.example.test'
export const PUBLIC_SHARE_ORIGIN = 'https://watch.example.net'
export const OWNER_PASSWORD = 'a-strong-test-password'

export function createFixture() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'tiktool-share-test-'))
  const videoRoot = path.join(root, 'video library')
  const dataDirectory = path.join(root, 'data')
  const cacheDirectory = path.join(root, 'cache')
  fs.mkdirSync(videoRoot, { recursive: true })
  fs.mkdirSync(dataDirectory, { recursive: true })
  fs.mkdirSync(cacheDirectory, { recursive: true })

  const fakeFfmpegPath = path.join(root, 'ffmpeg-test')
  fs.writeFileSync(
    fakeFfmpegPath,
    `#!/usr/bin/env node
const fs = require('node:fs')
const path = require('node:path')
const args = process.argv.slice(2)
if (args.includes('-version')) {
  process.stdout.write('ffmpeg test binary\\n')
  process.exit(0)
}
if (args.includes('-encoders')) {
  process.stdout.write(' V libx264 test encoder\\n A aac test encoder\\n')
  process.exit(0)
}
const playlist = args.at(-1)
const pattern = args[args.indexOf('-hls_segment_filename') + 1]
const segment = pattern.replace('%05d', '00000')
const source = args[args.indexOf('-i') + 1]
const isSlowPackage = fs.readFileSync(source, 'utf8').includes('slow packaging')
fs.mkdirSync(path.dirname(playlist), { recursive: true })
fs.writeFileSync(segment, Buffer.from('test transport stream'))
const eventPlaylist = '#EXTM3U\\n#EXT-X-VERSION:3\\n#EXT-X-TARGETDURATION:2\\n#EXT-X-PLAYLIST-TYPE:EVENT\\n#EXTINF:2.0,\\nseg-00000.ts\\n'
fs.writeFileSync(playlist, eventPlaylist)
if (isSlowPackage) {
  setTimeout(() => fs.writeFileSync(playlist, eventPlaylist + '#EXT-X-ENDLIST\\n'), 1500)
} else {
  fs.writeFileSync(playlist, eventPlaylist + '#EXT-X-ENDLIST\\n')
}
`,
    { mode: 0o700 },
  )
  fs.chmodSync(fakeFfmpegPath, 0o700)

  return {
    root,
    videoRoot,
    dataDirectory,
    cacheDirectory,
    fakeFfmpegPath,
    env: {
      LOCAL_VIDEO_ROOT: videoRoot,
      APP_OWNER_PASSWORD: OWNER_PASSWORD,
      PUBLIC_APP_URL: PUBLIC_ORIGIN,
      PUBLIC_SHARE_URL: PUBLIC_SHARE_ORIGIN,
      APP_DATA_DIR: dataDirectory,
      HLS_CACHE_DIR: cacheDirectory,
      FFMPEG_PATH: fakeFfmpegPath,
      SHARE_TOKEN_ENCRYPTION_KEY: crypto.randomBytes(32).toString('base64url'),
      API_PORT: '3001',
      HLS_CACHE_MAX_BYTES: String(8 * 1024 * 1024),
      HLS_MAX_JOBS: '2',
      HLS_MAX_QUEUED_JOBS: '4',
    },
  }
}

export function removeFixture(fixture) {
  fs.rmSync(fixture.root, { recursive: true, force: true })
}

export async function startApplication(fixture) {
  const videoPath = path.join(fixture.videoRoot, 'private-season', 'secret-filename.mp4')
  fs.mkdirSync(path.dirname(videoPath), { recursive: true })
  fs.writeFileSync(videoPath, Buffer.from('test source video'))

  const config = loadConfig(fixture.env)
  const repository = new ShareRepository(config.databasePath)
  const videoLibrary = new VideoLibrary(config.videoRoot)
  const playbackMetrics = []
  const hlsCache = new HlsCache({
    directory: config.hlsCacheDirectory,
    ffmpegPath: config.ffmpegPath,
    maxBytes: config.hlsMaxBytes,
    maxJobs: config.hlsMaxJobs,
    maxQueuedJobs: config.hlsMaxQueuedJobs,
    onMetric: (metric) => playbackMetrics.push(metric),
  })
  const server = createServer(createApplication({ config, repository, videoLibrary, hlsCache }))
  await new Promise((resolve, reject) => {
    server.once('error', reject)
    server.listen(0, '127.0.0.1', resolve)
  })
  const address = server.address()

  return {
    config,
    repository,
    videoLibrary,
    hlsCache,
    playbackMetrics,
    videoPath,
    baseUrl: `http://127.0.0.1:${address.port}`,
    async close() {
      hlsCache.close()
      await new Promise((resolve) => server.close(resolve))
      repository.close()
    },
  }
}

export async function withApplication(callback) {
  const fixture = createFixture()
  let application
  try {
    application = await startApplication(fixture)
    await callback({ ...fixture, ...application })
  } finally {
    if (application) await application.close()
    removeFixture(fixture)
  }
}

export function cookieFrom(response) {
  const cookie = response.headers.get('set-cookie')
  assert.ok(cookie, 'expected a Set-Cookie response')
  return cookie.split(';', 1)[0]
}

export async function ownerLogin(baseUrl) {
  const response = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: {
      Origin: PUBLIC_ORIGIN,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ password: OWNER_PASSWORD }),
  })
  assert.equal(response.status, 200)
  return cookieFrom(response)
}
