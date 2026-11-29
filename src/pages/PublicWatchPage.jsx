import { useCallback, useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router'
import { PlaybackProvider } from '@/components/player/PlaybackContext'
import { VideoPlayer } from '@/components/player/VideoPlayer'

const STATE_COPY = {
  invalid: {
    heading: 'This link is not available',
    message: 'The share link may be incorrect or no longer available.',
  },
  revoked: {
    heading: 'This link has been revoked',
    message: 'The owner has turned off access to this shared video.',
  },
  offline: {
    heading: 'Video is temporarily unavailable',
    message: 'The local video host may be offline. Try again when it is reachable.',
  },
}

export function PublicWatchPage() {
  const [searchParams] = useSearchParams()
  const requestedState = searchParams.get('state')
  const [status, setStatus] = useState(
    requestedState === 'invalid' || requestedState === 'revoked' ? requestedState : 'checking',
  )
  const playbackStarted = useRef(false)

  useEffect(() => {
    document.title = 'Shared video | LocalStream'
    if (status !== 'checking') return undefined

    const controller = new AbortController()
    fetch('/api/public/playback/session', {
      credentials: 'same-origin',
      cache: 'no-store',
      signal: controller.signal,
    })
      .then(async (response) => {
        if (response.ok) {
          setStatus('ready')
          return
        }
        let body = {}
        try {
          body = await response.json()
        } catch {
          // Use the status code if the response has no JSON body.
        }
        setStatus(body.state || (response.status === 410 ? 'revoked' : 'invalid'))
      })
      .catch(() => {
        if (!controller.signal.aborted) setStatus('offline')
      })

    return () => controller.abort()
  }, [status])

  const recordPlaybackStart = useCallback(() => {
    if (playbackStarted.current) return
    playbackStarted.current = true
    fetch('/api/public/playback/start', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: '{}',
    }).catch(() => {})
  }, [])

  const stateCopy = STATE_COPY[status]

  return (
    <main className="flex min-h-screen flex-col bg-[#09090b] px-4 py-8 font-sans text-gray-100 sm:px-6 sm:py-12">
      <div className="mx-auto flex w-full max-w-5xl flex-1 flex-col">
        <header className="mb-6 flex items-center justify-between border-b border-white/10 pb-5">
          <p className="text-sm font-semibold tracking-wide text-gray-200">
            Local<span className="text-indigo-400">Stream</span>
          </p>
          <span className="text-xs text-gray-500">Shared video</span>
        </header>

        {status === 'checking' && (
          <div
            className="flex flex-1 items-center justify-center text-sm text-gray-400"
            role="status"
          >
            Checking this share link…
          </div>
        )}

        {stateCopy && (
          <section className="flex flex-1 flex-col items-center justify-center gap-3 text-center">
            <h1 className="text-xl font-semibold text-white">{stateCopy.heading}</h1>
            <p className="max-w-md text-sm leading-6 text-gray-400">{stateCopy.message}</p>
          </section>
        )}

        {status === 'ready' && (
          <section className="flex flex-1 flex-col">
            <div className="mb-4">
              <h1 className="text-xl font-semibold text-white">Shared video</h1>
              <p className="mt-1 text-sm text-gray-400">
                Press play to start watching. No account is required.
              </p>
            </div>
            <PlaybackProvider>
              <VideoPlayer
                src="/api/public/playback/manifest.m3u8"
                videoId="shared-video"
                forceCustomControls
                onPlaybackStart={recordPlaybackStart}
                className="aspect-video w-full"
              />
            </PlaybackProvider>
            <p className="mt-4 text-xs leading-5 text-gray-500">
              Segmented playback is not DRM and cannot prevent copying or screen recording.
            </p>
          </section>
        )}
      </div>
    </main>
  )
}
