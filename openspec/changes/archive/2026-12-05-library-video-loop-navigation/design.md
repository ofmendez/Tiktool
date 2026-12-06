## Context

The library keeps a shared inventory index and renders each folder's direct video files in the order produced by `sortLibraryContent`, using the selected sort criterion and direction. Opening a library card currently navigates to `/video/:videoId` with a `libraryOriginKey`; `VideoPlayerPage` resolves that ID from the shared index. The library remains mounted while the player is active so returning can restore its exact browsing context.

The generic `VideoPlayer` is also used by `PublicWatchPage`. Therefore, folder navigation must be scoped to library-origin playback rather than added as unconditional behavior to the shared player.

## Goals / Non-Goals

**Goals:**

- Let vertical wheel gestures and touch swipes move one video at a time within the folder from which playback was opened.
- Use direct video files only, in the folder's selected sort criterion and direction. Grid/list view mode does not affect sequence order.
- Resolve the order from the sort settings active when the video is opened from the library. Returning, changing the sort, and opening again starts a sequence in the newly selected order.
- Loop in both directions at the ends of the sequence and show a brief, accessible notice on each wrap.
- Preserve the originating library history entry, scroll position, and existing library-origin playback behavior.
- Keep direct video URLs and public shared-video playback as single-video experiences.

**Non-Goals:**

- Automatically advance when a video ends; changing videos requires a vertical gesture.
- Include videos from child folders or change library sorting, view controls, share links, or server APIs.
- Add TikTok-specific controls or redesign the existing player.
- Repurpose keyboard controls for video navigation.

## Decisions

1. **Pass compact library context when opening a video.** The library-origin navigation state will carry the existing library entry key plus the current folder path, sort criterion, and sort direction. The player will obtain that folder's direct files from the existing library index and apply the captured sort settings. It will not serialize the whole playlist into browser history state. A later open from the library captures the then-current preferences, so changing the sort after returning changes the sequence.

2. **Keep each open session's sequence stable.** Vertical transitions reuse the folder and sort context captured for that open session. A sort change made in the library takes effect on the next library-origin open, rather than silently reordering a sequence mid-playback.

3. **Scope gesture handling to library-origin player pages.** Handle vertical wheel input and touch swipes in the owner player-page experience only when library-origin context is present. A gesture advances or reverses by one item; input handling must avoid interactive player controls and suppress repeated wheel events from one trackpad gesture. Keep the existing `VideoPlayer` reusable and leave `PublicWatchPage` outside this behavior.

   An actual scroll-snap list of mounted video players was considered but rejected: it could initialize or load media for many items and would change more of the player experience than the requested transition behavior.

4. **Replace the active player route on each transition.** Update `/video/:videoId` using history replacement while retaining the captured library-origin context. This keeps the URL aligned with the playing video without adding one browser-history entry per swipe, so browser Back and the existing in-app Back return to the original library entry. Preserve the existing autoplay behavior for library-origin playback; do not advance on the media `ended` event.

5. **Wrap symmetrically and announce the wrap.** Moving past the last item selects the first; moving before the first selects the last. Show a short non-blocking status notice at either boundary. A one-video sequence stays on that video and does not show a wrap notice.

## Risks / Trade-offs

- **Trackpads emit many wheel events for one gesture** → Apply a gesture threshold and lock/debounce until that gesture settles so one deliberate gesture changes at most one video.
- **Touch input can overlap player controls or page scrolling** → Scope detection to the player area, ignore interactive controls, and only consume a gesture after it is identified as a vertical navigation gesture.
- **A player URL opened directly has no library sequence context** → Enable this behavior only when the existing library-origin state and the additional folder/sort context are present; preserve the current direct-URL fallback otherwise.
- **A visible wrap notice could be missed by assistive technology** → Use a transient status announcement that does not obscure playback or require interaction.

## Migration Plan

This is a client-side navigation change with no API, persisted-data, or database migration. Deploy the application update normally. To roll back, remove the library-origin gesture navigation and wrap notice; existing single-video routes and share playback remain valid.

## Open Questions

None. The sequence uses direct files in the current folder, the selected sort criterion and direction, wraps in both directions, and does not apply to direct URLs or shared playback.
