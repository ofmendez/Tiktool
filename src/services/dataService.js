/**
 * dataService.js
 * 
 * Este servicio abstrae de dónde viene el contenido multimedia (como videos).
 * Puede obtenerlos desde internet (Fetch a API) o desde una ruta local 
 * específica en tu disco duro (usando Vite server.fs.allow).
 */

// ¡IMPORTANTE! Esta ruta DEBE ser parte del array 'allow' de 'vite.config.js'
// y es la ruta real absoluta donde están los videos en tu máquina.
const LOCAL_VIDEOS_PATH = '/home/ofmendez/Videos'; 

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
        const response = await fetch('/api/videos');
        if (!response.ok) throw new Error('Error escaneando la carpeta local de videos.');
        return await response.json(); 
        // Retorna array de objetos: [{ name: 'video.mp4', relativePath: 'subcarpeta/video.mp4' }, ...]
      } else {
        // Red: API real de producción
        const response = await fetch('https://tu-api.com/videos'); // Cambia por tu API
        return await response.json();
      }
    } catch (error) {
      console.error("[DataService] Error obteniendo lista de videos:", error);
      throw error;
    }
  },

  /**
   * Consumo de red: Usado para consumir datos de un solo video de API remota
   */
  async fetchFromNetwork(endpoint, options = {}) {
    try {
      const response = await fetch(endpoint, options);
      if (!response.ok) throw new Error(`Error en la red: ${response.status}`);
      return await response.json(); 
    } catch (error) {
      console.error(`[DataService] Error remoto en ${endpoint}:`, error);
      throw error;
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
    const separator = relativePath.startsWith('/') ? '' : '/';
    return `/@fs${LOCAL_VIDEOS_PATH}${separator}${relativePath}`;
  }
};
