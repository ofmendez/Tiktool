/**
 * NetworkVideoAdapter
 *
 * Implementación del puerto VideoRepository para fuentes remotas/API.
 */
import { createVideo } from '@/domain/models/Video'
import { ENV } from '@/config/env'

export const networkVideoAdapter = {
  async fetchList() {
    const response = await fetch(ENV.VIDEO_API_URL)
    const remoteVideos = await response.json()

    return remoteVideos.map((video) =>
      createVideo({
        id: video.id || video.title || Math.random().toString(36).slice(2, 11),
        name: video.title || video.name || 'Video Sin Título',
        url: video.videoUrl || video.sources?.[0] || video.url,
        thumbnailUrl: video.thumb || video.thumbnailUrl || video.poster || null,
        sourceType: 'network',
        metadata: {
          ...video,
        },
      }),
    )
  },
}
