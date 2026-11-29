## 1. Environment Configuration

- [x] 1.1 Add `VITE_USE_CUSTOM_CONTROLS` to `.env` and `.env.example` with default value `'false'`
- [x] 1.2 Create `src/components/player/useCustomControls.js` hook that reads the env var

## 2. Custom Controls Component

- [x] 2.1 Create `src/components/player/controls/ProgressBar.jsx` (uncomment/extract from VideoPlayer)
- [x] 2.2 Create `src/components/player/controls/PlayPauseButton.jsx`
- [x] 2.3 Create `src/components/player/controls/VolumeControl.jsx`
- [x] 2.4 Create `src/components/player/controls/TimeDisplay.jsx`
- [x] 2.5 Create `src/components/player/controls/FullscreenButton.jsx`
- [x] 2.6 Create `src/components/player/controls/ControlsOverlay.jsx` composing all sub-components

## 3. VideoPlayer Integration

- [x] 3.1 Update `VideoPlayer.jsx` to conditionally render `<ControlsOverlay>` or native `controls` attribute
- [x] 3.2 Uncomment hook destructuring for `currentTime`, `duration`, `volume`, `showControls`, `togglePlay`, `handleSeek`, `handleVolumeChange`, `toggleMute`, `toggleFullscreen`, `handleMouseMove`, `handleMouseLeave`
- [x] 3.3 Uncomment mouse event handlers on container div when custom controls enabled

## 4. Verification

- [x] 4.1 Test with `VITE_USE_CUSTOM_CONTROLS=false` — native controls render
- [x] 4.2 Test with `VITE_USE_CUSTOM_CONTROLS=true` — custom controls render
- [x] 4.3 Verify play/pause, seek, volume, fullscreen, keyboard shortcuts work in custom mode
