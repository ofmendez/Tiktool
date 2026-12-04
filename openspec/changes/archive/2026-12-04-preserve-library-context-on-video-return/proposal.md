## Why

Opening a video currently tears down the protected app shell, reloads the full inventory, and can fetch that inventory again from the player page. The library route also loses its scroll context, so returning interrupts browsing instead of resuming where the video was selected.

## What Changes

- Keep the authenticated app shell and loaded video inventory available across internal navigation, and let the player use that shared inventory instead of fetching a second copy.
- Keep the library component tree mounted but visually hidden while a video route is active, so returning does not recreate cards or thumbnails.
- Build a folder/video index once per inventory and defer video previews until desktop hover or an intentional mobile long-press, keeping large libraries responsive without virtualizing cards.
- When a video is opened from the library, return to the same folder and exact scroll position without a scroll animation.
- When a video is opened directly by URL, make both the in-app Back control and browser Back return to the video's containing folder, then smoothly scroll from the top of that library view to the video's card. Do not use this animation for videos opened from the library.
- Preserve server-side authorization; this change affects client navigation and inventory reuse, not access-control rules.

## Capabilities

### New Capabilities

- `library-navigation`: Returning from video playback preserves the originating library context or, for a direct video URL, falls back to the containing folder and animated card scroll.

### Modified Capabilities

None.

## Impact

- **Affected code:** React Router/authenticated app shell, video inventory state, library cards and video-player navigation.
- **Affected teams:** Frontend and QA; no backend/API changes are expected.
- **Rollback plan:** Revert the route-origin, shared-inventory, and scroll-restoration behavior to restore the current standalone navigation flow. Server authorization remains unchanged.
