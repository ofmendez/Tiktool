import { useEffect, useMemo, useRef, useState } from 'react'

function formatTimestamp(value) {
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(value))
}

async function readError(response, fallback) {
  try {
    const body = await response.json()
    return typeof body.error === 'string' ? body.error : fallback
  } catch {
    return fallback
  }
}

export function ShareManagerPage({ videos }) {
  const localVideos = useMemo(
    () => videos.filter((video) => video.sourceType === 'local'),
    [videos],
  )
  const [selectedVideoId, setSelectedVideoId] = useState('')
  const [shares, setShares] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [isCreating, setIsCreating] = useState(false)
  const [pendingRevoke, setPendingRevoke] = useState('')
  const [createdLink, setCreatedLink] = useState(null)
  const [copyFeedback, setCopyFeedback] = useState('')
  const [feedback, setFeedback] = useState('')
  const [error, setError] = useState('')
  const linkInputRef = useRef(null)

  useEffect(() => {
    const controller = new AbortController()

    async function loadShares() {
      try {
        const response = await fetch('/api/shares', {
          credentials: 'same-origin',
          cache: 'no-store',
          signal: controller.signal,
        })
        if (!response.ok) throw new Error(await readError(response, 'Unable to load shares.'))
        setShares(await response.json())
      } catch (loadError) {
        if (!controller.signal.aborted) setError(loadError.message || 'Unable to load shares.')
      } finally {
        if (!controller.signal.aborted) setIsLoading(false)
      }
    }

    loadShares()
    return () => controller.abort()
  }, [])

  async function handleCreate(event) {
    event.preventDefault()
    if (!selectedVideoId) return

    setIsCreating(true)
    setError('')
    setFeedback('')
    setCopyFeedback('')
    setCreatedLink(null)

    try {
      const response = await fetch('/api/shares', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ videoId: selectedVideoId }),
      })
      if (!response.ok) throw new Error(await readError(response, 'Unable to create a share link.'))

      const result = await response.json()
      setCreatedLink(result)
      setShares((current) => [result.share, ...current])
      setFeedback(
        'Link created. Copy it now; it will not be shown again after you leave this page.',
      )
    } catch (createError) {
      setError(createError.message || 'Unable to create a share link.')
    } finally {
      setIsCreating(false)
    }
  }

  async function handleCopy() {
    if (!createdLink?.url) return
    try {
      await navigator.clipboard.writeText(createdLink.url)
      setCopyFeedback('Link copied.')
    } catch {
      linkInputRef.current?.focus()
      linkInputRef.current?.select()
      setCopyFeedback('Select the link and copy it.')
    }
  }

  async function handleRevoke(share) {
    const confirmed = window.confirm(
      `Revoke the link for “${share.videoName}”? New playback requests will stop, but already buffered media cannot be recalled.`,
    )
    if (!confirmed) return

    setPendingRevoke(share.id)
    setError('')
    setFeedback('')
    try {
      const response = await fetch(`/api/shares/${share.id}`, {
        method: 'DELETE',
        credentials: 'same-origin',
      })
      if (!response.ok) throw new Error(await readError(response, 'Unable to revoke this link.'))

      const result = await response.json()
      setShares((current) =>
        current.map((item) =>
          item.id === share.id ? { ...item, status: 'revoked', revokedAt: result.revokedAt } : item,
        ),
      )
      setFeedback('Share revoked. New playback requests are blocked.')
    } catch (revokeError) {
      setError(revokeError.message || 'Unable to revoke this link.')
    } finally {
      setPendingRevoke('')
    }
  }

  return (
    <section className="mx-auto max-w-4xl space-y-8">
      <header className="space-y-2">
        <h1 className="text-2xl font-semibold text-white">Share links</h1>
        <p className="max-w-2xl text-sm leading-6 text-gray-400">
          Create a private link for someone to watch. Anyone with an active link can view that video
          without signing in.
        </p>
      </header>

      <form
        onSubmit={handleCreate}
        className="space-y-4 rounded-xl border border-white/10 bg-white/[0.03] p-5"
      >
        <div className="space-y-2">
          <label htmlFor="share-video" className="block text-sm font-medium text-gray-200">
            Choose a video
          </label>
          <select
            id="share-video"
            required
            value={selectedVideoId}
            onChange={(event) => setSelectedVideoId(event.target.value)}
            disabled={localVideos.length === 0 || isCreating}
            className="w-full rounded-lg border border-white/15 bg-[#111114] px-3 py-2.5 text-gray-100 outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-500/30 disabled:opacity-60"
          >
            <option value="">Select a video</option>
            {localVideos.map((video) => (
              <option key={video.id} value={video.id}>
                {video.name}
              </option>
            ))}
          </select>
          {localVideos.length === 0 && (
            <p className="text-sm text-gray-400">No local videos are available to share.</p>
          )}
        </div>

        <button
          type="submit"
          disabled={!selectedVideoId || isCreating}
          className="rounded-lg bg-indigo-500 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-300 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isCreating ? 'Creating link…' : 'Create share link'}
        </button>
      </form>

      {createdLink && (
        <section
          aria-label="New share link"
          className="space-y-3 rounded-xl border border-indigo-400/30 bg-indigo-500/[0.08] p-5"
        >
          <h2 className="font-medium text-white">Your new link</h2>
          <p className="text-sm leading-6 text-gray-300">
            Save or send this link now. For security, it will not appear in the share list later.
          </p>
          <div className="flex flex-col gap-2 sm:flex-row">
            <input
              ref={linkInputRef}
              aria-label="New share URL"
              readOnly
              value={createdLink.url}
              onFocus={(event) => event.target.select()}
              className="min-w-0 flex-1 rounded-lg border border-white/15 bg-black/30 px-3 py-2.5 text-sm text-gray-100 outline-none focus:border-indigo-400"
            />
            <button
              type="button"
              onClick={handleCopy}
              className="rounded-lg border border-white/15 px-4 py-2.5 text-sm font-medium text-white transition hover:border-white/30 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-300"
            >
              Copy link
            </button>
          </div>
          {copyFeedback && (
            <p role="status" className="text-sm text-indigo-200">
              {copyFeedback}
            </p>
          )}
        </section>
      )}

      {feedback && (
        <p role="status" className="text-sm text-emerald-300">
          {feedback}
        </p>
      )}
      {error && (
        <p role="alert" className="text-sm text-red-300">
          {error}
        </p>
      )}

      <section aria-labelledby="share-list-heading" className="space-y-4">
        <div className="flex items-baseline justify-between gap-4">
          <h2 id="share-list-heading" className="text-lg font-semibold text-white">
            Existing links
          </h2>
          <span className="text-sm text-gray-400">{shares.length}</span>
        </div>

        {isLoading && <p className="text-sm text-gray-400">Loading share links…</p>}
        {!isLoading && shares.length === 0 && (
          <p className="rounded-xl border border-white/10 px-5 py-6 text-sm text-gray-400">
            No links yet. Choose a video above to create the first one.
          </p>
        )}

        <ul className="divide-y divide-white/10">
          {shares.map((share) => (
            <li key={share.id} className="space-y-4 py-5 first:pt-1">
              <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                <div className="min-w-0 space-y-1">
                  <h3 className="truncate font-medium text-white">{share.videoName}</h3>
                  <p className="text-sm text-gray-400">
                    Created {formatTimestamp(share.createdAt)}
                    {share.revokedAt && ` · Revoked ${formatTimestamp(share.revokedAt)}`}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <span
                    className={
                      share.status === 'active'
                        ? 'text-sm font-medium text-emerald-300'
                        : 'text-sm font-medium text-gray-400'
                    }
                  >
                    {share.status === 'active' ? 'Active' : 'Revoked'}
                  </span>
                  {share.status === 'active' && (
                    <button
                      type="button"
                      onClick={() => handleRevoke(share)}
                      disabled={pendingRevoke === share.id}
                      className="rounded-lg border border-white/15 px-3 py-2 text-sm text-gray-200 transition hover:border-red-400/50 hover:text-red-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-300 disabled:cursor-wait disabled:opacity-50"
                    >
                      {pendingRevoke === share.id ? 'Revoking…' : 'Revoke'}
                    </button>
                  )}
                </div>
              </div>

              {share.events?.length > 0 && (
                <div className="space-y-2">
                  <h4 className="text-sm font-medium text-gray-300">Access history</h4>
                  <ul className="space-y-1.5 text-sm text-gray-400">
                    {share.events.map((event, index) => (
                      <li key={`${event.type}-${event.occurredAt}-${index}`}>
                        <span className="text-gray-200">
                          {event.type === 'link_opened' ? 'Link opened' : 'Playback started'}
                        </span>
                        {' · '}
                        {formatTimestamp(event.occurredAt)}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </li>
          ))}
        </ul>
        <p className="text-xs leading-5 text-gray-500">
          Link opens can include link-preview crawlers and do not identify a person. Revocation
          blocks new media requests; it cannot recall content already delivered or buffered.
        </p>
      </section>
    </section>
  )
}
