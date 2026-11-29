## ADDED Requirements

### Requirement: User can control playback
The system SHALL provide interactive controls that allow users to play, pause, and seek within the video. Controls SHALL be either native browser controls or custom controls based on the `VITE_USE_CUSTOM_CONTROLS` environment variable.

#### Scenario: Play button starts playback
- **WHEN** user clicks the play button
- **THEN** video playback SHALL begin
- **AND** play button changes to pause button

#### Scenario: Pause button stops playback
- **WHEN** user clicks the pause button while video is playing
- **THEN** video playback SHALL pause at current position
- **AND** pause button changes to play button

### Requirement: User can seek through video
The system SHALL provide a seek bar with an expanded hit area that allows users to navigate to any position in the video, implemented via native controls or custom progress bar based on environment variable. A time tooltip SHALL appear on hover showing the target timestamp.

#### Scenario: User drags seek bar
- **WHEN** user drags the seek bar to a new position
- **THEN** video playback SHALL jump to the corresponding timestamp

#### Scenario: User clicks seek bar
- **WHEN** user clicks on a point in the seek bar area
- **THEN** video playback SHALL jump to the clicked timestamp

#### Scenario: User hovers seek bar
- **WHEN** user moves mouse over the seek bar area
- **THEN** a time tooltip SHALL display the timestamp at the hover position

### Requirement: User can control volume
The system SHALL provide volume controls with an expanded hit area that allow users to adjust audio level or mute, implemented via native controls or custom volume control based on environment variable.

#### Scenario: Volume slider adjusts audio
- **WHEN** user adjusts the volume slider
- **THEN** video audio level SHALL match the slider position (0-100%)

#### Scenario: Mute button toggles sound
- **WHEN** user clicks the mute button
- **THEN** audio SHALL be toggled on/off
- **AND** mute icon SHALL reflect current state

### Requirement: User can toggle fullscreen
The system SHALL provide a fullscreen button that allows users to view video in fullscreen mode, implemented via native controls or custom fullscreen button based on environment variable.

#### Scenario: Enter fullscreen
- **WHEN** user clicks the fullscreen button
- **THEN** video SHALL expand to fill the entire screen
- **AND** fullscreen button changes to exit fullscreen icon

#### Scenario: Exit fullscreen
- **WHEN** user clicks exit fullscreen (or presses Escape)
- **THEN** video SHALL return to normal viewport size
- **AND** fullscreen button changes back to enter icon
