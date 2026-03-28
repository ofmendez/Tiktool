import { useState, useEffect } from 'react';
import { dataService } from '@/services/dataService';

/**
 * Hook personalizado para cargar y gestionar URLs de videos
 * consumiendo el dataService que creamos previamente.
 * 
 * @param {string} type - Tipo de origen: 'local' o 'network'
 * @param {string} source - Nombre del archivo (ej. 'video.mp4') o URL completa para red
 * @returns {Object} { videoUrl, loading, error }
 */
export function useVideo(type, source) {
  const [videoUrl, setVideoUrl] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    // Si no hay source, reseteamos el estado
    if (!source) {
      setVideoUrl(null);
      setLoading(false);
      return;
    }

    let isMounted = true; // Para evitar actualizaciones de estado si el componente se desmonta

    const loadVideoFlow = async () => {
      setLoading(true);
      setError(null);

      try {
        if (type === 'local') {
          // Opción 3 de Vite: El servicio nos da el path con /@fs/ instantáneamente
          const localUrl = dataService.getLocalVideoUrl(source);
          if (isMounted) setVideoUrl(localUrl);
        } 
        else if (type === 'network') {
          // Si la fuente es de red, acá podrías hacer lógica asíncrona usando 'fetchFromNetwork'
          // si tu API devuelve tokens temporales o JSON con la ruta del streaming real.
          
          // Por ejemplo si tuvieras: const data = await dataService.fetchFromNetwork(source);
          // setVideoUrl(data.streamingUrl);
          
          // Pero si 'source' ya es la URL directa pública del MP4 en un CDN:
          if (isMounted) setVideoUrl(source);
        } 
        else {
          throw new Error('El tipo proporcionado a useVideo debe ser "local" o "network".');
        }
      } catch (err) {
        if (isMounted) setError(err.message || 'Error desconocido al procesar el video');
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    loadVideoFlow();

    // Cleanup: se ejecuta si el componente se desmonta o cambia el source
    return () => {
      isMounted = false;
    };
  }, [type, source]);

  return { videoUrl, loading, error };
}
