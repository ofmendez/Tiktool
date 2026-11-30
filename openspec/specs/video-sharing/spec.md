## ADDED Requirements

### Requirement: Owner-only library and share management are authorized by the server
The system SHALL require a valid server-issued owner session before returning the local video inventory, private thumbnails or playback, or share-management data. The public bearer-link flow SHALL NOT grant access to these owner-only resources. Missing or invalid server credentials SHALL fail closed.

#### Scenario: Unauthenticated request to owner-only resources
- **GIVEN** a request has no valid owner session
- **WHEN** it requests the video inventory, a private media resource, or a share-management operation
- **THEN** the server denies the request without returning filenames, filesystem paths, video bytes, or share records

#### Scenario: Owner accesses the library after server login
- **GIVEN** the owner has authenticated with the server and has a valid owner session
- **WHEN** the owner requests the video inventory or manages shares
- **THEN** the server permits the operation

#### Scenario: Server owner credential is not configured
- **GIVEN** the server has no owner credential configured
- **WHEN** a client attempts to authenticate or call an owner-only endpoint
- **THEN** the server denies access and does not fall back to the client-side password gate

### Requirement: Owner can create and revoke opaque links for local videos
The system SHALL let an authenticated owner create a share for a video under the configured local video root, view its status, and manually revoke it. Each link token SHALL contain at least 256 bits of cryptographically secure randomness, SHALL not encode a filename, filesystem path, or internal video identifier, and SHALL be stored only as a digest. The raw link SHALL be returned only at creation for the owner to copy.

#### Scenario: Owner creates a share link
- **GIVEN** the owner has selected a video in the local library
- **WHEN** the owner creates a share
- **THEN** the system returns a link using the configured public origin and an opaque token
- **AND** the system persists the share-to-video mapping and token digest
- **AND** the system does not persist or log the raw token

#### Scenario: Share creation rejects a path outside the configured root
- **GIVEN** an owner request contains a video reference that does not resolve to a video under the configured root
- **WHEN** the owner attempts to create a share for it
- **THEN** the system rejects the request and exposes no filesystem path

#### Scenario: Owner lists share status
- **GIVEN** the owner has active or revoked shares
- **WHEN** the owner opens share management
- **THEN** the system lists each share's status and associated owner-visible video without redisclosing the raw token

### Requirement: Possession of an active link grants anonymous playback
The system SHALL allow a viewer with a valid active share link to open and play that video without an owner login, recipient account, or additional password. The public share page and playback responses SHALL not disclose the original filename, filesystem path, internal video identifier, or direct source URL.

#### Scenario: Viewer opens an active share
- **GIVEN** a share exists and has not been revoked
- **WHEN** a viewer opens its link without an owner session
- **THEN** the system shows the shared-video page and allows playback
- **AND** the share URL and page metadata contain no source filename or filesystem path

#### Scenario: Unknown or malformed token is rejected
- **GIVEN** a token does not match a persisted share
- **WHEN** a viewer opens the corresponding link
- **THEN** the system denies playback without revealing whether a video or filesystem path exists

### Requirement: Shared media is streamed through a gated, segmented gateway
The system SHALL serve shared playback through a server-side segmented stream and SHALL not redirect viewers to the original file, expose a public `/@fs` URL, or provide a direct-download action. The gateway SHALL authorize every manifest and segment request against the playback session and current share status. This is best-effort deterrence against casual downloading and SHALL NOT be represented as DRM or as preventing determined extraction or screen recording.

#### Scenario: Viewer requests a shared stream
- **GIVEN** a viewer has a valid playback session for an active share
- **WHEN** the player requests a manifest or media segment
- **THEN** the gateway serves the requested stream data
- **AND** the response contains no original filename, filesystem path, or direct source URL

#### Scenario: Playback session is used without an active share
- **GIVEN** a playback session belongs to a revoked or otherwise inactive share
- **WHEN** the session requests a manifest or segment
- **THEN** the gateway denies the request

#### Scenario: Viewer attempts unauthenticated direct filesystem access
- **GIVEN** a viewer has only a public share link and no owner session
- **WHEN** the viewer requests a local file through `/@fs` or another private-file endpoint
- **THEN** the server denies access

### Requirement: Share access events are recorded without implying viewer identity
The system SHALL persist a timestamped `link_opened` event when a valid share link is redeemed and a timestamped `playback_started` event when playback is explicitly started. Events SHALL be associated with the internal share record and SHALL NOT include the raw token, visitor IP address, or user-agent by default. Manifest and segment requests SHALL NOT each create a separate visit event.

#### Scenario: Share link is opened
- **GIVEN** a viewer redeems a valid active link
- **WHEN** the share page is opened
- **THEN** the system records a `link_opened` event with the share identifier and timestamp

#### Scenario: Viewer starts playback
- **GIVEN** a viewer has opened a valid share page
- **WHEN** the viewer explicitly starts playback
- **THEN** the system records a `playback_started` event for that share

#### Scenario: Player fetches multiple segments
- **GIVEN** playback is active for a share
- **WHEN** the player requests multiple manifests or media segments
- **THEN** those requests do not create additional visit events

#### Scenario: Link preview opens a share
- **GIVEN** a link-preview crawler requests a valid share URL
- **WHEN** the request redeems the link but does not explicitly start playback
- **THEN** the system may record `link_opened`
- **AND** the system does not record `playback_started`

