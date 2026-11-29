## Why

The video player currently uses native browser controls (`controls` attribute), while the custom UI controls are fully implemented but commented out. We need a way to toggle between native and custom controls via an environment variable, allowing gradual rollout and easy fallback during development.

## What Changes

- Extract the commented custom controls into a standalone `CustomControls` component
- Add an environment variable (`VITE_USE_CUSTOM_CONTROLS`) to toggle between native and custom controls
- Update `VideoPlayer` to conditionally render either native or custom controls based on the env var

## Capabilities

### New Capabilities

- `custom-controls`: Independent custom video player controls component (ProgressBar, PlayPauseButton, VolumeControl, TimeDisplay, FullscreenButton) rendered via env variable toggle

### Modified Capabilities

- `playback-controls`: Requirements change to support conditional rendering between native and custom controls

## Impact

- Affected files: `src/components/player/VideoPlayer.jsx`, new component files under `src/components/player/`
- No API or dependency changes
- Build configuration: new Vite env variable `VITE_USE_CUSTOM_CONTROLS`
- Teams: frontend player team
