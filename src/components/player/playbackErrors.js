export const PLAYBACK_LOADING_TIMEOUT_MS = 30_000

function readFailureState(response) {
  const body = response?.data ?? response?.text
  if (body && typeof body === 'object') return body.state
  if (typeof body === 'string') {
    try {
      return JSON.parse(body).state
    } catch {
      return undefined
    }
  }
  return undefined
}

export function classifyPlaybackError(error, isSupported = true) {
  if (!isSupported) return 'unsupported'

  const response = error?.response
  const status = Number(response?.code ?? response?.status ?? error?.status)
  const state = readFailureState(response) ?? error?.state
  if (status === 401 || status === 410 || state === 'invalid' || state === 'revoked') {
    return 'session'
  }
  if (state === 'offline') return 'offline'
  if (status === 503 || state === 'capacity' || state === 'preparing') return 'preparing'

  const type = String(error?.type ?? '').toUpperCase()
  const details = String(error?.details ?? '').toLowerCase()
  if (type === 'MEDIA_ERROR' || /decode|buffer|media/.test(details)) return 'media'
  if (type === 'NETWORK_ERROR' || /load|network|timeout|frag/.test(details)) return 'network'

  const mediaErrorCode = Number(error?.mediaError?.code)
  if (mediaErrorCode === 2) return 'network'
  if (mediaErrorCode === 4) return 'unsupported'
  if (mediaErrorCode === 3) return 'media'
  if (mediaErrorCode === 1) return 'network'
  return 'media'
}

export function getPlaybackErrorMessage(errorKind) {
  switch (errorKind) {
    case 'session':
      return 'La sesión de reproducción ya no está disponible. Vuelve a abrir el enlace original.'
    case 'network':
      return 'No se pudo conectar para cargar el video. Comprueba la conexión e inténtalo de nuevo.'
    case 'preparing':
      return 'El video todavía se está preparando o el servicio está ocupado. Inténtalo de nuevo en unos momentos.'
    case 'offline':
      return 'El video no está disponible temporalmente. Inténtalo de nuevo más tarde.'
    case 'timeout':
      return 'La carga está tardando demasiado. Comprueba la conexión e inténtalo de nuevo.'
    case 'unsupported':
      return 'Este navegador no puede reproducir este formato.'
    case 'media':
    default:
      return 'No se pudo reproducir este video. Inténtalo de nuevo.'
  }
}
