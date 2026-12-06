## 1. Keep playback controls usable during loading

- [x] 1.1 Make the loading indicator pointer-transparent and verify its stacking behavior with native and custom controls.
- [x] 1.2 Keep Play/pause/retry controls operable during `loadstart`, buffering, and recovery without allowing a loading overlay to capture input.
- [x] 1.3 Add a bounded loading timeout and map fatal HLS/network/media errors to recoverable viewer-safe states.
- [x] 1.4 Explain stale or missing playback sessions with an action to reopen the original share link; retain authorization for all manifest and segment requests.
- [x] 1.5 Add player interaction tests for pointer, keyboard, loading, buffering, timeout, and retry states.

## 2. Clarify public privacy and policy navigation

- [x] 2.1 Preserve the approved Spanish notice and make public-player disclosure, preference labels, and playback error copy Spanish-first.
- [x] 2.2 Show an actionable browser-estimate opt-out only when device analytics are enabled; show a disabled status otherwise.
- [x] 2.3 Open policy details without unmounting the active player, and keep `/privacy` directly reachable.
- [x] 2.4 Add tests proving that policy navigation and analytics opt-out do not gate playback or discard the active player session.

## 3. Start HLS preparation earlier and bound work

- [x] 3.1 Add an asynchronous, deduplicated HLS preparation trigger after a valid public playback session is established; do not delay the session response.
- [x] 3.2 Bound queued as well as active packaging jobs and return a retryable capacity result instead of waiting indefinitely.
- [x] 3.3 Preserve first-segment delivery before full transcoding, playback-session authorization, and the existing cache format.
- [x] 3.4 Add integration tests for cold/warm cache, preparation deduplication, queue saturation, retry behavior, and authorized first-segment delivery.

## 4. Measure and validate end-to-end playback

- [x] 4.1 Add privacy-safe client/server startup milestones for session readiness, manifest, first segment, `canplay`, `playing`, cache state, and queue/first-segment duration.
- [x] 4.2 Add a small generated real-media FFmpeg test fixture and verify a playable first segment; keep the fast fake-FFmpeg suite.
- [ ] 4.3 Run a public-host browser smoke test covering fresh-link redemption, loading controls, policy navigation, opt-out, stale sessions, and playback recovery.
- [ ] 4.4 Compare cold-cache and warm-cache startup on representative media and a mobile/slow-network profile; record a baseline before setting an SLO.
- [x] 4.5 Run the project CI checks and document deployment verification and rollback of optional HLS warmup.
