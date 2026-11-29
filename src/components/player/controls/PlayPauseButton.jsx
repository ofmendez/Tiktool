export function PlayPauseButton({ status, onToggle }) {
  return (
    <button
      onClick={onToggle}
      className="text-white hover:text-white/80 transition-transform hover:scale-110"
    >
      {status === 'playing' ? (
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
