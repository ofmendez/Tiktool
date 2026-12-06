import assert from 'node:assert/strict'
import test from 'node:test'
import { requestShareAction, requestShareCreation } from './shareActions.js'
import {
  getShareReportEmptyState,
  readShareReportState,
  shareReportPath,
  shareVideoDetailPath,
} from './shareReportState.js'

test('overview navigation, detail switching, and return preserve report state', () => {
  const initial = {
    scope: 'all',
    q: 'concert',
    status: 'active',
    from: '2026-11-01',
    to: '2026-12-05',
    sort: 'lastActivity',
    direction: 'asc',
    page: 4,
    pageSize: 20,
  }
  const firstDetail = shareVideoDetailPath('a'.repeat(64), initial)
  const switchedDetail = shareVideoDetailPath('b'.repeat(64), firstDetail.split('?')[1])
  const returnPath = shareReportPath(readShareReportState(`?${switchedDetail.split('?')[1]}`))

  assert.match(firstDetail, /^\/shares\/a{64}\?/)
  assert.match(switchedDetail, /^\/shares\/b{64}\?/)
  assert.equal(returnPath, shareReportPath(initial))
})

test('report renders distinct shared-empty, library-empty, and no-results states', () => {
  assert.equal(getShareReportEmptyState({ scope: 'shared', q: '', status: 'all' }, 0), 'no-shares')
  assert.equal(getShareReportEmptyState({ scope: 'all', q: '', status: 'all' }, 0), 'empty-library')
  assert.equal(
    getShareReportEmptyState({ scope: 'all', q: 'missing', status: 'all' }, 0),
    'no-results',
  )
  assert.equal(getShareReportEmptyState({ scope: 'shared', q: '', status: 'all' }, 1), null)
})

test('link controls issue owner-authorized copy, replace, and revoke requests', async () => {
  const calls = []
  const fetcher = async (url, init) => {
    calls.push({ url, init })
    return { ok: true, json: async () => ({ url: 'https://watch.example.net/s/opaque' }) }
  }

  const copied = await requestShareAction('share-uuid', 'copy', fetcher)
  const replaced = await requestShareAction('share-uuid', 'replace', fetcher)
  await requestShareAction('share-uuid', 'revoke', fetcher)

  assert.equal(copied.url, 'https://watch.example.net/s/opaque')
  assert.equal(calls[0].url, '/api/shares/share-uuid/link')
  assert.equal(calls[0].init.method, 'POST')
  assert.equal(calls[0].init.cache, 'no-store')
  assert.equal(calls[1].url, '/api/shares/share-uuid/replace')
  assert.equal(calls[1].init.method, 'POST')
  assert.deepEqual(JSON.parse(calls[1].init.body), { confirm: true })
  assert.equal(replaced.url, 'https://watch.example.net/s/opaque')
  assert.equal(calls[2].url, '/api/shares/share-uuid')
  assert.equal(calls[2].init.method, 'DELETE')
})

test('creating a share link posts the selected video and returns its URL', async () => {
  let request
  const result = await requestShareCreation('video-123', async (url, init) => {
    request = { url, init }
    return { ok: true, json: async () => ({ url: 'https://watch.example.net/s/opaque' }) }
  })

  assert.equal(request.url, '/api/shares')
  assert.equal(request.init.method, 'POST')
  assert.equal(request.init.credentials, 'same-origin')
  assert.equal(request.init.cache, 'no-store')
  assert.deepEqual(JSON.parse(request.init.body), { videoId: 'video-123' })
  assert.equal(result.url, 'https://watch.example.net/s/opaque')
})

test('share creation surfaces server errors', async () => {
  await assert.rejects(
    () =>
      requestShareCreation('video-123', async () => ({
        ok: false,
        json: async () => ({ error: 'Share creation is unavailable.' }),
      })),
    { message: 'Share creation is unavailable.' },
  )
})

test('link controls surface server errors and reject unknown actions', async () => {
  const error = await requestShareAction('share-uuid', 'copy', async () => ({
    ok: false,
    json: async () => ({ error: 'This legacy link cannot be recovered.' }),
  })).catch((requestError) => requestError)
  assert.equal(error.message, 'This legacy link cannot be recovered.')
  await assert.rejects(() => requestShareAction('share-uuid', 'unknown', async () => null), {
    message: 'Unsupported share action.',
  })
})
