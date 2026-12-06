import assert from 'node:assert/strict'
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
  withApplication,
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

async function waitFor(predicate, label) {
  const deadline = Date.now() + 5000
  while (!predicate()) {
    if (Date.now() >= deadline) throw new Error(`Timed out waiting for ${label}.`)
    await new Promise((resolve) => setTimeout(resolve, 20))
  }
}

test('public cold startup overlaps session readiness, deduplicates preparation, and serves authorized first segments', async () => {
  await withApplication(async (runtime) => {
    const { baseUrl, repository, videoLibrary, videoPath, hlsCache, playbackMetrics } = runtime
    const video = videoLibrary.list()[0]
    fs.writeFileSync(videoPath, 'slow packaging source')
    const ownerCookie = await ownerLogin(baseUrl)
    const share = await createShare(baseUrl, ownerCookie, video.id)
    const playbackCookie = await redeemShare(baseUrl, share.url)

    let packageRuns = 0
    const runPackager = hlsCache.packager.run.bind(hlsCache.packager)
    hlsCache.packager.run = (...args) => {
      packageRuns += 1
      return runPackager(...args)
    }

    const unauthorizedSession = await fetch(`${baseUrl}/api/public/playback/session`)
    assert.equal(unauthorizedSession.status, 401)
    await unauthorizedSession.arrayBuffer()
    assert.equal(packageRuns, 0, 'unauthorized session checks must not warm media')

    const sessionStartedAt = Date.now()
    const sessionResponses = await Promise.all([
      fetch(`${baseUrl}/api/public/playback/session`, {
        headers: { Cookie: playbackCookie },
      }),
      fetch(`${baseUrl}/api/public/playback/session`, {
        headers: { Cookie: playbackCookie },
      }),
    ])
    assert.ok(Date.now() - sessionStartedAt < 1000, 'session readiness must not wait for packaging')
    assert.deepEqual(
      sessionResponses.map((response) => response.status),
      [200, 200],
    )
    await Promise.all(sessionResponses.map((response) => response.arrayBuffer()))
    await waitFor(() => packageRuns === 1, 'one deduplicated package job')

    const manifestStartedAt = Date.now()
    const manifestResponse = await fetch(`${baseUrl}/api/public/playback/manifest.m3u8`, {
      headers: { Cookie: playbackCookie },
    })
    const manifest = await manifestResponse.text()
    assert.equal(manifestResponse.status, 200)
    assert.ok(Date.now() - manifestStartedAt < 1000, 'cold manifest should return at first segment')
    assert.match(manifest, /#EXT-X-PLAYLIST-TYPE:EVENT/)
    assert.doesNotMatch(manifest, /#EXT-X-ENDLIST/)
    assert.equal(packageRuns, 1, 'the manifest joins the session-triggered package job')

    const segmentUrl = manifest
      .split('\n')
      .find((line) => line.startsWith('/api/public/playback/segments/'))
    assert.ok(segmentUrl)
    const deniedSegment = await fetch(`${baseUrl}${segmentUrl}`)
    assert.equal(deniedSegment.status, 401)
    const authorizedSegment = await fetch(`${baseUrl}${segmentUrl}`, {
      headers: { Cookie: playbackCookie },
    })
    assert.equal(authorizedSegment.status, 200)
    assert.equal(await authorizedSegment.text(), 'test transport stream')

    await waitFor(
      () => hlsCache.activeJobs === 0 && hlsCache.waiters.length === 0,
      'cold package completion',
    )
    const warmManifest = await fetch(`${baseUrl}/api/public/playback/manifest.m3u8`, {
      headers: { Cookie: playbackCookie },
    })
    assert.equal(warmManifest.status, 200)
    assert.match(await warmManifest.text(), /#EXT-X-ENDLIST/)
    assert.equal(packageRuns, 1, 'a warm cache hit must not start another package job')
    assert.equal(repository.listEvents(repository.listShares()[0].id)[0].eventType, 'link_opened')
    assert.ok(playbackMetrics.some((metric) => metric.state === 'miss'))
    assert.ok(playbackMetrics.some((metric) => metric.state === 'preparing'))
    assert.ok(playbackMetrics.some((metric) => metric.state === 'hit'))
    const firstSegmentMetric = playbackMetrics.find((metric) => metric.state === 'first_segment')
    assert.ok(firstSegmentMetric)
    assert.ok(Number.isInteger(firstSegmentMetric.queueWaitMs))
    assert.ok(Number.isInteger(firstSegmentMetric.firstSegmentMs))
    assert.doesNotMatch(
      JSON.stringify(playbackMetrics),
      /secret-filename|\/api\/|[A-Za-z0-9_-]{43}/,
    )
  })
})

test('saturated active and queued jobs return retryable capacity and succeed on retry', async () => {
  const fixture = createFixture()
  fixture.env.HLS_MAX_JOBS = '1'
  fixture.env.HLS_MAX_QUEUED_JOBS = '1'
  fs.writeFileSync(path.join(fixture.videoRoot, 'queued-video.mp4'), 'queued source')
  fs.writeFileSync(path.join(fixture.videoRoot, 'capacity-video.mp4'), 'capacity source')
  let runtime
  try {
    runtime = await startApplication(fixture)
    const { baseUrl, hlsCache, videoLibrary, playbackMetrics } = runtime
    const videos = videoLibrary.list()
    assert.equal(videos.length, 3)
    const [activeVideo, queuedVideo, capacityVideo] = videoLibrary.list()
    fs.writeFileSync(activeVideo.filePath, 'slow packaging source')
    const ownerCookie = await ownerLogin(baseUrl)
    const share = await createShare(baseUrl, ownerCookie, capacityVideo.id)
    const playbackCookie = await redeemShare(baseUrl, share.url)

    const activePreparation = hlsCache.ensure(activeVideo)
    await waitFor(() => hlsCache.activeJobs === 1, 'active packaging slot')
    const queuedPreparation = hlsCache.ensure(queuedVideo)
    await waitFor(() => hlsCache.waiters.length === 1, 'bounded queue slot')

    const saturatedResponse = await fetch(`${baseUrl}/api/public/playback/manifest.m3u8`, {
      headers: { Cookie: playbackCookie },
    })
    assert.equal(saturatedResponse.status, 503)
    assert.equal(saturatedResponse.headers.get('retry-after'), '2')
    assert.equal((await saturatedResponse.json()).state, 'capacity')
    await waitFor(
      () => playbackMetrics.some((metric) => metric.state === 'capacity'),
      'capacity metric',
    )

    await Promise.all([activePreparation, queuedPreparation])
    await waitFor(
      () => hlsCache.activeJobs === 0 && hlsCache.waiters.length === 0,
      'active and queued package completion',
    )

    const retryResponse = await fetch(`${baseUrl}/api/public/playback/manifest.m3u8`, {
      headers: { Cookie: playbackCookie },
    })
    assert.equal(retryResponse.status, 200)
    const retryManifest = await retryResponse.text()
    assert.match(retryManifest, /\/api\/public\/playback\/segments\/[a-f0-9]{48}\//)
  } finally {
    if (runtime) await runtime.close()
    removeFixture(fixture)
  }
})

test('public session warmup can be disabled without disabling authorized playback', async () => {
  const fixture = createFixture()
  fixture.env.HLS_PUBLIC_WARMUP_ENABLED = 'false'
  let runtime
  try {
    runtime = await startApplication(fixture)
    const video = runtime.videoLibrary.list()[0]
    const ownerCookie = await ownerLogin(runtime.baseUrl)
    const share = await createShare(runtime.baseUrl, ownerCookie, video.id)
    const playbackCookie = await redeemShare(runtime.baseUrl, share.url)

    const session = await fetch(`${runtime.baseUrl}/api/public/playback/session`, {
      headers: { Cookie: playbackCookie },
    })
    assert.equal(session.status, 200)
    await session.arrayBuffer()
    assert.equal(runtime.config.hlsPublicWarmupEnabled, false)
    assert.equal(runtime.hlsCache.pendingByVideoKey.size, 0)

    const manifest = await fetch(`${runtime.baseUrl}/api/public/playback/manifest.m3u8`, {
      headers: { Cookie: playbackCookie },
    })
    assert.equal(manifest.status, 200)
  } finally {
    if (runtime) await runtime.close()
    removeFixture(fixture)
  }
})
