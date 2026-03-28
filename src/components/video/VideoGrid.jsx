import { VideoCard } from '@/components/video/VideoCard'

export function VideoGrid({ videos }) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6 lg:gap-8">
      {videos.map((video, index) => (
        <VideoCard key={index} video={video} />
      ))}
    </div>
  )
}
