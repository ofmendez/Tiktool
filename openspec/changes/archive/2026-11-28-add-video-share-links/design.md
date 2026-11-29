## Context

The app is a React/Vite SPA. Local videos are currently discovered by a Vite `configureServer` middleware that returns filenames and relative paths from `/api/videos`; `localVideoAdapter` builds playback URLs under `/@fs`. These are development-server behaviors, not a safe production media boundary. The in-progress `add-password-auth` change is explicitly a client-side UI gate, and its `VITE_*` password is not a server secret.

The files remain on the machine running the app. Sharing therefore depends on that machine and its network being available, and the machine's upload capacity sets the practical playback limit. The repository already uses FFmpeg for thumbnail generation, but does not currently provide a production API/media service.

## Goals / Non-Goals

**Goals:**

- Keep local file paths, original URLs, and source filenames out of public share URLs and playback responses.
- Allow anonymous playback by possession of an active share link; allow only the owner to browse the library or manage shares.
- Enforce authorization at the server for owner APIs and private-file playback, not only in React.
- Record share opens and playback starts, persist records across restarts, and make revocation effective for new media requests.
- Make casual downloading less direct with mediated segmented playback while accurately stating that this is not DRM or a guarantee against copying.
- Generate public links from a configured canonical HTTPS origin; do not derive them from a browser's current host or a media-storage host.

**Non-Goals:**

- Prevent screen recording, browser inspection, or determined reconstruction of segmented media.
- Recipient accounts, recipient identity, per-recipient permissions, or a password on each share.
- Hosting/copying video files in cloud storage, configuring DNS/router access automatically, or making the host available while it is offline.
- Sharing arbitrary remote-source URLs in this first version.
- Collecting visitor IP addresses or user-agent strings by default.

## Decisions

### 1. Put a production-capable Node service between browsers and local files

Create a long-running Node service for owner APIs, public share resolution, the local-file inventory, and media streaming. Serve the built SPA through the deployment's normal web server/reverse proxy, and proxy API/share requests to the Node service. Vite may proxy to this service during development, but its development server is not the production backend and must not be exposed as the public media gateway.

The server scans only the configured local video root and resolves internal video records to paths on the server. It validates that resolved paths remain within that root. The public client never submits an arbitrary filesystem path. Protect `/api/videos`, thumbnails, and private playback with the owner session; disable public `/@fs` access as the serving mechanism.

**Alternative considered:** Extend the Vite dev middleware. Rejected because `configureServer` is dev-only, `/@fs` exposes filesystem-oriented URLs, and the current API returns filenames and relative paths.

### 2. Keep owner authorization server-side; share access is a separate bearer capability

Use the existing owner login experience, but make the server the authority: the login form submits to a server endpoint, which validates a server-only password and issues an absolute two-hour `HttpOnly`, `Secure`, `SameSite` session cookie. Use a non-`VITE_` setting such as `APP_OWNER_PASSWORD`; do not treat `VITE_APP_PASSWORD` or `localStorage` as API authorization. The server fails closed if its owner credential is missing. This intentionally extends the UI-only authentication design in `add-password-auth`; coordinate the two changes so the login UI and server session agree.

Only owner endpoints and private library/file playback require that session. Public share resolution and playback do not require owner login; possession of an active link is the authorization. This separation prevents the public share route from opening the owner library or share-management APIs.

**Alternative considered:** Rely on the existing React route guard. Rejected because direct HTTP requests bypass it and the password is shipped in the client bundle.

### 3. Store opaque share capabilities and access events locally

Use persistent local SQLite data outside the static asset and video roots. Each record contains an internal share ID, internal video reference, SHA-256 digest of a 256-bit cryptographically random token, creation time, and optional revocation time. Return the raw token only once at creation so the owner can copy it; never store or log it. If the owner loses the copied link, they create a replacement and revoke the old share. Access events reference the internal share ID and contain an event type and timestamp. Do not record IP or user-agent by default.

The server uses `PUBLIC_APP_URL` as the canonical public origin when generating links. The URL contains only an opaque token, never a filename or video ID. Changing the public hostname does not make old hostnames resolve automatically; the operator must retain routing or redirects for old links.

### 4. Exchange the share link for a short-lived playback session

On `GET /s/<token>`, hash and validate the token, reject unknown or revoked links, record a `link_opened` event, issue a short-lived secure playback cookie, and redirect/render a generic share page without the token in subsequent playback URLs. Set `Referrer-Policy: no-referrer` and `X-Robots-Tag: noindex`; redact `/s/<token>` from application and reverse-proxy access logs. Link-preview bots may still create open events, so the UI distinguishes an open from a playback start.

