import { useEffect, useRef, useState } from 'react'
import { useLocation, useParams, useNavigate } from 'react-router'
import { VideoPlayer, PlaybackProvider } from '@/components/player'
import { useLibraryVideoNavigation } from '@/features/library/navigation/useLibraryVideoNavigation'
import {
  getVideoFolderPath,
  shouldPrepareDirectVideoFallback,
} from '@/features/library/navigation/libraryNavigation'
import { libraryPath, ROUTES } from '@/config/routes'
import { requestShareCreation } from './shareActions.js'
import './VideoPlayerPage.css'

function CreateShareLinkAction({ videoId }) {
  const [creating, setCreating] = useState(false)
  const [feedback, setFeedback] = useState('')
  const [error, setError] = useState('')
  const [fallbackLink, setFallbackLink] = useState('')
  const fallbackInput = useRef(null)

  useEffect(() => {
    if (!fallbackLink) return
    fallbackInput.current?.focus()
    fallbackInput.current?.select()
  }, [fallbackLink])

  async function handleCreate() {
    setCreating(true)
    setFeedback('')
    setError('')
    setFallbackLink('')

    try {
      const result = await requestShareCreation(videoId)
      if (typeof result?.url !== 'string' || !result.url) {
        throw new Error('The share link was created, but its URL was not returned.')
      }

      try {
        if (!navigator.clipboard?.writeText) throw new Error('Clipboard access is unavailable.')
        await navigator.clipboard.writeText(result.url)
        setFeedback('Share link created and copied to the clipboard.')
      } catch {
        setFallbackLink(result.url)
        setFeedback('Share link created. Copy it from the field below.')
      }
    } catch (requestError) {
      setError(requestError.message || 'Unable to create a share link.')
    } finally {
      setCreating(false)
    }
  }

  return (
    <div className="flex min-w-0 flex-col items-start gap-2 sm:items-end">
      <button
        type="button"
        onClick={handleCreate}
        disabled={creating}
        aria-busy={creating}
        className="inline-flex shrink-0 items-center gap-2 rounded-lg border border-white/15 px-3 py-2 text-sm font-medium text-gray-200 transition hover:border-white/30 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-300 disabled:cursor-wait disabled:opacity-50"
      >
        <svg
          aria-hidden="true"
          className="h-4 w-4"
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={1.8}
            d="M10 13a5 5 0 0 0 7.07 0l3-3A5 5 0 0 0 13 2.93l-1.72 1.71M14 11a5 5 0 0 0-7.07 0l-3 3A5 5 0 0 0 11 21.07l1.71-1.72"
          />
        </svg>
        {creating ? 'Creating link…' : 'Create share link'}
      </button>

      {feedback && (
        <p
          role="status"
          aria-live="polite"
          className="max-w-sm text-sm text-gray-300 sm:text-right"
        >
          {feedback}
        </p>
      )}
      {error && (
        <p role="alert" className="max-w-sm text-sm text-red-300 sm:text-right">
          {error}
        </p>
      )}
      {fallbackLink && (
        <input
          ref={fallbackInput}
          type="text"
          readOnly
          aria-label="Share link. Select and copy it."
          value={fallbackLink}
          onFocus={(event) => event.currentTarget.select()}
          className="w-full max-w-sm rounded-md border border-white/15 bg-[#111114] px-3 py-2 text-sm text-gray-200 outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-500/30"
        />
      )}
    </div>
  )
}

export function VideoPlayerPage({ libraryIndex }) {
  const { videoId } = useParams()
  const navigate = useNavigate()
  const location = useLocation()
  const fallbackPreparedFor = useRef(null)

  const video = libraryIndex.videosById.get(String(videoId))
  const {
    containerRef,
    wrapNotice,
    enabled: libraryNavigationEnabled,
  } = useLibraryVideoNavigation({
    libraryIndex,
    locationState: location.state,
    videoId,
    navigate,
  })

  useEffect(() => {
    if (
      !shouldPrepareDirectVideoFallback(video, location.state, videoId, fallbackPreparedFor.current)
    )
      return

    fallbackPreparedFor.current = videoId
    const folderPath = getVideoFolderPath(video)
    const fallbackPath = folderPath ? libraryPath(folderPath) : ROUTES.home

    navigate(fallbackPath, {
      replace: true,
      state: { directVideoReturn: { videoId } },
    })
    navigate(`${location.pathname}${location.search}${location.hash}`, {
      state: { directFallbackPreparedFor: videoId },
    })
  }, [location, navigate, video, videoId])

  if (!video) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[50vh] text-gray-400">
        <p className="mb-4">Video not found</p>
        <button
          onClick={() => navigate('/')}
          className="px-4 py-2 bg-indigo-600 rounded-lg hover:bg-indigo-700"
        >
          Back to Library
        </button>
      </div>
    )
  }

  return (
    <PlaybackProvider>
      <div className="flex flex-col h-[calc(100vh-7rem)] sm:h-[calc(100vh-8rem)]">
        <button
          onClick={() => navigate(-1)}
          className="flex items-center gap-2 text-gray-400 hover:text-white transition-colors mb-4 shrink-0"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M15 19l-7-7 7-7"
            />
          </svg>
          Back
        </button>

        <div className="library-video-transition-viewport relative flex-1 min-h-0">
          <div
            ref={containerRef}
            className={`library-video-transition-stage absolute inset-0 ${
              libraryNavigationEnabled ? 'is-enabled' : ''
            }`}
          >
            <VideoPlayer
              key={video.id || video.videoId}
              videoId={video.id || video.videoId}
              src={video.directPlaybackUrl || video.url || video.src}
              fallbackSrc={video.directPlaybackUrl ? video.url : undefined}
              poster={video.thumbnailUrl || video.thumbnail || video.poster}
              autoPlay={Boolean(location.state?.libraryOriginKey)}
              playbackStartTime={location.state?.playbackStartTime}
              className="w-full h-full"
            >
              {wrapNotice && (
                <div
                  role="status"
                  aria-live="polite"
                  className="pointer-events-none absolute left-1/2 top-4 z-30 -translate-x-1/2 rounded-lg border border-white/15 bg-black/85 px-4 py-2 text-center text-sm text-white shadow-lg"
                >
                  {wrapNotice}
                </div>
              )}
            </VideoPlayer>
          </div>
        </div>

        <div className="mt-4 flex shrink-0 flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0 space-y-2">
            <h1 className="text-2xl font-bold text-white">{video.title || video.name}</h1>
            {video.description && <p className="text-gray-400">{video.description}</p>}
          </div>
          <CreateShareLinkAction videoId={video.id || video.videoId} />
        </div>
      </div>
    </PlaybackProvider>
  )
}
