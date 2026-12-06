## Context

The existing `/shares` page is a single React view that fetches every share and its full event history. The owner API lists shares in creation order; SQLite stores one token digest per share and timestamped `link_opened` / `playback_started` events. The public server issues a one-hour playback cookie, but does not persist a visitor identifier. The application already handles libraries of roughly 5,000 videos.

This change spans the owner UI, owner/public APIs, SQLite persistence, token handling, and viewer privacy. The user has approved a video-oriented report, automatic share labels, a `Shared` / `All` library filter, cross-video device-fingerprint estimates, and explicit link replacement for legacy shares.

## Goals / Non-Goals

**Goals:**
- Make `/shares` useful for a large library: default to shared videos, support `All`, search, filters, sorting, and paginated results.
- Give each video a summary row and an accessible detail view with a searchable video switcher, per-link controls, metrics, and activity trace.
- Distinguish link opens, playback starts, and estimated devices without presenting a device as a person.
- Enable an owner to recopy an active link while keeping the raw bearer token out of list responses and logs.
- Keep fingerprint collection disabled until privacy review is complete and any required viewer consent has been obtained.

**Non-Goals:**
- Collect viewer names, email addresses, account credentials, IP addresses, or raw browser/device signals for the analytics report.
- Claim reliable human identity, cross-site tracking, or exact unique-person counts.
- Add a third-party fingerprinting service, replace the app's visual system, or change public share playback access requirements.
- Replace a share automatically when loading the report; legacy links are replaced only by an explicit owner action.

## Decisions

### 1. Use a video-oriented, server-paginated report

- Add an owner report endpoint accepting `scope=shared|all`, search text, status, date range, sort key/direction, and a page cursor or offset. The default is `scope=shared`, last 30 days, ordered by playback starts descending.
- Return one summary per video: video identity/title, active-link count, playback starts, estimated devices, link opens, and last activity. `All` includes videos with no shares and zero-valued metrics.
- Return a bounded page (50 rows initially) and aggregate events in SQLite/server code; never send every event for every video to render the overview. Search, sorting, filters, and pagination stay server-side.
- Add a video detail endpoint that returns the selected video's share links and a bounded, pageable activity trace. A searchable selector in the detail view can switch between shared videos or the full catalog.
- Use a video route such as `/shares/:videoId` and preserve overview query/filter state for the return action. The row contains a semantic link to detail rather than relying on a pointer-only row click. Keep existing dark styling and use cards on narrow screens.

### 2. Generate stable labels for links

- Generate and persist a label when creating each share, such as `Link 01 · 2026-12-05 14:32`, with a stable per-video sequence and creation time. The label contains no recipient-supplied or viewer information.
- Show the generated label and associated video in the detail view. Do not add a manual label field.
- Detail rows provide copy, status, and revoke actions. Existing confirmation and warning behavior for revocation remains.

### 3. Separate observable events from estimated device correlation

- Continue recording `link_opened` and `playback_started`; report them separately because link previews/crawlers may create opens without playback.
- Count playback starts as playback events, not unique people. Count estimated devices as distinct, consent-eligible fingerprint hashes associated with playback starts in the selected period.
- The requested fingerprint is first-party and video-library scoped (never cross-site). The implementation must use only signals cleared by privacy review, derive the identifier in the browser, and persist only a versioned keyed hash. Raw signal values, IP addresses, and user-agent values are not analytics fields and must not be retained in event payloads or application logs.
- Before enabling fingerprint collection, require a privacy review and an explicit server-side feature setting. Show a concise disclosure on the public player. Where review or applicable rules require opt-in, fingerprint only after opt-in; declining must not block playback and must still allow non-correlated link/playback event counts.
- Keep the pseudonymous hash available for 30 days to support cross-video traceability. After expiry, purge the hash and retain only permitted aggregate counts. Call the metric “estimated devices” (or “estimated browsers” if the reviewed signals support only that claim), never “users” or “people.”