The public page uses generic text rather than a source filename. The owner may optionally provide a display title later, but source names and path metadata are not rendered in playback responses.

### 5. Mediate segmented playback; treat it as deterrence, not protection from capture

Use FFmpeg to package/transcode local videos as HLS into a private cache outside any static web root. Reuse the existing host-installed FFmpeg pattern where practical, with a clear server configuration for its executable. Use a browser HLS client where native HLS is unavailable. Keep cache names opaque and do not put source paths or filenames in manifests, segment URLs, response headers, or player metadata.

Serve every manifest and segment through the Node gateway, and re-check the playback session and current revocation state on each request. Do not redirect to the original file, expose a static segment directory, add a download link, or count segment fetches as visits. A custom player and segmented stream make a one-click/original-MP4 download less obvious; a viewer with browser tools can still save/reassemble the stream or record the screen. No DRM is included.

**Alternative considered:** Hide the `<video>` download control while continuing to serve the original file. Rejected as the sole measure because the direct source URL remains trivially reusable.

### 6. Make logs useful without implying viewer identity

Record `link_opened` when a public share link is redeemed and `playback_started` when the viewer explicitly starts playback. Do not record each HLS request as a separate visit. Logs identify which share was used and when, not which person used it. A preview crawler can open a link without a human watching; expose the event types separately in the owner UI.

### 7. Treat local availability and HTTPS routing as deployment requirements

The service reads videos from the configured local root and serves them only while the host is running and reachable. The operator supplies a stable public HTTPS hostname/reverse proxy and routes the share/API traffic to the service. The app must show a useful unavailable/error state when the host or media source cannot be reached; it must not silently fall back to a cloud copy.

## Risks / Trade-offs

- **[HLS is extractable]** A determined viewer can inspect playlists/segments or capture playback. → State the best-effort scope plainly; do not advertise DRM or download prevention.
- **[Owner API exposure]** The existing client-only gate is bypassable. → Make server-side sessions authoritative for inventory, share-management, and private media endpoints before public deployment.
- **[Bearer-link leakage]** Anyone receiving or finding the URL can watch until revocation. → Generate high-entropy tokens, store only token hashes, use HTTPS, redact raw tokens from logs, and avoid third-party page resources.
- **[Preview bots inflate opens]** Messaging and social apps may request the link automatically. → Distinguish `link_opened` from `playback_started`; do not call opens unique human views.
- **[Revocation cannot recall delivered bytes]** The player may have buffered segments before revocation. → Re-check every new manifest/segment request and document that already delivered content remains available to the viewer.
- **[Transcoding cost/cache growth]** HLS generation can use CPU and disk, especially for unsupported codecs or concurrent viewers. → Keep output outside public roots, bound concurrency, define cache cleanup, and report unsupported/transcode failures clearly.
- **[Single-host availability]** Power, network, or upload limits interrupt playback. → Document that the origin must stay online; no cloud fallback is in scope.
- **[Authentication change coordination]** `add-password-auth` currently specifies a client-side-only gate. → Upgrade/coordinate the login flow so server authorization is implemented before enabling public sharing.
- **[Canonical hostname changes]** A generated link embeds the public hostname. → Configure a canonical origin and preserve old-domain routing if existing links must survive a domain change.

## Migration Plan

1. Configure the local video root, server-only owner credential, canonical public HTTPS origin, private metadata/cache locations, and FFmpeg executable.
2. Deploy the Node service behind the operator's HTTPS reverse proxy; serve the built SPA without exposing Vite's development server.
3. Move inventory, private playback, thumbnails, and share-management requests behind server-side owner authorization; remove `/@fs` as a public serving path.
4. Verify that public share routes work without owner login while owner routes and APIs reject unauthenticated requests.
5. Roll back by disabling the share routes/API and media gateway. Existing shared links then stop resolving. Local source files are not migrated or changed; share/event records may be retained for a later redeploy or removed by the operator.

## Open Questions

- Coordinate the server-side owner session with the in-progress `add-password-auth` change: upgrade its login flow in this change, or split the auth upgrade into a prerequisite change?
- What HLS segment duration, output quality, and cache cleanup policy best fit the host's CPU/disk capacity?
- How long should timestamp-only access events be retained?
- Should the owner be able to set a public display title, or should the first version always show generic “Shared video” text?
