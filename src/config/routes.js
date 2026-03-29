/**
 * Prefijos de rutas de la aplicación. Cambiar aquí actualiza toda la app automáticamente.
 */
export const ROUTES = {
  home: '/',
  library: '/library',
}

/** Helper para construir una URL de exploración de librería a partir de su path relativo */
export function libraryPath(path) {
  return `${ROUTES.library}/${path}`
}
