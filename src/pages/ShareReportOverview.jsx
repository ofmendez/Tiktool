import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import {
  defaultShareReportRange,
  getShareReportEmptyState,
  readShareReportState,
  serializeShareReportState,
  shareReportPath,
  shareVideoDetailPath,
} from './shareReportState.js'

const SORT_OPTIONS = [
  ['playbackStarts', 'Playback starts'],
  ['linkOpens', 'Link opens'],
  ['estimatedDevices', 'Estimated devices'],
  ['activeShares', 'Active links'],
  ['lastActivity', 'Last activity'],
  ['title', 'Video title'],
]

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

function Metric({ label, value }) {
  return (
    <div className="min-w-0 border-l border-white/10 px-4 first:border-l-0 first:pl-0 last:pr-0">
      <dt className="text-xs font-medium text-gray-400">{label}</dt>
      <dd className="mt-1 text-lg font-semibold tabular-nums text-gray-100">
        {Number(value || 0).toLocaleString()}
      </dd>
    </div>
  )
}

function LoadingRows() {
  return (
    <div role="status" aria-label="Loading share report">
      <div aria-hidden="true" className="space-y-3">
        {Array.from({ length: 5 }, (_, index) => (
          <div
            key={index}
            className="h-[76px] animate-pulse rounded-lg border border-white/10 bg-white/[0.025]"
          />
        ))}
      </div>
    </div>
  )
}

function EmptyState({ state, updateState, onClear }) {
  const emptyState = getShareReportEmptyState(state, 0)
  if (emptyState === 'no-shares') {
    return (
      <section className="rounded-xl border border-white/10 bg-white/[0.025] px-6 py-10 text-center">
        <h2 className="text-base font-semibold text-white">No shared videos yet</h2>
        <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-gray-400">
          Browse your library, open a video, and create its first share link.
        </p>
        <button
          type="button"
          onClick={() => updateState({ scope: 'all' })}
          className="mt-5 rounded-lg bg-indigo-500 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-300"
        >
          Browse all videos
        </button>
      </section>
    )
  }

  if (emptyState === 'empty-library') {
    return (
      <section className="rounded-xl border border-white/10 bg-white/[0.025] px-6 py-10 text-center">
        <h2 className="text-base font-semibold text-white">Your video library is empty</h2>
        <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-gray-400">
          Add local videos to your library before creating share links.
        </p>
      </section>
    )
  }

  return (
    <section className="rounded-xl border border-white/10 bg-white/[0.025] px-6 py-10 text-center">
      <h2 className="text-base font-semibold text-white">No videos match these filters</h2>
      <p className="mt-2 text-sm leading-6 text-gray-400">
        Try a different title or clear the status and date filters.
      </p>
      <button
        type="button"
        onClick={onClear}
        className="mt-5 rounded-lg border border-white/15 px-4 py-2.5 text-sm font-medium text-gray-200 transition hover:border-white/30 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-300"
      >
        Clear filters
      </button>
    </section>
  )
}

