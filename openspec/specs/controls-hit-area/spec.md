## ADDED Requirements

### Requirement: Progress bar has expanded hit area
The progress bar SHALL have a clickable area of at least 20px height, while the visual bar remains thin (~4px).

#### Scenario: Click near progress bar
- **WHEN** user clicks within 10px above or below the visual progress bar
- **THEN** video SHALL seek to the corresponding position

### Requirement: Volume slider has expanded hit area
The volume slider SHALL have a clickable area of at least 20px height, while the visual slider remains thin.

#### Scenario: Click near volume slider
- **WHEN** user adjusts volume by clicking near the visual slider
- **THEN** volume SHALL change to the corresponding level

### Requirement: Progress bar shows time tooltip on hover
The progress bar SHALL display a tooltip showing the time at the hover position.

#### Scenario: Hover over progress bar
- **WHEN** user moves mouse over the progress bar area
- **THEN** a tooltip SHALL appear showing the time at the hovered position
- **AND** tooltip SHALL follow the mouse horizontally

#### Scenario: Mouse leaves progress bar
- **WHEN** user moves mouse away from the progress bar
- **THEN** the time tooltip SHALL disappear

### Requirement: Control buttons have hover feedback
All control buttons (play/pause, mute, fullscreen) SHALL provide visual feedback on hover.

#### Scenario: Hover over control button
- **WHEN** user hovers over any control button
- **THEN** button SHALL show visual feedback (scale or color change)
