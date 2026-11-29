## Why

The video library currently plays local files through URLs that expose filesystem paths, and the app has no per-video sharing or revocation. Owners need to share a video with anyone who has its link while keeping the original path private, recording access, and retaining control over future playback.

## What Changes

- Add owner controls to create and copy a per-video link at creation, list shares, and manually revoke them.
- Give each share an unpredictable opaque bearer token; the public link must not contain a filename, internal video ID, or filesystem path. Anyone with an active link can watch without a recipient account or extra password.
- Add a server-side media gateway that authorizes playback from the share record and streams local files without redirecting to or exposing the original file URL. Use segmented streaming and a custom player as best-effort deterrence against casual downloading; do not claim that copying or screen capture can be prevented.
- Record share-link opens and playback starts against the share, without treating segment requests as separate visits. Do not claim to identify anonymous visitors.
- Persist shares and revocations across server restarts. Revocation blocks new playback requests; already delivered or buffered content cannot be recalled.
- Require server-side authorization for owner share-management operations and private library/file endpoints. The existing client-side password gate is not sufficient to protect APIs or `/@fs` file access.
- Serve shares through a production-capable local service over the operator's configured public HTTPS hostname. The host must be online for playback; the Vite development server and `/@fs` filesystem URLs must not be exposed as the sharing mechanism.

## Capabilities

### New Capabilities

- `video-sharing`: Owner-managed bearer links for local videos, anonymous playback through a server-side stream gateway, access-event logging, and manual revocation.

### Modified Capabilities

- None. Existing library playback remains available to the owner; public sharing is an additive capability.

## Impact

- **Frontend:** Add share management controls and a public share/watch route, with public playback separated from owner-only library and management views.
- **Backend/runtime:** Add production-capable server endpoints for owner authentication, share management, token resolution, access events, and local-file streaming. Persist share records and event data; enforce owner authorization on management, inventory, and private-file endpoints.
- **Media:** Package local media as segmented streams for casual-download deterrence. The design may require FFmpeg on the host for formats that cannot be packaged directly; this is not DRM and cannot prevent determined extraction or screen recording.
- **Deployment:** The local host must remain online and reachable through a configured HTTPS public hostname or reverse proxy. Exact hostname/proxy setup is operator-provided; media is not copied to cloud storage.
- **Security boundary:** Public playback is authorized by possession of the share link. The token is a secret; application/proxy logs must not record its raw value. Access events identify the share and event time, not a real-world viewer.
- **Affected teams:** Frontend (share and playback UI), backend/runtime (API, media gateway, persistence), and operations (public HTTPS routing, local service availability, FFmpeg if required).
- **Rollback:** Disable public share routes and management controls, stop the media gateway, and retain or remove persisted share records according to operator choice. No source video files are moved or modified; previously distributed links stop working when the gateway is disabled.
