export function PlayPauseButton({ status, isPaused, onToggle }) {
  const paused = isPaused ?? status !== 'playing'
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label={paused ? 'Reproducir video' : 'Pausar video'}
      className="rounded-sm text-white transition-transform hover:scale-110 hover:text-white/80 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
    >
      {!paused ? (
        <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 24 24">
          <path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z" />
        </svg>
      ) : (
        <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 24 24">
          <path d="M8 5v14l11-7z" />
        </svg>
      )}
    </button>
  )
}
