import { useEffect, useState } from 'react'
import { useVideoPlayer } from './useVideoPlayer'
import { useCustomControls } from './useCustomControls'
import { ControlsOverlay } from './controls/ControlsOverlay'
import { LoadingSpinner } from './LoadingSpinner'
import { ErrorOverlay } from './ErrorOverlay'

export function VideoPlayer({
  src,
  videoId,
  poster,
  className,
  forceCustomControls = false,
  onPlaybackStart,
}) {
  const useCustomFromConfig = useCustomControls()
  const useCustom = forceCustomControls || useCustomFromConfig
  const [retrySequence, setRetrySequence] = useState(0)
  const {
    videoRef,
    containerRef,
    status,
    currentTime,
    duration,
    volume,
    showControls,
    isSupported,
    handleLoadedMetadata,
    handleVideoTimeUpdate,
    handlePlay,
    togglePlay,
    handleSeek,
    handleVolumeChange,
    toggleMute,
    toggleFullscreen,
    handleMouseMove,
    handleMouseLeave,
    handleRetry,
    setPlaybackError,
  } = useVideoPlayer({ src, videoId })

  useEffect(() => {
    const video = videoRef.current
    if (!video || !src) return undefined

    let cancelled = false
    let hls
    const isHls = /\.m3u8(?:$|[?#])/i.test(src)

    video.removeAttribute('src')
    video.load()

    if (!isHls || video.canPlayType('application/vnd.apple.mpegurl')) {
      video.src = src
      video.load()
      return () => {
        video.removeAttribute('src')
        video.load()
      }
    }

    import('hls.js')
      .then(({ default: Hls }) => {
        if (cancelled) return
        if (!Hls.isSupported()) {
          setPlaybackError()
          return
        }

        hls = new Hls({ enableWorker: true })
        hls.on(Hls.Events.ERROR, (_event, data) => {
          if (data.fatal) setPlaybackError()
        })
        hls.loadSource(src)
        hls.attachMedia(video)
      })
      .catch(() => {
        if (!cancelled) setPlaybackError()
      })

    return () => {
      cancelled = true
      hls?.destroy()
      video.removeAttribute('src')
      video.load()
    }
  }, [src, retrySequence, setPlaybackError, videoRef])

  function retryPlayback() {
    if (/\.m3u8(?:$|[?#])/i.test(src || '')) {
      setRetrySequence((sequence) => sequence + 1)
    } else {
      handleRetry()
    }
  }

  function handleVideoPlay() {
    handlePlay()
    onPlaybackStart?.()
  }

  return (
    <div
      ref={containerRef}
      className={`relative bg-black rounded-lg overflow-hidden group h-full ${className || ''}`}
      onMouseMove={useCustom ? handleMouseMove : undefined}
      onMouseLeave={useCustom ? handleMouseLeave : undefined}
    >
      <video
        ref={videoRef}
        poster={poster}
        className="w-full h-full object-contain"
        playsInline
        controls={!useCustom}
        controlsList="nodownload noremoteplayback"
        disablePictureInPicture={forceCustomControls}
        onLoadedMetadata={handleLoadedMetadata}
        onTimeUpdate={handleVideoTimeUpdate}
        onPlay={handleVideoPlay}
      />

      {status === 'loading' && <LoadingSpinner />}

      {status === 'error' && <ErrorOverlay isSupported={isSupported} onRetry={retryPlayback} />}

      {useCustom && (
        <ControlsOverlay
          status={status}
          currentTime={currentTime}
          duration={duration}
          volume={volume}
          isMuted={videoRef.current?.muted}
          showControls={showControls}
          onTogglePlay={togglePlay}
          onSeek={handleSeek}
          onVolumeChange={handleVolumeChange}
          onToggleMute={toggleMute}
          onToggleFullscreen={toggleFullscreen}
        />
      )}
    </div>
  )
}
