import { HoverVideoPlayer } from '@/components/video/HoverVideoPlayer'
import { PlayIcon } from '@/components/layout/Icons'
import { useState } from 'react'
import { getHoverPreviewSource } from '@/utils/hoverPreview'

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

export function ThumbnailPreview({ video, isHovered, viewMode = 'default' }) {
  const hasThumbnail = !!video.thumbnailUrl
  const previewSource = getHoverPreviewSource(video)
  const isPreviewActive = isHovered && !!previewSource

  return (
    <div
      className={`video-card-preview-surface relative flex items-center justify-center overflow-hidden bg-black/60 ${
        viewMode === 'list' ? 'aspect-auto h-14 w-24 shrink-0' : 'aspect-video'
      }`}
    >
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

      {isPreviewActive && (
        <HoverVideoPlayer
          src={previewSource}
          isHovered={isHovered}
          className="absolute inset-0 z-20 h-full w-full object-cover opacity-80 transition-opacity duration-300 group-hover:opacity-100"
        />
      )}

      {/* Overlays decorativos */}
      <div
        className={`pointer-events-none absolute inset-0 z-30 bg-gradient-to-t from-black/80 via-black/20 to-transparent opacity-60 transition-opacity group-hover:opacity-40 ${
          viewMode === 'compact' || viewMode === 'list' ? 'hidden' : ''
        }`}
      />

      <div
        className={`pointer-events-none absolute z-40 scale-90 rounded-full bg-indigo-600/80 p-3 shadow-[0_0_15px_rgba(79,70,229,0.5)] backdrop-blur-sm transition-[transform,opacity] duration-300 ${
          isPreviewActive ? 'opacity-0' : 'opacity-70 group-hover:scale-110 group-hover:opacity-100'
        } ${viewMode === 'compact' || viewMode === 'list' ? 'hidden' : ''}`}
      >
        <PlayIcon className="w-8 h-8 text-white ml-0.5" />
      </div>
    </div>
  )
}
