/**
 * Configuración centralizada de variables de entorno de Vite.
 * Esto previene tener `import.meta.env` esparcido por todo el código,
 * proporcionando un único punto de verdad, fácil mockeo y valores por defecto seguros.
 */
export const ENV = {
  VIDEO_SOURCE: import.meta.env.VITE_VIDEO_SOURCE || 'local',
  VIDEO_API_URL: import.meta.env.VITE_VIDEO_API_URL || '/api/videos',
};
