import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { getAdjacentLibraryVideo, getLibraryVideoSequence } from '../model/libraryVideoSequence.js'
import {
  createLibraryVideoRouteReplacement,
  getLibraryVideoNavigationContext,
  getLibraryVideoNavigationDirection,
  getLibraryVideoWrapNotice,
  isLibraryVideoNavigationControl,
} from './libraryVideoNavigation.js'

const WHEEL_THRESHOLD = 60
const WHEEL_IDLE_DELAY = 260
const TOUCH_THRESHOLD = 60
const TOUCH_DIRECTION_RATIO = 1.2
const EXIT_TRANSITION_FALLBACK = 240
const SNAP_BACK_FALLBACK = 240
const ENTER_ANIMATION_FALLBACK = 260

function prefersReducedMotion() {
  return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true
}

function resetWheelGesture(wheelState) {
  if (wheelState.timer !== null) clearTimeout(wheelState.timer)
  wheelState.accumulated = 0
  wheelState.direction = 0
  wheelState.consumed = false
  wheelState.timer = null
}

function setStageTransition(stage, phase, direction) {
  if (!stage) return
  stage.dataset.videoTransitionPhase = phase
  if (direction) stage.dataset.videoTransitionDirection = direction
  else delete stage.dataset.videoTransitionDirection
}

function clearStageTransition(stage) {
  if (!stage) return
  delete stage.dataset.videoTransitionPhase
  delete stage.dataset.videoTransitionDirection
  stage.style.removeProperty('--library-video-drag-offset')
  stage.style.removeProperty('--library-video-exit-offset')
}

