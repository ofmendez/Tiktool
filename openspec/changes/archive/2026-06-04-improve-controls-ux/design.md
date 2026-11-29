## Context

The video player custom controls (`ProgressBar.jsx`, `VolumeControl.jsx`, `PlayPauseButton.jsx`, `FullscreenButton.jsx`) use minimal hit areas. The progress bar and volume slider are `h-1` (4px), requiring precise pointer positioning. Control buttons lack hover feedback. The controls overlay uses Tailwind CSS.

## Goals / Non-Goals

**Goals:**
- Expand the progress bar clickable area to ~20px while keeping the visual bar thin
- Expand the volume slider clickable area similarly
- Add hover states on all control buttons (scale, color change)
- Show a time tooltip at the hover position on the progress bar
- Keep the visual design minimal and clean

**Non-Goals:**
- Adding keyboard shortcuts (already implemented in `useVideoPlayer`)
- Changing the control layout or positioning
- Adding new control features (e.g., playback speed, subtitles)

## Decisions

**Decision 1: Transparent padding layer for hit area expansion**
Wrap the visual bar in a larger transparent container with `py-2.5` (10px padding top/bottom) that captures click events. The inner bar remains thin visually. This is simpler than CSS `box-shadow` tricks and works across browsers. Alternatives considered: invisible `::before` pseudo-element (more complex, harder to maintain).

**Decision 2: Time tooltip via absolute positioning**
Use a `div` with `absolute` positioning that follows the mouse X position within the progress bar container. Calculate the time from `(mouseX / barWidth) * duration`. Show on `onMouseMove`, hide on `onMouseLeave`. No external dependencies needed.

**Decision 3: Hover state via Tailwind group/peer**
Use Tailwind's `group` and `group-hover` utilities for button hover effects (scale-110, text-white). Pure CSS, no JS state needed for hover.

## Risks / Trade-offs

- [Risk] Tooltip may overflow on small screens → Mitigation: Clamp tooltip position within container bounds
- [Risk] Expanded hit area may feel "mushy" on touch → Mitigation: Keep visual bar thin, only expand invisible hit area
- [Trade-off] No drag-to-seek on progress bar → Accept click-only for now, drag can be added later
