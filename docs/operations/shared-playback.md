# Shared playback deployment verification

## Before rollout

1. Run `bun run ci`. This includes the generated real-media FFmpeg test when the
   configured FFmpeg has `libx264` and AAC; otherwise the test reports why it
   was skipped.
2. Build the library and share-player entry points with `bun run build`.
3. Keep `HLS_MAX_JOBS` and `HLS_MAX_QUEUED_JOBS` within the host's tested CPU and
   memory limits. Queue saturation is retryable and must not be “fixed” by
   removing the queue bound.
4. `HLS_PUBLIC_WARMUP_ENABLED=true` starts deduplicated HLS preparation after a
   valid playback session is checked. The session response does not wait for
   packaging.

## Verify on an approved public test host

Use a disposable share and representative test media. Do not use a real
recipient's link for these checks.

1. Open a newly created share link and confirm it redirects to `/watch` without
   retaining the bearer token in the final URL.
2. Confirm the playback-session check succeeds, then verify the manifest and
   first segment load. Repeat the segment request without the playback cookie
   and confirm it is denied.
3. Verify Play, pause, and retry remain usable during loading and buffering.
   Exercise both native controls and `VITE_USE_CUSTOM_CONTROLS=true`, including
   keyboard operation.
4. Open the privacy policy from the player and confirm it opens in another tab;
   the original player remains available. Verify the browser-estimate preference
   is actionable only when device analytics are enabled and never gates playback.
5. Revoke a disposable share or use a test service restart to verify stale
   sessions explain how to reopen the original link. Confirm the retry path
   recovers from a transient media/network failure.
6. Compare one cold-cache run with a subsequent warm-cache run. Capture
   `canplay` and `playing` in the browser's local Performance entries. Use
   representative media and a declared mobile/slow-network profile before
   recording a baseline; do not set a production SLO from a single run.

Server diagnostics use the `playback_startup` event with coarse cache state and
queue/first-segment durations only. They must not include share tokens, request
paths, video IDs, source paths, IP addresses, or User-Agent values. Do not turn
on proxy logging for token-bearing `/s/<token>` paths.

## Disable or roll back optional session warmup

If session-time warming adds unwanted work on hosts with limited capacity:

1. Set `HLS_PUBLIC_WARMUP_ENABLED=false` in the server environment.
2. Restart the Node API/media service so it reloads the setting. No frontend
   rebuild is required for this server-only setting.
3. Verify a valid session still returns promptly and playback can prepare HLS
   on demand when its manifest is requested. The same active/queued job limits
   and first-segment behavior remain in place.
4. Keep the existing HLS cache, share database, and bearer links intact. Do not
   clear the cache as part of this rollback.

Re-enable warmup by setting the flag to `true` and restarting the service. To
roll back the application release itself, redeploy the previous application
version while preserving the share database and compatible HLS cache.
