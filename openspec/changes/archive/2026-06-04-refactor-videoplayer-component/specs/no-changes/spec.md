## No Spec Changes

This is a pure refactor — no new or modified capabilities. All existing specs in `openspec/specs/` (`playback-controls`, `playback-state`, `video-playback`) remain unchanged and valid.

The refactored components preserve identical external behavior:
- Same props API: `src`, `videoId`, `poster`, `className`
- Same keyboard shortcuts
- Same loading/error states
- Same progress saving via `PlaybackContext`
