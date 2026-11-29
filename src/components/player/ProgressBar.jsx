export function ProgressBar({ currentTime, duration, onSeek }) {
  return (
    <div
      className="h-1 bg-gray-600 rounded cursor-pointer mb-3 relative group/progress"
      onClick={onSeek}
    >
      <div
        className="h-full bg-white rounded absolute left-0 top-0"
        style={{ width: `${duration ? (currentTime / duration) * 100 : 0}%` }}
      />
    </div>
  )
}
