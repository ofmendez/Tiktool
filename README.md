# TikTool

TikTool serves a local video library through a protected Node service. In
production, one Bun listener serves the owner library and another serves only
the public player; both proxy their permitted API requests to Node.

## Requirements

- Node.js 22.13 or newer (`node:sqlite` is used for persistent share records).
- Bun for the project scripts and production web server.
- FFmpeg with the `libx264` video encoder and AAC audio encoder.
- A local directory containing the videos to serve.

## Configuration

Copy `.env.example` to `.env` and set the server-only values:

```dotenv
LOCAL_VIDEO_ROOT=/absolute/path/to/videos
APP_OWNER_PASSWORD=use-a-long-random-password
PUBLIC_APP_URL=https://videos.example.com
PUBLIC_SHARE_URL=https://watch.example.net
APP_DATA_DIR=./.local-data
HLS_CACHE_DIR=./.local-cache/hls
FFMPEG_PATH=ffmpeg
```

`LOCAL_VIDEO_ROOT`, `APP_OWNER_PASSWORD`, `PUBLIC_APP_URL`, `PUBLIC_SHARE_URL`,
`APP_DATA_DIR`, `HLS_CACHE_DIR`, and `FFMPEG_PATH` are required. The service
fails closed when they are missing or invalid. Both public URLs must be
canonical HTTPS origins, with no path, query, or fragment, and their
registrable domains must differ. Data and cache directories must be separate
from the video root and from `public/` and `dist/`.

`APP_OWNER_PASSWORD` is read only by Node. Do not rename it to a `VITE_*`
variable: Vite variables are intended for client code and can be included in
the browser bundle. Owner sessions are server-validated, absolute two-hour
sessions in `HttpOnly`, `Secure`, `SameSite=Strict` cookies.

The HLS cache is limited to 5 GiB by default, with at most two packaging jobs
at once. Override these values with `HLS_CACHE_MAX_BYTES` and `HLS_MAX_JOBS`.
The cache can be removed to reclaim space; it will be regenerated as needed.
Share and event records live in `APP_DATA_DIR/shares.sqlite` and persist across
restarts.

Link recopy uses the optional server-only `SHARE_TOKEN_ENCRYPTION_KEY`. Generate
a dedicated 32-byte key with
`node -e "console.log(require('node:crypto').randomBytes(32).toString('base64url'))"`
and store it in the deployment secret manager or a private `.env` file. The
service continues digest-based link validation if the key is absent, but share
creation, copying, and replacement fail closed. Back up the key separately from
the database; do not commit it or put it in a `VITE_*` variable.

Device correlation is disabled by default (`DEVICE_ANALYTICS_ENABLED=false`).
Enabling it requires a separate 32-byte `DEVICE_ANALYTICS_HMAC_KEY`; never reuse
the token-encryption key. Set `DEVICE_ANALYTICS_KEY_VERSION` when rotating that
key. Only a keyed hash of a first-party random browser UUID is stored, for at
most 30 days. See `docs/privacy/share-analytics-review.md` for the approval
record and approved public notice.
Operational rollout, key rotation, and privacy rollback steps are in
`docs/operations/share-analytics.md`.

## Development

After configuring `.env`, run:

```bash
bun run dev
```

This starts the Node API on `127.0.0.1:3001` and Vite on `127.0.0.1:5173`.
Vite proxies `/api` and `/s` to Node. Keep the development server on a trusted
machine; do not expose it as the public sharing service.

## Production deployment

Build both web entry points, then start the Node API/media service and both
Bun web listeners:

```bash
bun run build
bun run start
```

Set both public origins and the production listener values in `.env` (these
are shown in `.env.example`):

```dotenv
PUBLIC_APP_URL=https://videos.example.com
PUBLIC_SHARE_URL=https://watch.example.net
API_HOST=127.0.0.1
API_PORT=3001
API_TARGET=http://127.0.0.1:3001
WEB_HOST=127.0.0.1
WEB_PORT=8080
SHARE_WEB_HOST=127.0.0.1
SHARE_WEB_PORT=8081
```

`bun run start` starts:

- The Node API/media service on `127.0.0.1:3001`.
- The Bun web server on `127.0.0.1:8080`, serving `dist/` with an SPA fallback
  and proxying only `/api` and `/s` to Node.
- The share-only Bun web server on `127.0.0.1:8081`, serving the dedicated
  `/watch` player and its built assets. It proxies only share redemption and
  public playback endpoints; owner pages, owner APIs, private playback, and
  unknown paths return not found without an owner-app fallback.

In the Cloudflare Zero Trust dashboard, configure two public hostnames on the
same tunnel, each with its own production web listener:

| Public hostname | Must match | Tunnel **Service** |
| --- | --- | --- |
| `videos.example.com` | `PUBLIC_APP_URL` | `http://127.0.0.1:8080` |
| `watch.example.net` | `PUBLIC_SHARE_URL` | `http://127.0.0.1:8081` |

The sharing hostname must use a separately registrable domain from the
library hostname; a different subdomain of the library domain is not enough.
Use a domain you control in Cloudflare and configure a valid HTTPS public
hostname for it. Cloudflare terminates public HTTPS; the local tunnel
connection can use HTTP. Neither hostname may target Vite on port `5173` or
the private Node API on port `3001`. Keep the API private, and do not route
either public hostname directly to it.

For each deployment, run `bun run build` after updating the app, then restart
`bun run start`. The build emits separate library and public-player HTML entry
points plus a manifest used to restrict share-host assets. The listeners fail
to start if their required build output is missing. Keep `.local-data`, the
video root, and the private HLS cache persistent as described above. By
default, only a tunnel on the same machine can reach the web listeners; if
your tunnel runs elsewhere, set `WEB_HOST` and `SHARE_WEB_HOST` to reachable
interfaces and firewall both ports so they are accessible only to the tunnel.

The Node service does not log request URLs, and the Bun web server does not
write access logs. Share URLs contain bearer secrets, so avoid enabling
Cloudflare or other proxy logs that retain the full `/s/<token>` path; redact
the token-bearing path before retaining logs if request logging is required.
Never publish Vite's development server or expose `/@fs` as a media route.

## Sharing behavior and limitations

- Each share link is an opaque bearer secret. Anyone who has it can watch until
  the owner revokes it. The raw link is returned only when created; save or copy
  it then.
- New public links use `PUBLIC_SHARE_URL`; links issued before this setting was
  added remain redeemable on the library hostname, `PUBLIC_APP_URL`. Neither
  kind of link contains filenames or local paths. Public pages show only
  generic “Shared video” text.
- Link-open events may include automated link-preview crawlers. Playback-start
  events are recorded separately. Events contain timestamps and share IDs, not
  visitor IP addresses or user-agent strings, and do not identify a person.
- FFmpeg transcodes videos to HLS in the private cache. This makes the original
  file less direct to access; it is not DRM and cannot prevent segment
  extraction, copying, or screen recording.
- Revoking a share blocks new link redemptions, manifests, and segments,
  including requests using an existing playback session. Bytes already
  delivered or buffered cannot be recalled.
- Videos remain on `LOCAL_VIDEO_ROOT`. The host and its HTTPS route must stay
  online and reachable during playback. There is no cloud copy or fallback.
