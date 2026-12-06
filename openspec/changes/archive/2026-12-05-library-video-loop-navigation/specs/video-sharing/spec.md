## ADDED Requirements

### Requirement: Public shared playback remains limited to its shared video

The system SHALL keep public shared playback limited to the video authorized by the share link. Public shared playback SHALL NOT gain folder-based previous/next navigation or use the owner's library sort settings.

#### Scenario: Vertical gestures do not navigate away from a shared video

- **GIVEN** a viewer is playing a video through a valid public share link
- **WHEN** the viewer performs a vertical scroll or swipe in the shared player
- **THEN** playback remains limited to the video authorized by that share
- **AND** no other library video is selected or disclosed