### 4. Encrypt recoverable share tokens and keep digest validation

- Retain the existing SHA-256 `token_digest` for public-link lookup. Add nullable encrypted-token fields (ciphertext, nonce, authentication tag, and format/key version as needed) protected with a dedicated server secret such as `SHARE_TOKEN_ENCRYPTION_KEY` and authenticated encryption (AES-256-GCM).
- Never include a token in the report/list response, URL query parameters, analytics, or logs. Return the decrypted URL only to an authenticated owner in a no-store response after an explicit copy action; the browser then copies it to the clipboard.
- If the encryption key is absent or invalid, fail closed for copy-enabled creation, copying, and replacement; never fall back to plaintext persistence. Existing active shares continue to validate by digest.
- Existing shares have no encrypted token. An explicit “Replace link” action warns that the old URL will stop working, issues a new token for the same share record, and atomically updates digest plus ciphertext. Preserve the share ID, label, and historical metrics. Do not rotate on page load or silently invalidate old links.
- Require the owner-origin/session protections already used by share-management routes, plus existing mutation-origin checks for replacement.

### 5. Keep query cost and result size bounded

- Add/adjust SQLite indexes for video/share lookup, event time, and fingerprint-hash deduplication. Aggregate by video and selected date range before applying pagination; fetch event detail only for the selected video.
- Use a deterministic sort tie-breaker (video title/ID or last activity) so pages do not jump between requests. Bound page size and trace-page size.
- Delete expired fingerprint hashes through an idempotent cleanup path. Aggregates must not require keeping expired identifiers.

## Risks / Trade-offs

- [Fingerprinting may be regulated, surprising, or blocked by browsers] → Keep it off by default; require privacy review, clear disclosure, and opt-in where required; preserve playback when declined; make the feature disableable without losing basic counts.
- [A fingerprint is not a person and can produce false matches or misses] → Label metrics as estimates, avoid identity claims, and show event counts alongside them.
- [A database backup plus encryption-key compromise could reveal bearer links] → Use a dedicated secret outside the database, authenticated encryption, owner-only no-store endpoints, log redaction, and an operator key-rotation procedure.
- [Large event history can make aggregate pages slow] → Aggregate on the server, paginate overview and detail, add measured indexes, and test with 5,000+ videos and high event counts.
- [Replacing a legacy token breaks copies already distributed] → Require explicit confirmation that names the consequence; retain events and label on the same share record.
- [A raw fingerprint implementation may conflict with policy or legal review] → No signal set or fingerprint library is selected here; implementation cannot enable collection until the review gate is resolved.

## Migration Plan

1. Add nullable generated-label, encrypted-token, and optional fingerprint-hash fields plus indexes using additive SQLite migrations. Existing shares keep their current digest and remain usable.
2. Configure the dedicated token-encryption key before enabling new copy-enabled share creation. Validate configuration without logging the secret.
3. Deploy owner APIs and UI with legacy shares marked as requiring replacement to recopy. Replacement is an explicit, confirmed operation; it updates the existing share atomically and preserves history.
4. Deploy fingerprint support disabled by default. Complete privacy review, disclosure copy, retention behavior, and any required consent path before enabling the feature setting.
5. Backfill no raw tokens or visitor identities. Existing share tokens cannot be recovered; keep them active unless the owner explicitly replaces them.
6. Roll back by disabling device correlation and deploying the previous application. Additive columns and indexes are ignored by the previous code; digest validation remains. Retain the encryption key while encrypted token values may be needed. If rolling back for privacy reasons, purge fingerprint hashes and keep only approved aggregates.

## Open Questions

- Which exact browser/device signals, if any, will privacy review approve, and does the applicable deployment jurisdiction require opt-in?
- What server configuration/deployment mechanism will provision and rotate `SHARE_TOKEN_ENCRYPTION_KEY`?
- Which retention policy applies to aggregate event history after the 30-day fingerprint-hash window?
