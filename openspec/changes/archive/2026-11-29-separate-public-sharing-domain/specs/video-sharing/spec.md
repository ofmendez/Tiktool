## MODIFIED Requirements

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

## ADDED Requirements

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
