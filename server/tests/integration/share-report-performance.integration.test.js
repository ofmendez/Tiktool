import assert from 'node:assert/strict'
import crypto from 'node:crypto'
import { performance } from 'node:perf_hooks'
import test from 'node:test'
import { ownerLogin, withApplication } from '../support/application.js'

test('share report stays bounded with 5,000 videos and 25,000 activity events', async () => {
  await withApplication(async ({ baseUrl, repository, videoLibrary }) => {
    const videos = Array.from({ length: 5000 }, (_, index) => ({
      id: index.toString(16).padStart(64, '0'),
      name: `Video ${String(index + 1).padStart(5, '0')}.mp4`,
    }))
    videoLibrary.list = () => videos

    const database = repository.database
    const insertShare = database.prepare(
      `INSERT INTO shares (id, video_id, token_digest, created_at, label, label_sequence)
       VALUES (?, ?, ?, ?, ?, 1)`,
    )
    const now = new Date().toISOString()
    database.exec('BEGIN IMMEDIATE')
    try {
      for (let index = 0; index < 2500; index += 1) {
        const digest = crypto
          .createHash('sha256')
          .update(`report-performance-share-${index}`)
          .digest('hex')
        insertShare.run(
          `performance-share-${index}`,
          videos[index].id,
          digest,
          now,
          `Link 01 · ${now.slice(0, 16).replace('T', ' ')}`,
        )
      }
      const insertEvent = database.prepare(
        `INSERT INTO access_events (share_id, event_type, occurred_at)
         VALUES (?, ?, ?)`,
      )
      for (let index = 0; index < 25_000; index += 1) {
        insertEvent.run(
          'performance-share-0',
          index % 2 === 0 ? 'link_opened' : 'playback_started',
          now,
        )
      }
      database.exec('COMMIT')
    } catch (error) {
      database.exec('ROLLBACK')
      throw error
    }

    const ownerCookie = await ownerLogin(baseUrl)
    const reportStartedAt = performance.now()
    const reportResponse = await fetch(
      `${baseUrl}/api/shares/report?scope=all&page=1&pageSize=50`,
      { headers: { Cookie: ownerCookie } },
    )
    assert.equal(reportResponse.status, 200)
    const reportText = await reportResponse.text()
    const report = JSON.parse(reportText)
    const reportDuration = performance.now() - reportStartedAt
    assert.ok(reportDuration < 10_000, `overview query took ${reportDuration.toFixed(0)}ms`)
    assert.equal(report.total, 5000)
    assert.equal(report.items.length, 50)
    assert.equal(report.summary.activeShares, 2500)
    assert.equal(report.summary.linkOpens, 12_500)
    assert.equal(report.summary.playbackStarts, 12_500)
    assert.equal(report.items[0].playbackStarts, 12_500)
    assert.equal(report.items[0].events, undefined)
    assert.ok(reportText.length < 100_000)

    const detailStartedAt = performance.now()
    const detailResponse = await fetch(
      `${baseUrl}/api/shares/videos/${videos[0].id}?eventsPage=1&eventsPageSize=50`,
      { headers: { Cookie: ownerCookie } },
    )
    assert.equal(detailResponse.status, 200)
    const detail = await detailResponse.json()
    const detailDuration = performance.now() - detailStartedAt
    assert.ok(detailDuration < 10_000, `detail query took ${detailDuration.toFixed(0)}ms`)
    assert.equal(detail.events.total, 25_000)
    assert.equal(detail.events.items.length, 50)
    assert.equal(detail.events.hasMore, true)
  })
})
