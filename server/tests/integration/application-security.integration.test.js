import assert from 'node:assert/strict'
import { Buffer } from 'node:buffer'
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import { ShareRepository } from '../../repository.js'
import { decryptShareToken } from '../../share-tokens.js'
import { createShareWebHandler, createWebHandler } from '../../web-handler.js'
import {
  cookieFrom,
  createFixture,
  OWNER_PASSWORD,
  ownerLogin,
  PUBLIC_ORIGIN,
  PUBLIC_SHARE_ORIGIN,
  removeFixture,
  startApplication,
  withApplication,
} from '../support/application.js'

test('route-area guards run before endpoint matching', async () => {
  await withApplication(async ({ baseUrl }) => {
    for (const pathname of [
      '/api/videos/not-a-video',
      '/api/shares/not-a-share',
      '/api/private/playback/not-a-route',
      '/api/public/playback/not-a-route',
    ]) {
      const response = await fetch(`${baseUrl}${pathname}`)
      assert.equal(response.status, 401, `${pathname} must remain inside its auth boundary`)
    }

    const ownerCookie = await ownerLogin(baseUrl)
    for (const pathname of [
      '/api/videos/not-a-video',
      '/api/shares/not-a-share',
      '/api/private/playback/not-a-route',
    ]) {
      const response = await fetch(`${baseUrl}${pathname}`, {
        headers: { Cookie: ownerCookie },
      })
      assert.equal(
        response.status,
        404,
        `${pathname} should reach endpoint matching when authorized`,
      )
    }

    const rejectedMutation = await fetch(`${baseUrl}/api/private/playback/not-a-route`, {
      method: 'POST',
      headers: { Cookie: ownerCookie, Origin: 'https://attacker.example' },
    })
    assert.equal(rejectedMutation.status, 403)
  })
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
    assert.equal(persistedShare.hasEncryptedToken, 1)
    assert.match(persistedShare.label, /^Link 01 · /)
    const encryptedToken = repository.database
      .prepare(
        `SELECT token_ciphertext AS ciphertext, token_nonce AS nonce,
                token_auth_tag AS authTag, token_key_version AS keyVersion
         FROM shares WHERE id = ?`,
      )
      .get(persistedShare.id)
    assert.equal(
      decryptShareToken(encryptedToken, runtime.config.shareTokenEncryptionKey),
      rawToken,
    )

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

test('copy-enabled share creation fails closed without an encryption key', async () => {
  const fixture = createFixture()
  fixture.env.SHARE_TOKEN_ENCRYPTION_KEY = ''
  let runtime
  try {
    runtime = await startApplication(fixture)
    const ownerCookie = await ownerLogin(runtime.baseUrl)
    const video = runtime.videoLibrary.list()[0]
    const response = await fetch(`${runtime.baseUrl}/api/shares`, {
      method: 'POST',
      headers: {
        Cookie: ownerCookie,
        Origin: PUBLIC_ORIGIN,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ videoId: video.id }),
    })
    assert.equal(response.status, 503)
    assert.equal(runtime.repository.listShares().length, 0)
  } finally {
    if (runtime) await runtime.close()
    removeFixture(fixture)
  }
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
