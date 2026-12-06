import assert from 'node:assert/strict'
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import { createOwnerSessions, OWNER_SESSION_TTL_MS } from '../../auth.js'
import { loadConfig } from '../../config.js'
import { VideoLibrary } from '../../videos.js'
import {
  createFixture,
  OWNER_PASSWORD,
  PUBLIC_ORIGIN,
  PUBLIC_SHARE_ORIGIN,
  removeFixture,
} from '../support/application.js'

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
    const defaultConfig = loadConfig({ ...fixture.env, SHARE_TOKEN_ENCRYPTION_KEY: '' })
    assert.equal(defaultConfig.shareTokenEncryptionKey, null)
    assert.equal(defaultConfig.deviceAnalyticsEnabled, false)

    const tokenKey = crypto.randomBytes(32).toString('base64url')
    const analyticsKey = crypto.randomBytes(32).toString('base64url')
    const enabledConfig = loadConfig({
      ...fixture.env,
      SHARE_TOKEN_ENCRYPTION_KEY: tokenKey,
      DEVICE_ANALYTICS_HMAC_KEY: analyticsKey,
      DEVICE_ANALYTICS_ENABLED: 'true',
      DEVICE_ANALYTICS_KEY_VERSION: 'v2',
    })
    assert.equal(enabledConfig.shareTokenEncryptionKey.length, 32)
    assert.equal(enabledConfig.deviceAnalyticsHmacKey.length, 32)
    assert.equal(enabledConfig.deviceAnalyticsEnabled, true)
    assert.equal(enabledConfig.deviceAnalyticsKeyVersion, 'v2')
    assert.equal(
      loadConfig({ ...fixture.env, SHARE_TOKEN_ENCRYPTION_KEY: 'invalid' }).shareTokenEncryptionKey,
      null,
    )
    assert.throws(
      () =>
        loadConfig({
          ...fixture.env,
          DEVICE_ANALYTICS_ENABLED: 'true',
          DEVICE_ANALYTICS_HMAC_KEY: 'invalid',
        }),
      /valid DEVICE_ANALYTICS_HMAC_KEY/,
    )
    assert.throws(
      () => loadConfig({ ...fixture.env, DEVICE_ANALYTICS_ENABLED: 'yes' }),
      /DEVICE_ANALYTICS_ENABLED/,
    )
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

    const thumbnailHash = crypto.createHash('md5').update('video.mp4').digest('hex')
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
