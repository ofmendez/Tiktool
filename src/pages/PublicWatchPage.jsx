import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router'
import { PlaybackProvider } from '@/components/player/PlaybackContext'
import { VideoPlayer } from '@/components/player/VideoPlayer'
import { PrivacyPolicyPage, APPROVED_SHARE_ANALYTICS_NOTICE } from './PrivacyPolicyPage.jsx'
import {
  getShareAnalyticsDeviceId,
  isShareAnalyticsOptedOut,
  setShareAnalyticsOptOut,
} from './shareDevicePreference.js'
import {
  markPublicPlaybackMilestone,
  resetPublicPlaybackMilestones,
} from '@/components/player/publicPlaybackMilestones'

const STATE_COPY = {
  invalid: {
    heading: 'Este enlace no está disponible',
    message:
      'La sesión de reproducción ha caducado o ya no está activa. Vuelve a abrir el enlace compartido original para crear una sesión nueva.',
    action: 'Volver al enlace original',
  },
  revoked: {
    heading: 'Este enlace ya no está disponible',
    message: 'La persona que lo compartió ha desactivado el acceso a este video.',
  },
  offline: {
    heading: 'El video no está disponible temporalmente',
    message: 'Inténtalo de nuevo cuando el servicio de video vuelva a estar disponible.',
    action: 'Reintentar',
  },
}

function reopenOriginalShare() {
  window.history.back()
}

