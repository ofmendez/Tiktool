## Context

`VideoPlayer.jsx` (335 lines) is the sole rendering unit for video playback. It handles:
- Video element lifecycle (refs, event listeners, metadata)
- Playback state (play/pause/ended/loading/error)
- UI controls (seek bar, volume slider, play/pause, fullscreen)
- Keyboard shortcuts (space, arrows, f, m)
- Auto-hide controls on idle
- Loading and error overlays

The existing `PlaybackContext.jsx` already provides a well-structured reducer and context for playback state. The problem is that `VideoPlayer.jsx` duplicates some of that state locally and bundles all UI and logic into one file.

## Goals / Non-Goals

**Goals:**
- Split `VideoPlayer.jsx` into small, single-responsibility components
- Extract a `useVideoPlayer` custom hook for video element logic
- Keep the public API identical (`<VideoPlayer src videoId poster className />`)
- Preserve all existing behavior (keyboard shortcuts, auto-hide, progress saving)

**Non-Goals:**
- Adding new features or changing playback behavior
- Changing the `PlaybackContext` API
- Adding TypeScript or new dependencies
- Modifying the existing specs

## Decisions

**1. Component granularity — one file per control**

Split into: `ProgressBar`, `PlayPauseButton`, `VolumeControl`, `TimeDisplay`, `FullscreenButton`, `LoadingSpinner`, `ErrorOverlay`. Each is a pure presentational component receiving props.

_Alternative considered_: Keep all controls in a single `PlayerControls` file. Rejected because individual files are easier to find, test, and reuse independently.

**2. Custom hook for video element logic — `useVideoPlayer`**

Extract all `useRef`, `useEffect` (event listeners), and keyboard shortcut logic into `useVideoPlayer.js`. The hook returns `{ videoRef, containerRef, status, currentTime, duration, volume, showControls, ... }` and action callbacks.

_Rationale_: Separates concerns cleanly. The hook owns the imperative video API; components own the declarative UI.

**3. Keep `formatTime` in a utils file**

Move to `src/components/player/utils.js` so it can be shared if other players are added later.

**4. Composition in the parent `VideoPlayer`**

The refactored `VideoPlayer.jsx` becomes a thin shell that calls `useVideoPlayer`, passes state down to child components, and composes the layout.

## Risks / Trade-offs

- [Visual regression] → Carefully preserve all Tailwind classes when extracting. Test each control visually.
- [Props drilling] → Mitigated by keeping the component tree shallow (only 1 level deep from VideoPlayer).
- [useVideoPlayer complexity] → The hook will still be ~100 lines. Acceptable since it encapsulates a single concern (video element management).
