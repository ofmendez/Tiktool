import { useRef, useEffect } from 'react'

export function HoverVideoPlayer({ src, isHovered, className }) {
  const videoRef = useRef(null)
  const playTimeoutRef = useRef(null)

  useEffect(() => {
    const videoElement = videoRef.current
    if (!videoElement) return

    if (isHovered) {
      playTimeoutRef.current = setTimeout(() => {
        videoElement.play().catch(() => {})
      }, 200)
    } else {
      if (playTimeoutRef.current) clearTimeout(playTimeoutRef.current)
      videoElement.pause()
      try {
        videoElement.currentTime = 0
      } catch (e) {
        // Ignorar DOM Exception si el video no ha cargado frames aún
      }
    }

    return () => {
      if (playTimeoutRef.current) clearTimeout(playTimeoutRef.current)
    }
  }, [isHovered])

  return (
    <video
      ref={videoRef}
      className={
        className ||
        'w-full h-full object-cover opacity-80 group-hover:opacity-100 transition-opacity duration-300'
      }
      src={src}
      preload="metadata"
      muted
      loop
    />
  )
}
