import { useRef, useState, useEffect, useCallback } from 'react'
import { usePlaybackState } from './PlaybackContext'
import { classifyPlaybackError, PLAYBACK_LOADING_TIMEOUT_MS } from './playbackErrors'
import { createPlaybackLoadingGuard } from './playbackLoading'
import { handlePlayerKeyboardShortcut } from './playerKeyboard'

export function useVideoPlayer({ src, videoId, loadingTimeoutMs = PLAYBACK_LOADING_TIMEOUT_MS }) {
  const videoRef = useRef(null)
  const containerRef = useRef(null)
  const [status, setStatus] = useState('idle')
  const [currentTime, setCurrentTime] = useState(0)
  const [duration, setDuration] = useState(0)
  const [volume, setVolume] = useState(1)
  const [showControls, setShowControls] = useState(true)
  const [errorKind, setErrorKind] = useState(null)
  const controlsTimeoutRef = useRef(null)
  const loadingGuardRef = useRef(null)
  const { loadProgress, saveProgress } = usePlaybackState(videoId)

  if (!loadingGuardRef.current) {
    loadingGuardRef.current = createPlaybackLoadingGuard({
      timeoutMs: loadingTimeoutMs,
      onTimeout: () => {
        setErrorKind('timeout')
        setStatus('error')
      },
    })
  }

  const clearLoadingTimeout = useCallback(() => {
    loadingGuardRef.current?.clear()
  }, [])

  const startLoading = useCallback((retry = false) => {
    if (retry) {
      setErrorKind(null)
    }
    loadingGuardRef.current?.start(retry)
    if (loadingGuardRef.current?.isFailed()) return
    setStatus('loading')
  }, [])

  const setPlaybackError = useCallback((kind = 'media') => {
    loadingGuardRef.current?.fail()
    setErrorKind(kind)
    setStatus('error')
  }, [])

  useEffect(() => {
    if (!src) return undefined
    startLoading(true)
    return clearLoadingTimeout
  }, [src, startLoading, clearLoadingTimeout])

  const handleLoadedMetadata = useCallback(() => {
    const video = videoRef.current
    if (video) {
      const savedProgress = loadProgress()
      if (savedProgress && savedProgress.currentTime > 0) {
        video.currentTime = savedProgress.currentTime
      }
    }
  }, [loadProgress])

  const handleVideoTimeUpdate = useCallback(() => {
    const video = videoRef.current
    if (video) {
      if (!video.paused && !video.ended) {
        saveProgress()
      }
    }
  }, [saveProgress])

  const handlePlay = useCallback(() => {
    const video = videoRef.current
    if (video) {
      video.volume = volume
    }
  }, [volume])

  useEffect(() => {
    const video = videoRef.current
    if (!video) return

    const handleWaiting = () => startLoading()
    const handleLoadStart = () => startLoading()
    const handleCanPlay = () => {
      loadingGuardRef.current?.ready()
      setErrorKind(null)
      if (video.paused) setStatus('paused')
    }
    const handlePlaying = () => {
      loadingGuardRef.current?.ready()
      setErrorKind(null)
      setStatus('playing')
    }

    const handleTimeUpdate = () => {
      setCurrentTime(video.currentTime)
      if (!video.paused && !video.ended) {
        saveProgress()
      }
    }

    const handlePause = () => {
      setStatus('paused')
      setCurrentTime(video.currentTime)
    }

    const handleEnded = () => {
      setStatus('ended')
      setCurrentTime(video.currentTime)
    }

    const handleError = () => setPlaybackError(classifyPlaybackError({ mediaError: video.error }))
    const handleMetadata = () => setDuration(video.duration)
    const handlePlayEvent = () => (video.volume = volume)

    video.addEventListener('loadstart', handleLoadStart)
    video.addEventListener('waiting', handleWaiting)
    video.addEventListener('canplay', handleCanPlay)
    video.addEventListener('playing', handlePlaying)
    video.addEventListener('timeupdate', handleTimeUpdate)
    video.addEventListener('pause', handlePause)
    video.addEventListener('ended', handleEnded)
    video.addEventListener('error', handleError)
    video.addEventListener('loadedmetadata', handleMetadata)
    video.addEventListener('durationchange', handleMetadata)
    video.addEventListener('play', handlePlayEvent)

    return () => {
      video.removeEventListener('loadstart', handleLoadStart)
      video.removeEventListener('waiting', handleWaiting)
      video.removeEventListener('canplay', handleCanPlay)
      video.removeEventListener('playing', handlePlaying)
      video.removeEventListener('timeupdate', handleTimeUpdate)
      video.removeEventListener('pause', handlePause)
      video.removeEventListener('ended', handleEnded)
      video.removeEventListener('error', handleError)
      video.removeEventListener('loadedmetadata', handleMetadata)
      video.removeEventListener('durationchange', handleMetadata)
      video.removeEventListener('play', handlePlayEvent)
    }
  }, [volume, saveProgress, startLoading, clearLoadingTimeout, setPlaybackError])

  useEffect(() => {
    const handleKeyDown = (e) => {
      handlePlayerKeyboardShortcut(e, {
        video: videoRef.current,
        container: containerRef.current,
        onError: () => setPlaybackError('media'),
      })
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [setPlaybackError])

  const togglePlay = () => {
    const video = videoRef.current
    if (!video) return
    if (video.paused) {
      video.play().catch(() => setPlaybackError('media'))
    } else {
      video.pause()
    }
  }

  const handleSeek = (e) => {
    const video = videoRef.current
    if (!video) return
    const rect = e.currentTarget.getBoundingClientRect()
    const percent = (e.clientX - rect.left) / rect.width
    video.currentTime = percent * video.duration
  }

  const handleVolumeChange = (e) => {
    const video = videoRef.current
    if (!video) return
    video.volume = parseFloat(e.target.value)
  }

  const toggleMute = () => {
    const video = videoRef.current
    if (!video) return
    video.muted = !video.muted
  }

  const toggleFullscreen = () => {
    const container = containerRef.current
    if (!container) return
    if (document.fullscreenElement) {
      document.exitFullscreen()
    } else {
      container.requestFullscreen()
    }
  }

  const handleMouseMove = () => {
    setShowControls(true)
    if (controlsTimeoutRef.current) {
      clearTimeout(controlsTimeoutRef.current)
    }
    controlsTimeoutRef.current = setTimeout(() => {
      if (!videoRef.current?.paused) {
        setShowControls(false)
      }
    }, 3000)
  }

  const handleMouseLeave = () => {
    if (!videoRef.current?.paused) {
      setShowControls(false)
    }
  }

  const handleRetry = () => {
    const video = videoRef.current
    if (video) {
      video.load()
    }
  }

  const isSupported = Boolean(
    src &&
    (/\.(m3u8|mp4|webm)(?:$|[?#])/i.test(src) ||
      /\/api\/private\/playback\/stream\/[a-f0-9]{64}$/.test(src)),
  )
  return {
    videoRef,
    containerRef,
    status,
    errorKind,
    currentTime,
    duration,
    volume,
    showControls,
    isSupported,
    setPlaybackError,
    startLoading,
    clearLoadingTimeout,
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
  }
}
