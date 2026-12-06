## ADDED Requirements

### Requirement: Library-origin playback navigates vertically within its folder

The system SHALL allow an owner playing a video opened from the library to navigate one item at a time with vertical scrolling or a vertical touch swipe. The sequence SHALL contain only direct video files in the folder from which playback was opened and SHALL follow the sort criterion and direction active when that video was opened. Grid or list presentation SHALL NOT change the sequence. A new library-origin open SHALL use the currently selected sort settings.

#### Scenario: Navigate in the current folder's selected sort order

- **GIVEN** the owner is viewing a folder with direct video files and nested subfolders
- **AND** the library is sorted by size in descending order
- **WHEN** the owner opens a video and scrolls forward
- **THEN** the player selects the next direct video file in descending size order
- **AND** videos inside nested subfolders are not included

#### Scenario: A changed sort order applies on the next library open

- **GIVEN** the owner opened a video from a folder and returned to the library
- **AND** the owner changed that folder's sort from name to size
- **WHEN** the owner opens a video from that folder and navigates vertically
- **THEN** the sequence follows the selected size sort and direction

#### Scenario: Forward navigation wraps from the last video

- **GIVEN** the owner is playing the last video in the current sequence
- **WHEN** the owner scrolls forward
- **THEN** the player selects the first video in the sequence
- **AND** the system displays a brief, non-blocking notice that the sequence wrapped

#### Scenario: Reverse navigation wraps from the first video

- **GIVEN** the owner is playing the first video in the current sequence
- **WHEN** the owner scrolls backward
- **THEN** the player selects the last video in the sequence
- **AND** the system displays a brief, non-blocking notice that the sequence wrapped

#### Scenario: A folder contains one video

- **GIVEN** the current folder's sequence contains one video
- **WHEN** the owner scrolls forward or backward
- **THEN** the same video remains selected
- **AND** the system does not display a wrap notice

#### Scenario: Playback reaches the end of a video

- **GIVEN** the owner is playing a video in a library-origin sequence
- **WHEN** playback reaches the end of the video
- **THEN** the player does not select another video without a vertical navigation gesture

#### Scenario: A direct video URL has no library playlist

- **GIVEN** the owner opens a video URL without library-origin navigation context
- **WHEN** the video is displayed
- **THEN** vertical navigation does not select another library video
- **AND** the existing direct-video return behavior remains available

### Requirement: Library-origin video navigation preserves the library history entry

The system SHALL update the active video during vertical navigation without adding a browser-history entry for each video transition. The original library entry and its browsing context SHALL remain the destination of browser Back and the in-app Back control.

#### Scenario: Return to the library after navigating through videos

- **GIVEN** the owner opened a video from a library folder and navigated to one or more other videos
- **WHEN** the owner uses browser Back or the in-app Back control
- **THEN** the system returns to the original library entry
- **AND** the system restores the same folder and saved scroll position
