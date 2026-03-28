/**
 * dataService.js
 *
 * Este servicio abstrae de dónde viene el contenido multimedia (como videos).
 * Puede obtenerlos desde internet (Fetch a API) o desde una ruta local
 * específica en tu disco duro (usando Vite server.fs.allow).
 */
import { ENV } from '@/config/env'

// ¡IMPORTANTE! Esta ruta DEBE ser parte del array 'allow' de 'vite.config.js'
// y es la ruta real absoluta donde están los videos en tu máquina.
const LOCAL_VIDEOS_PATH = '/home/ofmendez/Videos'

export const dataService = {
  /**
   * Obtiene la lista completa de todos los videos disponibles.
   *
   * @param {string} type - 'local' o 'network'
   * @returns {Array} Lista de videos
   */
  async fetchVideoList(type) {
    try {
      if (type === 'local') {
        // Llama al mini-backend interno que construimos en vite.config.js
        const response = await fetch('/api/videos')
        if (!response.ok) throw new Error('Error escaneando la carpeta local de videos.')
        const files = await response.json()

        // Normalizamos los datos (Agregamos la URL absoluta para el reproductor)
        return files.map((file) => {
          // Usamos el hash calculado en el backend (vite.config.js) para buscar el WebP único
          const thumbPath = `.thumbnails/${file.thumbnailHash}.webp`
          return {
            ...file,
            url: this.getLocalVideoUrl(file.relativePath),
            thumbnailUrl: this.getLocalVideoUrl(thumbPath),
            sourceType: 'local',
          }
        })
      } else {
        const response = await fetch(ENV.VIDEO_API_URL)
        const remoteVideos = await response.json()

        // Normalizamos los datos de la red para que la interfaz consuma el mismo formato
        return remoteVideos.map((video) => ({
          ...video,
          name: video.title || video.name || 'Video Sin Título', 
          url: video.videoUrl || video.sources?.[0] || video.url, 
          thumbnailUrl: video.thumb || video.thumbnailUrl || video.poster || null, 
          sourceType: 'network',
        }))
      }
    } catch (error) {
      console.error('[DataService] Error obteniendo lista de videos:', error)
      throw error
    }
  },

  /**
   * Consumo local de disco:
   * Transforma la ruta relativa de un video (enviada desde fetchVideoList)
   * a la URL absoluta estricta que espera Vite para renderizar el archivo físico real.
   *
   * @param {string} relativePath - Ruta relativa (Ej: 'boda/gatos.mp4')
   */
  getLocalVideoUrl(relativePath) {
    const separator = relativePath.startsWith('/') ? '' : '/'
    return `/@fs${LOCAL_VIDEOS_PATH}${separator}${relativePath}`
  },
}
