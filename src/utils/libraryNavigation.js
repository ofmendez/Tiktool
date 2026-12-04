export function getVideoFolderPath(video) {
  if (!video?.relativePath) return ''

  return video.relativePath
    .split(/[\\/]+/)
    .filter(Boolean)
    .slice(0, -1)
    .join('/')
}

export function videoCardDomId(videoId) {
  return `video-card-${encodeURIComponent(String(videoId))}`
}

export function createLibraryEntryStore() {
  const entries = new Map()

  return {
    getLibraryEntry: (key) => entries.get(key),
    saveLibraryEntry: (key, entry) => entries.set(key, entry),
  }
}

export function restoreLibraryScroll(entry, pathname, browserWindow) {
  if (!entry || entry.pathname !== pathname) return false

  browserWindow.scrollTo(0, entry.scrollY)
  return browserWindow.requestAnimationFrame(() => {
    browserWindow.scrollTo(0, entry.scrollY)
  })
}

export function scrollToLibraryCard(videoId, browserWindow, browserDocument, onHandled) {
  browserWindow.scrollTo(0, 0)
  const target = browserDocument.getElementById(videoCardDomId(videoId))
  if (!target) {
    onHandled?.()
    return null
  }

  const prefersReducedMotion = Boolean(
    browserWindow.matchMedia?.('(prefers-reduced-motion: reduce)').matches,
  )
  if (prefersReducedMotion) {
    target.scrollIntoView({ behavior: 'auto', block: 'center' })
    onHandled?.()
    return null
  }

  return browserWindow.requestAnimationFrame(() => {
    target.scrollIntoView({ behavior: 'smooth', block: 'center' })
    onHandled?.()
  })
}

export function shouldPrepareDirectVideoFallback(video, locationState, videoId, preparedFor) {
  return Boolean(
    video &&
    !locationState?.libraryOriginKey &&
    locationState?.directFallbackPreparedFor !== videoId &&
    preparedFor !== videoId,
  )
}

export function clearDirectReturnMarker(locationState) {
  if (!locationState || typeof locationState !== 'object') return locationState ?? null

  const remainingState = { ...locationState }
  delete remainingState.directVideoReturn
  return Object.keys(remainingState).length > 0 ? remainingState : null
}
