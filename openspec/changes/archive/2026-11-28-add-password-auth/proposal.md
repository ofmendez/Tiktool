## Why

The app exposes a personal video library on any route with no access control: anyone who can reach the page (e.g. the publicly allowed host `vid.ofabian.dev`) can browse it. We want a **simple** shared-password gate on the UI, with a short-lived session and an explicit logout, without turning this into a backend/auth system.

## What Changes

- Add a **public `/login` view**: one password field + submit, simple dark UI matching the app, inline "Incorrect password" on failure. (View name `Login`, route `ROUTES.login = '/login'`.)
- Add a **router-level guard** (`RequireAuth`): **any route** except `/login` redirects to `/login` (`replace`) when there is no valid session; unknown routes also redirect when unauthenticated. Unauthenticated users are not served protected UI or triggering protected data fetching.
- Add a **client-side session** in `localStorage` (`tiktool.session = { expiresAt }`): created on correct password, **absolute 2-hour TTL** from login, checked synchronously on render/navigation, expired/corrupt entries cleared, `try/catch`, **no timers**, **no multi-tab sync**.
- Add **redirect-back**: original location passed as `state.from`; after login `navigate(from ?? ROUTES.home, { replace: true })`, never restoring `/login`.
- Add a **simple logout button** in `Header`: clear session + `navigate(ROUTES.login, { replace: true })`.
- Add **password configuration**: `VITE_APP_PASSWORD` env → `ENV.APP_PASSWORD` in `src/config/env.js`; **fail closed** if unset; `VITE_APP_PASSWORD=` added to `.env.example`; documented in README. `.env` already gitignored.
- Add new **`authentication`** capability. **No** new dependencies. **No** application data protection changes (see Impact / honesty note).

### Honesty / scope note (not a behavior change, but must be stated)

This is a **client-side UI gate**, not real security. `VITE_*` values are inlined into the shipped bundle; the password check runs in browser JS; `GET /api/videos`, `/@fs`, static video files and thumbnails are **not** auth-gated; `localStorage` is editable. The app is effectively a Vite dev-server app (`/api/videos` is dev-only `configureServer`; static `vite build` has no `/api/videos` unless `VITE_VIDEO_SOURCE=network`). Real data protection would require a backend (non-`VITE_` secret + `/api/login` + gating `/api/videos`/files + `httpOnly` cookie) — **explicitly out of scope** per the "simple" requirement. This gate satisfies "simple password access + redirect to login + 2h session + logout", not "keep data secret."

## Capabilities

### New Capabilities

- `authentication`: shared-password login view, router-level redirect guard for all routes, 2-hour client-side session in `localStorage`, redirect-back, and logout. See `specs/authentication/spec.md`.

### Modified Capabilities

- None. Existing capabilities (`video-playback`, `playback-controls`, `playback-state`, `custom-controls`, `controls-hit-area`) keep their requirements; protected routes are now rendered **only** after authentication, which is additive and does not change their own behavior once mounted.

## Impact

- **Frontend only.** New `src/auth/auth.js`, `src/auth/RequireAuth.jsx`, `src/pages/Login.jsx`. Edit `src/App.jsx` (outer `<Routes>`, extract `AppShell`, move `useVideoList` + `Header` inside, keep inner `<Routes>`; `/login` + `path="*"` verified against react-router 7.13.2), `src/components/layout/Header.jsx` (logout), `src/config/routes.js`, `src/config/env.js`, `.env.example`, `README.md`. React 19 + React Router 7 (`BrowserRouter`, `Routes`, `Route`, `Navigate`, `useLocation`, `useNavigate`); `@/` alias; Tailwind 4. **No API changes, no backend changes, no new dependencies.**
- **Config:** operators must set `VITE_APP_PASSWORD` in `.env` (dev) and at build time; restart `vite dev` / rebuild after change. Unset → no one can log in (fail closed).
- **Hard lines honored:** no deception about security (UI-only), honest about limits.

## Affected teams

- **Frontend:** sole implementer; no coordination required.
- **Ops/deploy:** must provide `VITE_APP_PASSWORD`; awareness that this does **not** protect `/api/videos`/files.
- **No backend team** involved (change is frontend-only). Security team to be consulted **only if** real data protection is later required (Option C, separate change).

## Rollback plan

Additive; low risk. To roll back: revert `App.jsx`, `Header.jsx`, `routes.js`, `env.js`, `.env.example`, `README.md`; delete `src/auth/`, `src/pages/Login.jsx`. No data migration, no server state, no schema change. Stale client `localStorage['tiktool.session']` keys are inert; optionally `localStorage.removeItem('tiktool.session')`. Revert the `authentication` spec by removing `openspec/specs/authentication/` and the change directory. Redeploy static assets; `VITE_APP_PASSWORD` can be left unset.
