## ADDED Requirements

### Requirement: Shared-password login view
The system SHALL provide a public `/login` view (route name `login`, `ROUTES.login = '/login'`; component `Login` at `src/pages/Login.jsx`) that is reachable whether or not the user is authenticated. The view SHALL present a single password input and a submit control, use simple styling consistent with the app (Tailwind, dark theme), and SHALL NOT require any field other than the password.

#### Scenario: Correct password creates a session
- **GIVEN** `VITE_APP_PASSWORD` is configured and no valid session exists
- **WHEN** the user submits the matching password
- **THEN** a session is created (see Requirement: Two-hour session)
- **AND** the user is navigated to their original destination or home (see Requirement: Redirect back after login)

#### Scenario: Incorrect password does not create a session
- **GIVEN** `VITE_APP_PASSWORD` is configured
- **WHEN** the user submits a non-matching password
- **THEN** no session is created
- **AND** an inline error indication (e.g. "Incorrect password") is shown
- **AND** the user remains on `/login`

#### Scenario: Password not configured fails closed
- **GIVEN** `VITE_APP_PASSWORD` is unset or empty
- **WHEN** the user attempts to log in with any password (including empty)
- **THEN** no session is created
- **AND** the user cannot authenticate until a password is configured

#### Scenario: `/login` is always reachable
- **GIVEN** any session state
- **WHEN** the user navigates to `/login`
- **THEN** the login view is rendered and is not itself redirected to `/login`

### Requirement: Any route requires authentication
The system SHALL guard every route except `/login`. When there is no valid (unexpired, well-formed) session, ANY route—including unknown routes and nested `/library/*` and `/video/:videoId` routes—SHALL redirect to `/login`. The system SHALL NOT render protected content and SHALL NOT trigger protected data fetching (e.g. `useVideoList` → `/api/videos`) for an unauthenticated user.

#### Scenario: Unauthenticated access to any route redirects to login
- **GIVEN** no valid session
- **WHEN** the user navigates to any route other than `/login` (e.g. `/`, `/library`, `/library/a/b`, `/video/123`, or an unknown path)
- **THEN** the user is redirected to `/login`
- **AND** the redirect uses history `replace` (protected URL not added to history)

#### Scenario: No protected render or data fetch before authentication
- **GIVEN** no valid session
- **WHEN** any protected route is requested
- **THEN** protected components are not mounted
- **AND** `useVideoList` does not run / no `/api/videos` request is issued by protected screens

#### Scenario: Authenticated access renders protected routes
- **GIVEN** a valid unexpired session
- **WHEN** the user navigates to a protected route
- **THEN** the corresponding protected view is rendered with existing behavior (`Library`, `VideoPlayerPage`, `Header`, inner `<Routes>` preserved)

### Requirement: Two-hour session
The system SHALL persist a session in `localStorage` under key `tiktool.session` as `{ expiresAt }`, where `expiresAt = loginTime + SESSION_TTL_MS` and `SESSION_TTL_MS = 2 * 60 * 60 * 1000` (2 hours). The session SHALL be an **absolute** cap from login (not sliding; not renewed on activity). Authentication SHALL require a present, well-formed entry with a numeric `expiresAt` and `Date.now() < expiresAt`. The system SHALL check authentication synchronously on render/navigation. Expired or corrupt entries SHALL be treated as unauthenticated and removed. All `localStorage` access SHALL be guarded so storage failures do not crash the app.

#### Scenario: Session valid within two hours
- **GIVEN** a session created at login time T0
- **WHEN** `Date.now()` is in `[T0, T0 + 2h)`
- **THEN** the user is authenticated, including across page reloads

#### Scenario: Session expires at two hours
- **GIVEN** a session created at login time T0
- **WHEN** `Date.now() >= T0 + 2h`
- **THEN** the session is invalid
- **AND** the user is redirected to `/login` on the current/next route check
- **AND** the `tiktool.session` entry is removed

#### Scenario: Activity does not extend the session
- **GIVEN** an absolute 2-hour session
- **WHEN** the user navigates or stays active before T0 + 2h
- **THEN** `expiresAt` is not rewritten and expiry remains T0 + 2h

