import { memo, useCallback, useEffect, useRef, useState } from 'react'
import { ThumbnailPreview } from '@/components/video/ThumbnailPreview'
import { VideoMeta } from '@/components/video/VideoMeta'
import { videoCardDomId } from '@/features/library/navigation/libraryNavigation'
import {
  registerActiveHoverCard,
  pauseActiveHoverCard,
  pauseActiveHoverCardForOwner,
} from '@/components/video/hoverPreviewManager'
import { getHoverPreviewSource } from './hoverPreview'

const TOUCH_HOLD_DELAY_MS = 450

function VideoCardComponent({ video, viewMode = 'default', onOpenVideo }) {
  const [isHovered, setIsHovered] = useState(false)
  const [isTouchPreviewActive, setIsTouchPreviewActive] = useState(false)
  const cardRef = useRef(null)
  const releaseHoverRef = useRef(null)
  const touchPointerRef = useRef(null)
  const recentTouchIdentifierRef = useRef(null)
  const holdTimerRef = useRef(null)
  const suppressClickRef = useRef(false)
  const suppressClickResetRef = useRef(null)
  const suppressContextMenuRef = useRef(false)
  const suppressContextMenuResetRef = useRef(null)

  const deactivatePreview = useCallback(() => {
    setIsTouchPreviewActive(false)
    setIsHovered(false)
    cardRef.current?.querySelector('video')?.pause()
  }, [])

  const activatePreview = useCallback(() => {
    setIsHovered(true)
    releaseHoverRef.current = registerActiveHoverCard(deactivatePreview, cardRef.current)
  }, [deactivatePreview])

  const finishTouchPointer = (pointer) => {
    if (touchPointerRef.current !== pointer) return

    if (holdTimerRef.current) {
      window.clearTimeout(holdTimerRef.current)
      holdTimerRef.current = null
    }
    touchPointerRef.current = null
    recentTouchIdentifierRef.current = null

    if (!pointer.triggered) return

    if (suppressClickResetRef.current) window.clearTimeout(suppressClickResetRef.current)
    suppressClickResetRef.current = window.setTimeout(() => {
      suppressClickRef.current = false
      suppressClickResetRef.current = null
    }, 0)
  }

  const handleClick = (event) => {
    if (suppressClickRef.current) {
      suppressClickRef.current = false
      if (suppressClickResetRef.current) {
        window.clearTimeout(suppressClickResetRef.current)
        suppressClickResetRef.current = null
      }
      event.preventDefault()
      event.stopPropagation()
      return
    }

    onOpenVideo(video)
  }

  const handlePointerEnter = (event) => {
    if (event.pointerType === 'touch') return
    if (event.pointerType === 'pen' && event.buttons !== 0) return

    setIsTouchPreviewActive(false)
    activatePreview()
  }

  const handlePointerLeave = (event) => {
    if (event.pointerType === 'touch') return

    releaseHoverRef.current?.()
    releaseHoverRef.current = null
    pauseActiveHoverCardForOwner(cardRef.current)
    deactivatePreview()
  }

  const handlePointerDown = (event) => {
    if (event.pointerType !== 'touch' || !event.isPrimary || event.button !== 0) return

    pauseActiveHoverCard(cardRef.current)
    if (holdTimerRef.current) window.clearTimeout(holdTimerRef.current)

    const pointer = {
      id: event.pointerId,
      touchIdentifier: recentTouchIdentifierRef.current,
      triggered: false,
    }
    touchPointerRef.current = pointer

    if (!getHoverPreviewSource(video)) return

    holdTimerRef.current = window.setTimeout(() => {
      if (touchPointerRef.current !== pointer) return

      pointer.triggered = true
      suppressClickRef.current = true
      suppressContextMenuRef.current = true
      if (suppressContextMenuResetRef.current) {
        window.clearTimeout(suppressContextMenuResetRef.current)
      }
      suppressContextMenuResetRef.current = window.setTimeout(() => {
        suppressContextMenuRef.current = false
        suppressContextMenuResetRef.current = null
      }, 1200)

      setIsTouchPreviewActive(true)
      activatePreview()
    }, TOUCH_HOLD_DELAY_MS)
  }

  const handleTouchStart = (event) => {
    const touch = event.changedTouches[0]
    if (!touch) return

    recentTouchIdentifierRef.current = touch.identifier
    const pointer = touchPointerRef.current
    if (pointer && pointer.touchIdentifier === null) {
      pointer.touchIdentifier = touch.identifier
    }
  }

  const handlePointerUp = (event) => {
    const pointer = touchPointerRef.current
    if (!pointer || event.pointerType !== 'touch' || pointer.id !== event.pointerId) return

    finishTouchPointer(pointer)
  }

  const handleTouchEnd = (event) => {
    const pointer = touchPointerRef.current
    if (!pointer) {
      recentTouchIdentifierRef.current = null
      return
    }

    const changedTouches = Array.from(event.changedTouches)
    const ended = changedTouches.some(
      (touch) => pointer.touchIdentifier === null || touch.identifier === pointer.touchIdentifier,
    )
    if (ended) finishTouchPointer(pointer)
  }

  const handleTouchCancel = (event) => {
    const cancelledIdentifiers = new Set(
      Array.from(event.changedTouches, (touch) => touch.identifier),
    )
    if (cancelledIdentifiers.has(recentTouchIdentifierRef.current)) {
      recentTouchIdentifierRef.current = null
    }

    const pointer = touchPointerRef.current
    if (pointer && cancelledIdentifiers.has(pointer.touchIdentifier)) {
      pointer.touchIdentifier = null
    }
  }

  useEffect(() => {
    if (!isTouchPreviewActive) return undefined

    const stopPreviewOnOutsideTouch = (event) => {
      if (event.pointerType === 'touch' && !cardRef.current?.contains(event.target)) {
        pauseActiveHoverCardForOwner(cardRef.current)
      }
    }

    document.addEventListener('pointerdown', stopPreviewOnOutsideTouch, true)

    return () => {
      document.removeEventListener('pointerdown', stopPreviewOnOutsideTouch, true)
    }
  }, [isTouchPreviewActive])

  useEffect(
    () => () => {
      if (holdTimerRef.current) window.clearTimeout(holdTimerRef.current)
      if (suppressClickResetRef.current) window.clearTimeout(suppressClickResetRef.current)
      if (suppressContextMenuResetRef.current) {
        window.clearTimeout(suppressContextMenuResetRef.current)
      }
      releaseHoverRef.current?.()
    },
    [],
  )

  const isList = viewMode === 'list'
  const isCompact = viewMode === 'compact'

  return (
    <div
      ref={cardRef}
      id={videoCardDomId(video.id || video.videoId)}
      onClick={handleClick}
      onKeyDown={(event) => {
        if (event.key === 'Enter') handleClick(event)
      }}
      onPointerEnter={handlePointerEnter}
      onPointerLeave={handlePointerLeave}
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerUp}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      onTouchCancel={handleTouchCancel}
      onContextMenu={(event) => {
        if (suppressContextMenuRef.current) event.preventDefault()
      }}
      role="link"
      tabIndex={0}
      aria-label={`Reproducir ${video.name}`}
      className={`group relative flex cursor-pointer overflow-hidden border border-white/10 bg-white/5 shadow-lg backdrop-blur-md transition-all duration-300 hover:-translate-y-2 hover:border-indigo-500/50 hover:shadow-2xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-300 ${
        isList
          ? 'video-card-list min-h-[60px] flex-row items-center rounded-xl'
          : isCompact
            ? 'flex-col rounded-xl'
            : 'flex-col rounded-2xl sm:min-h-[250px]'
      }`}
      style={{
        contentVisibility: 'auto',
        containIntrinsicSize: isList ? undefined : isCompact ? 'auto 145px' : 'auto 250px',
      }}
    >
      <ThumbnailPreview video={video} isHovered={isHovered} viewMode={viewMode} />
      <VideoMeta video={video} viewMode={viewMode} />
    </div>
  )
}

export const VideoCard = memo(VideoCardComponent)
