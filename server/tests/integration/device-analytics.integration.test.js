import assert from 'node:assert/strict'
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import {
  cookieFrom,
  createFixture,
  ownerLogin,
  PUBLIC_ORIGIN,
  removeFixture,
  startApplication,
} from '../support/application.js'

async function createShare(baseUrl, ownerCookie, videoId) {
  const response = await fetch(`${baseUrl}/api/shares`, {
    method: 'POST',
    headers: {
      Cookie: ownerCookie,
      Origin: PUBLIC_ORIGIN,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ videoId }),
  })
  assert.equal(response.status, 201)
  return response.json()
}

async function redeemShare(baseUrl, url) {
  const token = new URL(url).pathname.slice('/s/'.length)
  const response = await fetch(`${baseUrl}/s/${token}`, { redirect: 'manual' })
  assert.equal(response.status, 303)
  return cookieFrom(response)
}

async function startPlayback(baseUrl, cookie, body) {
  return fetch(`${baseUrl}/api/public/playback/start`, {
    method: 'POST',
    headers: {
      Cookie: cookie,
      Origin: PUBLIC_ORIGIN,
      'Content-Type': 'application/json',
      'User-Agent': 'raw-user-agent-must-not-be-persisted',
    },
    body: JSON.stringify(body),
  })
}

test('device analytics stays disabled by default and playback counts continue', async () => {
  const fixture = createFixture()
  let runtime
  try {
    runtime = await startApplication(fixture)
    const ownerCookie = await ownerLogin(runtime.baseUrl)
    const video = runtime.videoLibrary.list()[0]
    const share = await createShare(runtime.baseUrl, ownerCookie, video.id)
    const playbackCookie = await redeemShare(runtime.baseUrl, share.url)
    const response = await startPlayback(runtime.baseUrl, playbackCookie, {
      deviceId: crypto.randomUUID(),
    })
    assert.equal(response.status, 200)
    assert.equal(runtime.config.deviceAnalyticsEnabled, false)
    const event = runtime.repository.database
      .prepare(
        `SELECT event_type AS eventType, device_hash AS deviceHash
         FROM access_events WHERE event_type = 'playback_started'`,
      )
      .get()
    assert.equal(event.eventType, 'playback_started')
    assert.equal(event.deviceHash, null)
  } finally {
    if (runtime) await runtime.close()
    removeFixture(fixture)
  }
})

test('enabled analytics hashes first-party UUIDs on playback only and honors opt-out', async () => {
  const fixture = createFixture()
  fixture.env.DEVICE_ANALYTICS_ENABLED = 'true'
  fixture.env.DEVICE_ANALYTICS_HMAC_KEY = crypto.randomBytes(32).toString('base64url')
  fixture.env.DEVICE_ANALYTICS_KEY_VERSION = 'v1'
  let runtime
  try {
    const secondVideoPath = path.join(fixture.videoRoot, 'second-video.mp4')
    fs.writeFileSync(secondVideoPath, 'second test video')
    runtime = await startApplication(fixture)
    const ownerCookie = await ownerLogin(runtime.baseUrl)
    const [firstVideo, secondVideo] = runtime.videoLibrary.list()
    const firstShare = await createShare(runtime.baseUrl, ownerCookie, firstVideo.id)
    const secondShare = await createShare(runtime.baseUrl, ownerCookie, secondVideo.id)
    const firstCookie = await redeemShare(runtime.baseUrl, firstShare.url)
    const secondCookie = await redeemShare(runtime.baseUrl, secondShare.url)
    const deviceId = crypto.randomUUID()

    const session = await fetch(`${runtime.baseUrl}/api/public/playback/session`, {
      headers: { Cookie: firstCookie },
    })
    assert.equal((await session.json()).deviceAnalyticsEnabled, true)
    assert.equal(
      (
        await startPlayback(runtime.baseUrl, firstCookie, {
          deviceId,
          userAgent: 'do-not-store-this-user-agent',
          ipAddress: '203.0.113.9',
          country: 'CO',
          url: `/s/${new URL(firstShare.url).pathname.slice('/s/'.length)}`,
        })
      ).status,
      200,
    )
    assert.equal((await startPlayback(runtime.baseUrl, secondCookie, { deviceId })).status, 200)
    assert.equal(
      (
        await startPlayback(runtime.baseUrl, firstCookie, {
          deviceId: crypto.randomUUID(),
          deviceAnalyticsOptOut: true,
        })
      ).status,
      200,
    )
    const manifestAfterOptOut = await fetch(
      `${runtime.baseUrl}/api/public/playback/manifest.m3u8`,
      { headers: { Cookie: firstCookie } },
    )
    assert.equal(manifestAfterOptOut.status, 200, 'analytics opt-out must not gate playback')
    const firstSegment = (await manifestAfterOptOut.text())
      .split('\n')
      .find((line) => line.startsWith('/api/public/playback/segments/'))
    assert.ok(firstSegment)
    const segmentAfterOptOut = await fetch(`${runtime.baseUrl}${firstSegment}`, {
      headers: { Cookie: firstCookie },
    })
    assert.equal(segmentAfterOptOut.status, 200)

    const rows = runtime.repository.database
      .prepare(
        `SELECT share_id AS shareId, device_hash AS deviceHash,
                device_hash_key_version AS keyVersion,
                device_hash_expires_at AS expiresAt
         FROM access_events
         WHERE event_type = 'playback_started'
         ORDER BY id`,
      )
      .all()
    assert.equal(rows.length, 3)
    assert.match(rows[0].deviceHash, /^[a-f0-9]{64}$/)
    assert.equal(rows[0].deviceHash, rows[1].deviceHash)
    assert.equal(rows[0].keyVersion, 'v1')
    assert.ok(Date.parse(rows[0].expiresAt) > Date.now())
    assert.equal(rows[2].deviceHash, null)
    assert.notEqual(rows[0].deviceHash, deviceId)

    const linkOpenHashes = runtime.repository.database
      .prepare(
        `SELECT COUNT(*) AS total FROM access_events
         WHERE event_type = 'link_opened' AND device_hash IS NOT NULL`,
      )
      .get().total
    assert.equal(Number(linkOpenHashes), 0)
    const eventColumns = runtime.repository.database
      .prepare('PRAGMA table_info(access_events)')
      .all()
      .map((column) => column.name)
    for (const forbidden of ['user_agent', 'ip_address', 'country', 'url', 'device_id']) {
      assert.equal(eventColumns.includes(forbidden), false)
    }
    const persistedEvents = JSON.stringify(
      runtime.repository.database.prepare('SELECT * FROM access_events').all(),
    )
    assert.equal(persistedEvents.includes(deviceId), false)
    assert.equal(persistedEvents.includes('do-not-store-this-user-agent'), false)
    assert.equal(persistedEvents.includes('203.0.113.9'), false)
    assert.equal(persistedEvents.includes('CO'), false)
  } finally {
    if (runtime) await runtime.close()
    removeFixture(fixture)
  }
})
