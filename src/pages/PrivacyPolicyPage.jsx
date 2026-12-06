import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { isShareAnalyticsOptedOut, setShareAnalyticsOptOut } from './shareDevicePreference.js'

export const APPROVED_SHARE_ANALYTICS_NOTICE =
  'Utilizamos tecnologías propias para recopilar datos técnicos y anónimos de navegación con el fin de garantizar el funcionamiento, seguridad y mejora continua de este sitio.'

export function PrivacyPolicyPage() {
  const [optedOut, setOptedOut] = useState(() => isShareAnalyticsOptedOut())
  const [message, setMessage] = useState('')
  const [deviceAnalyticsEnabled, setDeviceAnalyticsEnabled] = useState(null)
  const [hasActivePlaybackSession, setHasActivePlaybackSession] = useState(false)

  useEffect(() => {
    document.title = 'Política de privacidad | LocalStream'
    const controller = new AbortController()
    fetch('/api/public/playback/session', {
      credentials: 'same-origin',
      cache: 'no-store',
      signal: controller.signal,
    })
      .then(async (response) => {
        if (!response.ok) {
          setHasActivePlaybackSession(false)
          setDeviceAnalyticsEnabled(false)
          return
        }
        const body = await response.json()
        setHasActivePlaybackSession(true)
        setDeviceAnalyticsEnabled(body.deviceAnalyticsEnabled === true)
      })
      .catch(() => {
        setHasActivePlaybackSession(false)
        setDeviceAnalyticsEnabled(false)
      })
    return () => controller.abort()
  }, [])

  function togglePreference() {
    const nextOptOut = !optedOut
    if (!setShareAnalyticsOptOut(nextOptOut)) {
      setMessage('No se pudo usar el almacenamiento; las estimaciones se mantienen desactivadas.')
      return
    }
    setOptedOut(nextOptOut)
    setMessage(
      nextOptOut
        ? 'Las estimaciones del navegador están desactivadas. La reproducción continuará con normalidad.'
        : 'Las estimaciones del navegador podrán incluirse en futuros inicios de reproducción.',
    )
  }

  return (
    <main className="min-h-screen bg-[#09090b] px-4 py-8 font-sans text-gray-100 sm:px-6 sm:py-12">
      <article className="mx-auto max-w-3xl space-y-7">
        <Link
          to="/watch"
          className="inline-flex rounded-sm text-sm font-medium text-indigo-300 underline decoration-indigo-300/40 underline-offset-4 transition hover:text-indigo-200 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-indigo-300"
        >
          Volver al video compartido
        </Link>
        <header className="space-y-2 border-b border-white/10 pb-5">
          <h1 className="text-2xl font-semibold tracking-tight text-white">
            Política de privacidad
          </h1>
          <p className="text-sm leading-6 text-gray-400">Analítica de reproducción compartida</p>
        </header>

        <section aria-labelledby="privacy-notice-heading" className="space-y-3">
          <h2 id="privacy-notice-heading" className="text-lg font-semibold text-white">
            Aviso
          </h2>
          <p lang="es" className="text-sm leading-6 text-gray-300">
            {APPROVED_SHARE_ANALYTICS_NOTICE} Consulta los detalles en nuestra{' '}
            <a
              href="#analytics-details-heading"
              className="text-indigo-300 underline decoration-indigo-300/40 underline-offset-4 hover:text-indigo-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-300"
            >
              Política de Privacidad
            </a>
            .
          </p>
        </section>

        <section aria-labelledby="analytics-details-heading" className="space-y-3">
          <h2 id="analytics-details-heading" className="text-lg font-semibold text-white">
            Qué registra el reproductor compartido
          </h2>
          <p className="text-sm leading-6 text-gray-300">
            El servicio registra por separado las aperturas del enlace y los inicios de
            reproducción. Si la persona propietaria activa las estimaciones del navegador, el
            reproductor puede enviar un identificador aleatorio propio del navegador al iniciar la
            reproducción, salvo que desactives esta opción. El servidor conserva únicamente un hash
            con clave y versión durante un máximo de 30 días; después lo elimina. La estimación
            describe un perfil de navegador, no a una persona.
          </p>
          <p className="text-sm leading-6 text-gray-300">
            La base de datos de analítica no almacena la URL completa del enlace ni su token,
            señales directas del navegador, User-Agent, dirección IP o país aproximado. Desactivar
            esta opción no afecta a la reproducción; las aperturas y los inicios pueden seguir
            contabilizándose sin un identificador del navegador.
          </p>
        </section>

        <section
          aria-labelledby="browser-preference-heading"
          className="space-y-3 rounded-xl border border-white/10 bg-white/[0.025] p-5"
        >
          <h2 id="browser-preference-heading" className="font-semibold text-white">
            Preferencia de estimaciones del navegador
          </h2>
          <p className="text-sm leading-6 text-gray-400">
            No es necesario activar esta opción para reproducir el video. Puedes cambiar la
            preferencia de este navegador cuando esté disponible.
          </p>
          {deviceAnalyticsEnabled === true ? (
            <>
              <button
                type="button"
                onClick={togglePreference}
                className="rounded-lg border border-white/15 px-4 py-2.5 text-sm font-medium text-gray-100 transition hover:border-white/30 hover:bg-white/[0.04] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-300"
              >
                {optedOut
                  ? 'Permitir estimaciones del navegador'
                  : 'Desactivar estimaciones del navegador'}
              </button>
              <p aria-live="polite" role="status" className="min-h-5 text-sm text-gray-400">
                {message ||
                  (optedOut
                    ? 'Las estimaciones están desactivadas en este navegador.'
                    : 'Desactivar esta opción no afecta a la reproducción.')}
              </p>
            </>
          ) : (
            <p role="status" className="text-sm text-gray-400">
              {deviceAnalyticsEnabled === null
                ? 'Consultando la disponibilidad de las estimaciones del navegador…'
                : hasActivePlaybackSession
                  ? 'Las estimaciones del navegador están desactivadas para esta reproducción.'
                  : 'La preferencia solo está disponible durante una sesión de reproducción activa.'}
            </p>
          )}
        </section>
      </article>
    </main>
  )
}
