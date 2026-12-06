import assert from 'node:assert/strict'
import test from 'node:test'
import {
  readShareReportState,
  serializeShareReportState,
  shareReportPath,
  shareVideoDetailPath,
} from './shareReportState.js'

test('share report state defaults match the API contract', () => {
  const state = readShareReportState('', new Date('2026-12-05T12:00:00.000Z'))
  assert.deepEqual(state, {
    scope: 'shared',
    q: '',
    status: 'all',
    from: '2026-11-06',
    to: '2026-12-05',
    sort: 'playbackStarts',
    direction: 'desc',
    page: 1,
    pageSize: 50,
  })
})

test('report filters survive overview-detail-overview navigation', () => {
  const state = {
    scope: 'all',
    q: 'summer clips',
    status: 'revoked',
    from: '2026-11-01',
    to: '2026-12-05',
    sort: 'lastActivity',
    direction: 'asc',
    page: 3,
    pageSize: 25,
  }
  const serialized = serializeShareReportState(state)
  const detailPath = shareVideoDetailPath('video / id', serialized)
  assert.match(detailPath, /^\/shares\/video%20%2F%20id\?/)
  assert.deepEqual(readShareReportState(`?${serialized}`), state)
  assert.equal(shareReportPath(state), `/shares?${serialized}`)
})
