import { useEffect, useRef } from 'react'
import { useLocation, useParams, useNavigate } from 'react-router'
import { VideoPlayer, PlaybackProvider } from '@/components/player'
import { useLibraryVideoNavigation } from '@/features/library/navigation/useLibraryVideoNavigation'
import {
  getVideoFolderPath,
  shouldPrepareDirectVideoFallback,
} from '@/features/library/navigation/libraryNavigation'
import { libraryPath, ROUTES } from '@/config/routes'

export function VideoPlayerPage({ libraryIndex }) {
  const { videoId } = useParams()
  const navigate = useNavigate()
  const location = useLocation()
  const fallbackPreparedFor = useRef(null)

  const video = libraryIndex.videosById.get(String(videoId))
  const { containerRef, wrapNotice } = useLibraryVideoNavigation({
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

        <div ref={containerRef} className="relative flex-1 min-h-0">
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

        <div className="flex flex-col gap-2 mt-4 shrink-0">
          <h1 className="text-2xl font-bold text-white">{video.title || video.name}</h1>
          {video.description && <p className="text-gray-400">{video.description}</p>}
        </div>
      </div>
    </PlaybackProvider>
  )
}
