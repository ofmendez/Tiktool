const PLAYER_SHORTCUTS = new Set([
  ' ',
  'ArrowLeft',
  'ArrowRight',
  'ArrowUp',
  'ArrowDown',
  'f',
  'F',
  'm',
  'M',
])

export function handlePlayerKeyboardShortcut(event, { video, container, onError }) {
  if (!video || !container?.contains(event.target)) return false
  if (
    event.target.closest?.(
      'button, input, select, textarea, a, [contenteditable="true"], [role="slider"]',
    )
  ) {
    return false
  }
  if (!PLAYER_SHORTCUTS.has(event.key)) return false

  event.preventDefault()
  switch (event.key) {
    case ' ':
      if (video.paused) video.play().catch(() => onError?.())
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
      if (document.fullscreenElement) document.exitFullscreen()
      else container.requestFullscreen()
      break
    case 'm':
    case 'M':
      video.muted = !video.muted
      break
    default:
      return false
  }
  return true
}
