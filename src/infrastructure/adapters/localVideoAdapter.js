/**
 * LocalVideoAdapter
 *
 * Implementación del puerto VideoRepository para leer la biblioteca mediante la API protegida.
 */
import { createVideo } from '@/domain/models/Video'
import { buildVideoRelativePath } from '@/utils/folderHelper'

export const localVideoAdapter = {
  async fetchList() {
    const response = await fetch('/api/videos', { credentials: 'same-origin' })
    if (!response.ok) throw new Error('Error escaneando la carpeta local de videos.')
    const files = await response.json()

    return files.map((file) => {
      return createVideo({
        id: file.id,
        name: file.name,
        url: file.playbackUrl,
        directPlaybackUrl: file.directPlaybackUrl,
        thumbnailUrl: file.thumbnailUrl,
        thumbnailFallbackUrl: file.thumbnailUrl,
        sourceType: 'local',
        relativePath: buildVideoRelativePath(file.folderPath, file.name),
        metadata: {
          size: file.size,
          mtime: file.mtime,
        },
      })
    })
  },
}
