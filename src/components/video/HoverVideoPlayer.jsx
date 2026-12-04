import { useEffect, useRef } from 'react'
import { loadHls } from '@/components/player/hlsLoader'
import { isHlsSource } from '@/utils/hoverPreview'

export function HoverVideoPlayer({ src, isHovered, className }) {
  const videoRef = useRef(null)

  useEffect(() => {
    const videoElement = videoRef.current
    if (!videoElement || !src || !isHovered) return undefined

    let cancelled = false
    let hls
    let playTimeout
    let playbackScheduled = false

    const schedulePlayback = () => {
      if (cancelled || playbackScheduled) return
      playbackScheduled = true
      playTimeout = window.setTimeout(() => {
        if (!cancelled) videoElement.play().catch(() => {})
      }, 120)
    }

    videoElement.addEventListener('canplay', schedulePlayback, { once: true })

    if (!isHlsSource(src) || videoElement.canPlayType('application/vnd.apple.mpegurl')) {
      videoElement.src = src
      videoElement.load()
    } else {
      loadHls()
        .then((Hls) => {
          if (cancelled || !Hls.isSupported()) return

          hls = new Hls({
            enableWorker: true,
            maxBufferLength: 4,
            backBufferLength: 0,
          })
          hls.loadSource(src)
          hls.attachMedia(videoElement)
        })
        .catch(() => {})
    }

    return () => {
      cancelled = true
      if (playTimeout) window.clearTimeout(playTimeout)
      videoElement.removeEventListener('canplay', schedulePlayback)
      hls?.destroy()
      videoElement.pause()
      videoElement.removeAttribute('src')
      videoElement.load()
    }
  }, [isHovered, src])

  return (
    <video
      ref={videoRef}
      className={
        className ||
        'w-full h-full object-cover opacity-80 group-hover:opacity-100 transition-opacity duration-300'
      }
      preload="metadata"
      playsInline
      muted
      loop
      aria-hidden="true"
      tabIndex={-1}
    />
  )
}
