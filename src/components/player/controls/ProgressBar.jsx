import { useState, useRef } from 'react'

export function ProgressBar({ currentTime, duration, onSeek }) {
  const [hoverTime, setHoverTime] = useState(null)
  const [hoverX, setHoverX] = useState(0)
  const barRef = useRef(null)
  const progress = duration > 0 ? (currentTime / duration) * 100 : 0

  const handleMouseMove = (e) => {
    const rect = barRef.current.getBoundingClientRect()
    const x = e.clientX - rect.left
    const clampedX = Math.max(0, Math.min(x, rect.width))
    const percent = clampedX / rect.width
    setHoverTime(percent * duration)
    setHoverX(clampedX)
  }

  const handleMouseLeave = () => {
    setHoverTime(null)
  }

  const formatTime = (seconds) => {
    if (seconds == null) return ''
    const mins = Math.floor(seconds / 60)
    const secs = Math.floor(seconds % 60)
    return `${mins}:${secs.toString().padStart(2, '0')}`
  }

  return (
    <div
      ref={barRef}
      className="relative w-full py-2.5 cursor-pointer mb-3 group"
      onClick={onSeek}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
    >
      <div className="w-full h-1 bg-white/30 rounded-full group-hover:bg-white/40 transition-colors">
        <div
          className="h-full bg-white rounded-full transition-all"
          style={{ width: `${progress}%` }}
        />
      </div>

      {hoverTime != null && (
        <div
          className="absolute -top-8 -translate-x-1/2 bg-black/80 text-white text-xs px-2 py-1 rounded pointer-events-none whitespace-nowrap"
          style={{ left: `${hoverX}px` }}
        >
          {formatTime(hoverTime)}
        </div>
      )}
    </div>
  )
}
