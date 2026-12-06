## Why

Share management currently exposes a basic chronological list and raw access-event history, making it difficult to understand which videos are being watched or to investigate activity across thousands of library items. Owners also cannot recopy an existing link because only its digest is stored.

## What Changes

- Replace the flat share list with a scalable report organized by video, including `Shared` / `All` views, search, filters, sorting, and per-video activity details.
- Add automatically generated labels for each share link, link-level metrics and activity history, and copy/revoke/replace actions.
- Add estimated cross-video device correlation using a first-party device fingerprint, gated by privacy review and clear notice/consent where required; do not ask viewers for names or email addresses.
- Preserve link verification by digest while storing an encrypted token for owner-authorized recopy. Existing links remain active until the owner explicitly replaces one; replacement invalidates the old URL and retains its analytics.

## Capabilities

### New Capabilities
- `share-analytics-report`: Owner-facing, video-oriented share reporting, scalable browsing, traceability, generated labels, and privacy-bounded cross-video activity summaries.

### Modified Capabilities
- `video-sharing`: Change the token-at-rest and recopy contract, and extend access events with a pseudonymous device identifier under the approved privacy safeguards.

## Impact

- **Frontend:** `src/pages/ShareManagerPage.jsx`, share routes and report/detail components; accessible navigation, filters, activity timeline, and copy/replacement feedback.
- **Server/API and data:** `server/routes/owner-shares.js`, `server/routes/public-shares.js`, `server/repository.js`, playback session handling, SQLite schema/indexes, and configuration for token encryption and privacy controls.
- **Affected teams:** owner-facing product/frontend, backend/data, and whoever reviews privacy/legal requirements and production secret management.
- **Dependencies:** No third-party fingerprinting service is assumed; any fingerprinting approach must be reviewed before implementation.
- **Rollback:** Disable device correlation and retain only non-identifying event counts; keep additive database columns/tables in place so the prior application can continue validating links by digest. Do not remove encryption keys or ciphertext while rollback or link-copy support may still be needed. A privacy rollback must delete pseudonymous device identifiers, retaining only allowed aggregates.
