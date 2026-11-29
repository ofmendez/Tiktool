## Context

The video player at `src/components/player/VideoPlayer.jsx` currently uses native browser controls. The custom controls (ProgressBar, PlayPauseButton, VolumeControl, TimeDisplay, FullscreenButton) are fully implemented in commented-out JSX with all necessary state and handlers exposed by `useVideoPlayer`. The hook already provides `togglePlay`, `handleSeek`, `handleVolumeChange`, `toggleMute`, `toggleFullscreen`, `handleMouseMove`, `handleMouseLeave`, `currentTime`, `duration`, `volume`, and `showControls`.

## Goals / Non-Goals

**Goals:**
- Extract the commented custom controls into a standalone `CustomControls` component
- Toggle between native and custom controls via `VITE_USE_CUSTOM_CONTROLS` env variable
- Keep the `controls` attribute on `<video>` only when using native controls
- Preserve all existing functionality (keyboard shortcuts, progress saving, retry)

**Non-Goals:**
- Redesigning the custom controls UI
- Adding new control features
- Changing the `useVideoPlayer` hook API

## Decisions

**Decision 1: Environment variable as toggle**
Use `import.meta.env.VITE_USE_CUSTOM_CONTROLS === 'true'` for the toggle. Vite resolves this at build time, so there's no runtime cost. Alternatives considered: React context (runtime overhead), props (threading complexity).

**Decision 2: Component extraction approach**
Create a single `CustomControls.jsx` that composes the individual control sub-components. Each sub-component already exists as commented imports. Uncomment and wire them to the hook's exposed handlers.

**Decision 3: Conditional `controls` attribute**
Remove the static `controls` attribute from `<video>`. When env var is false, set `controls` attribute directly. When true, omit it and render `<CustomControls>`.

## Risks / Trade-offs

- [Risk] Env var forgotten in production → Mitigation: Default to native controls (false) when unset
- [Risk] Custom controls styling inconsistency with Tailwind → Mitigation: Reuse existing Tailwind classes from commented JSX
- [Trade-off] No A/B testing framework → Accept simple env var toggle for now
