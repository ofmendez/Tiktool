import crypto from 'node:crypto'
import { decryptShareToken, encryptShareToken, shareTokenDigest } from '../share-tokens.js'

const REPORT_PAGE_SIZE = 50
const REPORT_SORT_KEYS = new Set([
  'playbackStarts',
  'linkOpens',
  'estimatedDevices',
  'activeShares',
  'lastActivity',
  'title',
])

function badReportRequest(message) {
  const error = new Error(message)
  error.statusCode = 400
  return error
}

function parsePage(value, fallback) {
  if (value == null) return fallback
  if (!/^[1-9]\d{0,5}$/.test(value)) throw badReportRequest('Invalid report page.')
  return Number(value)
}

function parsePageSize(value, fallback = REPORT_PAGE_SIZE) {
  return Math.min(parsePage(value, fallback), REPORT_PAGE_SIZE)
}

function parseDate(value, endOfDay = false) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value || '')) {
    throw badReportRequest('Report dates must use YYYY-MM-DD.')
  }
  const date = new Date(`${value}T00:00:00.000Z`)
  if (Number.isNaN(date.valueOf()) || date.toISOString().slice(0, 10) !== value) {
    throw badReportRequest('Report dates must be valid calendar dates.')
  }
  return endOfDay ? `${value}T23:59:59.999Z` : `${value}T00:00:00.000Z`
}

