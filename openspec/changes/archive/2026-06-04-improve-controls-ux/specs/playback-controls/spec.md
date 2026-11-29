## MODIFIED Requirements

### Requirement: User can seek through video
The system SHALL provide a seek bar with an expanded hit area that allows users to navigate to any position in the video. A time tooltip SHALL appear on hover showing the target timestamp.

#### Scenario: User clicks seek bar
- **WHEN** user clicks on a point in the seek bar area
- **THEN** video playback SHALL jump to the clicked timestamp

#### Scenario: User hovers seek bar
- **WHEN** user moves mouse over the seek bar area
- **THEN** a time tooltip SHALL display the timestamp at the hover position

### Requirement: User can control volume
The system SHALL provide volume controls with an expanded hit area that allow users to adjust audio level or mute.

#### Scenario: Volume slider adjusts audio
- **WHEN** user adjusts the volume slider
- **THEN** video audio level SHALL match the slider position (0-100%)

#### Scenario: Mute button toggles sound
- **WHEN** user clicks the mute button
- **THEN** audio SHALL be toggled on/off
- **AND** mute icon SHALL reflect current state
