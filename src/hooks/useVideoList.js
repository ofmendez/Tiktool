import { useState, useEffect, useRef } from 'react'
import { dataService } from '@/services/dataService'
import { ENV } from '@/config/env'
import { getVideoListRequest } from '@/utils/videoListRequest'

/**
 * Hook personalizado para escanear y cargar la lista de todos los videos
 * encontrados en la carpeta local o desde un servidor en la red.
 *
 * @param {string} type - Tipo de origen: 'local' (usa API interna de Vite) o 'network'
 * @returns {Object} { videos, loading, error }
 */
export function useVideoList(type = ENV.VIDEO_SOURCE) {
  const [videos, setVideos] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const requestRef = useRef(null)

  useEffect(() => {
    let isMounted = true

    async function loadList() {
      setLoading(true)
      setError(null)

      try {
        const list = await getVideoListRequest(requestRef, type, () =>
          dataService.fetchVideoList(type),
        )
        if (isMounted) setVideos(list)
      } catch (err) {
        if (isMounted) setError(err.message || 'Error cargando lista de videos')
      } finally {
        if (isMounted) setLoading(false)
      }
    }

    loadList()

    return () => {
      isMounted = false // Prevención contra fugas de memoria al desmontar
    }
  }, [type])

  return { videos, loading, error }
}
