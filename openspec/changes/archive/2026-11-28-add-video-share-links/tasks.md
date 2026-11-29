## 1. Server foundation and configuration

- [x] 1.1 Add a production-capable Node service for the SPA API and media gateway; configure Vite development requests to proxy to it instead of exposing Vite as the public server.
- [x] 1.2 Add and validate server-only configuration for the local video root, owner password, canonical `PUBLIC_APP_URL`, persistent data/cache paths, and FFmpeg executable; fail closed when required security configuration is missing.
- [x] 1.3 Add persistent SQLite tables and repository operations for shares and timestamped access events, storing only a digest of each raw share token.
- [x] 1.4 Add server-side path resolution that accepts internal video references only and rejects paths outside the configured local video root.

## 2. Server-side owner authorization

- [x] 2.1 Coordinate the login/session contract with `add-password-auth`; make the server validate the owner password and issue an absolute two-hour `HttpOnly`, `Secure`, `SameSite` session cookie.
- [x] 2.2 Require the owner session for video inventory, private thumbnails/playback, and share-management endpoints; add appropriate origin/CSRF checks to owner mutation endpoints.
- [x] 2.3 Remove `/@fs` and other direct filesystem serving paths from the public runtime; verify unauthenticated requests cannot enumerate files or retrieve private media.
- [x] 2.4 Update the login flow to use the server session as its authorization source rather than relying on `VITE_APP_PASSWORD` or `localStorage`.

## 3. Share-link lifecycle and access records

- [x] 3.1 Implement owner endpoints to create, list, and revoke per-video shares; generate at least 256 bits of secure random token entropy and return the raw link only once at creation.
- [x] 3.2 Generate links with the configured canonical HTTPS origin and opaque token; ensure URLs contain no filename, path, or internal video identifier.
- [x] 3.3 Implement public link redemption that validates the token digest and active status, records `link_opened`, issues a short-lived playback session, and does not expose the token in subsequent playback URLs.
- [x] 3.4 Record `playback_started` on explicit playback start; ensure HLS manifest and segment requests do not create visit events and events do not store raw tokens, IPs, or user-agent strings.
- [x] 3.5 Redact share tokens from application and documented reverse-proxy access logs; set `Referrer-Policy: no-referrer` and `X-Robots-Tag: noindex` on public share pages.
- [x] 3.6 Ensure share and revocation state persists across service restarts and revoked shares cannot be reactivated through an existing playback session.

## 4. Gated local media streaming

- [x] 4.1 Package or transcode local videos to HLS using FFmpeg into a private cache outside public/static roots; handle unsupported formats and bound concurrent jobs/cache growth.
- [x] 4.2 Implement manifest and segment endpoints that authorize each request against the playback session and current share state, and never redirect to or expose the original source URL, filename, or path.
- [x] 4.3 Route private owner playback through the authorized media gateway instead of `/@fs`.
- [x] 4.4 Add HLS playback support and custom player presentation without a direct-download action; verify behavior in browsers with and without native HLS support.
- [x] 4.5 Verify that revocation blocks new manifests and segments for both newly opened links and already-issued playback sessions, while documenting that buffered content cannot be recalled.

## 5. Owner and public sharing experiences

- [x] 5.1 Add owner controls to create/copy a link at creation, list active/revoked shares, and revoke an active share with clear confirmation and status feedback.
- [x] 5.2 Add a public share/watch route that works without owner login, uses generic text without the source filename, and shows clear invalid, revoked, offline, and playback-error states.
- [x] 5.3 Add owner-visible access history with separate `link_opened` and `playback_started` events and timestamps; label opens as potentially including link-preview crawlers.

## 6. Deployment and verification

- [x] 6.1 Document server-only configuration, FFmpeg requirements, persistent data/cache locations, HTTPS reverse-proxy routing, canonical public origin, and the requirement that the local host remain online.
- [x] 6.2 Add automated tests for owner authorization, fail-closed configuration, token generation/storage, opaque URL generation, path containment, anonymous bearer playback, access event semantics, and revocation.
- [x] 6.3 Add integration checks that public playback responses/manifests contain no source path or filename, `/@fs` is not publicly usable, and raw tokens are absent from application logs.
- [x] 6.4 Verify link behavior through the configured public origin, including local-host offline errors and persistence of shares/revocations across restart.
- [ ] 6.5 Run lint, formatting, typecheck, build, and the relevant CI/test suite; update deployment guidance before enabling public sharing.
