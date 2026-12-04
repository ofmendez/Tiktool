import assert from 'node:assert/strict'
import { Buffer } from 'node:buffer'
import crypto from 'node:crypto'
import { createServer } from 'node:http'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { buildVideoRelativePath, getFolderContent } from '../src/utils/folderHelper.js'
import { createOwnerSessions, OWNER_SESSION_TTL_MS } from './auth.js'
import { createApplication } from './app.js'
import { loadConfig } from './config.js'
import { HlsCache } from './hls-cache.js'
import { ShareRepository } from './repository.js'
import { VideoLibrary } from './videos.js'
import { createShareWebHandler, createWebHandler } from './web-handler.js'

const PUBLIC_ORIGIN = 'https://videos.example.test'
const PUBLIC_SHARE_ORIGIN = 'https://watch.example.net'
const OWNER_PASSWORD = 'a-strong-test-password'

function createFixture() {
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
      API_PORT: '3001',
      HLS_CACHE_MAX_BYTES: String(8 * 1024 * 1024),
      HLS_MAX_JOBS: '2',
    },
  }
}

function removeFixture(fixture) {
  fs.rmSync(fixture.root, { recursive: true, force: true })
}

async function startApplication(fixture) {
  const videoPath = path.join(fixture.videoRoot, 'private-season', 'secret-filename.mp4')
  fs.mkdirSync(path.dirname(videoPath), { recursive: true })
  fs.writeFileSync(videoPath, Buffer.from('test source video'))

  const config = loadConfig(fixture.env)
  const repository = new ShareRepository(config.databasePath)
  const videoLibrary = new VideoLibrary(config.videoRoot)
  const hlsCache = new HlsCache({
    directory: config.hlsCacheDirectory,
    ffmpegPath: config.ffmpegPath,
    maxBytes: config.hlsMaxBytes,
    maxJobs: config.hlsMaxJobs,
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
    videoPath,
    baseUrl: `http://127.0.0.1:${address.port}`,
    async close() {
      hlsCache.close()
      await new Promise((resolve) => server.close(resolve))
      repository.close()
    },
  }
}

async function withApplication(callback) {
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

function cookieFrom(response) {
  const cookie = response.headers.get('set-cookie')
  assert.ok(cookie, 'expected a Set-Cookie response')
  return cookie.split(';', 1)[0]
}

async function ownerLogin(baseUrl) {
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

test('server configuration fails closed and keeps private paths outside served roots', () => {
  const fixture = createFixture()
  try {
    assert.throws(
      () => loadConfig({ ...fixture.env, APP_OWNER_PASSWORD: '' }),
      /APP_OWNER_PASSWORD/,
    )
    assert.throws(
      () => loadConfig({ ...fixture.env, PUBLIC_APP_URL: 'http://videos.example.test' }),
      /HTTPS origin/,
    )
    assert.throws(
      () => loadConfig({ ...fixture.env, PUBLIC_SHARE_URL: 'http://watch.example.net' }),
      /HTTPS origin/,
    )
    assert.throws(
      () => loadConfig({ ...fixture.env, PUBLIC_SHARE_URL: 'https://watch.example.test' }),
      /distinct registrable domains/,
    )
    assert.throws(
      () => loadConfig({ ...fixture.env, PUBLIC_SHARE_URL: 'https://watch.example.net/path' }),
      /HTTPS origin/,
    )
    assert.throws(
      () =>
        loadConfig({
          ...fixture.env,
          APP_DATA_DIR: path.join(fixture.videoRoot, 'private-data'),
        }),
      /outside LOCAL_VIDEO_ROOT/,
    )
    assert.equal(loadConfig(fixture.env).publicOrigin, PUBLIC_ORIGIN)
    assert.equal(loadConfig(fixture.env).publicShareOrigin, PUBLIC_SHARE_ORIGIN)
  } finally {
    removeFixture(fixture)
  }
})

test('owner sessions use a fixed two-hour Secure HttpOnly cookie and expire absolutely', () => {
  let now = 1000
  const sessions = createOwnerSessions(OWNER_PASSWORD, () => now)

  assert.equal(sessions.login('wrong-password'), null)
  const session = sessions.login(OWNER_PASSWORD)
  assert.equal(session.expiresAt, now + OWNER_SESSION_TTL_MS)
  assert.match(session.setCookie, /HttpOnly/)
  assert.match(session.setCookie, /Secure/)
  assert.match(session.setCookie, /SameSite=Strict/)
  assert.match(session.setCookie, /Max-Age=7200/)

  const request = { headers: { cookie: session.setCookie.split(';', 1)[0] } }
  assert.equal(sessions.isAuthenticated(request), true)
  now += OWNER_SESSION_TTL_MS
  assert.equal(sessions.isAuthenticated(request), false)
})

test('video references are internal IDs and cannot resolve filesystem paths or symlinks', () => {
  const fixture = createFixture()
  try {
    const insidePath = path.join(fixture.videoRoot, 'private-season', 'secret-filename.mp4')
    fs.mkdirSync(path.dirname(insidePath), { recursive: true })
    fs.writeFileSync(insidePath, 'video')
    const outsidePath = path.join(fixture.root, 'outside.mp4')
    fs.writeFileSync(outsidePath, 'outside')
    try {
      fs.symlinkSync(outsidePath, path.join(fixture.videoRoot, 'escape.mp4'))
    } catch {
      // Symlink creation can be restricted on some platforms.
    }

    const library = new VideoLibrary(fixture.videoRoot)
    const videos = library.list()
    assert.equal(videos.length, 1)
    assert.match(videos[0].id, /^[a-f0-9]{64}$/)
    assert.equal(library.resolveVideoRef(insidePath), null)
    assert.equal(library.resolveVideoRef('../outside.mp4'), null)
    assert.equal(library.resolveVideoRef(videos[0].id).filePath, fs.realpathSync(insidePath))
    assert.equal(
      videos.some((video) => video.name === 'escape.mp4'),
      false,
    )
  } finally {
    removeFixture(fixture)
  }
})

test('thumbnail lookups reuse the video index instead of rescanning the library', () => {
  const fixture = createFixture()
  try {
    const videoPath = path.join(fixture.videoRoot, 'video.mp4')
    fs.writeFileSync(videoPath, 'video')

    const relativePath = 'video.mp4'
    const thumbnailHash = crypto.createHash('md5').update(relativePath).digest('hex')
    const thumbnailPath = path.join(fixture.videoRoot, '.thumbnails', `${thumbnailHash}.jpg`)
    fs.mkdirSync(path.dirname(thumbnailPath), { recursive: true })
    fs.writeFileSync(thumbnailPath, 'thumbnail')

    const library = new VideoLibrary(fixture.videoRoot)
    const [video] = library.list()
    library.list = () => {
      throw new Error('Thumbnail lookup should not rescan the library.')
    }

    assert.equal(library.resolveThumbnailByRef(video.id), fs.realpathSync(thumbnailPath))
    assert.equal(library.resolveThumbnailByRef('0'.repeat(64)), null)
  } finally {
    removeFixture(fixture)
  }
})

test('owner API, opaque shares, anonymous HLS, event history, and revocation', async () => {
  await withApplication(async (runtime) => {
    const { baseUrl, repository, videoLibrary, videoPath, dataDirectory } = runtime
    const video = videoLibrary.list()[0]

    for (const url of [
      '/api/videos',
      `/api/videos/${video.id}/thumbnail`,
      '/api/shares',
      `/api/private/playback/manifest.m3u8?video=${video.id}`,
      `/api/private/playback/stream/${video.id}`,
    ]) {
      const response = await fetch(`${baseUrl}${url}`)
      assert.equal(response.status, 401, `expected owner authorization for ${url}`)
    }

    const directFileResponse = await fetch(`${baseUrl}/@fs${videoPath}`)
    assert.equal(directFileResponse.status, 404)
    assert.equal((await directFileResponse.text()).includes('test source video'), false)

    const badOrigin = await fetch(`${baseUrl}/api/shares`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ videoId: video.id }),
    })
    assert.equal(badOrigin.status, 401)

    const rejectedLogin = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { Origin: PUBLIC_ORIGIN, 'Content-Type': 'application/json' },
      body: JSON.stringify({ password: 'incorrect' }),
    })
    assert.equal(rejectedLogin.status, 401)
    assert.equal(rejectedLogin.headers.get('set-cookie'), null)

    const ownerCookie = await ownerLogin(baseUrl)
    const ownerVideoResponse = await fetch(`${baseUrl}/api/videos`, {
      headers: { Cookie: ownerCookie },
    })
    assert.equal(ownerVideoResponse.status, 200)
    const inventory = await ownerVideoResponse.json()
    assert.equal(inventory.length, 1)
    assert.equal(inventory[0].relativePath, undefined)
    assert.equal(inventory[0].folderPath, 'private-season')
    assert.equal(inventory[0].directPlaybackUrl, `/api/private/playback/stream/${video.id}`)
    assert.equal(JSON.stringify(inventory).includes(runtime.videoRoot), false)

    const directStreamUrl = `${baseUrl}${inventory[0].directPlaybackUrl}`
    const firstBytes = await fetch(directStreamUrl, {
      headers: { Cookie: ownerCookie, Range: 'bytes=0-4' },
    })
    assert.equal(firstBytes.status, 206)
    assert.equal(firstBytes.headers.get('accept-ranges'), 'bytes')
    assert.equal(firstBytes.headers.get('content-range'), 'bytes 0-4/17')
    assert.equal(firstBytes.headers.get('content-type'), 'video/mp4')
    assert.equal(await firstBytes.text(), 'test ')

    const suffixBytes = await fetch(directStreamUrl, {
      headers: { Cookie: ownerCookie, Range: 'bytes=-5' },
    })
    assert.equal(suffixBytes.status, 206)
    assert.equal(await suffixBytes.text(), 'video')

    const invalidRange = await fetch(directStreamUrl, {
      headers: { Cookie: ownerCookie, Range: 'bytes=99-100' },
    })
    assert.equal(invalidRange.status, 416)
    assert.equal(invalidRange.headers.get('content-range'), 'bytes */17')

    const headRange = await fetch(directStreamUrl, {
      method: 'HEAD',
      headers: { Cookie: ownerCookie, Range: 'bytes=0-0' },
    })
    assert.equal(headRange.status, 206)
    assert.equal(headRange.headers.get('content-length'), '1')
    assert.equal(await headRange.text(), '')

    const thumbnailHash = crypto
      .createHash('md5')
      .update('private-season/secret-filename.mp4')
      .digest('hex')
    const thumbnailPath = path.join(runtime.videoRoot, '.thumbnails', `${thumbnailHash}.jpg`)
    fs.mkdirSync(path.dirname(thumbnailPath), { recursive: true })
    fs.writeFileSync(thumbnailPath, 'thumbnail')
    const thumbnailResponse = await fetch(`${baseUrl}${inventory[0].thumbnailUrl}`, {
      headers: { Cookie: ownerCookie },
    })
    assert.equal(thumbnailResponse.status, 200)
    assert.equal(await thumbnailResponse.text(), 'thumbnail')

    const libraryVideos = inventory.map((file) => ({
      name: file.name,
      relativePath: buildVideoRelativePath(file.folderPath, file.name),
    }))
    assert.deepEqual(getFolderContent(libraryVideos).folders, ['private-season'])
    assert.deepEqual(
      getFolderContent(libraryVideos, 'private-season').files.map((file) => file.name),
      ['secret-filename.mp4'],
    )

    const rejectedCsrf = await fetch(`${baseUrl}/api/shares`, {
      method: 'POST',
      headers: {
        Cookie: ownerCookie,
        Origin: 'https://attacker.example',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ videoId: video.id }),
    })
    assert.equal(rejectedCsrf.status, 403)

    const rejectedShareOriginOwnerMutation = await fetch(`${baseUrl}/api/shares`, {
      method: 'POST',
      headers: {
        Cookie: ownerCookie,
        Origin: PUBLIC_SHARE_ORIGIN,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ videoId: video.id }),
    })
    assert.equal(rejectedShareOriginOwnerMutation.status, 403)

    const createResponse = await fetch(`${baseUrl}/api/shares`, {
      method: 'POST',
      headers: {
        Cookie: ownerCookie,
        Origin: PUBLIC_ORIGIN,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ videoId: video.id }),
    })
    assert.equal(createResponse.status, 201)
    const created = await createResponse.json()
    const publicUrl = new URL(created.url)
    assert.equal(publicUrl.origin, PUBLIC_SHARE_ORIGIN)
    assert.equal(publicUrl.pathname.startsWith('/s/'), true)
    const rawToken = publicUrl.pathname.slice('/s/'.length)
    assert.equal(Buffer.from(rawToken, 'base64url').length, 32)
    assert.equal(created.url.includes(video.name), false)
    assert.equal(created.url.includes(runtime.videoRoot), false)

    const digest = crypto.createHash('sha256').update(rawToken).digest('hex')
    const persistedShare = repository.findByTokenDigest(digest)
    assert.ok(persistedShare)
    assert.equal(persistedShare.tokenDigest, undefined)

    const ownerShareList = await fetch(`${baseUrl}/api/shares`, {
      headers: { Cookie: ownerCookie },
    })
    const shareListBody = await ownerShareList.text()
    assert.equal(shareListBody.includes(rawToken), false)
    assert.equal(shareListBody.includes(digest), false)

    const logs = []
    const originalLog = console.log
    const originalError = console.error
    console.log = (...args) => logs.push(args.join(' '))
    console.error = (...args) => logs.push(args.join(' '))
    let redemption
    try {
      redemption = await fetch(`${baseUrl}/s/${rawToken}`, { redirect: 'manual' })
    } finally {
      console.log = originalLog
      console.error = originalError
    }
    assert.equal(redemption.status, 303)
    assert.equal(redemption.headers.get('location'), '/watch')
    assert.equal(redemption.headers.get('referrer-policy'), 'no-referrer')
    assert.equal(redemption.headers.get('x-robots-tag'), 'noindex')
    assert.equal(redemption.headers.get('location').includes(rawToken), false)
    assert.equal(logs.join(' ').includes(rawToken), false)
    const playbackCookie = cookieFrom(redemption)

    const publicSession = await fetch(`${baseUrl}/api/public/playback/session`, {
      headers: { Cookie: playbackCookie },
    })
    assert.equal(publicSession.status, 200)
    fs.unlinkSync(videoPath)
    const unavailableSession = await fetch(`${baseUrl}/api/public/playback/session`, {
      headers: { Cookie: playbackCookie },
    })
    assert.equal(unavailableSession.status, 503)
    assert.equal((await unavailableSession.json()).state, 'offline')
    fs.writeFileSync(videoPath, Buffer.from('test source video'))

    const manifestResponse = await fetch(`${baseUrl}/api/public/playback/manifest.m3u8`, {
      headers: { Cookie: playbackCookie },
    })
    assert.equal(manifestResponse.status, 200)
    const manifest = await manifestResponse.text()
    assert.match(manifest, /\/api\/public\/playback\/segments\/[a-f0-9]{48}\/seg-00000\.ts/)
    assert.equal(manifest.includes(video.name), false)
    assert.equal(manifest.includes('private-season'), false)
    assert.equal(manifest.includes(runtime.videoRoot), false)
    assert.equal(manifest.includes(rawToken), false)
    const segmentUrl = manifest
      .split('\n')
      .find((line) => line.startsWith('/api/public/playback/segments/'))
    const segmentResponse = await fetch(`${baseUrl}${segmentUrl}`, {
      headers: { Cookie: playbackCookie },
    })
    assert.equal(segmentResponse.status, 200)
    assert.equal(await segmentResponse.text(), 'test transport stream')
    assert.equal(repository.listEvents(persistedShare.id).length, 1)
    assert.equal(repository.listEvents(persistedShare.id)[0].eventType, 'link_opened')

    const startResponse = await fetch(`${baseUrl}/api/public/playback/start`, {
      method: 'POST',
      headers: {
        Cookie: playbackCookie,
        Origin: PUBLIC_ORIGIN,
        'Content-Type': 'application/json',
      },
      body: '{}',
    })
    assert.equal(startResponse.status, 200)
    const shareOriginStartResponse = await fetch(`${baseUrl}/api/public/playback/start`, {
      method: 'POST',
      headers: {
        Cookie: playbackCookie,
        Origin: PUBLIC_SHARE_ORIGIN,
        'Content-Type': 'application/json',
      },
      body: '{}',
    })
    assert.equal(shareOriginStartResponse.status, 200)
    assert.deepEqual(
      repository.listEvents(persistedShare.id).map((event) => event.eventType),
      ['playback_started', 'playback_started', 'link_opened'],
    )

    const revokeResponse = await fetch(`${baseUrl}/api/shares/${persistedShare.id}`, {
      method: 'DELETE',
      headers: { Cookie: ownerCookie, Origin: PUBLIC_ORIGIN },
    })
    assert.equal(revokeResponse.status, 200)

    const revokedManifest = await fetch(`${baseUrl}/api/public/playback/manifest.m3u8`, {
      headers: { Cookie: playbackCookie },
    })
    assert.equal(revokedManifest.status, 410)
    const revokedSegment = await fetch(`${baseUrl}${segmentUrl}`, {
      headers: { Cookie: playbackCookie },
    })
    assert.equal(revokedSegment.status, 410)

    const oldLink = await fetch(`${baseUrl}/s/${rawToken}`, { redirect: 'manual' })
    assert.equal(oldLink.headers.get('location'), '/watch?state=revoked')

    repository.close()
    const restartedRepository = new ShareRepository(path.join(dataDirectory, 'shares.sqlite'))
    try {
      assert.ok(restartedRepository.findShare(persistedShare.id)?.revokedAt)
    } finally {
      restartedRepository.close()
    }

    const storedFiles = fs.readdirSync(dataDirectory).map((name) => {
      return fs.readFileSync(path.join(dataDirectory, name))
    })
    assert.equal(
      storedFiles.some((contents) => contents.includes(rawToken)),
      false,
    )
  })
})

