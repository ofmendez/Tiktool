## Why

Users need the ability to play videos directly within the application. Currently, the video library management system displays video metadata but lacks playback functionality, requiring users to download or use external players. Adding native play functionality will improve user experience and keep users engaged within the application.

## What Changes

- Add video playback component supporting common formats (MP4, WebM)
- Implement play controls (play/pause, seek, volume, fullscreen)
- Add playback state management (loading, playing, paused, ended)
- Support keyboard shortcuts for playback control
- Add progress tracking for resume capability

## Capabilities

### New Capabilities

- **video-playback**: Core video player with standard controls for playing videos in-browser
- **playback-controls**: Interactive controls for play/pause, seek, volume adjustment, fullscreen toggle
- **playback-state**: State management for video playback lifecycle and resume from last position

### Modified Capabilities

- None - this is a new feature

## Impact

- **Frontend**: New video player component in `src/components/`
- **State Management**: New playback state in existing store
- **API**: None required - uses existing video URLs
- **Dependencies**: May need video playback library (e.g., video.js) if native HTML5 insufficient