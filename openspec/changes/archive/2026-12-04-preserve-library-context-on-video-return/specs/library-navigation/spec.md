## ADDED Requirements

### Requirement: Library-origin video return restores browsing context

The system SHALL retain the library location and scroll offset associated with the history entry from which a video was opened. Returning through the in-app Back control or browser Back SHALL restore the same folder and offset without animated scrolling.

#### Scenario: Return to a video selected in a nested folder

- **GIVEN** the owner is viewing a nested library folder at a nonzero scroll offset
- **WHEN** the owner opens a video from that list and returns with the in-app Back control
- **THEN** the system returns to the same folder at the saved scroll offset
- **AND** the system does not animate the scroll

#### Scenario: Browser Back restores the library entry

- **GIVEN** the owner opened a video from a library history entry with a saved scroll offset
- **WHEN** the owner uses browser Back
- **THEN** the system returns to that library history entry and restores its folder and scroll offset

#### Scenario: Reopen a video after returning from a direct URL

- **GIVEN** the owner opened a video URL directly and returned to its library fallback
- **WHEN** the owner opens that video from the library and returns again
- **THEN** the system restores the latest saved library offset without animated scrolling
- **AND** the direct-entry scroll animation is not repeated

#### Scenario: Keep library cards mounted during playback

- **GIVEN** the owner opens a video from the library
- **WHEN** the player route is active
- **THEN** the library remains mounted but is hidden and unavailable to keyboard or assistive-technology navigation
- **AND** returning reveals the same library card and thumbnail instances
- **AND** any active hover preview is paused while the library is hidden

### Requirement: Large libraries use a reusable directory index

The system SHALL build a folder tree and video-ID lookup once per loaded inventory. Navigating to a folder SHALL inspect only that folder's path and direct contents, while preserving the current folder contents and sort order.

#### Scenario: Navigate a large inventory

- **GIVEN** the inventory contains approximately 5,000 videos distributed across folders
- **WHEN** the owner opens or revisits a folder
- **THEN** the application reuses the inventory index instead of rescanning every video to rebuild that folder's contents or folder statistics
- **AND** video playback resolves the selected video by ID through the same index

### Requirement: Hover previews do not eagerly mount media players

The system SHALL mount a video-based thumbnail preview only while its card is hovered or an intentional touch long-press has activated it. Cards without thumbnails SHALL retain their placeholder until preview activation, preview playback SHALL remain available when the library is visible, and the play affordance SHALL be hidden on the card while its preview is active.

#### Scenario: Preview a video without a thumbnail

- **GIVEN** a video card has no thumbnail image
- **WHEN** the card is not hovered
- **THEN** the card shows its placeholder without mounting a video preview element
- **WHEN** the owner hovers the card
- **THEN** the video preview mounts and plays as before
- **AND** the card's play affordance is hidden until the preview ends

### Requirement: Touch users can preview a video with a long-press

The system SHALL start a muted inline preview after a touch is held on a video card for approximately 450 ms. Movement and page scrolling SHALL NOT cancel the pending hold or stop an active touch preview. Releasing after activation SHALL keep the preview playing without navigating to the player. Only one card's preview may play at a time. A short tap SHALL keep its existing behavior and open the video.

#### Scenario: Hold a video card to preview on a touch device

- **GIVEN** the owner is browsing the library on a touch device
- **WHEN** the owner holds a video card for approximately 450 ms
- **THEN** the video preview starts inline and muted
- **WHEN** the owner releases the touch
- **THEN** the preview continues playing
- **AND** the long-press gesture does not navigate to the player
- **AND** the card's play affordance remains hidden while the preview is active

#### Scenario: Movement and scrolling do not cancel the hold preview

- **GIVEN** the owner has started holding a video card
- **WHEN** the owner moves their finger or the page begins scrolling before the hold delay completes
- **THEN** the hold timer continues and activates the preview after approximately 450 ms
- **AND** scrolling does not stop the preview after it starts

#### Scenario: Cancel a touch preview or return to normal navigation

- **GIVEN** a video preview was activated by a touch long-press
- **WHEN** the owner touches outside the card, activates another preview, or navigates to another route
- **THEN** the active preview stops
- **AND** a short tap on a video card continues to open the player normally

### Requirement: Player navigation reuses the loaded video inventory

The system SHALL reuse the authenticated app's loaded video inventory while navigating between library and player routes. Navigating to or returning from a video SHALL NOT trigger another full inventory fetch solely because the route changed, and the player SHALL resolve its video from the shared inventory.

#### Scenario: Open a video from an already loaded library

- **GIVEN** the authenticated library inventory has loaded
- **WHEN** the owner opens a video and returns to the library
- **THEN** the player uses the loaded inventory
- **AND** route changes do not trigger another full inventory fetch or library loading screen

#### Scenario: Load a video URL directly

- **GIVEN** the application is opened directly at a video URL with no inventory in memory
- **WHEN** the application loads the video and its containing folder
- **THEN** the application fetches the inventory once for that app session
- **AND** both the player and library fallback use that same inventory

### Requirement: Direct video URLs return to the containing library location

When a video route has no library-origin history state, the system SHALL provide a library history entry for the video's containing folder. The first browser Back or in-app Back SHALL return to that folder; after the library is rendered, the system SHALL smoothly scroll from the top of that library view to the matching video card. A video without a folder path SHALL use the root library. The fallback SHALL NOT trap subsequent browser navigation.

#### Scenario: Browser Back returns from a directly opened video URL

- **GIVEN** the owner opened a video URL directly, without navigating from the library
- **WHEN** the owner uses browser Back
- **THEN** the system returns to the video's containing folder
- **AND** the system smoothly scrolls from the top of that library view to the video's card
- **AND** a subsequent browser Back continues to the prior browser history entry

#### Scenario: In-app Back returns from a directly opened video URL

- **GIVEN** the owner opened a video URL directly, without navigating from the library
- **WHEN** the owner uses the player page's Back control
- **THEN** the system returns to the video's containing folder
- **AND** the system smoothly scrolls from the top of that library view to the video's card
- **AND** the direct-entry animation is consumed for subsequent library-origin visits

#### Scenario: Reduced motion is enabled for a direct URL return

- **GIVEN** the owner opened a video URL directly and has requested reduced motion
- **WHEN** the owner returns to the library
- **THEN** the system returns to the video's containing folder and card
- **AND** the system does not use smooth scrolling
