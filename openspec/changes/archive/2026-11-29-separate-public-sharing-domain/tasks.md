## 1. Separate and validate public origins

- [x] 1.1 Add `PUBLIC_SHARE_URL` configuration while preserving `PUBLIC_APP_URL` as the library origin; validate canonical HTTPS origins and distinct registrable domains with a public-suffix-aware parser.
- [x] 1.2 Update share creation to generate new URLs from `PUBLIC_SHARE_URL`, and add configuration/share-creation tests for valid, invalid, same-domain, and distinct-domain values.
- [x] 1.3 Split mutation-origin checks by operation: keep owner mutations on the library origin and permit public playback-start events from both the new share origin and the legacy library origin.

## 2. Build a public-player-only web surface

- [x] 2.1 Add a dedicated Vite entry point for the shared-video page that does not import the library shell or login UI; emit the assets needed to serve that entry point independently.
- [x] 2.2 Add a share-only web handler mode that serves the dedicated player at `/watch`, serves only its referenced assets, proxies only share redemption and public playback routes, and returns not found for root, owner, private, and unknown routes without SPA fallback.
- [x] 2.3 Add a separate share-only production web listener on its own validated host/port, forwarding permitted API requests to the existing private Node API target.
- [x] 2.4 Test that the share listener serves the player and blocks `/`, `/login`, library/share-management routes, owner/auth APIs, private playback, unlisted assets, and unknown paths without proxying blocked API requests.

## 3. Preserve compatibility and configure deployment

- [x] 3.1 Keep existing `/s/<token>` redemption and playback working on the library listener, including playback-start events for old links.
- [x] 3.2 Update `.env.example` and deployment documentation with both origins, the separate listener settings, and Cloudflare Tunnel routes from each hostname to its intended production listener.
- [x] 3.3 Document that the share hostname must use a separately registrable Cloudflare domain, that neither hostname may target Vite or the private API port, and that `/s/<token>` paths must be redacted from retained logs.

## 4. Verify end-to-end behavior

- [x] 4.1 Add integration coverage proving newly created links use the share origin, public playback works on that origin, owner mutations remain library-origin-only, and legacy library-origin shares remain usable.
- [x] 4.2 Run server tests, lint, typecheck, and production build; verify both web listeners and the public-player asset output.
