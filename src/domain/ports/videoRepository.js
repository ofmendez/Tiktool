/**
 * VideoRepository Port
 *
 * Define la interfaz que cualquier adaptador debe implementar.
 * Siguiendo el principio de Inversión de Dependencias (DIP).
 */
export const VideoRepository = {
  /**
   * @returns {Promise<Array>} Lista de objetos Video normalizados
   */
  async fetchList() {
    throw new Error('Método fetchList no implementado')
  },
}
