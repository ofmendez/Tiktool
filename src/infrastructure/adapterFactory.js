/**
 * AdapterFactory
 * 
 * Centraliza la provisión del adaptador correcto según el entorno.
 */
import { ENV } from '@/config/env'
import { localVideoAdapter } from './adapters/localVideoAdapter'
import { networkVideoAdapter } from './adapters/networkVideoAdapter'

export function getAdapter(type = ENV.VIDEO_SOURCE) {
  switch (type) {
    case 'local':
      return localVideoAdapter
    case 'network':
      return networkVideoAdapter
    default:
      console.warn(`[AdapterFactory] Tipo '${type}' no soportado. Usando local por defecto.`)
      return localVideoAdapter
  }
}
