import { HoverVideoPlayer } from '@/components/video/HoverVideoPlayer'
import { PlayIcon } from '@/components/layout/Icons'
import { useState } from 'react'

function ThumbnailImage({ src, fallbackSrc, alt }) {
  const [currentSrc, setCurrentSrc] = useState(src)
  const [failed, setFailed] = useState(false)

  if (failed) return null

  const handleError = () => {
    if (fallbackSrc && currentSrc !== fallbackSrc) {
      setCurrentSrc(fallbackSrc)
      return
    }

    setFailed(true)
  }

  return (
    <img
      src={currentSrc}
      alt={alt}
      loading="lazy"
      decoding="async"
      onError={handleError}
      className="absolute inset-0 w-full h-full object-cover opacity-80 group-hover:opacity-100 transition-opacity duration-300 z-10"
    />
  )
}

export function ThumbnailPreview({ video, isHovered }) {
  const hasThumbnail = !!video.thumbnailUrl
  const canPreviewOnHover = !video.url?.includes('.m3u8')

  return (
    <div className="relative aspect-video bg-black/60 overflow-hidden flex items-center justify-center">
      {/* Background Esqueleto estático: Siempre debajo de la imagen por orden visual del DOM */}
      <div className="absolute inset-0 w-full h-full bg-[#111] animate-pulse"></div>

      {hasThumbnail && (
        <ThumbnailImage
          key={`${video.id}-${video.thumbnailUrl}-${video.thumbnailFallbackUrl || ''}`}
          src={video.thumbnailUrl}
          fallbackSrc={video.thumbnailFallbackUrl}
          alt={video.name}
        />
      )}

      {(!hasThumbnail || isHovered) && canPreviewOnHover && (
        <HoverVideoPlayer
          src={video.url}
          isHovered={isHovered}
          className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-300 ${
            hasThumbnail && !isHovered ? 'opacity-0' : 'opacity-80 group-hover:opacity-100 z-20'
          }`}
        />
      )}

      {/* Overlays decorativos */}
      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent opacity-60 group-hover:opacity-40 transition-opacity pointer-events-none z-30"></div>

      <div className="absolute transition-transform duration-300 scale-90 group-hover:scale-110 opacity-70 group-hover:opacity-100 bg-indigo-600/80 p-3 rounded-full backdrop-blur-sm shadow-[0_0_15px_rgba(79,70,229,0.5)] pointer-events-none z-40">
        <PlayIcon className="w-8 h-8 text-white ml-0.5" />
      </div>
    </div>
  )
}
