## ADDED Requirements

### Requirement: Playback state is managed
The system SHALL track and manage the current playback state of the video.

#### Scenario: Video is loading
- **WHEN** video source begins loading
- **THEN** a loading indicator SHALL be displayed
- **AND** controls SHALL be disabled until ready

#### Scenario: Video is playing
- **WHEN** video is actively playing
- **THEN** the play/pause button SHALL show pause icon
- **AND** elapsed time SHALL be displayed

#### Scenario: Video is paused
- **WHEN** user pauses video playback
- **THEN** the play/pause button SHALL show play icon
- **AND** current position is retained

#### Scenario: Video has ended
- **WHEN** video playback reaches the end
- **THEN** play button SHALL be available to restart
- **AND** replay option SHALL be presented

### Requirement: Playback progress is tracked
The system SHALL track the user's progress in each video and persist it for resume capability.

#### Scenario: Progress is saved periodically
- **WHEN** video is playing
- **THEN** current position SHALL be saved to localStorage every 5 seconds

#### Scenario: Video resumes from last position
- **WHEN** user opens a previously watched video
- **THEN** video SHALL resume from the last saved position
- **AND** user can seek to beginning if desired

#### Scenario: New video starts at beginning
- **WHEN** user opens a video with no saved progress
- **THEN** video SHALL start from timestamp 0:00