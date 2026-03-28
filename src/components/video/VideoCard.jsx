import { useState } from 'react'
import { useLazyLoad } from '@/hooks/useLazyLoad'
import { ThumbnailPreview } from '@/components/video/ThumbnailPreview'
import { VideoMeta } from '@/components/video/VideoMeta'

export function VideoCard({ video }) {
  const { isVisible, ref: cardRef } = useLazyLoad()
  const [isHovered, setIsHovered] = useState(false)

  return (
    <div
      ref={cardRef}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      className="group relative bg-white/5 backdrop-blur-md rounded-2xl overflow-hidden shadow-lg border border-white/10 transition-all duration-300 hover:-translate-y-2 hover:shadow-2xl hover:border-indigo-500/50 flex flex-col cursor-pointer sm:min-h-[250px]"
    >
      <ThumbnailPreview video={video} isVisible={isVisible} isHovered={isHovered} />
      <VideoMeta video={video} />
    </div>
  )
}
