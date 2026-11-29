## 1. Utilities

- [x] 1.1 Create `src/components/player/utils.js` with `formatTime` function (move from VideoPlayer.jsx)

## 2. Custom Hook

- [x] 2.1 Create `src/components/player/useVideoPlayer.js` — extract videoRef, containerRef, status state, event listeners, keyboard shortcuts, controls auto-hide logic, and all action callbacks (togglePlay, handleSeek, handleVolumeChange, toggleMute, toggleFullscreen, handleRetry)

## 3. Presentational Components

- [x] 3.1 Create `src/components/player/ProgressBar.jsx` — seek bar with click handler, progress fill, and Tailwind styling
- [x] 3.2 Create `src/components/player/PlayPauseButton.jsx` — play/pause icon toggle button
- [x] 3.3 Create `src/components/player/VolumeControl.jsx` — mute button + range slider
- [x] 3.4 Create `src/components/player/TimeDisplay.jsx` — formatted current time / duration text
- [x] 3.5 Create `src/components/player/FullscreenButton.jsx` — fullscreen toggle with icon swap
- [x] 3.6 Create `src/components/player/LoadingSpinner.jsx` — centered spinner overlay
- [x] 3.7 Create `src/components/player/ErrorOverlay.jsx` — error message with retry button and format hint

## 4. Recompose VideoPlayer

- [x] 4.1 Rewrite `src/components/player/VideoPlayer.jsx` as a thin composition shell that calls `useVideoPlayer` and renders child components with passed props

## 5. Verify

- [ ] 5.1 Run dev server and verify video plays, pauses, seeks, volume works, fullscreen works (requires browser testing)
- [ ] 5.2 Verify keyboard shortcuts (space, arrows, f, m) still function (requires browser testing)
- [ ] 5.3 Verify loading spinner and error overlay appear correctly (requires browser testing)
- [ ] 5.4 Verify controls auto-hide after 3 seconds of inactivity (requires browser testing)
- [ ] 5.5 Verify progress saving/loading via localStorage (requires browser testing)
- [x] 5.6 Run linter and fix any issues — build passes, no new warnings in refactored files
