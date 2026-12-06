import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router'
import { readShareReportState, shareReportPath, shareVideoDetailPath } from './shareReportState.js'
import { requestShareAction } from './shareActions.js'

const PAGE_SIZE = 50

function formatTimestamp(value) {
  if (!value) return 'No activity'
  const date = new Date(value)
  return Number.isNaN(date.valueOf())
    ? 'No activity'
    : new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(date)
}

async function responseError(response, fallback) {
  try {
    const body = await response.json()
    return typeof body.error === 'string' ? body.error : fallback
  } catch {
    return fallback
  }
}

function SummaryMetric({ label, value }) {
  return (
    <div className="border-l border-white/10 pl-4 first:border-l-0 first:pl-0">
      <dt className="text-xs font-medium text-gray-400">{label}</dt>
      <dd className="mt-1 text-lg font-semibold tabular-nums text-gray-100">
        {typeof value === 'number' ? value.toLocaleString() : value}
      </dd>
    </div>
  )
}

function Paginator({ label, page, pageSize, total, hasMore, onPage }) {
  if (total <= pageSize) return null
  const first = (page - 1) * pageSize + 1
  const last = Math.min(page * pageSize, total)
  return (
    <nav aria-label={`${label} pages`} className="flex items-center justify-between gap-3 pt-3">
      <span className="text-sm tabular-nums text-gray-400" aria-live="polite">
        Showing {first.toLocaleString()}–{last.toLocaleString()} of {total.toLocaleString()}
      </span>
      <div className="flex gap-2">
        <button
          type="button"
          disabled={page <= 1}
          onClick={() => onPage(page - 1)}
          className="rounded-lg border border-white/15 px-3 py-2 text-sm text-gray-200 transition hover:border-white/30 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-300 disabled:cursor-not-allowed disabled:opacity-40"
        >
          Previous
        </button>
        <button
          type="button"
          disabled={!hasMore}
          onClick={() => onPage(page + 1)}
          className="rounded-lg border border-white/15 px-3 py-2 text-sm text-gray-200 transition hover:border-white/30 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-300 disabled:cursor-not-allowed disabled:opacity-40"
        >
          Next
        </button>
      </div>
    </nav>
  )
}

function VideoSwitcher({ video, onSwitch }) {
  const [query, setQuery] = useState('')
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [retryCount, setRetryCount] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    setLoading(true)
    setItems([])
    setError('')
    const delay = window.setTimeout(async () => {
      try {
        const params = new URLSearchParams({ scope: 'all', q: query, pageSize: '20' })
        const response = await fetch(`/api/shares/videos?${params}`, {
          credentials: 'same-origin',
          cache: 'no-store',
          signal: controller.signal,
        })
        if (!response.ok) throw new Error(await responseError(response, 'Unable to search videos.'))
        const result = await response.json()
        if (!controller.signal.aborted) setItems(result.items)
      } catch (requestError) {
        if (!controller.signal.aborted) setError(requestError.message || 'Unable to search videos.')
      } finally {
        if (!controller.signal.aborted) setLoading(false)
      }
    }, 180)

    return () => {
      window.clearTimeout(delay)
      controller.abort()
    }
  }, [query, retryCount])

  return (
    <div className="grid gap-3 rounded-xl border border-white/10 bg-white/[0.025] p-4 sm:grid-cols-[minmax(0,1fr)_minmax(12rem,0.8fr)] sm:items-end">
      <div>
        <label
          htmlFor="share-video-search"
          className="mb-1.5 block text-xs font-medium text-gray-400"
        >
          Search the video library
        </label>
        <input
          id="share-video-search"
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Type a video title"
          className="w-full rounded-lg border border-white/15 bg-[#111114] px-3 py-2 text-sm text-gray-100 outline-none placeholder:text-gray-500 focus:border-indigo-400 focus:ring-2 focus:ring-indigo-500/30"
        />
        <p className="mt-1.5 min-h-5 text-xs text-gray-500" aria-live="polite">
          {loading
            ? 'Searching videos…'
            : error || (items.length ? `${items.length} matching videos` : 'No matching videos')}
        </p>
        {error && (
          <button
            type="button"
            onClick={() => setRetryCount((count) => count + 1)}
            className="mt-2 rounded-lg border border-white/15 px-3 py-2 text-xs text-gray-200 transition hover:border-white/30 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-300"
          >
            Retry search
          </button>
        )}
      </div>
      <div>
        <label
          htmlFor="share-video-switcher"
          className="mb-1.5 block text-xs font-medium text-gray-400"
        >
          Open video report
        </label>
        <select
          id="share-video-switcher"
          value={video.id}
          onChange={(event) => {
            if (event.target.value && event.target.value !== video.id) onSwitch(event.target.value)
          }}
          className="w-full rounded-lg border border-white/15 bg-[#111114] px-3 py-2 text-sm text-gray-100 outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-500/30"
        >
          <option value={video.id}>{video.title}</option>
          {items
            .filter((item) => item.id !== video.id)
            .map((item) => (
              <option key={item.id} value={item.id}>
                {item.title}
              </option>
            ))}
        </select>
      </div>
    </div>
  )
}

