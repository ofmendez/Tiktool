import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { getAdjacentLibraryVideo, getLibraryVideoSequence } from '../model/libraryVideoSequence.js'
import {
  createLibraryVideoRouteReplacement,
  getLibraryVideoNavigationContext,
  getLibraryVideoWrapNotice,
  isLibraryVideoNavigationControl,
} from './libraryVideoNavigation.js'

const WHEEL_THRESHOLD = 60
const WHEEL_IDLE_DELAY = 260
const TOUCH_THRESHOLD = 60
const TOUCH_DIRECTION_RATIO = 1.2

export function useLibraryVideoNavigation({ libraryIndex, locationState, videoId, navigate }) {
  const containerRef = useRef(null)
  const wheelStateRef = useRef({
    accumulated: 0,
    direction: 0,
    consumed: false,
    timer: null,
  })
  const touchStateRef = useRef(null)
  const noticeTimerRef = useRef(null)
  const [wrapNotice, setWrapNotice] = useState(null)

  const context = useMemo(() => getLibraryVideoNavigationContext(locationState), [locationState])
  const enabled = Boolean(context)
  const sequence = useMemo(
    () =>
      context
        ? getLibraryVideoSequence(libraryIndex, {
            folderPath: context.folderPath,
            criterion: context.sortBy,
            direction: context.sortDirection,
          })
        : [],
    [context, libraryIndex],
  )

  const navigateToAdjacentVideo = useCallback(
    (direction) => {
      const selection = getAdjacentLibraryVideo(sequence, videoId, direction)
      const selectedId = selection.video?.id ?? selection.video?.videoId
      if (
        selectedId === undefined ||
        selectedId === null ||
        String(selectedId) === String(videoId)
      ) {
        return
      }

      const replacement = createLibraryVideoRouteReplacement(selection.video, locationState)
      if (!replacement) return

      if (noticeTimerRef.current !== null) clearTimeout(noticeTimerRef.current)
      const notice = getLibraryVideoWrapNotice(selection.wrapped, direction)
      setWrapNotice(notice)
      if (notice) {
        noticeTimerRef.current = setTimeout(() => {
          noticeTimerRef.current = null
          setWrapNotice(null)
        }, 2400)
      } else {
        noticeTimerRef.current = null
      }

      navigate(replacement.to, replacement.options)
    },
    [locationState, navigate, sequence, videoId],
  )
  const navigateToAdjacentVideoRef = useRef(navigateToAdjacentVideo)
  navigateToAdjacentVideoRef.current = navigateToAdjacentVideo

  useEffect(() => {
    if (!enabled) return undefined
    const container = containerRef.current
    if (!container) return undefined

    const wheelState = wheelStateRef.current
    const resetWheelGesture = () => {
      wheelState.accumulated = 0
      wheelState.direction = 0
      wheelState.consumed = false
      wheelState.timer = null
    }

    const onWheel = (event) => {
      if (isLibraryVideoNavigationControl(event.target, event.clientY)) return

      const scale = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? window.innerHeight : 1
      const deltaY = event.deltaY * scale
      if (!deltaY || Math.abs(event.deltaX) > Math.abs(deltaY)) return

      event.preventDefault()
      if (wheelState.timer !== null) clearTimeout(wheelState.timer)
      wheelState.timer = setTimeout(resetWheelGesture, WHEEL_IDLE_DELAY)
      if (wheelState.consumed) return

      const direction = Math.sign(deltaY)
      if (wheelState.direction !== direction) {
        wheelState.direction = direction
        wheelState.accumulated = 0
      }
      wheelState.accumulated += deltaY

      if (Math.abs(wheelState.accumulated) < WHEEL_THRESHOLD) return

      wheelState.consumed = true
      navigateToAdjacentVideoRef.current(direction < 0 ? 'next' : 'previous')
    }

    const onTouchStart = (event) => {
      if (event.touches.length !== 1) {
        touchStateRef.current = null
        return
      }

      const touch = event.touches[0]
      if (isLibraryVideoNavigationControl(event.target, touch.clientY)) {
        touchStateRef.current = null
        return
      }

      touchStateRef.current = {
        startX: touch.clientX,
        startY: touch.clientY,
        vertical: false,
        cancelled: false,
      }
    }

    const onTouchMove = (event) => {
      const touchState = touchStateRef.current
      if (!touchState || event.touches.length !== 1) {
        touchStateRef.current = null
        return
      }

      const touch = event.touches[0]
      const deltaX = touch.clientX - touchState.startX
      const deltaY = touch.clientY - touchState.startY
      if (Math.abs(deltaX) >= Math.abs(deltaY) && Math.abs(deltaX) >= 12) {
        touchState.cancelled = true
        return
      }
      if (Math.abs(deltaY) >= 12 && Math.abs(deltaY) > Math.abs(deltaX) * TOUCH_DIRECTION_RATIO) {
        touchState.vertical = true
        event.preventDefault()
      }
    }

    const onTouchEnd = (event) => {
      const touchState = touchStateRef.current
      touchStateRef.current = null
      if (!touchState || touchState.cancelled || !touchState.vertical) return

      const touch = event.changedTouches[0]
      if (!touch) return
      const deltaX = touch.clientX - touchState.startX
      const deltaY = touch.clientY - touchState.startY
      if (
        Math.abs(deltaY) < TOUCH_THRESHOLD ||
        Math.abs(deltaY) <= Math.abs(deltaX) * TOUCH_DIRECTION_RATIO
      ) {
        return
      }

      navigateToAdjacentVideoRef.current(deltaY < 0 ? 'next' : 'previous')
    }

    const onTouchCancel = () => {
      touchStateRef.current = null
    }

    container.addEventListener('wheel', onWheel, { passive: false })
    container.addEventListener('touchstart', onTouchStart, { passive: true })
    container.addEventListener('touchmove', onTouchMove, { passive: false })
    container.addEventListener('touchend', onTouchEnd, { passive: true })
    container.addEventListener('touchcancel', onTouchCancel, { passive: true })

    return () => {
      container.removeEventListener('wheel', onWheel)
      container.removeEventListener('touchstart', onTouchStart)
      container.removeEventListener('touchmove', onTouchMove)
      container.removeEventListener('touchend', onTouchEnd)
      container.removeEventListener('touchcancel', onTouchCancel)
      if (wheelState.timer !== null) clearTimeout(wheelState.timer)
      resetWheelGesture()
      touchStateRef.current = null
    }
  }, [enabled])

  useEffect(
    () => () => {
      if (noticeTimerRef.current !== null) clearTimeout(noticeTimerRef.current)
    },
    [],
  )

  return { containerRef, wrapNotice }
}
