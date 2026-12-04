## 1. Keep the protected shell and inventory stable

- [x] 1.1 Stop internal route changes from unmounting the authenticated app shell while preserving the protected-entry auth check and server-side authorization behavior.
- [x] 1.2 Make the player resolve its video from the shell's loaded inventory instead of fetching a second inventory.
- [x] 1.3 Verify library-to-player-to-library navigation causes no route-triggered full inventory refetch or loading screen.

## 2. Restore library-origin navigation state

- [x] 2.1 Capture the originating library history entry, folder path, and scroll offset when a video card is opened.
- [x] 2.2 Restore that folder and exact offset after returning through both the in-app Back control and browser Back, without smooth scrolling.
- [x] 2.3 Verify separate visits to the same folder retain state per history entry rather than overwriting one another.
- [x] 2.4 Reapply the saved offset after mobile layout settles and verify repeat visits restore the same position.

## 3. Add direct-URL library fallback

- [x] 3.1 Resolve the video's containing folder and stable card target from the shared inventory; use the root library for videos without a folder path.
- [x] 3.2 Add one router-managed library fallback entry only for direct video URLs, so the first UI or browser Back returns to the library and subsequent browser Back is not trapped.
- [x] 3.3 Start the direct-entry fallback at the top of its library view and smoothly scroll to the rendered video card; skip smooth scrolling when reduced motion is requested.
- [x] 3.4 Preserve the existing not-found behavior when a direct URL cannot be resolved to an inventory item.
- [x] 3.5 Consume the direct-entry animation marker after its first return so later library-origin visits do not animate.

## 4. Verify navigation behavior

- [x] 4.1 Add or perform regression checks for exact library-origin restoration, no animation, and no duplicate inventory fetch.
- [ ] 4.2 Add or perform regression checks for direct URL return through UI and browser Back, containing-folder selection, card scrolling, normal subsequent browser history, and no repeat animation after the first return.
- [x] 4.3 Verify root-level videos, nested folders, missing videos, and reduced-motion behavior.
- [ ] 4.4 Run the project checks and verify the full flows in a browser, including Back and Forward navigation.

## 5. Preserve the library tree and scale folder navigation

- [x] 5.1 Keep the library component tree mounted but hidden/inert while a video route is active; reveal the same instances on return.
- [x] 5.2 Pause a previously hovered preview while hidden and retain working hover previews when the library is visible.
- [x] 5.3 Build a Map-backed folder tree, aggregate folder statistics, and video-ID lookup once per inventory.
- [x] 5.4 Use the shared index for folder contents, sorting statistics, and player video resolution; avoid full inventory scans on folder navigation.
- [x] 5.5 Mount video-based thumbnail previews only on hover and add a regression check for a 5,000-video inventory.
- [x] 5.6 Add touch long-press previews: preserve the preview after release and during scrolling, do not cancel on movement, retain normal short-tap navigation, and hide the play affordance during active previews.
