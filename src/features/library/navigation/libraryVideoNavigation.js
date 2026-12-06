import { videoPath } from '../../../config/routes.js'
import { LIBRARY_SORT_CRITERIA, LIBRARY_SORT_DIRECTIONS } from '../model/viewPreferences.js'

export function createLibraryVideoNavigationState({
  libraryOriginKey,
  folderPath,
  sortBy,
  sortDirection,
  playbackStartTime,
}) {
  return {
    libraryOriginKey,
    libraryVideoNavigation: {
      folderPath: typeof folderPath === 'string' ? folderPath : '',
      sortBy,
      sortDirection,
    },
    ...(Number.isFinite(playbackStartTime) ? { playbackStartTime } : {}),
  }
}

export function getLibraryVideoNavigationContext(locationState) {
  const context = locationState?.libraryVideoNavigation
  if (
    typeof locationState?.libraryOriginKey !== 'string' ||
    !locationState.libraryOriginKey ||
    typeof context?.folderPath !== 'string' ||
    !LIBRARY_SORT_CRITERIA.includes(context.sortBy) ||
    !LIBRARY_SORT_DIRECTIONS.includes(context.sortDirection)
  ) {
    return null
  }

  return context
}

export function createLibraryVideoRouteReplacement(video, locationState) {
  if (!getLibraryVideoNavigationContext(locationState)) return null

  const videoId = video?.id ?? video?.videoId
  if (videoId === undefined || videoId === null) return null

  const state = { ...locationState }
  delete state.playbackStartTime

  return {
    to: videoPath(videoId),
    options: { replace: true, state },
  }
}

export function getLibraryVideoWrapNotice(wrapped, direction) {
  if (!wrapped) return null
  if (direction === 'next') {
    return 'Has llegado al final de la carpeta. Continuando desde el principio.'
  }
  if (direction === 'previous') {
    return 'Has llegado al principio de la carpeta. Continuando desde el final.'
  }
  return null
}

export function getLibraryVideoNavigationDirection(deltaY) {
  if (!Number.isFinite(deltaY) || deltaY === 0) return null
  return deltaY < 0 ? 'next' : 'previous'
}

export function isLibraryVideoNavigationControl(target, clientY) {
  if (!target || typeof target.closest !== 'function') return false

  if (
    target.closest(
      'button, a, input, select, textarea, [role="button"], [role="slider"], [contenteditable="true"], [data-player-control]',
    )
  ) {
    return true
  }

  const nativeVideo = target.closest('video[controls]')
  if (!nativeVideo || !Number.isFinite(clientY)) return false

  const bounds = nativeVideo.getBoundingClientRect()
  return clientY >= bounds.bottom - 56
}
