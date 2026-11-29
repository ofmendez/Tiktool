## Why

The progress bar and volume slider have a hit area of only 4px (`h-1`), making them extremely difficult to interact with — users must position their pointer precisely over the thin bar. This frustrates seeking and volume adjustment. The controls also lack hover feedback and visual affordances that signal interactivity.

## What Changes

- Expand the progress bar clickable area with a transparent padding layer while keeping the visual bar thin
- Add hover state that enlarges the progress bar and shows a time tooltip on hover position
- Expand the volume slider hit area similarly
- Add hover feedback (scale/color) on all control buttons (play/pause, mute, fullscreen)
- Show current time tooltip while hovering the progress bar

## Capabilities

### New Capabilities

- `controls-hit-area`: Enlarged invisible hit areas for progress bar and volume slider to improve pointer targeting

### Modified Capabilities

- `playback-controls`: Progress bar and volume control gain expanded hit areas, hover states, and time tooltip

## Impact

- Affected files: `ProgressBar.jsx`, `VolumeControl.jsx`, `PlayPauseButton.jsx`, `FullscreenButton.jsx`, `ControlsOverlay.jsx`
- No API, dependency, or system changes
- Teams: frontend player team
