## Why

When an owner opens a video from the library, the player currently has no way to move directly to another video in that folder. Vertical navigation would make browsing a folder's videos fluid while preserving the user's chosen organization order.

## What Changes

- Add vertical, one-video-at-a-time navigation to videos opened from the authenticated library.
- Derive the sequence from the current folder's visible video files, ordered by the library's selected sort criterion and direction each time a video is opened.
- Loop in both directions at the sequence boundaries and show a brief notice when wrapping.
- Preserve the existing library return context and keep direct video URLs and public shared-video playback as single-video experiences.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `library-navigation`: Add sort-aware, bidirectional looping between videos opened from the current library folder.
- `video-sharing`: Explicitly preserve the public shared-player experience as a single video without folder navigation.

## Impact

- Affected application areas: library sorting/preferences, library-origin player navigation, and player-page interaction handling.
- No server API, persistence, share-management, or media-stream changes are expected. The public share route and its playback behavior remain unchanged.
- Affected team: frontend/application maintainers; no separate backend or sharing-team work is expected.
- Rollback: remove the library-origin vertical navigation and wrap notice, restoring the current single-video player route. The change introduces no data migrations or persisted playlist state.
