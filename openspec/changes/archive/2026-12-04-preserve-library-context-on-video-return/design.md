## Context

The authenticated shell currently owns the video inventory in `src/App.jsx`, but `src/auth/RequireAuth.jsx` rechecks authentication whenever `location.key` changes and temporarily replaces the shell with a loading view. That unmounts the shell and causes `useVideoList()` to fetch the inventory again. `src/pages/VideoPlayerPage.jsx` also calls `useVideoList()` independently. The library route is replaced by the player route, and no scroll-restoration mechanism records the library position.

Library-origin navigation is initiated by `src/components/video/VideoCard.jsx`; the player Back control currently calls `navigate(-1)`. Local videos expose a `relativePath` that can identify their containing folder. Videos without a relative path, such as network videos, appear at the library root.

## Goals / Non-Goals

**Goals:**

- Keep the authenticated app shell and one loaded video inventory stable during internal library/player navigation.
- Restore the exact originating folder and scroll offset when returning from a video opened in the library, without animated scrolling.
- Give directly opened video URLs an in-app Back destination at the video's containing folder, then smoothly scroll from the top of that library view to the video card.
- Make the UI Back control and browser Back behave consistently, without trapping the user in the app's history.
- Preserve server-side authorization.

**Non-Goals:**

- Display the player as an overlay or keep the library visually behind it.
- Change video playback, sharing, or server authorization behavior.
- Add a new API or persist the inventory or scroll position across browser sessions.
- Animate scroll when returning to a video that was opened from the library.
- Virtualize the folder or video grids; all direct contents of the active folder remain in the DOM.

## Decisions

### Keep the authenticated shell stable and share its inventory

The protected shell will remain mounted during client-side navigation between protected routes. Authentication should gate entry into the protected area, rather than replacing that area with a loading view on each route-key change. The shell will own the loaded inventory and expose it to the player route, so a player page does not independently fetch the full list.

This is preferred over a module-level data-service cache because the inventory belongs to the authenticated app lifecycle and should not outlive that shell. Server-side authorization remains authoritative for every protected API request; an authentication failure from a protected request must still lead to the existing unauthenticated flow. This change must not make private data available before the owner session is validated.

### Keep the library tree mounted behind the player route

The library is rendered from the last library location while a player route is active, inside a hidden and inert container. The player remains a separate full-page route; the library is not visible behind it. The same Library, VideoGrid, VideoCard, and thumbnail instances survive the route transition. The hidden tree must not retain keyboard focus or continue an active hover preview.

This preserves component and image state without turning the player into an overlay. Because the user chose not to virtualize, the active folder's cards remain mounted; `content-visibility` and memoized grid/card components reduce browser layout/paint and route-transition work but do not remove the DOM/memory cost of a very large flat folder.

### Build a reusable folder and video index

Build a Map-backed directory tree, aggregate folder metadata, and video-ID lookup once when the inventory changes. Folder navigation then resolves by normalized path and reads only the current directory's immediate children; sorting can reuse child aggregate stats rather than scan the full inventory. This is a one-pass index, not a virtualization or pagination change.

Video previews without a thumbnail are created only on desktop hover or after a mobile long-press. This avoids mounting thousands of `<video preload="metadata">` elements in a large library while preserving preview playback. Their inactive appearance is the existing placeholder.

### Support intentional previews on touch devices

Desktop hover remains unchanged. On touch, use Pointer Events to start a 450 ms hold timer. Finger movement and pointer cancellation caused by browser scrolling must not cancel the timer; an early physical release before the delay still cancels it. Do not disable the browser's normal touch scrolling. After the hold activates, suppress that gesture's synthetic click and keep the muted inline preview playing after release and through page scrolling. Stop the retained preview on a touch outside its card, another preview activation, or route navigation; a later short tap still opens the player.

The preview manager tracks its owning card so a touch on the already-previewing card does not tear down and restart that preview. The media remains on-demand and only one card previews at a time. The play affordance is hidden on the card while its preview is active. Browser autoplay policies can still reject playback, so the thumbnail/placeholder remains the visual fallback.

### Store library origin and scroll by history entry

When a card opens a video, record the library location and current scroll offset against that library history entry. On either UI Back or browser Back, return to that location and restore its saved offset after the library is rendered. Restoration is immediate, not smooth, so the list appears to resume exactly where it was.

An explicit app-owned snapshot is preferred over relying on browser-native scroll restoration: the library DOM is replaced by the player route and its document height differs, so native restoration may clamp or lose the original offset. The saved state should be keyed to the history entry, not only the folder path, so separate visits to the same folder do not overwrite each other's position.

On mobile, restore the saved offset both at route commit and on the next animation frame so viewport/layout settling cannot leave the history entry at a clamped intermediate position. Both writes are immediate; neither requests smooth scrolling.

### Give direct video URLs a one-step library fallback

When a video route has no library-origin state, resolve the video from the shared inventory and derive its containing folder from `relativePath`. A video without a folder path belongs to the root library. Establish one router-managed library history entry beneath the player route, marked as a direct-entry fallback; keep the video URL as the current route. The first browser Back or UI Back then returns to that library entry, while a subsequent browser Back continues to the actual prior browser entry.

Using `navigate(-1)` alone is not sufficient for direct URLs because the prior browser entry may be outside the application or absent. A single explicit fallback entry is preferred to intercepting every Back event, which could trap users or make browser history unpredictable.

### Animate only the direct-entry fallback return

The direct fallback library entry starts at the top of its library view. Once the target card is present, scroll smoothly to its stable video identifier. This direct-entry marker is the only condition that enables the animation; library-origin returns use the saved offset without animation. Respect the user's reduced-motion preference by skipping smooth animation when requested.

Consume the direct-entry marker as soon as its first Back return starts. Replacing only that library entry's state preserves history length while ensuring a later visit to the same video is treated as library-origin navigation.

## Risks / Trade-offs

- [Changing auth-check lifecycle could leave stale UI after a session expires] → Keep server-side authorization unchanged, handle protected-request authorization failures, and retain an explicit auth check when entering the protected shell.
- [Keeping the library mounted may retain a large DOM and media resources] → Keep the tree hidden/inert, pause the active preview, defer no-thumbnail video elements until hover, and document that virtualization remains a possible future optimization.
- [Long-press preview could interfere with mobile scrolling or card navigation] → Keep native touch panning enabled, preserve the hold through movement/scroll cancellation, suppress navigation only for an activated hold, and stop retained previews when the user touches elsewhere.
- [Synthetic history entries may interact unexpectedly with browser Back/Forward] → Use router-managed entries, mark only direct-video fallbacks, and verify that one Back returns to the library while the next Back leaves normally.
- [Card layout may shift before scroll restoration or animation] → Wait until the list and target card are rendered before restoring/scrolling, and use stable video IDs for card targeting.
- [A direct video may not resolve in the current inventory] → Keep the existing not-found behavior and do not attempt a scroll when no matching video/card exists.

## Migration Plan

1. Keep the change client-side; no data migration or backend deployment is required.
2. Verify library-origin navigation, direct URL navigation, browser Back/Forward, UI Back, and reduced-motion behavior in the browser.
3. Roll back by reverting the shell/inventory sharing and route-origin/scroll handling; the current standalone route behavior can then be restored without data cleanup.

## Open Questions

None. The direct URL fallback is defined as one in-app history step; subsequent browser history remains unchanged.
