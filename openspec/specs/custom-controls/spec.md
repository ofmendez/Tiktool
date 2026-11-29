## ADDED Requirements

### Requirement: Custom controls render when env var enabled
The system SHALL render the custom controls component when `VITE_USE_CUSTOM_CONTROLS` is set to `'true'`, and SHALL render native browser controls otherwise.

#### Scenario: Env var true shows custom controls
- **WHEN** `VITE_USE_CUSTOM_CONTROLS` is `'true'`
- **THEN** the `<video>` element SHALL NOT have the `controls` attribute
- **AND** the custom controls overlay SHALL be visible

#### Scenario: Env var false or unset shows native controls
- **WHEN** `VITE_USE_CUSTOM_CONTROLS` is `'false'` or unset
- **THEN** the `<video>` element SHALL have the `controls` attribute
- **AND** the custom controls overlay SHALL NOT be rendered

### Requirement: Custom controls provide play/pause
The custom controls SHALL include a play/pause button that toggles video playback.

#### Scenario: Click play button
- **WHEN** user clicks the play button in custom controls
- **THEN** video SHALL start playing

#### Scenario: Click pause button
- **WHEN** video is playing and user clicks the pause button in custom controls
- **THEN** video SHALL pause

### Requirement: Custom controls provide seek bar
The custom controls SHALL include a progress bar that displays current position and allows seeking.

#### Scenario: Click on progress bar
- **WHEN** user clicks on the progress bar
- **THEN** video SHALL jump to the corresponding timestamp

### Requirement: Custom controls provide volume control
The custom controls SHALL include volume slider and mute toggle.

#### Scenario: Adjust volume slider
- **WHEN** user moves the volume slider
- **THEN** video audio level SHALL update to match

#### Scenario: Toggle mute
- **WHEN** user clicks the mute button
- **THEN** audio SHALL toggle on/off

### Requirement: Custom controls provide time display
The custom controls SHALL display current playback time and total duration.

#### Scenario: Time updates during playback
- **WHEN** video is playing
- **THEN** the time display SHALL show current time and duration in real time

### Requirement: Custom controls provide fullscreen toggle
The custom controls SHALL include a fullscreen button.

#### Scenario: Enter fullscreen via custom controls
- **WHEN** user clicks the fullscreen button in custom controls
- **THEN** video container SHALL enter fullscreen mode

### Requirement: Custom controls auto-hide
The custom controls overlay SHALL hide after 3 seconds of inactivity and reappear on mouse move.

#### Scenario: Controls hide on idle
- **WHEN** mouse has not moved for 3 seconds and video is playing
- **THEN** custom controls overlay SHALL fade out

#### Scenario: Controls show on mouse move
- **WHEN** user moves the mouse over the video
- **THEN** custom controls overlay SHALL fade in