function LoadingDetail() {
  return (
    <div role="status" className="space-y-5">
      <span className="sr-only">Loading video report…</span>
      <div aria-hidden="true" className="h-24 animate-pulse rounded-xl bg-white/[0.04]" />
      <div aria-hidden="true" className="h-44 animate-pulse rounded-xl bg-white/[0.04]" />
      <div aria-hidden="true" className="h-56 animate-pulse rounded-xl bg-white/[0.04]" />
    </div>
  )
}

export function ShareVideoDetail() {
  const { videoId } = useParams()
  const location = useLocation()
  const navigate = useNavigate()
  const reportState = readShareReportState(location.search)
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [retryCount, setRetryCount] = useState(0)
  const [eventsPage, setEventsPage] = useState(1)
  const [sharesPage, setSharesPage] = useState(1)
  const [creating, setCreating] = useState(false)
  const [busyAction, setBusyAction] = useState('')
  const [actionError, setActionError] = useState('')
  const [feedback, setFeedback] = useState('')
  const [fallbackLink, setFallbackLink] = useState('')
  const fallbackInput = useRef(null)

  const detailQuery = new URLSearchParams({
    from: reportState.from,
    to: reportState.to,
    eventsPage: String(eventsPage),
    eventsPageSize: String(PAGE_SIZE),
    sharesPage: String(sharesPage),
    sharesPageSize: String(PAGE_SIZE),
  }).toString()

  useEffect(() => {
    const controller = new AbortController()
    setLoading(true)
    setData(null)
    setError('')
    fetch(`/api/shares/videos/${videoId}?${detailQuery}`, {
      credentials: 'same-origin',
      cache: 'no-store',
      signal: controller.signal,
    })
      .then(async (response) => {
        if (!response.ok)
          throw new Error(await responseError(response, 'Unable to load video report.'))
        return response.json()
      })
      .then((result) => setData(result))
      .catch((requestError) => {
        if (!controller.signal.aborted)
          setError(requestError.message || 'Unable to load video report.')
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })
    return () => controller.abort()
  }, [videoId, detailQuery, retryCount])

  useEffect(() => {
    if (fallbackLink) {
      fallbackInput.current?.focus()
      fallbackInput.current?.select()
    }
  }, [fallbackLink])

  function switchVideo(nextVideoId) {
    navigate(shareVideoDetailPath(nextVideoId, reportState))
  }

  async function copyUrl(url) {
    try {
      await navigator.clipboard.writeText(url)
      setFallbackLink('')
      setFeedback('Link copied to clipboard.')
    } catch {
      setFallbackLink(url)
      setFeedback('Clipboard access is unavailable. The link is selected for manual copying.')
    }
  }

  async function handleCopy(share) {
    setBusyAction(share.id)
    setActionError('')
    setFeedback('')
    try {
      const result = await requestShareAction(share.id, 'copy')
      await copyUrl(result.url)
    } catch (requestError) {
      setActionError(requestError.message || 'Unable to copy this link.')
    } finally {
      setBusyAction('')
    }
  }

  async function handleCreate() {
    setCreating(true)
    setActionError('')
    setFeedback('')
    try {
      const response = await fetch('/api/shares', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ videoId }),
      })
      if (!response.ok)
        throw new Error(await responseError(response, 'Unable to create a share link.'))
      const result = await response.json()
      setSharesPage(1)
      setFeedback(`${result.share.label} created.`)
      await copyUrl(result.url)
      setRetryCount((count) => count + 1)
    } catch (requestError) {
      setActionError(requestError.message || 'Unable to create a share link.')
    } finally {
      setCreating(false)
    }
  }

  async function handleReplace(share) {
    const confirmed = window.confirm(
      `Replace “${share.label}”? Its current URL will stop working. Anyone using that URL will lose access.`,
    )
    if (!confirmed) return

    setBusyAction(share.id)
    setActionError('')
    setFeedback('')
    try {
      const result = await requestShareAction(share.id, 'replace')
      setFeedback(`${result.label} replaced. The old URL no longer works.`)
      await copyUrl(result.url)
      setRetryCount((count) => count + 1)
    } catch (requestError) {
      setActionError(requestError.message || 'Unable to replace this link.')
    } finally {
      setBusyAction('')
    }
  }

  async function handleRevoke(share) {
    const confirmed = window.confirm(
      `Revoke “${share.label}”? New playback requests will stop, but already buffered media cannot be recalled.`,
    )
    if (!confirmed) return

    setBusyAction(share.id)
    setActionError('')
    setFeedback('')
    try {
      await requestShareAction(share.id, 'revoke')
      setFeedback(`${share.label} revoked. New playback requests are blocked.`)
      setRetryCount((count) => count + 1)
    } catch (requestError) {
      setActionError(requestError.message || 'Unable to revoke this link.')
    } finally {
      setBusyAction('')
    }
  }

  const returnHref = shareReportPath(reportState)

  return (
    <section className="mx-auto max-w-7xl space-y-6">
      <header className="space-y-3">
        <Link
          to={returnHref}
          className="inline-flex rounded-sm text-sm font-medium text-indigo-300 underline decoration-indigo-300/40 underline-offset-4 transition hover:text-indigo-200 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-indigo-300"
        >
          Back to report
        </Link>
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-white">
            {data?.video.title || 'Video share report'}
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-gray-400">
            Link opens, playback starts, and estimated browsers are separate measures. An estimate
            represents a browser profile, not a person.
          </p>
        </div>
      </header>

      {data && <VideoSwitcher video={data.video} onSwitch={switchVideo} />}

      {actionError && (
        <p
          role="alert"
          className="rounded-lg border border-red-400/20 bg-red-400/[0.04] px-4 py-3 text-sm text-red-200"
        >
          {actionError}
        </p>
      )}
      {feedback && (
        <p role="status" className="text-sm text-emerald-200">
          {feedback}
        </p>
      )}
      {fallbackLink && (
        <section className="space-y-2 rounded-xl border border-indigo-300/20 bg-indigo-300/[0.04] p-4">
          <label
            htmlFor="share-link-fallback"
            className="block text-sm font-medium text-indigo-100"
          >
            Copy this link manually
          </label>
          <input
            id="share-link-fallback"
            ref={fallbackInput}
            readOnly
            value={fallbackLink}
            onFocus={(event) => event.target.select()}
            className="w-full rounded-lg border border-white/15 bg-black/30 px-3 py-2.5 text-sm text-gray-100 outline-none focus:border-indigo-400"
          />
          <button
            type="button"
            onClick={() => {
              fallbackInput.current?.focus()
              fallbackInput.current?.select()
            }}
            className="rounded-lg border border-white/15 px-3 py-2 text-sm text-gray-200 transition hover:border-white/30 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-300"
          >
            Select link
          </button>
        </section>
      )}

      {loading && <LoadingDetail />}
      {!loading && error && (
        <section className="rounded-xl border border-red-400/20 bg-red-400/[0.04] px-5 py-6">
          <h2 className="font-medium text-red-100">Video report unavailable</h2>
          <p className="mt-1 text-sm leading-6 text-red-200/80">{error}</p>
          <button
            type="button"
            onClick={() => setRetryCount((count) => count + 1)}
            className="mt-4 rounded-lg border border-red-200/25 px-3 py-2 text-sm font-medium text-red-100 transition hover:bg-red-200/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-200"
          >
            Retry
          </button>
        </section>
      )}

      {!loading && !error && data && (
        <>
          <dl className="grid grid-cols-2 gap-y-4 border-y border-white/10 py-4 sm:grid-cols-3 lg:grid-cols-5">
            <SummaryMetric label="Active links" value={data.metrics.activeShareCount} />
            <SummaryMetric label="Link opens" value={data.metrics.linkOpens} />
            <SummaryMetric label="Playback starts" value={data.metrics.playbackStarts} />
            <SummaryMetric label="Estimated browsers" value={data.metrics.estimatedDevices} />
            <SummaryMetric
              label="Last activity"
              value={formatTimestamp(data.metrics.lastActivity)}
            />
          </dl>

          <section aria-labelledby="share-links-heading" className="space-y-4">
            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
              <div>
                <h2 id="share-links-heading" className="text-lg font-semibold text-white">
                  Share links
                </h2>
                <p className="mt-1 text-sm text-gray-400">
                  Each link keeps its label and history when an old URL is explicitly replaced.
                </p>
              </div>
              <button
                type="button"
                onClick={handleCreate}
                disabled={creating}
                className="self-start rounded-lg bg-indigo-500 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-300 disabled:cursor-wait disabled:opacity-50 sm:self-auto"
              >
                {creating ? 'Creating link…' : 'Create share link'}
              </button>
            </div>

            {data.shares.items.length === 0 ? (
              <p className="rounded-xl border border-white/10 bg-white/[0.025] px-5 py-6 text-sm text-gray-400">
                No share links for this video yet. Create one to start tracking link opens and
                playback starts.
              </p>
            ) : (
              <ul className="divide-y divide-white/10 rounded-xl border border-white/10">
                {data.shares.items.map((share) => (
                  <li key={share.id} className="space-y-4 p-4 sm:p-5">
                    <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                      <div className="min-w-0 space-y-1">
                        <h3 className="truncate font-medium text-white">{share.label}</h3>
                        <p className="text-sm text-gray-400">
                          Created {formatTimestamp(share.createdAt)}
                          {share.revokedAt && ` · Revoked ${formatTimestamp(share.revokedAt)}`}
                        </p>
                      </div>
                      <span
                        className={`self-start rounded-full border px-2.5 py-1 text-xs font-medium ${
                          share.status === 'active'
                            ? 'border-emerald-300/20 bg-emerald-300/[0.06] text-emerald-200'
                            : 'border-white/10 bg-white/[0.03] text-gray-400'
                        }`}
                      >
                        {share.status === 'active' ? 'Active' : 'Revoked'}
                      </span>
                    </div>

                    <dl className="grid grid-cols-2 gap-3 border-y border-white/[0.08] py-3 sm:grid-cols-4">
                      {[
                        ['Link opens', share.linkOpens],
                        ['Playback starts', share.playbackStarts],
                        ['Estimated browsers', share.estimatedDevices],
                        ['Last activity', formatTimestamp(share.lastActivity)],
                      ].map(([label, value]) => (
                        <div key={label}>
                          <dt className="text-xs text-gray-400">{label}</dt>
                          <dd className="mt-1 text-sm font-medium tabular-nums text-gray-200">
                            {typeof value === 'number' ? value.toLocaleString() : value}
                          </dd>
                        </div>
                      ))}
                    </dl>

                    {share.status === 'active' && (
                      <div className="flex flex-wrap gap-2">
                        {share.canCopy ? (
                          <button
                            type="button"
                            onClick={() => handleCopy(share)}
                            disabled={busyAction === share.id}
                            className="rounded-lg border border-white/15 px-3 py-2 text-sm font-medium text-gray-200 transition hover:border-white/30 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-300 disabled:cursor-wait disabled:opacity-50"
                          >
                            {busyAction === share.id ? 'Working…' : 'Copy link'}
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleReplace(share)}
                            disabled={busyAction === share.id}
                            className="rounded-lg border border-amber-300/25 px-3 py-2 text-sm font-medium text-amber-100 transition hover:border-amber-200/50 hover:bg-amber-300/[0.06] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-200 disabled:cursor-wait disabled:opacity-50"
                          >
                            {busyAction === share.id ? 'Working…' : 'Replace legacy link'}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleRevoke(share)}
                          disabled={busyAction === share.id}
                          className="rounded-lg border border-white/15 px-3 py-2 text-sm text-gray-300 transition hover:border-red-300/40 hover:text-red-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-300 disabled:cursor-wait disabled:opacity-50"
                        >
                          Revoke
                        </button>
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            )}
            <Paginator
              label="Share links"
              page={data.shares.page}
              pageSize={data.shares.pageSize}
              total={data.shares.total}
              hasMore={data.shares.hasMore}
              onPage={setSharesPage}
            />
          </section>

          <section aria-labelledby="activity-heading" className="space-y-4">
            <div>
              <h2 id="activity-heading" className="text-lg font-semibold text-white">
                Activity trace
              </h2>
              <p className="mt-1 text-sm text-gray-400">
                Opens and playback starts are listed separately; previews can count as opens.
              </p>
            </div>
            {data.events.items.length === 0 ? (
              <p className="rounded-xl border border-white/10 bg-white/[0.025] px-5 py-6 text-sm text-gray-400">
                No activity in this date range. Try a wider range or share this video.
              </p>
            ) : (
              <ol className="divide-y divide-white/[0.08] rounded-xl border border-white/10">
                {data.events.items.map((event) => (
                  <li
                    key={event.id}
                    className="flex flex-col gap-1.5 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-gray-200">
                        {event.type === 'link_opened' ? 'Link opened' : 'Playback started'}
                      </p>
                      <p className="truncate text-xs text-gray-500">{event.shareLabel}</p>
                    </div>
                    <time
                      dateTime={event.occurredAt}
                      className="shrink-0 text-sm tabular-nums text-gray-400"
                    >
                      {formatTimestamp(event.occurredAt)}
                    </time>
                  </li>
                ))}
              </ol>
            )}
            <Paginator
              label="Activity trace"
              page={data.events.page}
              pageSize={data.events.pageSize}
              total={data.events.total}
              hasMore={data.events.hasMore}
              onPage={setEventsPage}
            />
          </section>
        </>
      )}
    </section>
  )
}
