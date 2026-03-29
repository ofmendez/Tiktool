/**
 * LocalVideoAdapter
 *
 * Implementación del puerto VideoRepository para leer el disco local vía Vite.
 */
import { createVideo } from '@/domain/models/Video'

const LOCAL_VIDEOS_PATH = '/home/ofmendez/Videos'

export const localVideoAdapter = {
  async fetchList() {
    const response = await fetch('/api/videos')
    if (!response.ok) throw new Error('Error escaneando la carpeta local de videos.')
    const files = await response.json()

    return files.map((file) =>
      createVideo({
        id: file.thumbnailHash,
        name: file.name,
        url: this.getLocalVideoUrl(file.relativePath),
        thumbnailUrl: this.getLocalVideoUrl(`.thumbnails/${file.thumbnailHash}.webp`),
        sourceType: 'local',
        relativePath: file.relativePath,
        metadata: {
          size: file.size,
          mtime: file.mtime,
        },
      }),
    )
  },

  getLocalVideoUrl(relativePath) {
    const separator = relativePath.startsWith('/') ? '' : '/'
    return `/@fs${LOCAL_VIDEOS_PATH}${separator}${relativePath}`
  },
}
