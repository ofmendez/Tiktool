## MODIFIED Requirements

### Requirement: Playback state is managed
The system SHALL track and manage the current playback state of the video.

#### Scenario: Video is loading
- **WHEN** video source begins loading
- **THEN** a loading indicator SHALL be displayed
- **AND** playback controls SHALL remain available and SHALL NOT be covered by the indicator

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
