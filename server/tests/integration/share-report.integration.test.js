import assert from 'node:assert/strict'
import crypto from 'node:crypto'
import test from 'node:test'
import { encryptShareToken, shareTokenDigest } from '../../share-tokens.js'
import { ownerLogin, withApplication } from '../support/application.js'

function dateDaysAgo(days) {
  return new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString()
}

async function createShare(repository, config, videoId, createdAt) {
  const token = crypto.randomBytes(32).toString('base64url')
  return repository.createShare({
    id: crypto.randomUUID(),
    videoId,
    tokenDigest: shareTokenDigest(token),
    createdAt,
    encryptedToken: encryptShareToken(token, config.shareTokenEncryptionKey),
  })
}

test('video report is server-filtered, aggregated, and deterministically paginated', async () => {
  await withApplication(async ({ baseUrl, repository, videoLibrary, config }) => {
    const videos = [
      { id: 'a'.repeat(64), name: 'Alpha.mp4' },
      { id: 'b'.repeat(64), name: 'Beta.mp4' },
      { id: 'c'.repeat(64), name: 'Gamma.mp4' },
    ]
    videoLibrary.list = () => videos
    const today = new Date().toISOString().slice(0, 10)
    const ownerCookie = await ownerLogin(baseUrl)

    const alphaShare = await createShare(repository, config, videos[0].id, dateDaysAgo(1))
    const betaShare = await createShare(repository, config, videos[1].id, dateDaysAgo(1))
    repository.recordEvent(alphaShare.id, 'link_opened', dateDaysAgo(0))
    repository.recordEvent(alphaShare.id, 'link_opened', dateDaysAgo(0))
    repository.recordEvent(alphaShare.id, 'playback_started', dateDaysAgo(0))
    repository.recordEvent(alphaShare.id, 'playback_started', dateDaysAgo(0))
    repository.recordEvent(alphaShare.id, 'playback_started', dateDaysAgo(45))
    repository.recordEvent(betaShare.id, 'link_opened', dateDaysAgo(0))
    repository.recordEvent(betaShare.id, 'playback_started', dateDaysAgo(0))
    repository.revokeShare(betaShare.id, dateDaysAgo(0))

    const defaultResponse = await fetch(`${baseUrl}/api/shares/report`, {
      headers: { Cookie: ownerCookie },
    })
    assert.equal(defaultResponse.status, 200)
    const defaults = await defaultResponse.json()
    assert.equal(defaults.filters.scope, 'shared')
    assert.equal(defaults.filters.sort, 'playbackStarts')
    assert.equal(defaults.filters.direction, 'desc')
    assert.equal(defaults.pageSize, 50)
    assert.equal(defaults.total, 2)
    assert.equal(defaults.items[0].title, 'Alpha.mp4')
    assert.equal(defaults.items[0].linkOpens, 2)
    assert.equal(defaults.items[0].playbackStarts, 2)
    assert.equal(defaults.items[0].activeShareCount, 1)
    assert.equal(defaults.summary.videos, 2)
    assert.equal(defaults.summary.linkOpens, 3)
    assert.equal(defaults.summary.playbackStarts, 3)
    assert.equal(defaults.filters.to, today)

    const allResponse = await fetch(
      `${baseUrl}/api/shares/report?scope=all&sort=title&direction=asc&page=1&pageSize=2`,
      { headers: { Cookie: ownerCookie } },
    )
    const firstPage = await allResponse.json()
    assert.equal(firstPage.total, 3)
    assert.equal(firstPage.items.length, 2)
    assert.equal(firstPage.items[0].title, 'Alpha.mp4')
    assert.equal(firstPage.items[1].title, 'Beta.mp4')
    assert.equal(firstPage.hasMore, true)
    assert.equal(firstPage.pageSize, 2)
    const secondPageResponse = await fetch(
      `${baseUrl}/api/shares/report?scope=all&sort=title&direction=asc&page=2&pageSize=2`,
      { headers: { Cookie: ownerCookie } },
    )
    const secondPage = await secondPageResponse.json()
    assert.deepEqual(
      secondPage.items.map((item) => item.title),
      ['Gamma.mp4'],
    )
    assert.equal(secondPage.hasMore, false)
    assert.equal(secondPage.items[0].playbackStarts, 0)
    assert.equal(secondPage.items[0].estimatedDevices, 0)

    const activeResponse = await fetch(
      `${baseUrl}/api/shares/report?scope=all&status=active&q=alpha`,
      { headers: { Cookie: ownerCookie } },
    )
    const active = await activeResponse.json()
    assert.deepEqual(
      active.items.map((item) => item.title),
      ['Alpha.mp4'],
    )
    const revokedResponse = await fetch(`${baseUrl}/api/shares/report?scope=all&status=revoked`, {
      headers: { Cookie: ownerCookie },
    })
    const revoked = await revokedResponse.json()
    assert.deepEqual(
      revoked.items.map((item) => item.title),
      ['Beta.mp4'],
    )

    const dateFiltered = await fetch(
      `${baseUrl}/api/shares/report?scope=all&from=${today}&to=${today}&q=alpha`,
      { headers: { Cookie: ownerCookie } },
    )
    assert.equal((await dateFiltered.json()).items[0].playbackStarts, 2)
    const invalid = await fetch(`${baseUrl}/api/shares/report?sort=unknown`, {
      headers: { Cookie: ownerCookie },
    })
    assert.equal(invalid.status, 400)

    const selector = await fetch(
      `${baseUrl}/api/shares/videos?scope=all&q=beta&page=1&pageSize=1`,
      { headers: { Cookie: ownerCookie } },
    )
    const selectorBody = await selector.json()
    assert.equal(selectorBody.total, 1)
    assert.equal(selectorBody.items[0].title, 'Beta.mp4')
    assert.equal(selectorBody.items[0].activeShareCount, 0)

    const detailResponse = await fetch(
      `${baseUrl}/api/shares/videos/${videos[0].id}?eventsPage=1&eventsPageSize=2&sharesPageSize=1`,
      { headers: { Cookie: ownerCookie } },
    )
    assert.equal(detailResponse.status, 200)
    const detail = await detailResponse.json()
    assert.equal(detail.video.title, 'Alpha.mp4')
    assert.equal(detail.metrics.playbackStarts, 2)
    assert.equal(detail.shares.items.length, 1)
    assert.equal(detail.shares.items[0].canCopy, true)
    assert.equal(detail.events.items.length, 2)
    assert.equal(detail.events.total, 4)
    assert.equal(detail.events.hasMore, true)
    assert.ok(detail.events.items.every((event) => event.shareId === alphaShare.id))
    const nextTrace = await fetch(
      `${baseUrl}/api/shares/videos/${videos[0].id}?eventsPage=2&eventsPageSize=2`,
      { headers: { Cookie: ownerCookie } },
    )
    assert.equal((await nextTrace.json()).events.items.length, 2)
  })
})
