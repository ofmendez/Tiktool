/**
 * dataService.js
 *
 * Orquestador de acceso a datos. Siguiendo el principio de Abstracción,
 * delega la implementación real a los adaptadores de infraestructura.
 */
import { getAdapter } from '@/infrastructure/adapterFactory'

export const dataService = {
  /**
   * Obtiene la lista completa de todos los videos disponibles.
   * Utiliza el patrón Factory para desacoplar la fuente de datos.
   *
   * @param {string} type - 'local' o 'network'
   * @returns {Promise<Array>} Lista de videos normalizados por el dominio
   */
  async fetchVideoList(type) {
    try {
      const adapter = getAdapter(type)
      return await adapter.fetchList()
    } catch (error) {
      console.error(`[DataService] Fallo crítico al obtener videos (${type}):`, error)
      throw error // Permitimos que el ErrorBoundary capture esto si es necesario
    }
  },
}