export function PublicWatchPage() {
  const location = useLocation()
  const [searchParams] = useSearchParams()
  const requestedState = searchParams.get('state')
  const [status, setStatus] = useState(
    requestedState === 'invalid' || requestedState === 'revoked' ? requestedState : 'checking',
  )
  const playbackStarted = useRef(false)
  const [deviceAnalyticsEnabled, setDeviceAnalyticsEnabled] = useState(false)
  const [analyticsOptedOut, setAnalyticsOptedOut] = useState(() => isShareAnalyticsOptedOut())
  const [preferenceMessage, setPreferenceMessage] = useState('')

  useEffect(() => {
    document.title =
      location.pathname === '/privacy'
        ? 'Política de privacidad | LocalStream'
        : 'Video compartido | LocalStream'
    if (location.pathname === '/privacy') return undefined
    if (status !== 'checking') return undefined

    const controller = new AbortController()
    const timeout = window.setTimeout(() => {
      controller.abort()
      setStatus('offline')
    }, 10_000)
    resetPublicPlaybackMilestones()
    fetch('/api/public/playback/session', {
      credentials: 'same-origin',
      cache: 'no-store',
      signal: controller.signal,
    })
      .then(async (response) => {
        window.clearTimeout(timeout)
        if (response.ok) {
          const body = await response.json()
          markPublicPlaybackMilestone('session-ready')
          setDeviceAnalyticsEnabled(body.deviceAnalyticsEnabled === true)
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

    return () => {
      window.clearTimeout(timeout)
      controller.abort()
    }
  }, [location.pathname, status])

  useEffect(() => {
    setAnalyticsOptedOut(isShareAnalyticsOptedOut())
  }, [location.pathname])

  const recordPlaybackStart = useCallback(() => {
    if (playbackStarted.current) return
    playbackStarted.current = true
    const body = {}
    if (deviceAnalyticsEnabled) {
      body.deviceAnalyticsOptOut = analyticsOptedOut
      if (!analyticsOptedOut) {
        const deviceId = getShareAnalyticsDeviceId()
        if (deviceId) body.deviceId = deviceId
      }
    }
    fetch('/api/public/playback/start', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }).catch(() => {})
  }, [analyticsOptedOut, deviceAnalyticsEnabled])

  function toggleAnalyticsPreference() {
    const nextOptOut = !analyticsOptedOut
    if (!setShareAnalyticsOptOut(nextOptOut)) {
      setAnalyticsOptedOut(true)
      setPreferenceMessage(
        'No se pudo usar el almacenamiento del navegador; las estimaciones se mantienen desactivadas.',
      )
      return
    }
    setAnalyticsOptedOut(nextOptOut)
    setPreferenceMessage(
      nextOptOut
        ? 'Las estimaciones del navegador están desactivadas. El video seguirá reproduciéndose con normalidad.'
        : 'Las estimaciones del navegador podrán incluirse en futuros inicios de reproducción.',
    )
  }

  if (location.pathname === '/privacy') return <PrivacyPolicyPage />

  const stateCopy = STATE_COPY[status]

  return (
    <main className="flex min-h-screen flex-col bg-[#09090b] px-4 py-8 font-sans text-gray-100 sm:px-6 sm:py-12">
      <div className="mx-auto flex w-full max-w-5xl flex-1 flex-col">
        <header className="mb-6 flex items-center justify-between border-b border-white/10 pb-5">
          <p className="text-sm font-semibold tracking-wide text-gray-200"></p>
        </header>

        {status === 'checking' && (
          <div
            className="flex flex-1 items-center justify-center text-sm text-gray-400"
            role="status"
          >
            Comprobando el enlace compartido…
          </div>
        )}

        {stateCopy && (
          <section className="flex flex-1 flex-col items-center justify-center gap-3 text-center">
            <h1 className="text-xl font-semibold text-white">{stateCopy.heading}</h1>
            <p className="max-w-md text-sm leading-6 text-gray-400">{stateCopy.message}</p>
            {status === 'invalid' && (
              <button
                type="button"
                onClick={reopenOriginalShare}
                className="mt-2 rounded-lg border border-white/20 px-4 py-2 text-sm font-medium text-white hover:border-white/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-300"
              >
                {stateCopy.action}
              </button>
            )}
            {status === 'offline' && (
              <button
                type="button"
                onClick={() => setStatus('checking')}
                className="mt-2 rounded-lg border border-white/20 px-4 py-2 text-sm font-medium text-white hover:border-white/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-300"
              >
                {stateCopy.action}
              </button>
            )}
          </section>
        )}

        {status === 'ready' && (
          <section className="flex flex-1 flex-col">
            <aside
              aria-label="Aviso de privacidad"
              className="mb-5 flex flex-col justify-between gap-4 rounded-xl border border-white/10 bg-white/[0.025] p-4 sm:flex-row sm:items-center sm:p-5"
            >
              <p lang="es" className="max-w-3xl text-sm leading-6 text-gray-300">
                {APPROVED_SHARE_ANALYTICS_NOTICE} Consulta los detalles en nuestra{' '}
                <Link
                  to="/privacy"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-indigo-300 underline decoration-indigo-300/40 underline-offset-4 hover:text-indigo-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-300"
                  aria-label="Abrir la Política de Privacidad en una pestaña nueva"
                >
                  Política de Privacidad
                </Link>
                .
              </p>
              {deviceAnalyticsEnabled ? (
                <div className="shrink-0 space-y-1">
                  <button
                    type="button"
                    onClick={toggleAnalyticsPreference}
                    className="rounded-lg border border-white/15 px-3 py-2 text-sm font-medium text-gray-200 transition hover:border-white/30 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-300"
                  >
                    {analyticsOptedOut
                      ? 'Permitir estimaciones del navegador'
                      : 'Desactivar estimaciones del navegador'}
                  </button>
                  <p role="status" aria-live="polite" className="text-xs text-gray-500">
                    {preferenceMessage ||
                      (analyticsOptedOut
                        ? 'Las estimaciones del navegador están desactivadas.'
                        : 'Desactivar esta opción no afecta a la reproducción.')}
                  </p>
                </div>
              ) : (
                <p role="status" className="shrink-0 text-xs text-gray-500">
                  Las estimaciones del navegador están desactivadas.
                </p>
              )}
            </aside>
            <div className="mb-4"></div>
            <PlaybackProvider>
              <VideoPlayer
                src="/api/public/playback/manifest.m3u8"
                videoId="shared-video"
                onPlaybackStart={recordPlaybackStart}
                onReopenShare={reopenOriginalShare}
                className="aspect-video w-full"
              />
            </PlaybackProvider>
          </section>
        )}
      </div>
    </main>
  )
}
