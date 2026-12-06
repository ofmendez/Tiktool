## MODIFIED Requirements

### Requirement: Owner can create and revoke opaque links for local videos
The system SHALL let an authenticated owner create a share for a video under the configured local video root, view its status, copy its active link, replace a legacy link explicitly, and manually revoke it. Each link token SHALL contain at least 256 bits of cryptographically secure randomness, SHALL not encode a filename, filesystem path, or internal video identifier, and SHALL be stored as a digest for public lookup plus authenticated encryption for owner-authorized recopy. The system SHALL persist a stable system-generated label for each share. The raw link SHALL be returned only at creation or through an explicit authenticated owner copy action, and SHALL NOT be persisted in plaintext or logged.

#### Scenario: Owner creates a share link
- **GIVEN** the owner has selected a video in the local library
- **WHEN** the owner creates a share
- **THEN** the system returns a link using the configured public origin and an opaque token
- **AND** the system persists the share-to-video mapping, token digest, encrypted token, and generated label
- **AND** the system does not persist or log the raw token

#### Scenario: Share creation rejects a path outside the configured root
- **GIVEN** an owner request contains a video reference that does not resolve to a video under the configured root
- **WHEN** the owner attempts to create a share for it
- **THEN** the system rejects the request and exposes no filesystem path

#### Scenario: Owner lists share status
- **GIVEN** the owner has active or revoked shares
- **WHEN** the owner opens share management
- **THEN** the system lists each share's status and associated owner-visible video without redisclosing the raw token

#### Scenario: Owner copies an active share link
- **GIVEN** the owner has an active share with an encrypted token and a valid owner session
- **WHEN** the owner explicitly requests its link
- **THEN** the system returns the decrypted link only to that owner in a no-store response
- **AND** the link is not included in list responses, analytics, or logs

#### Scenario: Owner replaces a legacy share link
- **GIVEN** the owner has an active share created before encrypted-token storage
- **AND** the share has no recoverable encrypted token
- **WHEN** the owner explicitly confirms replacement after being warned that the old link will stop working
- **THEN** the system generates a new opaque token and atomically updates the digest and encrypted token on the same share record
- **AND** the old link no longer resolves
- **AND** the share's video mapping, generated label, and access-event history remain unchanged

#### Scenario: Copy or replacement fails closed without the encryption key
- **GIVEN** the token-encryption key is missing or invalid
- **WHEN** the owner attempts to create a copy-enabled share, copy a link, or replace a link
- **THEN** the system rejects that operation without persisting a plaintext token
- **AND** existing digest-based public-link validation remains available

#### Scenario: Revoked share cannot be copied or replaced
- **GIVEN** a share has been revoked
- **WHEN** the owner requests its link or attempts replacement
- **THEN** the system rejects the operation
- **AND** the share remains revoked

### Requirement: Share access events are recorded without implying viewer identity
The system SHALL persist timestamped `link_opened` and `playback_started` events associated with the internal share record. Events SHALL NOT contain the raw share token, visitor IP address, raw user-agent value, or raw browser/device signals. The system MAY associate a playback-start event with a pseudonymous, versioned device-fingerprint hash only when privacy review has approved collection, the feature is enabled, and any required viewer opt-in has been obtained. Fingerprint hashes SHALL be retained for no more than 30 days before deletion; aggregate counts MAY remain. The system SHALL NOT represent a fingerprint as a person. Manifest and segment requests SHALL NOT each create a separate visit event.

#### Scenario: Share link is opened
- **GIVEN** a viewer redeems a valid active link
- **WHEN** the share page is opened
- **THEN** the system records a `link_opened` event with the share identifier and timestamp
- **AND** the event does not include a device-fingerprint hash

#### Scenario: Viewer starts playback without device correlation
- **GIVEN** a viewer has opened a valid share page
- **AND** device analytics are disabled or required opt-in was not obtained
- **WHEN** the viewer explicitly starts playback
- **THEN** the system records a `playback_started` event with the share identifier and timestamp
- **AND** playback is not blocked
- **AND** the event has no cross-video device identifier

#### Scenario: Viewer starts playback with approved device correlation
- **GIVEN** privacy review has approved device analytics
- **AND** the feature is enabled and any required viewer opt-in has been obtained
- **WHEN** the viewer explicitly starts playback
- **THEN** the system records a `playback_started` event with a versioned pseudonymous fingerprint hash
- **AND** it does not persist raw fingerprint inputs, IP address, or raw user-agent value

#### Scenario: Link preview opens a share
- **GIVEN** a link-preview crawler requests a valid share URL
- **WHEN** the request redeems the link but does not explicitly start playback
- **THEN** the system may record `link_opened`
- **AND** the system does not record `playback_started` or associate a device fingerprint with that open

#### Scenario: Viewer plays multiple segments
- **GIVEN** playback is active for a share
- **WHEN** the player requests multiple manifests or media segments
- **THEN** those requests do not create additional visit events

#### Scenario: Fingerprint retention expires
- **GIVEN** a fingerprint hash is older than 30 days
- **WHEN** retention cleanup runs
- **THEN** the fingerprint hash is deleted
- **AND** permitted aggregate counts remain without a device identifier