#### Scenario: Corrupt or malformed session is ignored
- **GIVEN** `tiktool.session` contains invalid JSON, a non-numeric `expiresAt`, or unexpected shape
- **WHEN** authentication is checked
- **THEN** the user is unauthenticated
- **AND** the corrupt entry is removed
- **AND** no error is thrown

#### Scenario: Storage unavailable does not crash
- **GIVEN** `localStorage` throws on read/write/remove (e.g. privacy mode)
- **WHEN** authentication is checked or a session is written/cleared
- **THEN** no exception propagates
- **AND** the user is treated as unauthenticated (and cannot persist a session) gracefully

### Requirement: Redirect back after login
After a successful login, the system SHALL return the user to the originally requested location. The guard SHALL pass the current `location` as `state.from` when redirecting to `/login`, and `Login` SHALL `navigate(from ?? ROUTES.home, { replace: true })`. It SHALL NOT restore `from.pathname === ROUTES.login`, SHALL default to `ROUTES.home` when `from` is absent, and SHALL use `replace`. (Restoring `search`/`hash` is acceptable.)

#### Scenario: Deep link preserved across login
- **GIVEN** an unauthenticated user requests `/library/a/b` (or `/video/123`)
- **WHEN** they are sent to `/login` and then submit the correct password
- **THEN** they are returned to `/library/a/b` (or `/video/123`) with `replace`

#### Scenario: No origin falls back to home
- **GIVEN** a user opens `/login` directly with no `state.from`
- **WHEN** they submit the correct password
- **THEN** they are navigated to `ROUTES.home` (`/`) with `replace`

#### Scenario: Login itself is never restored
- **GIVEN** a `from` whose pathname is `/login`
- **WHEN** login succeeds
- **THEN** the user is sent to `ROUTES.home`, not back to `/login`

### Requirement: Logout button
The system SHALL provide a simple logout button in `Header`. Activating it SHALL clear the session (remove `tiktool.session`) and navigate to `/login` with `replace`. After logout, protected routes are no longer accessible without re-authentication.

#### Scenario: Logout clears session and returns to login
- **GIVEN** an authenticated user on a protected page
- **WHEN** the user clicks the logout button
- **THEN** `tiktool.session` is removed
- **AND** the user is navigated to `/login` with `replace`
- **AND** subsequent navigation to any protected route requires re-authentication

#### Scenario: Logout is safe when session already absent
- **GIVEN** no session or already-cleared storage
- **WHEN** logout is invoked
- **THEN** no error is thrown and the user ends on `/login`

### Requirement: Password configuration and honest scope
The shared password SHALL be read from `VITE_APP_PASSWORD`, exposed as `ENV.APP_PASSWORD` in `src/config/env.js`, following existing env conventions. `VITE_APP_PASSWORD=` SHALL be added to `.env.example`; the real value SHALL live in gitignored `.env`; operators SHALL restart `vite dev` / rebuild after changes; it SHALL be set at build time for `vite build`. If unset/empty, login SHALL fail closed. **No** new dependencies and **no** backend changes are introduced.

This is a **client-side UI gate, not real security**: `VITE_*` values are inlined into the shipped bundle; the check runs in browser JavaScript; `GET /api/videos`, `/@fs`, static video files, and thumbnails are **not** auth-gated; `localStorage` is user-editable; the system clock is trusted. The app is effectively a Vite dev-server app (`/api/videos` is dev-only `configureServer`; static `vite build` has no `/api/videos` unless `VITE_VIDEO_SOURCE=network`). This requirement SHALL NOT be represented as protecting data; real data protection is out of scope.

#### Scenario: Password read from environment
- **GIVEN** `VITE_APP_PASSWORD` is set in `.env` (dev) or at build time (`vite build`)
- **WHEN** the app reads `ENV.APP_PASSWORD`
- **THEN** the configured password is used for the check

#### Scenario: No deception about scope
- **GIVEN** this change is documented
- **WHEN** a reader evaluates security
- **THEN** docs state it is a client-side UI gate and does not protect `/api/videos`, `/@fs`, static files, or other endpoints
