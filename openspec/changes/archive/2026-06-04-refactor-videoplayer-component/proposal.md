## Why

`VideoPlayer.jsx` is a 335-line monolith mixing video element management, UI controls, keyboard shortcuts, overlays, and state tracking in a single component. This makes the code hard to read, test, and maintain. React best practices call for small, focused components and extracted custom hooks.

## What Changes

- Extract a `useVideoPlayer` custom hook that owns all video element refs, event listeners, and keyboard shortcut logic
- Extract `ProgressBar`, `PlayPauseButton`, `VolumeControl`, `TimeDisplay`, and `FullscreenButton` into standalone components
- Extract `LoadingSpinner` and `ErrorOverlay` into separate components
- Move `formatTime` utility into a shared utils file
- The parent `VideoPlayer` becomes a thin composition shell with no logic of its own
- No behavioral changes — all existing specs remain valid

## Capabilities

### New Capabilities

_(none — this is a pure refactor with no new behavior)_

### Modified Capabilities

_(none — existing requirements in `playback-controls`, `playback-state`, and `video-playback` are unchanged)_

## Impact

- **Affected code**: `src/components/player/VideoPlayer.jsx` (rewrite), new files under `src/components/player/`
- **APIs**: none
- **Dependencies**: none added or removed
- **Risk**: low — behavior is preserved; visual regressions possible if props are mis-wired
- **Rollback**: revert to the original single-file `VideoPlayer.jsx`
