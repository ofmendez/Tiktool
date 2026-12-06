## MODIFIED Requirements

### Requirement: User can control playback
The system SHALL provide interactive controls that allow users to play, pause, and seek within the video. Controls SHALL be either native browser controls or custom controls based on the `VITE_USE_CUSTOM_CONTROLS` environment variable. The loading indicator SHALL NOT prevent operation of available playback controls while the source is loading or buffering.

#### Scenario: Play button starts playback
- **WHEN** user clicks the play button
- **THEN** video playback SHALL begin
- **AND** play button changes to pause button

#### Scenario: Play remains available while media is loading
- **GIVEN** a video source is loading or buffering
- **WHEN** the user activates the Play control by pointer, touch, or keyboard
- **THEN** the playback attempt SHALL remain available while media becomes ready
- **AND** a recoverable failure SHALL be shown if playback cannot proceed

#### Scenario: Pause button stops playback
- **GIVEN** video is playing
- **WHEN** user clicks the pause button
- **THEN** video playback SHALL pause at current position
- **AND** pause button changes to play button
