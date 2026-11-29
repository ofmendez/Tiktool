function formatTime(seconds) {
  const mins = Math.floor(seconds / 60)
  const secs = Math.floor(seconds % 60)
  return `${mins}:${secs.toString().padStart(2, '0')}`
}

export function TimeDisplay({ currentTime, duration }) {
  return (
    <span className="text-white text-sm">
      {formatTime(currentTime)} / {formatTime(duration)}
    </span>
  )
}