function parseDateRange(searchParams, now = new Date()) {
  const today = now.toISOString().slice(0, 10)
  const requestedFrom = searchParams.get('from')
  const requestedThrough = searchParams.get('to')
  let fromDate = requestedFrom
  let throughDate = requestedThrough

  if (!fromDate && !throughDate) {
    throughDate = today
    fromDate = new Date(now.valueOf() - 29 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
  } else if (!throughDate) {
    throughDate = today
  } else if (!fromDate) {
    const through = new Date(`${throughDate}T00:00:00.000Z`)
    if (Number.isNaN(through.valueOf())) throw badReportRequest('Invalid report date.')
    fromDate = new Date(through.valueOf() - 29 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
  }

  const from = parseDate(fromDate)
  const through = parseDate(throughDate, true)
  if (from > through) throw badReportRequest('The report start date must not follow its end date.')
  return { from, through, fromDate, throughDate }
}

function compareReportRows(first, second, sort, direction) {
  const firstValue = sort === 'activeShares' ? first.activeShareCount : first[sort]
  const secondValue = sort === 'activeShares' ? second.activeShareCount : second[sort]
  let comparison
  if (firstValue == null || secondValue == null) {
    comparison = firstValue == null ? (secondValue == null ? 0 : 1) : -1
    if (comparison !== 0) return comparison
  } else if (typeof firstValue === 'number') {
    comparison = firstValue - secondValue
  } else {
    comparison = String(firstValue).localeCompare(String(secondValue), undefined, {
      sensitivity: 'base',
    })
  }
  if (comparison !== 0) return direction === 'asc' ? comparison : -comparison
  return (
    first.title.localeCompare(second.title, undefined, { sensitivity: 'base' }) ||
    first.id.localeCompare(second.id)
  )
}

export function createOwnerShareRoutes({ config, repository, videoLibrary, readJson, sendJson }) {
  return async function handleOwnerShareRoute(request, response, requestUrl) {
    if (request.method === 'GET' && requestUrl.pathname === '/api/shares/report') {
      const params = requestUrl.searchParams
      const scope = params.get('scope') || 'shared'
      const status = params.get('status') || 'all'
      const sort = params.get('sort') || 'playbackStarts'
      const direction = params.get('direction') || 'desc'
      const query = (params.get('q') || '').trim()
      if (!['shared', 'all'].includes(scope)) throw badReportRequest('Invalid report scope.')
      if (!['all', 'active', 'revoked'].includes(status))
        throw badReportRequest('Invalid share status filter.')
      if (!REPORT_SORT_KEYS.has(sort)) throw badReportRequest('Invalid report sort key.')
      if (!['asc', 'desc'].includes(direction)) throw badReportRequest('Invalid sort direction.')
      if (query.length > 120) throw badReportRequest('Report search is too long.')

      const page = parsePage(params.get('page'), 1)
      const requestedPageSize = parsePage(params.get('pageSize'), REPORT_PAGE_SIZE)
      const pageSize = Math.min(requestedPageSize, REPORT_PAGE_SIZE)
      const dateRange = parseDateRange(params)
      const metricByVideo = repository.getVideoReportMetrics({
        from: dateRange.from,
        through: dateRange.through,
        now: new Date().toISOString(),
      })
      const normalizedQuery = query.toLocaleLowerCase()
      const rows = videoLibrary
        .list()
        .flatMap((video) => {
          const metrics = metricByVideo.get(video.id) || {
            shareCount: 0,
            activeShareCount: 0,
            revokedShareCount: 0,
            linkOpens: 0,
            playbackStarts: 0,
            estimatedDevices: 0,
            lastActivity: null,
          }
          if (scope === 'shared' && metrics.shareCount === 0) return []
          if (status === 'active' && metrics.activeShareCount === 0) return []
          if (status === 'revoked' && metrics.revokedShareCount === 0) return []
          if (normalizedQuery && !video.name.toLocaleLowerCase().includes(normalizedQuery))
            return []
          return [{ id: video.id, title: video.name, ...metrics }]
        })
        .sort((first, second) => compareReportRows(first, second, sort, direction))

      const offset = (page - 1) * pageSize
      const items = rows.slice(offset, offset + pageSize)
      const summary = rows.reduce(
        (totals, row) => ({
          videos: totals.videos + 1,
          activeShares: totals.activeShares + row.activeShareCount,
          linkOpens: totals.linkOpens + row.linkOpens,
          playbackStarts: totals.playbackStarts + row.playbackStarts,
        }),
        { videos: 0, activeShares: 0, linkOpens: 0, playbackStarts: 0 },
      )
      sendJson(response, 200, {
        items,
        total: rows.length,
        page,
        pageSize,
        hasMore: offset + items.length < rows.length,
        summary,
        filters: {
          scope,
          status,
          q: query,
          sort,
          direction,
          from: dateRange.fromDate,
          to: dateRange.throughDate,
        },
      })
      return true
    }

    if (request.method === 'GET' && requestUrl.pathname === '/api/shares/videos') {
      const params = requestUrl.searchParams
      const scope = params.get('scope') || 'shared'
      const query = (params.get('q') || '').trim()
      if (!['shared', 'all'].includes(scope)) throw badReportRequest('Invalid video scope.')
      if (query.length > 120) throw badReportRequest('Video search is too long.')

      const page = parsePage(params.get('page'), 1)
      const pageSize = parsePageSize(params.get('pageSize'), 20)
      const normalizedQuery = query.toLocaleLowerCase()
      const shareIndex = repository.getVideoShareIndex()
      const rows = videoLibrary
        .list()
        .flatMap((video) => {
          const shareMetrics = shareIndex.get(video.id) || {
            shareCount: 0,
            activeShareCount: 0,
          }
          if (scope === 'shared' && shareMetrics.shareCount === 0) return []
          if (normalizedQuery && !video.name.toLocaleLowerCase().includes(normalizedQuery))
            return []
          return [{ id: video.id, title: video.name, ...shareMetrics }]
        })
        .sort(
          (first, second) =>
            first.title.localeCompare(second.title, undefined, { sensitivity: 'base' }) ||
            first.id.localeCompare(second.id),
        )
      const offset = (page - 1) * pageSize
      const items = rows.slice(offset, offset + pageSize)
      sendJson(response, 200, {
        items,
        total: rows.length,
        page,
        pageSize,
        hasMore: offset + items.length < rows.length,
      })
      return true
    }

    const detailMatch = requestUrl.pathname.match(/^\/api\/shares\/videos\/([a-f0-9]{64})$/)
    if (request.method === 'GET' && detailMatch) {
      const video = videoLibrary.list().find((item) => item.id === detailMatch[1])
      if (!video) {
        sendJson(response, 404, { error: 'Video unavailable.' })
        return true
      }
      const params = requestUrl.searchParams
      const sharesPage = parsePage(params.get('sharesPage'), 1)
      const sharesPageSize = parsePageSize(params.get('sharesPageSize'))
      const eventsPage = parsePage(params.get('eventsPage'), 1)
      const eventsPageSize = parsePageSize(params.get('eventsPageSize'))
      const dateRange = parseDateRange(params)
      const offsetShares = (sharesPage - 1) * sharesPageSize
      const offsetEvents = (eventsPage - 1) * eventsPageSize
      const now = new Date().toISOString()
      const metrics = repository.getVideoDetailMetrics(video.id, {
        from: dateRange.from,
        through: dateRange.through,
        now,
      })
      const shareItems = repository
        .listVideoShares(video.id, {
          from: dateRange.from,
          through: dateRange.through,
          now,
          limit: sharesPageSize,
          offset: offsetShares,
        })
        .map((share) => ({
          id: share.id,
          label: share.label,
          status: share.revokedAt ? 'revoked' : 'active',
          createdAt: share.createdAt,
          revokedAt: share.revokedAt,
          canCopy: share.hasEncryptedToken && !share.revokedAt,
          linkOpens: share.linkOpens,
          playbackStarts: share.playbackStarts,
          estimatedDevices: share.estimatedDevices,
          lastActivity: share.lastActivity,
        }))
      const eventItems = repository.listVideoEvents(video.id, {
        from: dateRange.from,
        through: dateRange.through,
        limit: eventsPageSize,
        offset: offsetEvents,
      })
      const totalEvents = repository.countVideoEvents(video.id, dateRange.from, dateRange.through)

      sendJson(response, 200, {
        video: { id: video.id, title: video.name },
        metrics,
        shares: {
          items: shareItems,
          total: metrics.shareCount,
          page: sharesPage,
          pageSize: sharesPageSize,
          hasMore: offsetShares + shareItems.length < metrics.shareCount,
        },
        events: {
          items: eventItems.map((event) => ({
            id: event.id,
            shareId: event.shareId,
            shareLabel: event.shareLabel,
            type: event.eventType,
            occurredAt: event.occurredAt,
          })),
          total: totalEvents,
          page: eventsPage,
          pageSize: eventsPageSize,
          hasMore: offsetEvents + eventItems.length < totalEvents,
        },
        filters: {
          from: dateRange.fromDate,
          to: dateRange.throughDate,
        },
      })
      return true
    }

    if (request.method === 'GET' && requestUrl.pathname === '/api/shares') {
      const shares = repository.listShares().map((share) => {
        const video = videoLibrary.resolveVideoRef(share.videoId)
        return {
          id: share.id,
          videoId: share.videoId,
          videoName: video?.name || 'Unavailable video',
          status: share.revokedAt ? 'revoked' : 'active',
          createdAt: share.createdAt,
          revokedAt: share.revokedAt,
          label: share.label,
          canCopy: share.hasEncryptedToken && !share.revokedAt,
          events: repository.listEvents(share.id).map((event) => ({
            type: event.eventType,
            occurredAt: event.occurredAt,
          })),
        }
      })
      sendJson(response, 200, shares)
      return true
    }

    if (request.method === 'POST' && requestUrl.pathname === '/api/shares') {
      if (!config.shareTokenEncryptionKey) {
        sendJson(response, 503, {
          error: 'Share creation is unavailable until token encryption is configured.',
        })
        return true
      }

      const body = await readJson(request)
      const video = videoLibrary.resolveVideoRef(body.videoId)
      if (!video) {
        sendJson(response, 404, { error: 'Video unavailable.' })
        return true
      }

      const rawToken = crypto.randomBytes(32).toString('base64url')
      const encryptedToken = encryptShareToken(rawToken, config.shareTokenEncryptionKey)
      const share = repository.createShare({
        id: crypto.randomUUID(),
        videoId: video.id,
        tokenDigest: shareTokenDigest(rawToken),
        createdAt: new Date().toISOString(),
        encryptedToken,
      })
      sendJson(response, 201, {
        share: {
          id: share.id,
          videoId: share.videoId,
          videoName: video.name,
          status: 'active',
          createdAt: share.createdAt,
          revokedAt: null,
          label: share.label,
          canCopy: true,
        },
        url: `${config.publicShareOrigin}/s/${rawToken}`,
      })
      return true
    }

    const shareLinkMatch = requestUrl.pathname.match(/^\/api\/shares\/([0-9a-f-]{36})\/link$/i)
    if (request.method === 'POST' && shareLinkMatch) {
      if (!config.shareTokenEncryptionKey) {
        sendJson(response, 503, {
          error: 'Share copying is unavailable until token encryption is configured.',
        })
        return true
      }

      const share = repository.findShareForTokenOperation(shareLinkMatch[1])
      if (!share || share.revokedAt) {
        sendJson(response, share ? 409 : 404, {
          error: share ? 'Revoked share links cannot be copied.' : 'Share not found.',
        })
        return true
      }
      if (!share.ciphertext) {
        sendJson(response, 409, {
          error: 'This legacy link cannot be recovered. Replace it explicitly instead.',
        })
        return true
      }

      let token
      try {
        token = decryptShareToken(share, config.shareTokenEncryptionKey)
      } catch {
        sendJson(response, 503, { error: 'The stored share link cannot be decrypted.' })
        return true
      }
      sendJson(response, 200, {
        id: share.id,
        url: `${config.publicShareOrigin}/s/${token}`,
      })
      return true
    }

    const replaceMatch = requestUrl.pathname.match(/^\/api\/shares\/([0-9a-f-]{36})\/replace$/i)
    if (request.method === 'POST' && replaceMatch) {
      const body = await readJson(request)
      if (body.confirm !== true) {
        sendJson(response, 400, { error: 'Explicit link replacement confirmation is required.' })
        return true
      }
      if (!config.shareTokenEncryptionKey) {
        sendJson(response, 503, {
          error: 'Link replacement is unavailable until token encryption is configured.',
        })
        return true
      }

      const share = repository.findShareForTokenOperation(replaceMatch[1])
      if (!share) {
        sendJson(response, 404, { error: 'Share not found.' })
        return true
      }
      if (share.revokedAt) {
        sendJson(response, 409, { error: 'Revoked share links cannot be replaced.' })
        return true
      }
      if (share.ciphertext) {
        sendJson(response, 409, {
          error: 'This share already has a recoverable link. Copy it instead.',
        })
        return true
      }

      const rawToken = crypto.randomBytes(32).toString('base64url')
      const encryptedToken = encryptShareToken(rawToken, config.shareTokenEncryptionKey)
      const replaced = repository.replaceLegacyShareToken(
        share.id,
        shareTokenDigest(rawToken),
        encryptedToken,
      )
      if (!replaced) {
        const current = repository.findShare(share.id)
        sendJson(response, current ? 409 : 404, {
          error: current ? 'This share changed before it could be replaced.' : 'Share not found.',
        })
        return true
      }
      sendJson(response, 200, {
        id: replaced.id,
        label: replaced.label,
        status: 'active',
        url: `${config.publicShareOrigin}/s/${rawToken}`,
      })
      return true
    }

    const shareIdMatch = requestUrl.pathname.match(/^\/api\/shares\/([0-9a-f-]{36})$/i)
    if (request.method === 'DELETE' && shareIdMatch) {
      const revokedShare = repository.revokeShare(shareIdMatch[1], new Date().toISOString())
      if (!revokedShare) {
        const share = repository.findShare(shareIdMatch[1])
        sendJson(response, share ? 409 : 404, {
          error: share ? 'Share is already revoked.' : 'Share not found.',
        })
        return true
      }

      sendJson(response, 200, {
        id: revokedShare.id,
        status: 'revoked',
        revokedAt: revokedShare.revokedAt,
      })
      return true
    }

    return false
  }
}
