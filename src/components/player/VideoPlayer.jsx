import { useCallback, useEffect, useRef, useState } from 'react'
import { useVideoPlayer } from './useVideoPlayer'
import { useCustomControls } from './useCustomControls'
import { ControlsOverlay } from './controls/ControlsOverlay'
import { LoadingSpinner } from './LoadingSpinner'
import { ErrorOverlay } from './ErrorOverlay'
import { loadHls } from './hlsLoader'
import { classifyPlaybackError } from './playbackErrors'
import { markPublicPlaybackMilestone } from './publicPlaybackMilestones'

export function VideoPlayer({
  src,
  fallbackSrc,
  videoId,
  poster,
  className,
  onPlaybackStart,
  autoPlay = false,
  playbackStartTime,
  children,
  onReopenShare,
}) {
  const useCustomFromConfig = useCustomControls()
  const useCustom = useCustomFromConfig
  const [retrySequence, setRetrySequence] = useState(0)
  const [fallbackForSource, setFallbackForSource] = useState(null)
  const [autoplayBlocked, setAutoplayBlocked] = useState(false)
  const autoplayAttemptedForRef = useRef(null)
  const measuredMilestonesRef = useRef(new Set())
  const measuredPublicMilestonesRef = useRef(new Set())
  const isFallbackActive = fallbackForSource === src && fallbackSrc && fallbackSrc !== src
  const activeSrc = isFallbackActive ? fallbackSrc : src
  const measurePublicStartup = useCallback(
    (milestone) => {
      if (
        !activeSrc?.startsWith('/api/public/playback/') ||
        measuredPublicMilestonesRef.current.has(milestone)
      ) {
        return
      }
      measuredPublicMilestonesRef.current.add(milestone)
      markPublicPlaybackMilestone(milestone)
    },
    [activeSrc],
  )
  const {
    videoRef,
    containerRef,
    status,
    errorKind,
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
    startLoading,
    clearLoadingTimeout,
  } = useVideoPlayer({ src: activeSrc, videoId })

  useEffect(() => {
    const video = videoRef.current
    if (!video || !activeSrc) return undefined

    let cancelled = false
    let hls
    const isHls = /\.m3u8(?:$|[?#])/i.test(activeSrc)

    video.removeAttribute('src')
    video.load()

    if (!isHls || video.canPlayType('application/vnd.apple.mpegurl')) {
      video.src = activeSrc
      video.load()
      return () => {
        video.removeAttribute('src')
        video.load()
      }
    }

    loadHls()
      .then((Hls) => {
        if (cancelled) return
        if (!Hls.isSupported()) {
          setPlaybackError('unsupported')
          return
        }

        hls = new Hls({ enableWorker: true })
        hls.on(Hls.Events.MANIFEST_PARSED, () => measurePublicStartup('manifest'))
        hls.on(Hls.Events.FRAG_LOADED, (_event, data) => {
          if (Number.isFinite(data?.frag?.sn)) measurePublicStartup('first-segment')
        })
        hls.on(Hls.Events.ERROR, (_event, data) => {
          if (data.fatal) setPlaybackError(classifyPlaybackError(data, Hls.isSupported()))
        })
        hls.loadSource(activeSrc)
        hls.attachMedia(video)
      })
      .catch(() => {
        if (!cancelled) setPlaybackError('network')
      })

    return () => {
      cancelled = true
      hls?.destroy()
      video.removeAttribute('src')
      video.load()
    }
  }, [activeSrc, measurePublicStartup, retrySequence, setPlaybackError, videoRef])

  function retryPlayback() {
    startLoading(true)
    if (/\.m3u8(?:$|[?#])/i.test(activeSrc || '')) {
      setRetrySequence((sequence) => sequence + 1)
    } else {
      handleRetry()
    }
  }

  function measureStartup(milestone) {
    if (!Number.isFinite(playbackStartTime) || measuredMilestonesRef.current.has(milestone)) return
    measuredMilestonesRef.current.add(milestone)

    try {
      performance.measure(`library-video-click-to-${milestone}`, {
        start: playbackStartTime,
        end: performance.now(),
      })
    } catch {
      // Performance measurements are optional and must not affect playback.
    }
  }

  function handleCanPlay() {
    clearLoadingTimeout()
    measurePublicStartup('canplay')
    measureStartup('canplay')
    if (!autoPlay || autoplayAttemptedForRef.current === activeSrc) return

    autoplayAttemptedForRef.current = activeSrc
    try {
      const playPromise = videoRef.current?.play()
      playPromise?.catch((error) => {
        if (error?.name === 'NotAllowedError') setAutoplayBlocked(true)
      })
    } catch (error) {
      if (error?.name === 'NotAllowedError') setAutoplayBlocked(true)
    }
  }

  function handleMediaError() {
    if (activeSrc === src && fallbackSrc && fallbackSrc !== src) {
      setAutoplayBlocked(false)
      setFallbackForSource(src)
    }
  }

  function handleVideoPlay() {
    setAutoplayBlocked(false)
    handlePlay()
    onPlaybackStart?.()
  }

  function handleVideoPlaying() {
    measurePublicStartup('playing')
    measureStartup('playing')
  }

  function handleLoadedMetadataAndMeasure() {
    measurePublicStartup('manifest')
    handleLoadedMetadata()
  }

  function handleLoadedData() {
    measurePublicStartup('first-segment')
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
        preload={autoPlay ? 'auto' : 'metadata'}
        controls={!useCustom}
        controlsList="nodownload noremoteplayback"
        onCanPlay={handleCanPlay}
        onLoadedMetadata={handleLoadedMetadataAndMeasure}
        onLoadedData={handleLoadedData}
        onTimeUpdate={handleVideoTimeUpdate}
        onPlay={handleVideoPlay}
        onPlaying={handleVideoPlaying}
        onError={handleMediaError}
      />

      {status === 'loading' && <LoadingSpinner />}

      {status === 'error' && (
        <ErrorOverlay
          errorKind={errorKind}
          isSupported={isSupported}
          onRetry={retryPlayback}
          onReopenShare={onReopenShare}
        />
      )}

      {autoplayBlocked && status !== 'playing' && status !== 'error' && (
        <div className="absolute inset-x-0 top-4 z-20 flex justify-center px-4" aria-live="polite">
          <button
            type="button"
            onClick={() => videoRef.current?.play()?.catch(() => {})}
            className="rounded-md border border-white/20 bg-black/80 px-4 py-2 text-sm text-white shadow-lg"
          >
            El navegador bloqueó el inicio automático. Reproducir
          </button>
        </div>
      )}

      {useCustom && (
        <ControlsOverlay
          status={status}
          isPaused={videoRef.current?.paused ?? status !== 'playing'}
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

      {children}
    </div>
  )
}
