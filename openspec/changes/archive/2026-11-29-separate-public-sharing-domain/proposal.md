## Why

Share links currently use the same public origin as the private video-library interface. A separately registrable sharing domain gives recipients a distinct, purpose-built URL while ensuring that opening that domain cannot reveal the library or its login screen.

## What Changes

- Configure the library origin and public sharing origin independently; newly created links use the sharing origin.
- Route the distinct sharing domain through Cloudflare Tunnel to a share-only production web listener and player entry point; do not serve the library/login app or its SPA fallback on that host.
- Limit the sharing host to share redemption, the shared-player page, its required static assets, and public playback endpoints; reject owner authentication, library APIs, private playback, and other paths.
- Keep owner mutation origin checks tied to the library origin; permit the sharing origin only for public playback actions that require it.
- Document both hostnames, Cloudflare routing, and the separate-origin setup. Keep existing links on the library origin usable.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `video-sharing`: Generate links from a dedicated sharing origin and isolate that host from owner-facing library and login routes.

## Impact

- **Code and tests:** `server/config.js`, `server/app.js`, `server/web-handler.js`, the Vite public-player entry point, related server/build tests, and deployment documentation/config examples. A public-suffix-aware dependency may be needed to validate registrable-domain separation.
- **Infrastructure:** Cloudflare DNS/TLS and Tunnel configuration for a second hostname on a distinct registrable domain, routed to the production web service—not the Vite development server or private API.
- **Affected teams:** application development and deployment/operations; security review of host and mutation-origin boundaries.
- **Rollback:** Restore link generation to the library origin, but keep the sharing hostname routed to the share flow—or redirect its share paths to the library origin—so already-issued bearer links continue to work.
