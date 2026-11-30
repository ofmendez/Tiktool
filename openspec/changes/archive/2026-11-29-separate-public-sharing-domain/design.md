## Context

`PUBLIC_APP_URL` currently serves two roles: it is the canonical origin used to generate share links and the origin trusted for owner mutations. The production Bun web server has one listener, proxies all `/api/*` and `/s/*` paths to Node, and uses a general SPA fallback for other HTML requests. Pointing a second hostname at that listener would therefore also serve the owner application and login routes.

Share redemption and playback already use same-origin relative URLs and a host-only `__Host-` playback cookie. The Node service and local video files remain behind the production web service and do not need to move.

## Goals / Non-Goals

**Goals:**

- Give new links a canonical HTTPS origin on a registrable domain distinct from the library domain.
- Make the sharing hostname serve a dedicated player experience only, without the library or login UI, owner APIs, or SPA fallback to the owner app.
- Preserve existing links on the library hostname and keep owner mutation protections scoped to that hostname.
- Keep public playback on the local media host through the existing API and segmented-stream gateway.

**Non-Goals:**

- Moving, copying, or cloud-hosting video files.
- Changing share-token, revocation, or playback-session semantics.
- Making the sharing domain an owner-accessible alias for the library.
- Hiding the public player’s static assets or treating the share link as DRM.

## Decisions

### Keep separate canonical origins

Keep `PUBLIC_APP_URL` as the library origin and add `PUBLIC_SHARE_URL` as the origin used for newly generated links. Both must be canonical HTTPS origins. Validate that their registrable domains differ using a public-suffix-aware parser (rather than hostname suffix/string comparisons); fail closed if either URL is invalid or both resolve to the same registrable domain. Do not derive a link origin from `Host`, `Origin`, or `window.location`.

This avoids changing the existing owner-origin contract and avoids trusting request headers to construct bearer links. The actual hostname values remain deployment configuration, not committed secrets or source constants.

### Use a dedicated share listener and player entry point

Keep the existing library listener for the owner application and add a separate share-only listener, with a distinct local port. In Cloudflare Tunnel, route the library hostname to the existing listener and the new registrable-domain hostname to the share-only listener. Both listeners may proxy permitted paths to the same private Node API target; neither Cloudflare route may target the API port or Vite development server.

Build a dedicated public-player entry point that mounts the shared-video page without importing the library shell or login route. The share listener serves that entry point only for `/watch`, proxies exact share-redemption and public-playback routes, and serves only assets referenced by the public-player build. It must not use the owner app’s general SPA fallback or proxy every `/api/*` path. Root, login, library, share-management, owner API, private-playback, and unknown routes return not found on the share listener.

This is stricter than routing both hostnames to one unrestricted listener: the listener boundary and separate entry point prevent the second host from accidentally rendering owner UI even when a URL is entered directly or the SPA fallback would otherwise match.

### Separate mutation-origin policy by operation

Keep owner login, logout, share management, and private-playback mutations restricted to the library origin. Allow the configured sharing origin for the public playback-start event. Also allow the library origin for that public event so previously issued links continue to record playback starts. Do not introduce wildcard origins or allow the sharing origin to perform owner mutations.

### Preserve existing links and media behavior

Continue accepting `/s/<token>` on the library listener for shares already created with the old base URL. New link creation uses `PUBLIC_SHARE_URL`; token storage, link redemption, revocation, HLS authorization, and local-file resolution remain unchanged. Host-only playback cookies naturally scope each playback session to the hostname where its link was opened.

### Deployment and rollback

Document a second Cloudflare public-hostname route to the share-only listener, with HTTPS at Cloudflare and a private local service target. Operators configure both origins and listener ports, then build and restart the production services. Smoke-test both hostnames, including direct requests to `/login`, `/library`, `/api/auth/login`, `/api/videos`, and private playback paths on the share hostname.

To roll back, restore generation on the library origin but retain the share hostname route (or a path-preserving redirect for `/s/*`) until links created on the separate domain have been revoked or migrated. Removing the hostname immediately would break bearer links already sent to recipients.

## Risks / Trade-offs

- **[Tunnel or port misconfiguration makes one hostname unavailable]** → Document the two hostname-to-listener mappings and verify both through Cloudflare after deployment.
- **[A generic SPA fallback or broad API proxy leaks owner routes onto the share host]** → Use a dedicated listener/entry point, exact public-route allowlists, and tests that exercise forbidden paths and unknown paths.
- **[Incorrect domain-separation validation accepts a subdomain instead of a distinct registrable domain]** → Use a maintained public-suffix-aware parser and fail startup when the registrable domains match.
- **[Cloudflare logs retain bearer tokens in `/s/<token>` paths]** → Keep the existing guidance to redact share paths and avoid full-path request logging.
- **[Removing the share hostname breaks already-issued links]** → Keep the route or a path-preserving redirect during rollback.

## Open Questions

- The actual library and sharing hostnames are deployment-specific and must be supplied when configuring Cloudflare and the production environment; they are intentionally not chosen in this change.
