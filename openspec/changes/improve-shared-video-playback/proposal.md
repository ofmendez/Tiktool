## Why

Viewers on `/watch` can be left with a loading spinner over the player and no usable Play control, while the current generic HLS error path makes network, session, and transcoding failures indistinguishable. Opening the privacy page also replaces the player, and cold HLS packaging can delay the first frame; these issues affect the core purpose of a shared link.

## What Changes

- Keep native and custom playback controls usable while media is loading or buffering; make loading feedback non-interactive and ensure a stuck load can recover or report a useful failure.
- Clarify the public privacy notice and browser-estimate preference, and let viewers consult the policy without losing the active share-player context. Do not require analytics opt-in or policy acceptance to play.
- Measure public-player startup stages and reduce cold-cache time to first playable media while keeping packaging work bounded and playback responses authorized.
- Add real-media and browser-level coverage for the shared-link playback journey, policy navigation, loading/error recovery, and cold/warm startup.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `video-sharing`: strengthen public-player interaction, privacy navigation, useful playback failures, and first-play startup behavior.
- `playback-state`: keep controls operable during loading/buffering and prevent an indefinite, blocking loading state.
- `playback-controls`: ensure Play remains available and functional while a shared stream is being prepared.

## Impact

- Affected code: `src/pages/PublicWatchPage.jsx`, `src/pages/PrivacyPolicyPage.jsx`, `src/components/player/VideoPlayer.jsx`, `src/components/player/LoadingSpinner.jsx`, and public playback routes/cache/packager under `server/`.
- Affected tests: shared-link integration tests, player interaction tests, real-FFmpeg media tests, and public-listener/proxy tests.
- No API contract or database migration is intended; the implementation must preserve bearer-link authorization, current privacy approval, opt-out behavior, and the existing HLS cache format.

## Rollback Plan

Revert the player and public-route changes and redeploy the prior application. Keep the existing HLS cache and share database intact; playback authorization and share records must remain compatible. Any optional cache-warmup behavior should be independently disableable or safe to remove without invalidating links.

## Affected Teams

- Application maintainers: public-player UI, React player lifecycle, and playback integration tests.
- Media-service operators: FFmpeg/cache capacity, startup measurements, and deployment verification on the public share hostname.
- Privacy reviewer/product owner: confirm that clarified copy and preference controls retain the approved notice and do not add a playback consent gate.
