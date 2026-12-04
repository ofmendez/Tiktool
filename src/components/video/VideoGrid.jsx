import { memo } from 'react'
import { VideoCard } from '@/components/video/VideoCard'

const GRID_CLASSES = {
  large: 'grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3',
  default: 'grid-cols-2 gap-3 sm:grid-cols-2 sm:gap-6 md:grid-cols-3 lg:grid-cols-4 lg:gap-8',
  comfortable:
    'grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-2 sm:gap-6 md:grid-cols-3 lg:grid-cols-3 lg:gap-8',
  compact: 'grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5',
  list: 'grid-cols-1 gap-2',
}

export const VideoGrid = memo(function VideoGrid({ videos, viewMode = 'default', onOpenVideo }) {
  return (
    <div className={`grid ${GRID_CLASSES[viewMode] || GRID_CLASSES.default}`}>
      {videos.map((video, index) => (
        <VideoCard
          key={video.id || video.videoId || index}
          video={video}
          viewMode={viewMode}
          onOpenVideo={onOpenVideo}
        />
      ))}
    </div>
  )
})