export function useLibraryVideoNavigation({ libraryIndex, locationState, videoId, navigate }) {
  const containerRef = useRef(null)
  const wheelStateRef = useRef({
    accumulated: 0,
    direction: 0,
    consumed: false,
    timer: null,
  })
  const touchStateRef = useRef(null)
  const transitionTimerRef = useRef(null)
  const snapBackTimerRef = useRef(null)
  const enterAnimationTimerRef = useRef(null)
  const pendingNavigationRef = useRef(null)
  const pendingEnterDirectionRef = useRef(null)
  const transitionActiveRef = useRef(false)
  const previousVideoIdRef = useRef(String(videoId))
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

  const commitPendingNavigation = useCallback(() => {
    const pending = pendingNavigationRef.current
    if (!pending) return

    pendingNavigationRef.current = null
    pendingEnterDirectionRef.current = pending.direction
    if (transitionTimerRef.current !== null) {
      clearTimeout(transitionTimerRef.current)
      transitionTimerRef.current = null
    }

    if (noticeTimerRef.current !== null) clearTimeout(noticeTimerRef.current)
    const notice = getLibraryVideoWrapNotice(pending.wrapped, pending.direction)
    setWrapNotice(notice)
    if (notice) {
      noticeTimerRef.current = setTimeout(() => {
        noticeTimerRef.current = null
        setWrapNotice(null)
      }, 2400)
    } else {
      noticeTimerRef.current = null
    }

    navigate(pending.replacement.to, pending.replacement.options)
  }, [navigate])
  const commitPendingNavigationRef = useRef(commitPendingNavigation)
  commitPendingNavigationRef.current = commitPendingNavigation

  const startAdjacentVideoNavigation = useCallback(
    (direction) => {
      if (!enabled || transitionActiveRef.current || pendingNavigationRef.current) return false

      const selection = getAdjacentLibraryVideo(sequence, videoId, direction)
      const selectedId = selection.video?.id ?? selection.video?.videoId
      if (
        selectedId === undefined ||
        selectedId === null ||
        String(selectedId) === String(videoId)
      ) {
        return false
      }

      const replacement = createLibraryVideoRouteReplacement(selection.video, locationState)
      if (!replacement) return false

      pendingNavigationRef.current = {
        direction,
        replacement,
        wrapped: selection.wrapped,
      }

      const stage = containerRef.current
      if (prefersReducedMotion() || !stage) {
        transitionActiveRef.current = true
        commitPendingNavigationRef.current()
        return true
      }

      transitionActiveRef.current = true
      if (snapBackTimerRef.current !== null) {
        clearTimeout(snapBackTimerRef.current)
        snapBackTimerRef.current = null
      }
      setStageTransition(stage, 'leaving', direction)
      if (transitionTimerRef.current !== null) clearTimeout(transitionTimerRef.current)
      transitionTimerRef.current = setTimeout(() => {
        commitPendingNavigationRef.current()
      }, EXIT_TRANSITION_FALLBACK)
      return true
    },
    [enabled, locationState, sequence, videoId],
  )
  const startAdjacentVideoNavigationRef = useRef(startAdjacentVideoNavigation)
  startAdjacentVideoNavigationRef.current = startAdjacentVideoNavigation

  const snapStageBack = useCallback(() => {
    const stage = containerRef.current
    if (!stage) return

    if (snapBackTimerRef.current !== null) clearTimeout(snapBackTimerRef.current)
    if (prefersReducedMotion()) {
      clearStageTransition(stage)
      return
    }

    setStageTransition(stage, 'snapping', stage.dataset.videoTransitionDirection)
    stage.style.setProperty('--library-video-drag-offset', '0px')
    snapBackTimerRef.current = setTimeout(() => {
      snapBackTimerRef.current = null
      if (stage.dataset.videoTransitionPhase === 'snapping') clearStageTransition(stage)
    }, SNAP_BACK_FALLBACK)
  }, [])

  const finalizeStageTransition = useCallback(() => {
    const stage = containerRef.current
    if (!stage) return

    if (stage.dataset.videoTransitionPhase === 'leaving') {
      commitPendingNavigationRef.current()
      return
    }
    if (stage.dataset.videoTransitionPhase === 'snapping') {
      if (snapBackTimerRef.current !== null) clearTimeout(snapBackTimerRef.current)
      snapBackTimerRef.current = null
      clearStageTransition(stage)
    }
  }, [])
  const finalizeStageAnimation = useCallback((animationName) => {
    const stage = containerRef.current
    if (!stage || !animationName.startsWith('library-video-enter-')) return

    if (enterAnimationTimerRef.current !== null) {
      clearTimeout(enterAnimationTimerRef.current)
      enterAnimationTimerRef.current = null
    }
    clearStageTransition(stage)
    transitionActiveRef.current = false
    resetWheelGesture(wheelStateRef.current)
  }, [])
  const finalizeStageAnimationRef = useRef(finalizeStageAnimation)
  finalizeStageAnimationRef.current = finalizeStageAnimation

  useLayoutEffect(() => {
    const currentVideoId = String(videoId)
    if (previousVideoIdRef.current === currentVideoId) return
    previousVideoIdRef.current = currentVideoId

    const direction = pendingEnterDirectionRef.current
    pendingEnterDirectionRef.current = null
    const stage = containerRef.current
    if (!direction || !stage) {
      transitionActiveRef.current = false
      if (!direction) clearStageTransition(stage)
      return
    }

    stage.style.removeProperty('--library-video-drag-offset')
    stage.style.removeProperty('--library-video-exit-offset')
    if (prefersReducedMotion()) {
      clearStageTransition(stage)
      transitionActiveRef.current = false
      resetWheelGesture(wheelStateRef.current)
      return
    }

    setStageTransition(stage, 'entering', direction)
    if (enterAnimationTimerRef.current !== null) clearTimeout(enterAnimationTimerRef.current)
    enterAnimationTimerRef.current = setTimeout(() => {
      finalizeStageAnimationRef.current('library-video-enter-fallback')
    }, ENTER_ANIMATION_FALLBACK)
  }, [videoId])

  useEffect(() => {
    if (!enabled) return undefined
    const container = containerRef.current
    if (!container) return undefined

    const wheelState = wheelStateRef.current

    const onWheel = (event) => {
      if (isLibraryVideoNavigationControl(event.target, event.clientY)) return

      const scale = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? window.innerHeight : 1
      const deltaY = event.deltaY * scale
      if (!deltaY || Math.abs(event.deltaX) > Math.abs(deltaY)) return

      event.preventDefault()
      if (transitionActiveRef.current) return
      if (wheelState.timer !== null) clearTimeout(wheelState.timer)
      wheelState.timer = setTimeout(() => resetWheelGesture(wheelState), WHEEL_IDLE_DELAY)
      if (wheelState.consumed) return

      const direction = Math.sign(deltaY)
      if (wheelState.direction !== direction) {
        wheelState.direction = direction
        wheelState.accumulated = 0
      }
      wheelState.accumulated += deltaY

      if (Math.abs(wheelState.accumulated) < WHEEL_THRESHOLD) return

      wheelState.consumed = true
      const navigationDirection = getLibraryVideoNavigationDirection(deltaY)
      if (!navigationDirection || !startAdjacentVideoNavigationRef.current(navigationDirection)) {
        resetWheelGesture(wheelState)
      }
    }

    const onTouchStart = (event) => {
      if (transitionActiveRef.current || pendingNavigationRef.current) {
        touchStateRef.current = null
        return
      }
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
        if (touchState?.vertical) snapStageBack()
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
        const direction = getLibraryVideoNavigationDirection(deltaY)
        const stage = containerRef.current
        if (stage && !prefersReducedMotion()) {
          setStageTransition(stage, 'dragging', direction)
          const maxOffset = Math.max(120, stage.clientHeight * 0.85)
          const clampedDelta = Math.min(maxOffset, Math.max(-maxOffset, deltaY))
          stage.style.setProperty('--library-video-drag-offset', `${clampedDelta}px`)
        }
        event.preventDefault()
      }
    }

    const onTouchEnd = (event) => {
      const touchState = touchStateRef.current
      touchStateRef.current = null
      if (!touchState) return
      if (touchState.cancelled) {
        if (touchState.vertical) snapStageBack()
        return
      }
      if (!touchState.vertical) return

      const touch = event.changedTouches[0]
      if (!touch) {
        snapStageBack()
        return
      }
      const deltaX = touch.clientX - touchState.startX
      const deltaY = touch.clientY - touchState.startY
      if (
        Math.abs(deltaY) < TOUCH_THRESHOLD ||
        Math.abs(deltaY) <= Math.abs(deltaX) * TOUCH_DIRECTION_RATIO
      ) {
        if (touchState.vertical) snapStageBack()
        return
      }

      const direction = getLibraryVideoNavigationDirection(deltaY)
      if (!direction || !startAdjacentVideoNavigationRef.current(direction)) snapStageBack()
    }

    const onTouchCancel = () => {
      if (touchStateRef.current?.vertical) snapStageBack()
      touchStateRef.current = null
    }

    const onStageTransitionEnd = (event) => {
      if (event.target !== container || event.propertyName !== 'transform') return
      finalizeStageTransition()
    }
    const onStageAnimationEnd = (event) => {
      if (event.target !== container) return
      finalizeStageAnimation(event.animationName)
    }

    container.addEventListener('wheel', onWheel, { passive: false })
    container.addEventListener('touchstart', onTouchStart, { passive: true })
    container.addEventListener('touchmove', onTouchMove, { passive: false })
    container.addEventListener('touchend', onTouchEnd, { passive: true })
    container.addEventListener('touchcancel', onTouchCancel, { passive: true })
    container.addEventListener('transitionend', onStageTransitionEnd)
    container.addEventListener('animationend', onStageAnimationEnd)

    return () => {
      container.removeEventListener('wheel', onWheel)
      container.removeEventListener('touchstart', onTouchStart)
      container.removeEventListener('touchmove', onTouchMove)
      container.removeEventListener('touchend', onTouchEnd)
      container.removeEventListener('touchcancel', onTouchCancel)
      container.removeEventListener('transitionend', onStageTransitionEnd)
      container.removeEventListener('animationend', onStageAnimationEnd)
      resetWheelGesture(wheelState)
      if (transitionTimerRef.current !== null) clearTimeout(transitionTimerRef.current)
      if (snapBackTimerRef.current !== null) clearTimeout(snapBackTimerRef.current)
      if (enterAnimationTimerRef.current !== null) clearTimeout(enterAnimationTimerRef.current)
      transitionTimerRef.current = null
      snapBackTimerRef.current = null
      enterAnimationTimerRef.current = null
      pendingNavigationRef.current = null
      pendingEnterDirectionRef.current = null
      transitionActiveRef.current = false
      touchStateRef.current = null
      clearStageTransition(container)
    }
  }, [enabled, finalizeStageAnimation, finalizeStageTransition, snapStageBack])

  useEffect(
    () => () => {
      if (noticeTimerRef.current !== null) clearTimeout(noticeTimerRef.current)
    },
    [],
  )

  return { containerRef, wrapNotice, enabled }
}