### Requirement: Owner can revoke a share and revocation survives restarts
The system SHALL allow the owner to manually revoke an active share. Revocation SHALL be persisted and SHALL prevent subsequent link redemption and manifest or segment requests, including requests made with a previously issued playback session. Revocation cannot recall media already delivered or buffered by a viewer.

#### Scenario: Owner revokes an active share
- **GIVEN** the owner has an active share
- **WHEN** the owner revokes it
- **THEN** the share is marked revoked and its public link no longer grants playback

#### Scenario: Existing playback session requests another segment after revocation
- **GIVEN** a viewer has an existing playback session for a share
- **AND** the owner revokes the share
- **WHEN** the viewer requests another manifest or segment
- **THEN** the gateway denies the new request

#### Scenario: Revocation persists after service restart
- **GIVEN** a share has been revoked
- **WHEN** the media service restarts and the old link is opened
- **THEN** the share remains revoked and playback is denied

### Requirement: Share links use the configured public origin and depend on the local host
The system SHALL generate new share links from the configured canonical HTTPS `PUBLIC_SHARE_URL`, whose registrable domain is distinct from the configured library origin `PUBLIC_APP_URL`, rather than from `window.location.origin` or the media source host. Shared media SHALL be served from the machine holding the local files; the system SHALL not silently copy or fall back to a cloud-hosted source. Existing links issued on the library origin SHALL remain redeemable there.

#### Scenario: Owner creates a link from a noncanonical browser host
- **GIVEN** the owner is using a browser host different from the configured sharing origin
- **WHEN** the owner creates a share
- **THEN** the generated link uses the configured `PUBLIC_SHARE_URL` origin and an opaque token

#### Scenario: Share-origin configuration is invalid or not distinct
- **GIVEN** either configured origin is not a canonical HTTPS origin, or both origins resolve to the same registrable domain
- **WHEN** the service starts
- **THEN** the service fails closed instead of generating links from an invalid or non-distinct origin

#### Scenario: Previously issued link uses the library origin
- **GIVEN** a share link was issued before the separate sharing origin was configured
- **WHEN** a viewer opens that link on the library origin
- **THEN** the system continues to redeem and play the share subject to its current active or revoked status

#### Scenario: Local media host is unavailable
- **GIVEN** the machine holding a shared video is offline or unreachable
- **WHEN** a viewer opens or plays the share
- **THEN** playback is unavailable with a useful error state
- **AND** the system does not serve a cloud copy

### Requirement: The sharing hostname exposes only a dedicated public-player experience
The system SHALL serve a dedicated public-player entry point on the sharing hostname. That hostname SHALL expose only share redemption, the shared-player route, assets required by the public-player entry point, and public playback endpoints. It SHALL NOT serve the owner library or login UI, owner authentication or management APIs, private playback endpoints, or an owner-app SPA fallback. Requests outside the public share allowlist SHALL fail without returning the owner application.

#### Scenario: Viewer opens a valid share on the sharing hostname
- **GIVEN** a share is active
- **WHEN** a viewer opens its generated link on the sharing hostname
- **THEN** the host redeems the link and serves the dedicated shared-player page
- **AND** playback requests use the public playback endpoints on that hostname

#### Scenario: Viewer requests an owner-facing page on the sharing hostname
- **GIVEN** a viewer is connected to the sharing hostname
- **WHEN** the viewer requests the root path, login, library, or share-management route
- **THEN** the system does not return the owner application or login UI
- **AND** the request fails without invoking the owner-app SPA fallback

#### Scenario: Viewer requests an owner API or private playback endpoint on the sharing hostname
- **GIVEN** a viewer is connected to the sharing hostname
- **WHEN** the viewer requests an authentication, library, share-management, or private-playback API path
- **THEN** the sharing listener rejects the request without proxying it to the owner API

#### Scenario: Viewer requests an unknown path on the sharing hostname
- **GIVEN** a viewer is connected to the sharing hostname
- **WHEN** the viewer requests a path outside the public share allowlist
- **THEN** the system returns a not-found response instead of serving an application fallback

### Requirement: Mutation origins are restricted by application role
The system SHALL accept owner login, logout, share-management, and private-playback mutations only from the configured library origin. The system SHALL accept public playback-start events from the configured sharing origin and the library origin for compatibility with previously issued links. It SHALL NOT use wildcard origins or allow the sharing origin to perform owner mutations.

#### Scenario: Owner performs a mutation from the library origin
- **GIVEN** an authenticated owner session and a valid owner mutation
- **WHEN** the request originates from the configured library origin
- **THEN** the system applies the existing owner authorization and mutation checks

#### Scenario: Viewer starts playback from the sharing origin
- **GIVEN** a valid public playback session on the sharing hostname
- **WHEN** the viewer starts playback
- **THEN** the system accepts the playback-start event from the configured sharing origin

#### Scenario: Previously issued link starts playback on the library origin
- **GIVEN** a valid public playback session created by opening a previously issued library-origin link
- **WHEN** the viewer starts playback
- **THEN** the system accepts the playback-start event from the configured library origin

#### Scenario: Sharing origin attempts an owner mutation
- **GIVEN** a request targets an owner mutation endpoint
- **WHEN** the request originates from the configured sharing origin
- **THEN** the system rejects it
