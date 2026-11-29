import { formatTime } from './utils'

export function TimeDisplay({ currentTime, duration }) {
  return (
    <span className="text-white text-sm">
      {formatTime(currentTime)} / {formatTime(duration)}
    </span>
  )
}
