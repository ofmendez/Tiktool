import { useRef, useState, useEffect, useCallback } from 'react'
import { usePlaybackState } from './PlaybackContext'

export function useVideoPlayer({ src, videoId }) {
  const videoRef = useRef(null)
  const containerRef = useRef(null)
  const [status, setStatus] = useState('idle')
  const [currentTime, setCurrentTime] = useState(0)
  const [duration, setDuration] = useState(0)
  const [volume, setVolume] = useState(1)
  const [showControls, setShowControls] = useState(true)
  const controlsTimeoutRef = useRef(null)
  const { loadProgress, saveProgress } = usePlaybackState(videoId)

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

    const handleWaiting = () => setStatus('loading')
    const handleLoadStart = () => setStatus('loading')
    const handlePlaying = () => setStatus('playing')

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

    const handleError = () => setStatus('error')
    const handleMetadata = () => setDuration(video.duration)
    const handlePlayEvent = () => (video.volume = volume)

    video.addEventListener('loadstart', handleLoadStart)
    video.addEventListener('waiting', handleWaiting)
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
      video.removeEventListener('playing', handlePlaying)
      video.removeEventListener('timeupdate', handleTimeUpdate)
      video.removeEventListener('pause', handlePause)
      video.removeEventListener('ended', handleEnded)
      video.removeEventListener('error', handleError)
      video.removeEventListener('loadedmetadata', handleMetadata)
      video.removeEventListener('durationchange', handleMetadata)
      video.removeEventListener('play', handlePlayEvent)
    }
  }, [volume, saveProgress])

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.target.tagName === 'INPUT') return
      e.preventDefault()
      const video = videoRef.current
      if (!video) return

      switch (e.key) {
        case ' ':
          if (video.paused) video.play()
          else video.pause()
          break
        case 'ArrowLeft':
          video.currentTime = Math.max(0, video.currentTime - 5)
          break
        case 'ArrowRight':
          video.currentTime = Math.min(video.duration, video.currentTime + 5)
          break
        case 'ArrowUp':
          video.volume = Math.min(1, video.volume + 0.1)
          break
        case 'ArrowDown':
          video.volume = Math.max(0, video.volume - 0.1)
          break
        case 'f':
        case 'F':
          if (containerRef.current) {
            if (document.fullscreenElement) {
              document.exitFullscreen()
            } else {
              containerRef.current.requestFullscreen()
            }
          }
          break
        case 'm':
        case 'M':
          video.muted = !video.muted
          break
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [])

  const togglePlay = () => {
    const video = videoRef.current
    if (!video) return
    if (video.paused) {
      video.play()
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
  const setPlaybackError = useCallback(() => setStatus('error'), [])

  return {
    videoRef,
    containerRef,
    status,
    currentTime,
    duration,
    volume,
    showControls,
    isSupported,
    setPlaybackError,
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
