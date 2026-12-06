const DAY_MS = 24 * 60 * 60 * 1000

function formatDate(date) {
  return date.toISOString().slice(0, 10)
}

export function defaultShareReportRange(now = new Date()) {
  const today = formatDate(now)
  const start = new Date(`${today}T00:00:00.000Z`)
  start.setTime(start.valueOf() - 29 * DAY_MS)
  return { from: formatDate(start), to: today }
}

export function readShareReportState(search = '', now = new Date()) {
  const params = new URLSearchParams(search)
  const defaults = defaultShareReportRange(now)
  const pageValue = Number(params.get('page'))
  const pageSizeValue = Number(params.get('pageSize'))
  return {
    scope: params.get('scope') === 'all' ? 'all' : 'shared',
    q: params.get('q') || '',
    status: ['active', 'revoked'].includes(params.get('status')) ? params.get('status') : 'all',
    from: params.get('from') || defaults.from,
    to: params.get('to') || defaults.to,
    sort: [
      'playbackStarts',
      'linkOpens',
      'estimatedDevices',
      'activeShares',
      'lastActivity',
      'title',
    ].includes(params.get('sort'))
      ? params.get('sort')
      : 'playbackStarts',
    direction: params.get('direction') === 'asc' ? 'asc' : 'desc',
    page: Number.isInteger(pageValue) && pageValue > 0 ? pageValue : 1,
    pageSize:
      Number.isInteger(pageSizeValue) && pageSizeValue > 0 ? Math.min(pageSizeValue, 50) : 50,
  }
}

export function serializeShareReportState(state) {
  const params = new URLSearchParams()
  for (const key of [
    'scope',
    'q',
    'status',
    'from',
    'to',
    'sort',
    'direction',
    'page',
    'pageSize',
  ]) {
    if (state[key] !== '' && state[key] != null) params.set(key, String(state[key]))
  }
  return params.toString()
}

export function shareVideoDetailPath(videoId, reportState) {
  const query =
    typeof reportState === 'string'
      ? serializeShareReportState(readShareReportState(reportState))
      : serializeShareReportState(reportState)
  return `/shares/${encodeURIComponent(videoId)}?${query}`
}

export function shareReportPath(reportState) {
  return `/shares?${serializeShareReportState(reportState)}`
}

export function getShareReportEmptyState(state, total) {
  if (total > 0) return null
  if (state.scope === 'shared' && !state.q && state.status === 'all') return 'no-shares'
  if (state.scope === 'all' && !state.q && state.status === 'all') return 'empty-library'
  return 'no-results'
}
