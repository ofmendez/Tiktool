import { ProgressBar } from './ProgressBar'
import { PlayPauseButton } from './PlayPauseButton'
import { VolumeControl } from './VolumeControl'
import { TimeDisplay } from './TimeDisplay'
import { FullscreenButton } from './FullscreenButton'

export function ControlsOverlay({
  status,
  isPaused,
  currentTime,
  duration,
  volume,
  isMuted,
  showControls,
  onTogglePlay,
  onSeek,
  onVolumeChange,
  onToggleMute,
  onToggleFullscreen,
}) {
  return (
    <>
      <div
        data-player-control=""
        className={`absolute bottom-0 left-0 right-0 z-20 bg-gradient-to-t from-black/80 to-transparent p-4 transition-opacity duration-300 ${
          showControls ? 'opacity-100' : 'opacity-0'
        }`}
      >
        <ProgressBar currentTime={currentTime} duration={duration} onSeek={onSeek} />

        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <PlayPauseButton status={status} isPaused={isPaused} onToggle={onTogglePlay} />
            <VolumeControl
              volume={volume}
              isMuted={isMuted}
              onToggleMute={onToggleMute}
              onVolumeChange={onVolumeChange}
            />
            <TimeDisplay currentTime={currentTime} duration={duration} />
          </div>
          <FullscreenButton onToggle={onToggleFullscreen} />
        </div>
      </div>

      <div
        className={`absolute inset-0 flex items-center justify-center cursor-pointer transition-opacity duration-300 ${
          showControls || status === 'loading' || status === 'error'
            ? 'opacity-0 pointer-events-none'
            : 'opacity-100'
        }`}
        onClick={onTogglePlay}
      >
        {status !== 'playing' && status !== 'loading' && status !== 'error' && (
          <div className="w-16 h-16 rounded-full bg-white/80 flex items-center justify-center">
            <svg className="w-10 h-10 text-black ml-1" fill="currentColor" viewBox="0 0 24 24">
              <path d="M8 5v14l11-7z" />
            </svg>
          </div>
        )}
      </div>
    </>
  )
}
