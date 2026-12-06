## MODIFIED Requirements

### Requirement: Possession of an active link grants anonymous playback
The system SHALL allow a viewer with a valid active share link to open and play that video without an owner login, recipient account, additional password, policy acceptance, or analytics opt-in. The public share page and playback responses SHALL not disclose the original filename, filesystem path, internal video identifier, or direct source URL. Loading feedback SHALL NOT prevent access to playback controls. Viewing the privacy policy SHALL NOT require the viewer to re-enter or disclose the bearer token while the active player remains available.

#### Scenario: Viewer opens an active share
- **GIVEN** a share exists and has not been revoked
- **WHEN** a viewer opens its link without an owner session
- **THEN** the system shows the shared-video page and allows playback
- **AND** the share URL and page metadata contain no source filename or filesystem path

#### Scenario: Unknown or malformed token is rejected
- **GIVEN** a token does not match a persisted share
- **WHEN** a viewer opens the corresponding link
- **THEN** the system denies playback without revealing whether a video or filesystem path exists

#### Scenario: Viewer opts out of browser estimates
- **GIVEN** a viewer has a valid active share and opts out of browser estimates
- **WHEN** the viewer starts playback
- **THEN** playback remains available
- **AND** the opt-out affects only browser correlation, not access to the video

#### Scenario: Viewer consults the privacy policy
- **GIVEN** a viewer has an active shared player
- **WHEN** the viewer opens the privacy policy
- **THEN** the active player remains available in its original tab with its playback session intact
- **AND** the policy can be read without requiring the viewer to copy or expose the share token

#### Scenario: Viewer returns after a playback session is stale
- **GIVEN** the playback session is no longer valid, including after a media-service restart
- **WHEN** the viewer opens `/watch` without redeeming the original active share link again
- **THEN** the page explains that the viewer must reopen the original share link
- **AND** it does not remain in an indefinite loading state

### Requirement: Shared media is streamed through a gated, segmented gateway
The system SHALL serve shared playback through a server-side segmented stream and SHALL not redirect viewers to the original file, expose a public `/@fs` URL, or provide a direct-download action. The gateway SHALL authorize every manifest and segment request against the playback session and current share status. This is best-effort deterrence against casual downloading and SHALL NOT be represented as DRM or as preventing determined extraction or screen recording. On a cache miss, the system SHALL make the first playable segment available without waiting for full-file packaging to complete. Preparation SHALL deduplicate work by video and SHALL bound both active and queued jobs; capacity exhaustion SHALL produce a retryable failure instead of an unbounded wait.

#### Scenario: Viewer requests a shared stream
- **GIVEN** a viewer has a valid playback session for an active share
- **WHEN** the player requests a manifest or media segment
- **THEN** the gateway serves the requested stream data
- **AND** the response contains no original filename, filesystem path, or direct source URL

#### Scenario: Playback session is used without an active share
- **GIVEN** a playback session belongs to a revoked or otherwise inactive share
- **WHEN** the session requests a manifest or segment
- **THEN** the gateway denies the request

#### Scenario: First segment is ready before full packaging completes
- **GIVEN** the HLS cache has no valid package for a shared video
- **WHEN** packaging produces its first playable segment
- **THEN** the gateway returns a manifest referencing that segment
- **AND** it does not wait for the complete video transcode

#### Scenario: Preparation capacity is exhausted
- **GIVEN** all active and queued HLS preparation slots are occupied
- **WHEN** a new shared video requests preparation
- **THEN** the service returns a retryable playback failure
- **AND** the viewer receives recovery guidance instead of an indefinite loading indicator

### Requirement: Sharing notices accurately describe browser-estimate preferences
The public player SHALL preserve the approved Spanish privacy notice and clearly distinguish policy information from the optional browser-estimate preference. The player SHALL NOT present policy acceptance or analytics opt-in as a prerequisite for playback. When device analytics are disabled by the owner, the player SHALL show that browser estimates are disabled rather than an actionable opt-out control. Public-player preference and policy navigation copy SHALL be Spanish-first and understandable without technical analytics terminology.

#### Scenario: Device analytics are disabled by the owner
- **GIVEN** the public playback session reports that device analytics are disabled
- **WHEN** the player displays its privacy information
- **THEN** it shows a non-interactive disabled status for browser estimates
- **AND** it does not imply that the viewer must accept a policy to play

#### Scenario: Device analytics are enabled
- **GIVEN** the public playback session reports that device analytics are enabled
- **WHEN** the player displays its browser-estimate preference
- **THEN** it offers a clearly labeled opt-out
- **AND** it explains that changing the preference does not stop playback

## ADDED Requirements

### Requirement: Shared-player loading and errors remain actionable
The public player SHALL display loading feedback without intercepting pointer, touch, or keyboard access to playback controls. It SHALL distinguish a valid session that is preparing media from an invalid/revoked session and a media/network failure. A prolonged or fatal failure SHALL provide a useful, recoverable action where retry is possible. Viewer-facing errors and operational diagnostics SHALL NOT disclose bearer tokens, source paths, raw IP addresses, or raw User-Agent values.

#### Scenario: Player is loading or buffering
- **GIVEN** the shared player is loading its HLS module, manifest, or media segment
- **WHEN** a loading indicator is visible
- **THEN** the viewer can still operate the available Play, pause, and retry controls
- **AND** the indicator does not capture input over those controls

#### Scenario: HLS playback fails
- **GIVEN** a public playback request fails because of a session, network, or media-preparation problem
- **WHEN** the player receives a fatal error or exceeds its loading timeout
- **THEN** it displays a category-appropriate message and a retry action when retry can help
- **AND** the error does not reveal internal paths, tokens, or raw server diagnostics

### Requirement: Valid public playback sessions initiate non-blocking preparation
After a valid active playback session resolves its video, the service SHALL initiate or join HLS preparation asynchronously so packaging can overlap player startup. The playback-session response SHALL NOT wait for full-file transcoding. Preparation SHALL remain authorized, deduplicated per video, and subject to active and queued job limits.

#### Scenario: Cold-cache playback session
- **GIVEN** a viewer has redeemed a valid active link and the video is not in the HLS cache
- **WHEN** the public player checks its playback session
- **THEN** the service starts or joins bounded HLS preparation in the background
- **AND** it returns the session response without waiting for the full transcode

#### Scenario: Warm-cache playback session
- **GIVEN** a valid cached HLS package exists for the active shared video
- **WHEN** the public player checks its playback session
- **THEN** the service reuses the valid package
- **AND** it does not start duplicate packaging work