test('private HLS playback returns its first segment before packaging finishes', async () => {
  await withApplication(async (runtime) => {
    const { baseUrl, videoLibrary, videoPath } = runtime
    const video = videoLibrary.list()[0]
    fs.writeFileSync(videoPath, Buffer.from('slow packaging source'))
    const ownerCookie = await ownerLogin(baseUrl)

    const startedAt = Date.now()
    const firstManifestResponse = await fetch(
      `${baseUrl}/api/private/playback/manifest.m3u8?video=${video.id}`,
      { headers: { Cookie: ownerCookie } },
    )
    const firstManifest = await firstManifestResponse.text()

    assert.equal(firstManifestResponse.status, 200)
    assert.ok(Date.now() - startedAt < 1000, 'manifest should not wait for the full package')
    assert.match(firstManifest, /#EXT-X-PLAYLIST-TYPE:EVENT/)
    assert.doesNotMatch(firstManifest, /#EXT-X-ENDLIST/)

    const segmentUrl = firstManifest
      .split('\n')
      .find((line) => line.startsWith('/api/private/playback/segments/'))
    assert.ok(segmentUrl)
    const segmentResponse = await fetch(`${baseUrl}${segmentUrl}`, {
      headers: { Cookie: ownerCookie },
    })
    assert.equal(segmentResponse.status, 200)
    assert.equal(await segmentResponse.text(), 'test transport stream')

    await new Promise((resolve) => setTimeout(resolve, 1600))
    const completedManifestResponse = await fetch(
      `${baseUrl}/api/private/playback/manifest.m3u8?video=${video.id}`,
      { headers: { Cookie: ownerCookie } },
    )
    const completedManifest = await completedManifestResponse.text()
    assert.equal(completedManifestResponse.status, 200)
    assert.match(completedManifest, /#EXT-X-ENDLIST/)
    assert.match(completedManifest, /\/api\/private\/playback\/segments\/[a-f0-9]{48}\//)
  })
})

test('library and share listeners preserve new and legacy share playback flows', async () => {
  await withApplication(async (runtime) => {
    const { baseUrl, root, repository, videoLibrary } = runtime
    fs.mkdirSync(path.join(root, '.vite'), { recursive: true })
    fs.writeFileSync(
      path.join(root, '.vite', 'manifest.json'),
      JSON.stringify({
        'share.html': { isEntry: true, src: 'share.html', file: 'assets/share.js' },
      }),
    )
    const libraryWeb = createWebHandler({ distDirectory: root, apiTarget: baseUrl })
    const shareWeb = createShareWebHandler({ distDirectory: root, apiTarget: baseUrl })
    const requestThrough = (handler, origin, pathname, init) =>
      handler(new Request(`${origin}${pathname}`, init))

    const login = await requestThrough(libraryWeb, PUBLIC_ORIGIN, '/api/auth/login', {
      method: 'POST',
      headers: { Origin: PUBLIC_ORIGIN, 'Content-Type': 'application/json' },
      body: JSON.stringify({ password: OWNER_PASSWORD }),
    })
    assert.equal(login.status, 200)
    const ownerCookie = cookieFrom(login)

    const video = videoLibrary.list()[0]
    const ownerRange = await requestThrough(
      libraryWeb,
      PUBLIC_ORIGIN,
      `/api/private/playback/stream/${video.id}`,
      {
        headers: { Cookie: ownerCookie, Range: 'bytes=0-4' },
      },
    )
    assert.equal(ownerRange.status, 206)
    assert.equal(await ownerRange.text(), 'test ')

    const blockedPrivateStream = await requestThrough(
      shareWeb,
      PUBLIC_SHARE_ORIGIN,
      `/api/private/playback/stream/${video.id}`,
      {
        headers: { Cookie: ownerCookie, Range: 'bytes=0-4' },
      },
    )
    assert.equal(blockedPrivateStream.status, 404)

    const createShare = async () =>
      requestThrough(libraryWeb, PUBLIC_ORIGIN, '/api/shares', {
        method: 'POST',
        headers: {
          Cookie: ownerCookie,
          Origin: PUBLIC_ORIGIN,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ videoId: video.id }),
      })
    const createdResponse = await createShare()
    assert.equal(createdResponse.status, 201)
    const created = await createdResponse.json()
    const shareUrl = new URL(created.url)
    assert.equal(shareUrl.origin, PUBLIC_SHARE_ORIGIN)
    const token = shareUrl.pathname.slice('/s/'.length)

    const blockedOwnerMutation = await requestThrough(
      shareWeb,
      PUBLIC_SHARE_ORIGIN,
      '/api/shares',
      {
        method: 'POST',
        headers: {
          Cookie: ownerCookie,
          Origin: PUBLIC_SHARE_ORIGIN,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ videoId: video.id }),
      },
    )
    assert.equal(blockedOwnerMutation.status, 404)
    const blockedLogin = await requestThrough(shareWeb, PUBLIC_SHARE_ORIGIN, '/api/auth/login', {
      method: 'POST',
      headers: {
        Origin: PUBLIC_SHARE_ORIGIN,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ password: OWNER_PASSWORD }),
    })
    assert.equal(blockedLogin.status, 404)
    assert.equal(repository.listShares().length, 1)

    const shareRedemption = await requestThrough(shareWeb, PUBLIC_SHARE_ORIGIN, `/s/${token}`)
    assert.equal(shareRedemption.status, 303)
    assert.equal(shareRedemption.headers.get('location'), '/watch')
    const sharePlaybackCookie = cookieFrom(shareRedemption)
    const shareSession = await requestThrough(
      shareWeb,
      PUBLIC_SHARE_ORIGIN,
      '/api/public/playback/session',
      { headers: { Cookie: sharePlaybackCookie } },
    )
    assert.equal(shareSession.status, 200)
    const shareManifest = await requestThrough(
      shareWeb,
      PUBLIC_SHARE_ORIGIN,
      '/api/public/playback/manifest.m3u8',
      { headers: { Cookie: sharePlaybackCookie } },
    )
    assert.equal(shareManifest.status, 200)
    const manifest = await shareManifest.text()
    const segmentPath = manifest
      .split('\n')
      .find((line) => line.startsWith('/api/public/playback/segments/'))
    assert.ok(segmentPath)
    const shareSegment = await requestThrough(shareWeb, PUBLIC_SHARE_ORIGIN, segmentPath, {
      headers: { Cookie: sharePlaybackCookie },
    })
    assert.equal(shareSegment.status, 200)
    assert.equal(await shareSegment.text(), 'test transport stream')
    const sharePlaybackStart = await requestThrough(
      shareWeb,
      PUBLIC_SHARE_ORIGIN,
      '/api/public/playback/start',
      {
        method: 'POST',
        headers: {
          Cookie: sharePlaybackCookie,
          Origin: PUBLIC_SHARE_ORIGIN,
          'Content-Type': 'application/json',
        },
        body: '{}',
      },
    )
    assert.equal(sharePlaybackStart.status, 200)

    const legacyRedemption = await requestThrough(libraryWeb, PUBLIC_ORIGIN, shareUrl.pathname)
    assert.equal(legacyRedemption.status, 303)
    assert.equal(legacyRedemption.headers.get('location'), '/watch')
    const legacyPlaybackCookie = cookieFrom(legacyRedemption)
    const legacySession = await requestThrough(
      libraryWeb,
      PUBLIC_ORIGIN,
      '/api/public/playback/session',
      { headers: { Cookie: legacyPlaybackCookie } },
    )
    assert.equal(legacySession.status, 200)
    const legacyPlaybackStart = await requestThrough(
      libraryWeb,
      PUBLIC_ORIGIN,
      '/api/public/playback/start',
      {
        method: 'POST',
        headers: {
          Cookie: legacyPlaybackCookie,
          Origin: PUBLIC_ORIGIN,
          'Content-Type': 'application/json',
        },
        body: '{}',
      },
    )
    assert.equal(legacyPlaybackStart.status, 200)

    const ownerMutation = await requestThrough(libraryWeb, PUBLIC_ORIGIN, '/api/shares', {
      method: 'POST',
      headers: {
        Cookie: ownerCookie,
        Origin: PUBLIC_ORIGIN,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ videoId: video.id }),
    })
    assert.equal(ownerMutation.status, 201)
    const share = repository.findByTokenDigest(
      crypto.createHash('sha256').update(token).digest('hex'),
    )
    const eventTypes = repository.listEvents(share.id).map((event) => event.eventType)
    assert.equal(eventTypes.filter((eventType) => eventType === 'playback_started').length, 2)
    assert.equal(eventTypes.filter((eventType) => eventType === 'link_opened').length, 2)
  })
})