function SummaryTable({ items, state, locationSearch }) {
  return (
    <>
      <div className="hidden overflow-hidden rounded-xl border border-white/10 md:block">
        <table className="w-full border-collapse text-left">
          <caption className="sr-only">Share activity by video</caption>
          <thead className="bg-white/[0.035] text-xs font-medium uppercase tracking-wide text-gray-400">
            <tr>
              <th scope="col" className="px-4 py-3.5 font-medium">
                Video
              </th>
              <th scope="col" className="px-3 py-3.5 text-right font-medium">
                Active links
              </th>
              <th scope="col" className="px-3 py-3.5 text-right font-medium">
                Link opens
              </th>
              <th scope="col" className="px-3 py-3.5 text-right font-medium">
                Playback starts
              </th>
              <th scope="col" className="px-3 py-3.5 text-right font-medium">
                Estimated browsers
              </th>
              <th scope="col" className="px-4 py-3.5 text-right font-medium">
                Last activity
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/[0.08]">
            {items.map((item) => (
              <tr key={item.id} className="transition hover:bg-white/[0.025]">
                <th scope="row" className="px-4 py-4 font-medium">
                  <Link
                    to={shareVideoDetailPath(item.id, locationSearch)}
                    aria-label={`View share report for ${item.title}`}
                    className="block max-w-[22rem] truncate text-sm text-gray-100 underline decoration-white/20 underline-offset-4 transition hover:text-white hover:decoration-indigo-300 focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-indigo-300"
                  >
                    {item.title}
                  </Link>
                </th>
                <td className="px-3 py-4 text-right text-sm tabular-nums text-gray-300">
                  {item.activeShareCount.toLocaleString()}
                </td>
                <td className="px-3 py-4 text-right text-sm tabular-nums text-gray-300">
                  {item.linkOpens.toLocaleString()}
                </td>
                <td className="px-3 py-4 text-right text-sm tabular-nums text-gray-300">
                  {item.playbackStarts.toLocaleString()}
                </td>
                <td className="px-3 py-4 text-right text-sm tabular-nums text-gray-300">
                  {item.estimatedDevices.toLocaleString()}
                </td>
                <td className="px-4 py-4 text-right text-sm text-gray-400">
                  {formatTimestamp(item.lastActivity)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ul className="space-y-3 md:hidden">
        {items.map((item) => (
          <li key={item.id} className="rounded-xl border border-white/10 bg-white/[0.025] p-4">
            <Link
              to={shareVideoDetailPath(item.id, locationSearch)}
              className="block truncate text-sm font-semibold text-white underline decoration-white/20 underline-offset-4 focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-indigo-300"
            >
              {item.title}
            </Link>
            <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3">
              {[
                ['Active links', item.activeShareCount],
                ['Link opens', item.linkOpens],
                ['Playback starts', item.playbackStarts],
                ['Estimated browsers', item.estimatedDevices],
              ].map(([label, value]) => (
                <div key={label}>
                  <dt className="text-xs text-gray-400">{label}</dt>
                  <dd className="mt-0.5 text-sm font-medium tabular-nums text-gray-200">
                    {Number(value).toLocaleString()}
                  </dd>
                </div>
              ))}
              <div className="col-span-2">
                <dt className="text-xs text-gray-400">Last activity</dt>
                <dd className="mt-0.5 text-sm text-gray-300">
                  {formatTimestamp(item.lastActivity)}
                </dd>
              </div>
            </dl>
          </li>
        ))}
      </ul>
      <p className="sr-only">Sorted by {SORT_OPTIONS.find(([key]) => key === state.sort)?.[1]}.</p>
    </>
  )
}

export function ShareReportOverview() {
  const location = useLocation()
  const navigate = useNavigate()
  const state = readShareReportState(location.search)
  const requestQuery = serializeShareReportState(state)
  const [searchText, setSearchText] = useState(state.q)
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [retryCount, setRetryCount] = useState(0)

  useEffect(() => setSearchText(state.q), [state.q])

  useEffect(() => {
    const controller = new AbortController()
    setLoading(true)
    setData(null)
    setError('')

    fetch(`/api/shares/report?${requestQuery}`, {
      credentials: 'same-origin',
      cache: 'no-store',
      signal: controller.signal,
    })
      .then(async (response) => {
        if (!response.ok) throw new Error(await responseError(response, 'Unable to load report.'))
        return response.json()
      })
      .then((result) => setData(result))
      .catch((requestError) => {
        if (!controller.signal.aborted) setError(requestError.message || 'Unable to load report.')
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })

    return () => controller.abort()
  }, [requestQuery, retryCount])

  function updateState(patch, resetPage = true) {
    const next = { ...state, ...patch, page: resetPage ? 1 : (patch.page ?? state.page) }
    navigate(shareReportPath(next), { replace: true })
  }

  function submitSearch(event) {
    event.preventDefault()
    updateState({ q: searchText.trim() })
  }

  function clearFilters() {
    updateState({
      scope: 'shared',
      q: '',
      status: 'all',
      ...defaultShareReportRange(),
      sort: 'playbackStarts',
      direction: 'desc',
    })
  }

  const start = data ? (data.page - 1) * data.pageSize + 1 : 0
  const end = data ? Math.min(data.page * data.pageSize, data.total) : 0
  const pageCount = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1

  return (
    <section className="mx-auto max-w-7xl space-y-6">
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div className="space-y-2">
          <h1 className="text-2xl font-semibold tracking-tight text-white">Share report</h1>
          <p className="max-w-2xl text-sm leading-6 text-gray-400">
            Review link activity by video. Link opens can include previews and are separate from
            playback starts.
          </p>
        </div>
        <div
          role="tablist"
          aria-label="Video report scope"
          className="inline-flex self-start rounded-lg border border-white/10 bg-white/[0.025] p-1 sm:self-auto"
        >
          {['shared', 'all'].map((scope) => (
            <button
              key={scope}
              type="button"
              role="tab"
              aria-selected={state.scope === scope}
              onClick={() => updateState({ scope })}
              className={`rounded-md px-3 py-2 text-sm font-medium transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-300 ${
                state.scope === scope
                  ? 'bg-indigo-500/20 text-indigo-100'
                  : 'text-gray-400 hover:text-white'
              }`}
            >
              {scope === 'shared' ? 'Shared' : 'All videos'}
            </button>
          ))}
        </div>
      </header>

      <form
        onSubmit={submitSearch}
        className="grid gap-3 rounded-xl border border-white/10 bg-white/[0.025] p-4 sm:grid-cols-2 lg:grid-cols-[minmax(14rem,1fr)_10rem_9rem_9rem_11rem_auto]"
      >
        <div className="sm:col-span-2 lg:col-span-1">
          <label
            htmlFor="share-report-search"
            className="mb-1.5 block text-xs font-medium text-gray-400"
          >
            Search videos
          </label>
          <div className="flex gap-2">
            <input
              id="share-report-search"
              type="search"
              value={searchText}
              onChange={(event) => setSearchText(event.target.value)}
              placeholder="Search by title"
              className="min-w-0 flex-1 rounded-lg border border-white/15 bg-[#111114] px-3 py-2 text-sm text-gray-100 outline-none placeholder:text-gray-500 focus:border-indigo-400 focus:ring-2 focus:ring-indigo-500/30"
            />
            <button
              type="submit"
              className="rounded-lg bg-indigo-500 px-3 py-2 text-sm font-semibold text-white transition hover:bg-indigo-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-300"
            >
              Search
            </button>
          </div>
        </div>
        <div>
          <label
            htmlFor="share-report-status"
            className="mb-1.5 block text-xs font-medium text-gray-400"
          >
            Link status
          </label>
          <select
            id="share-report-status"
            value={state.status}
            onChange={(event) => updateState({ status: event.target.value })}
            className="w-full rounded-lg border border-white/15 bg-[#111114] px-3 py-2 text-sm text-gray-100 outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-500/30"
          >
            <option value="all">All statuses</option>
            <option value="active">Has active links</option>
            <option value="revoked">Has revoked links</option>
          </select>
        </div>
        <div>
          <label
            htmlFor="share-report-from"
            className="mb-1.5 block text-xs font-medium text-gray-400"
          >
            From
          </label>
          <input
            id="share-report-from"
            type="date"
            value={state.from}
            max={state.to}
            onChange={(event) => updateState({ from: event.target.value })}
            className="w-full rounded-lg border border-white/15 bg-[#111114] px-3 py-2 text-sm text-gray-100 outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-500/30"
          />
        </div>
        <div>
          <label
            htmlFor="share-report-to"
            className="mb-1.5 block text-xs font-medium text-gray-400"
          >
            To
          </label>
          <input
            id="share-report-to"
            type="date"
            value={state.to}
            min={state.from}
            onChange={(event) => updateState({ to: event.target.value })}
            className="w-full rounded-lg border border-white/15 bg-[#111114] px-3 py-2 text-sm text-gray-100 outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-500/30"
          />
        </div>
        <div>
          <label
            htmlFor="share-report-sort"
            className="mb-1.5 block text-xs font-medium text-gray-400"
          >
            Sort by
          </label>
          <div className="flex gap-2">
            <select
              id="share-report-sort"
              value={state.sort}
              onChange={(event) => updateState({ sort: event.target.value })}
              className="min-w-0 flex-1 rounded-lg border border-white/15 bg-[#111114] px-3 py-2 text-sm text-gray-100 outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-500/30"
            >
              {SORT_OPTIONS.map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </select>
            <button
              type="button"
              aria-label={`Sort ${state.direction === 'asc' ? 'descending' : 'ascending'}`}
              onClick={() => updateState({ direction: state.direction === 'asc' ? 'desc' : 'asc' })}
              className="rounded-lg border border-white/15 px-3 py-2 text-sm text-gray-200 transition hover:border-white/30 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-300"
            >
              {state.direction === 'asc' ? 'Asc' : 'Desc'}
            </button>
          </div>
        </div>
      </form>

      {data && (
        <dl className="grid grid-cols-2 gap-y-4 border-y border-white/10 py-4 sm:grid-cols-4">
          <Metric label="Videos" value={data.summary.videos} />
          <Metric label="Active links" value={data.summary.activeShares} />
          <Metric label="Link opens" value={data.summary.linkOpens} />
          <Metric label="Playback starts" value={data.summary.playbackStarts} />
        </dl>
      )}

      {loading && <LoadingRows />}
      {!loading && error && (
        <section className="rounded-xl border border-red-400/20 bg-red-400/[0.04] px-5 py-6">
          <h2 className="font-medium text-red-100">Report unavailable</h2>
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
      {!loading && !error && data?.items.length === 0 && (
        <EmptyState state={state} updateState={updateState} onClear={clearFilters} />
      )}
      {!loading && !error && data?.items.length > 0 && (
        <>
          <SummaryTable items={data.items} state={state} locationSearch={location.search} />
          <footer className="flex flex-col justify-between gap-3 border-t border-white/10 pt-4 sm:flex-row sm:items-center">
            <p className="text-sm tabular-nums text-gray-400" aria-live="polite">
              Showing {start.toLocaleString()}–{end.toLocaleString()} of{' '}
              {data.total.toLocaleString()} videos
            </p>
            <nav aria-label="Video report pages" className="flex items-center gap-2">
              <button
                type="button"
                disabled={state.page <= 1}
                onClick={() => updateState({ page: state.page - 1 }, false)}
                className="rounded-lg border border-white/15 px-3 py-2 text-sm text-gray-200 transition hover:border-white/30 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-300 disabled:cursor-not-allowed disabled:opacity-40"
              >
                Previous
              </button>
              <span className="min-w-20 text-center text-sm tabular-nums text-gray-400">
                Page {state.page} of {pageCount}
              </span>
              <button
                type="button"
                disabled={!data.hasMore}
                onClick={() => updateState({ page: state.page + 1 }, false)}
                className="rounded-lg border border-white/15 px-3 py-2 text-sm text-gray-200 transition hover:border-white/30 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-300 disabled:cursor-not-allowed disabled:opacity-40"
              >
                Next
              </button>
            </nav>
          </footer>
        </>
      )}
    </section>
  )
}
