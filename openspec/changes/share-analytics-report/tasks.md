## 1. Privacy and configuration

- [x] 1.1 Complete privacy review for approved device-fingerprint signals, disclosure text, opt-in requirements, and the 30-day identifier-retention window.
- [x] 1.2 Add server configuration for the dedicated token-encryption key and device-analytics feature flag; keep fingerprint collection disabled by default and document secret provisioning.

## 2. Persistence and token lifecycle

- [x] 2.1 Add additive SQLite migrations for generated share labels, encrypted-token fields, optional fingerprint hashes, retention metadata, and indexes required by report queries.
- [x] 2.2 Implement authenticated token encryption/decryption and verify that public lookup continues to use the existing token digest without plaintext persistence or logging.
- [x] 2.3 Generate stable per-video share labels and persist encrypted tokens for new shares; reject copy-enabled creation when encryption configuration is unavailable.
- [x] 2.4 Implement owner-authorized link-copy and explicit legacy-link replacement operations; rotate the digest and ciphertext atomically while preserving the share record and history.

## 3. Analytics and owner APIs

- [x] 3.1 Add paginated, server-side video report queries for `Shared` / `All`, title search, status/date filters, sorting, summary metrics, and deterministic pagination.
- [x] 3.2 Add a paginated per-video detail API for share links, event traces, and searchable video switching data without returning unrelated event histories.
- [x] 3.3 Add consent-gated, first-party device-fingerprint correlation to playback-start events; store only a versioned keyed hash and keep the feature disabled until privacy approval.
- [x] 3.4 Implement 30-day fingerprint-hash cleanup and retain only permitted aggregate counts after expiration.

## 4. Share report experience

- [x] 4.1 Build the `/shares` overview with `Shared` / `All`, search, date/status filters, sorting, paginated video summary rows, and preserved report state.
- [x] 4.2 Build the video detail view with activity trace, per-video generated share labels, link metrics, copy/revoke/replace controls, and a searchable selector that switches videos in place.
- [x] 4.3 Add the public-player privacy disclosure and any required opt-in path; ensure viewers who decline can still play without cross-video correlation.
- [x] 4.4 Implement responsive and accessible loading, empty, no-results, error, retry, confirmation, clipboard-success, and clipboard-fallback states.

## 5. Verification and rollout

- [x] 5.1 Add repository and API tests for pagination, filters, aggregates, owner authorization, token encryption, copy, legacy replacement, revocation, and fail-closed key handling.
- [x] 5.2 Add tests for fingerprint-disabled, consented, declined, cross-video, and retention-cleanup behavior; assert that raw signals, IP addresses, and user-agent values are not persisted in analytics.
- [x] 5.3 Add UI tests for overview-to-detail navigation, report-state restoration, video switching, link actions, and empty/error states.
- [x] 5.4 Verify performance and bounded responses with at least 5,000 videos and a large event history; run the project CI checks.
- [x] 5.5 Document encryption-key setup/rotation, privacy-review gate, feature-flag rollout, and rollback procedure.
