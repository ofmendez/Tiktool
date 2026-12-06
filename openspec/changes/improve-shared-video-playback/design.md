## Context

The public flow redeems `/s/<token>`, issues an in-memory one-hour playback session, redirects to `/watch`, checks that session, then loads an HLS manifest and segments. `VideoPlayer` defaults to native browser controls in the current local build. Its loading state is driven by media `loadstart`/`waiting` events, and `LoadingSpinner` is rendered as a full-player positioned overlay without `pointer-events: none`; it can cover and intercept native Play input.

On an HLS cache miss, `HlsCache.ensure()` starts FFmpeg and waits for the first non-empty segment before returning a manifest. FFmpeg transcodes video to H.264/AAC and packaging continues after the first segment, but the player currently presents generic errors and the packager discards FFmpeg stderr. The integration fixture uses a fake FFmpeg binary, so current tests do not establish real-media/browser playback behavior.

The public page has no policy-acceptance gate. Its browser-estimate toggle is an analytics preference, yet it is displayed even when server-side device analytics are disabled. Navigating to `/privacy` replaces the player view; returning to `/watch` remounts the media player. The approved privacy decision requires playback to work without analytics opt-in and preserves opt-out.

## Goals / Non-Goals

**Goals:**
- Keep Play, pause, and recovery controls perceivable and usable while a shared video is loading or buffering.
- Make session, network, and media-preparation failures recoverable and distinguishable without exposing bearer tokens, source paths, or private media details.
- Clarify that the privacy policy and browser-estimate preference are separate from playback; preserve the approved notice and active player context while viewing policy details.
- Reduce cold-cache time to first playable media by overlapping HLS preparation with public-player startup, while bounding resource use.
- Measure cold/warm startup stages and validate the real shared-player path with real media and a browser.

**Non-Goals:**
- Require a policy acceptance or analytics opt-in before playback.
- Change bearer-link format, playback-session authorization, event retention, or the HLS cache format.
- Replace the HLS gateway with direct source URLs, claim DRM, or commit large media fixtures.
- Set a production first-frame SLO before collecting a representative baseline.

## Decisions

### 1. Loading feedback must not own player input

Keep the loading indicator, but make it visually subordinate and pointer-transparent. Native controls remain enabled during loading and buffering; custom controls remain operable as well. A prolonged load must transition to a recoverable state instead of leaving a spinner indefinitely. This is preferred over hiding controls until `canplay`, because users need an available Play/retry action precisely when preparation stalls.

### 2. Preserve detailed HLS failure categories without leaking internals

Translate fatal HLS/network/media errors and server preparation failures into a small set of viewer-safe states, such as preparing, link/session unavailable, temporary network failure, and unsupported/unavailable media. Include a retry action where retry can help. Record only coarse error categories and durations for diagnostics; do not log share tokens, request paths containing tokens, source paths, IP addresses, or raw User-Agent values. Keep FFmpeg diagnostics redacted rather than forwarding raw stderr to public responses.

### 3. Separate privacy information from the playback action

Keep the approved Spanish notice unchanged and do not add an acceptance gate. Explain that the browser-estimate preference controls analytics only and does not control playback. Show an interactive opt-out preference only when device analytics are enabled; otherwise show a non-interactive disabled status. Open policy details in a separate tab so the active player and HLS instance remain mounted. Use clear Spanish-first public-player copy consistent with the approved notice.

An in-page modal/accordion was considered; a separate tab is simpler and preserves the existing policy route without introducing another playback state or focus-management flow.

### 4. Prepare HLS as soon as a valid player session exists

After a valid playback-session check resolves the video, start or join `HlsCache.ensure()` asynchronously without delaying the session response. This overlaps FFmpeg startup with public-page and hls.js loading. The subsequent manifest request joins the same per-video job and still receives the playlist as soon as the first playable segment exists; it must not wait for full-file packaging.

Do not start preparation on raw `/s/<token>` redemption: link-preview crawlers can redeem links without intending to watch. Starting after the public playback session is established better indicates that the share page actually loaded. Deduplicate by video as the cache already does, cap both active jobs and queued jobs, and return a retryable state when capacity is exhausted rather than allowing an unbounded wait queue. Retain the current HLS transcode path for format compatibility; do not introduce stream-copy/remux behavior without codec and keyframe benchmarks.

### 5. Measure before setting a latency target

Capture client milestones from page/session ready through manifest, first segment, `canplay`, and `playing`. Capture server cache hit/miss, queue wait, and time to first segment as coarse measurements. Do not persist viewer identifiers or raw request data for this diagnostic work. Compare cold-cache and warm-cache runs on representative source formats and mobile/slow-network conditions before choosing a numerical production SLO.

### 6. Test both the contract and actual media playback

Keep fast route tests, add deterministic tests for interactive loading and preparation queue behavior, and add a small generated real-media fixture using installed FFmpeg. Exercise the public share listener and the browser media element through first segment and playback. Include policy navigation, opt-out, stale session after API restart, and cache-hit/cold-cache paths. The real-media test may be environment-gated when FFmpeg or a browser is unavailable, but its absence must be reported rather than inferred from the fake-FFmpeg suite.

## Risks / Trade-offs

- [Prewarming consumes CPU for viewers who open the page but do not press Play] → Start only after a valid player session, deduplicate per video, bound the queue, and keep active-job limits.
- [A bounded preparation queue can reject work during load spikes] → Return a retryable viewer state and preserve existing authorization; do not leave the player in an indefinite spinner.
- [Pointer-transparent loading feedback may expose controls before media is ready] → Keep controls enabled by design and surface a clear waiting/retry state; verify mouse, keyboard, touch, native, and custom-control modes.
- [Changing privacy navigation could open unwanted tabs] → Label the policy link clearly and verify keyboard/screen-reader behavior; retain a direct `/privacy` route.
- [FFmpeg stderr can contain filenames or paths] → Log only sanitized error categories and timing fields; never forward raw stderr or private paths to viewers.
- [Startup varies substantially by source codec, resolution, host CPU, and cache state] → Report cold and warm measurements separately and avoid an unsupported fixed latency guarantee.

## Migration Plan

1. Deploy the player interaction, privacy-copy/navigation, and safe-error improvements without changing share records or the cache format.
2. Deploy asynchronous session-time preparation with active/queued job limits and observe cold/warm stage timings on the public share hostname.
3. Verify fresh-link redemption, policy navigation, opt-out playback, first manifest/segment authorization, and an actual playable media fixture.
4. If prewarming causes resource pressure, disable/remove the warmup trigger while retaining the interactive controls and error improvements. If the release must be rolled back, redeploy the prior application; keep the share database and existing HLS cache intact.

## Open Questions

- What P50/P95 first-frame target is acceptable after a baseline is captured on the actual public host?
- Which representative source codecs/resolutions and mobile browsers are in the production library?
- Should the public-player and policy copy be Spanish-only or bilingual? The initial implementation should remain consistent with the approved Spanish notice.
