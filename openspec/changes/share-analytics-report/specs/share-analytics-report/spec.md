## ADDED Requirements

### Requirement: Owner can browse a scalable share report by video
The authenticated owner SHALL be able to browse share activity as one summary row per video. The report SHALL offer `Shared` and `All` scopes, default to `Shared`, and provide video search, status and date-range filters, and sorting. The default date range SHALL be the last 30 days and the default sort SHALL be playback starts descending. `All` SHALL include videos with no shares and zero activity. Overview responses SHALL be paginated and SHALL NOT include full event histories for all videos.

#### Scenario: Open the share report
- **GIVEN** the owner has videos with active or revoked shares
- **WHEN** the owner opens the share report
- **THEN** the report shows one summary row per shared video by default
- **AND** the report uses the last 30 days and sorts by playback starts descending

#### Scenario: Include unshared videos
- **GIVEN** the library contains videos with and without shares
- **WHEN** the owner selects `All`
- **THEN** the report includes both shared and unshared videos
- **AND** unshared videos show zero share activity

#### Scenario: Search, filter, and sort the report
- **GIVEN** the owner is viewing the report
- **WHEN** the owner searches by video title, changes status or date range, or selects another sort
- **THEN** the returned page reflects those criteria
- **AND** the report preserves a deterministic order between pages

#### Scenario: Browse a large library
- **GIVEN** the library contains at least 5,000 videos
- **WHEN** the owner browses `All`
- **THEN** the system returns a bounded page of at most 50 rows by default
- **AND** search, filtering, sorting, and pagination are applied by the server
- **AND** the browser does not receive every video's full event history

### Requirement: Video summary opens a traceable video detail view
Each video summary SHALL show its title, active share count, link opens, playback starts, estimated devices, and last activity. Selecting the video SHALL open its detail view. The detail view SHALL list its share links and a bounded activity trace and SHALL provide a searchable video selector to switch videos without returning to the report. Returning to the report SHALL preserve its query, filters, sort, and page.

#### Scenario: Open video details from a summary
- **GIVEN** the owner is viewing a page of video summaries
- **WHEN** the owner selects a video's summary
- **THEN** the system opens that video's detail view
- **AND** the detail shows its shares, metrics, and activity trace

#### Scenario: Switch videos from the detail view
- **GIVEN** the owner is viewing one video's detail
- **WHEN** the owner selects another video using the searchable selector
- **THEN** the detail view loads the selected video's shares and activity
- **AND** the owner remains in the detail-view workflow

#### Scenario: Return to the report
- **GIVEN** the owner opened video detail from a filtered, sorted report page
- **WHEN** the owner returns to the report
- **THEN** the report restores the prior scope, search, filters, sort, and page

#### Scenario: Bound the activity trace
- **GIVEN** a video has more activity events than fit in one response
- **WHEN** the owner opens its activity trace
- **THEN** the server returns a bounded page of events
- **AND** the owner can request subsequent pages without loading activity for other videos

### Requirement: Share links have automatic labels and owner copy controls
The system SHALL generate and persist a stable label for every share link without asking the owner or viewer to provide one. The detail view SHALL show each link's label, status, and creation time. For an active share with an encrypted token, the owner SHALL be able to copy its URL through an owner-authorized action. A legacy active share without a recoverable token SHALL offer explicit replacement rather than pretending its old URL can be copied.

#### Scenario: Display generated labels
- **GIVEN** a video has one or more shares
- **WHEN** the owner opens its detail view
- **THEN** each share has a stable system-generated label and creation time
- **AND** no manual recipient-label field is required

#### Scenario: Copy a recoverable active link
- **GIVEN** the owner has an active share with an encrypted token
- **WHEN** the owner selects `Copy link`
- **THEN** the owner receives the URL for that same share
- **AND** the URL is not included in the report response

#### Scenario: Replace a legacy active link
- **GIVEN** an active share predates encrypted-token storage and has no recoverable token
- **WHEN** the owner chooses `Replace link` and confirms that the old URL will stop working
- **THEN** the system issues a new URL for the same share record
- **AND** the previous URL is invalidated
- **AND** the share's label and historical activity are preserved

#### Scenario: Keep revoked links unavailable
- **GIVEN** a share has been revoked
- **WHEN** the owner views its detail
- **THEN** the share is marked revoked
- **AND** copy and replacement actions are unavailable

### Requirement: Device estimates are privacy-gated and are not represented as people
The report SHALL distinguish `link_opened`, `playback_started`, and estimated-device metrics. Estimated devices SHALL count distinct eligible device-fingerprint hashes associated with playback starts within the selected period and retention window. The system SHALL NOT label this metric as unique people or users. Device-fingerprint collection SHALL remain disabled until privacy review is complete and the feature is explicitly enabled; where required by that review or applicable rules, it SHALL occur only after viewer opt-in. Viewer opt-out or unavailable consent SHALL NOT block playback.

#### Scenario: Report link opens and playback separately
- **GIVEN** a valid share has link-open and playback-start events
- **WHEN** the owner views its report
- **THEN** link opens and playback starts are shown as separate counts
- **AND** the interface explains that link previews may count as opens

#### Scenario: Count a consent-eligible device across videos
- **GIVEN** device analytics are enabled after privacy review
- **AND** a viewer has given any consent required for device correlation
- **WHEN** that viewer starts playback on multiple shared videos from the same recognized device
- **THEN** the report may count the same estimated device across those videos during the retention window
- **AND** the report does not claim that the device represents one person

#### Scenario: Continue without device correlation
- **GIVEN** device analytics are disabled or the viewer has not opted in where required
- **WHEN** the viewer opens and plays a shared video
- **THEN** playback remains available
- **AND** link-open and playback-start events may be counted without a cross-video device identifier

#### Scenario: Retire an expired fingerprint hash
- **GIVEN** a pseudonymous fingerprint hash has exceeded the configured 30-day retention window
- **WHEN** the retention cleanup runs
- **THEN** the hash is deleted
- **AND** only permitted aggregate counts remain

### Requirement: Report handles loading, empty, and failure states
The report and detail view SHALL communicate loading, empty, no-results, and request-failure states without presenting stale metrics as current. Empty and no-results states SHALL explain the next useful action.

#### Scenario: No videos have shares
- **GIVEN** the owner selects the `Shared` scope and no shares exist
- **WHEN** the report finishes loading
- **THEN** it shows a helpful empty state and a path to create a share

#### Scenario: Filters match no videos
- **GIVEN** the owner has applied search or filters that match no video
- **WHEN** the report finishes loading
- **THEN** it states that no results match and allows the owner to clear the filters

#### Scenario: Report request fails
- **GIVEN** a report or detail request fails
- **WHEN** the owner is viewing the affected page
- **THEN** the system shows an error state and a retry action
- **AND** it does not present the failed request as zero activity
