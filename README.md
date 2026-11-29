# TikTool

TikTool serves a local video library through a protected Node service. In
production, Bun serves the built SPA and proxies API/share requests to Node;
Cloudflare Tunnel (or another HTTPS tunnel) only needs to expose the Bun web
port.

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
APP_DATA_DIR=./.local-data
HLS_CACHE_DIR=./.local-cache/hls
FFMPEG_PATH=ffmpeg
```

`LOCAL_VIDEO_ROOT`, `APP_OWNER_PASSWORD`, `PUBLIC_APP_URL`, `APP_DATA_DIR`,
`HLS_CACHE_DIR`, and `FFMPEG_PATH` are required. The service fails closed when
they are missing or invalid. `PUBLIC_APP_URL` must be the canonical HTTPS
origin, with no path. Data and cache directories must be separate from the
video root and from `public/` and `dist/`.

`APP_OWNER_PASSWORD` is read only by Node. Do not rename it to a `VITE_*`
variable: Vite variables are intended for client code and can be included in
the browser bundle. Owner sessions are server-validated, absolute two-hour
sessions in `HttpOnly`, `Secure`, `SameSite=Strict` cookies.

The HLS cache is limited to 5 GiB by default, with at most two packaging jobs
at once. Override these values with `HLS_CACHE_MAX_BYTES` and `HLS_MAX_JOBS`.
The cache can be removed to reclaim space; it will be regenerated as needed.
Share and event records live in `APP_DATA_DIR/shares.sqlite` and persist across
restarts.

## Development

After configuring `.env`, run:

```bash
bun run dev
```

This starts the Node API on `127.0.0.1:3001` and Vite on `127.0.0.1:5173`.
Vite proxies `/api` and `/s` to Node. Keep the development server on a trusted
machine; do not expose it as the public sharing service.

## Production deployment

Build the SPA, then start both the Node API/media service and the Bun web
server:

```bash
bun run build
bun run start
```

Set the production listener values in `.env` (these are already shown in
`.env.example`):

```dotenv
PUBLIC_APP_URL=https://videos.example.com
API_HOST=127.0.0.1
API_PORT=3001
API_TARGET=http://127.0.0.1:3001
WEB_HOST=127.0.0.1
WEB_PORT=8080
```

`bun run start` starts:

- The Node API/media service on `127.0.0.1:3001`.
- The Bun web server on `127.0.0.1:8080`, serving `dist/` with an SPA fallback
  and proxying only `/api` and `/s` to Node.

In the Cloudflare Zero Trust dashboard, configure the tunnel's public hostname
with the same domain as `PUBLIC_APP_URL` and set its **Service** to
`http://127.0.0.1:8080` (or `http://localhost:8080` when appropriate). Cloudflare
terminates public HTTPS; the local tunnel connection can use HTTP. Do not point
the tunnel at Vite on port `5173` or at the private API on port `3001`.

For each deployment, run `bun run build` after updating the app, then restart
`bun run start`. The web server fails to start if `dist/index.html` is missing.
Keep `.local-data`, the video root, and the private HLS cache persistent as
described above. By default, only the tunnel on the same machine can reach the
web listener; if your tunnel runs elsewhere, set `WEB_HOST` to a reachable
interface and firewall that port so it is accessible only to the tunnel.

The Node service does not log request URLs, and the Bun web server does not
write access logs. Share URLs contain bearer secrets, so avoid enabling
Cloudflare or other proxy logs that retain the full `/s/<token>` path; redact
that path if request logging is required. Never publish Vite's development
server or expose `/@fs` as a media route.

## Sharing behavior and limitations

- Each share link is an opaque bearer secret. Anyone who has it can watch until
  the owner revokes it. The raw link is returned only when created; save or copy
  it then.
- Public links use `PUBLIC_APP_URL`; they do not contain filenames or local
  paths. Public pages show only generic “Shared video” text.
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
