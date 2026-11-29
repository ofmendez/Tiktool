import { useState } from 'react'
import { useNavigate } from 'react-router'
import { ThumbnailPreview } from '@/components/video/ThumbnailPreview'
import { VideoMeta } from '@/components/video/VideoMeta'
import { videoPath } from '@/config/routes'

export function VideoCard({ video }) {
  const [isHovered, setIsHovered] = useState(false)
  const navigate = useNavigate()

  const handleClick = () => {
    const id = video.id || video.videoId
    navigate(videoPath(id))
  }

  return (
    <div
      onClick={handleClick}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      className="group relative bg-white/5 backdrop-blur-md rounded-2xl overflow-hidden shadow-lg border border-white/10 transition-all duration-300 hover:-translate-y-2 hover:shadow-2xl hover:border-indigo-500/50 flex flex-col cursor-pointer sm:min-h-[250px]"
      style={{ contentVisibility: 'auto', containIntrinsicSize: 'auto 250px' }}
    >
      <ThumbnailPreview video={video} isHovered={isHovered} />
      <VideoMeta video={video} />
    </div>
  )
}
