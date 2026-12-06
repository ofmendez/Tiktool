/**
 * Prefijos de rutas de la aplicación. Cambiar aquí actualiza toda la app automáticamente.
 */
export const ROUTES = {
  home: '/',
  library: '/library',
  video: '/video/:videoId',
  login: '/login',
  privacy: '/privacy',
  shares: '/shares',
  shareVideo: '/shares/:videoId',
  watch: '/watch',
}

export function videoPath(videoId) {
  return `/video/${videoId}`
}

/** Helper para construir una URL de exploración de librería a partir de su path relativo */
export function libraryPath(path) {
  return `${ROUTES.library}/${path}`
}
