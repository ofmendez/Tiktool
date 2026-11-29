## Context

TikTool (`@ofmendez/tiktool`, "LocalStream") is a **purely client-side React 19 + React Router 7.13.2 SPA** on **Vite 8**, Tailwind 4, `@/` → `src`. No auth exists today.

Current routing (`src/main.jsx` → `BrowserRouter` → `App`):
- `App` **always** renders `<Header/>` + `<main>`, and **calls `useVideoList()` first** (fetches `GET /api/videos` / network source **before** any access check).
- inner `<Routes>`: `ROUTES.home='/'`→`Library`, `${ROUTES.library}/*`→`Library`, `ROUTES.video='/video/:videoId'`→`VideoPlayerPage`; **no `/login`, no catch-all, no guard**. `<Routes>` only rendered once `!loading && !error`.
- `Routes`, `Route`, `Navigate`, `useLocation`, `useNavigate`, `Link` imported from `react-router`. `<Routes>` inner pattern (not `<Outlet/>`).

Only server is a **dev-only** Vite plugin `localDirectoryScannerPlugin` exposing `GET /api/videos` (`configureServer`); production `vite build`/`preview` produce a **static** bundle with no `/api/videos` unless `VITE_VIDEO_SOURCE=network`. Env: `src/config/env.js` centralizes `import.meta.env.VITE_*`; `.env` gitignored; `.env.example` tracked. `server.allowedHosts` includes `vid.ofabian.dev`. `StrictMode` is on. Lint/format `oxlint`/`oxfmt`, `typecheck` `tsc --noEmit`, build `vite build`. UI strings are **mixed Spanish/English**, `lang="es"`.

**Requirements being designed for** (see `specs/authentication/spec.md`): simple shared password; any route redirects to `/login` when unauthenticated; **`/login`** view; **2-hour** session; **logout**. Simple on UI + code. Plus honesty about what "simple" does/doesn't protect. **Decisions made in design exploration** (Q1–Q7).

## Goals / Non-Goals

**Goals**
- Single shared password; minimal, readable code; no new dependencies.
- `/login` reachable always; every other route guarded; redirect `replace`; redirect-back; no protected flash; no protected data fetch pre-auth.
- 2h absolute session in `localStorage`; robust to corruption/expiry; works with reload + `StrictMode`.
- Logout button in `Header`.
- Password via `VITE_APP_PASSWORD`; fail closed; documented; repo env patterns.
- State limitations honestly.

**Non-Goals (explicitly out of scope)**
- **Real security / data protection.** Client-side UI gate only. No backend auth, no gating `/api/videos`, `/@fs`, or static files, no `httpOnly` cookie, no server-side password, no token. (Option C would be a separate change.)
- No user accounts, roles, per-user permissions, password reset, signup, remember-me, 2FA, rate-limiting, lockout, constant-time compare.
- **No 2h sliding window**; no timers; no idle auto-redirect; no multi-tab sync; no `sessionStorage`; no SSR.
- No localization framework; no change to existing capabilities; no change to `/api/videos`; no production-static-build work.

## Decisions

### D1. Client-side routing guard (not backend); `/login` public, everything else guarded — verified structure

Pure SPA ⇒ guard is a React component. **Verified empirically** against installed `react-router@7.13.2` (scratch `renderToString` + `StaticRouter`, in `/tmp`, repo untouched):

```jsx
<Routes>
  <Route path={ROUTES.login} element={<Login />} />
  <Route path="*" element={<RequireAuth><AppShell /></RequireAuth>} />
</Routes>
```
AppShell renders the existing inner `<Routes>`. Verified results: `path="*"` matches everything not `/login`; `/login/` still matches `/login`; nested inner `<Routes>` re-match remaining path (`/library/a/b`, `/video/9`); unauthed `/nope`→`/login`; unknown route when authed renders empty.

`RequireAuth`:
```js
const location = useLocation()
if (!isAuthenticated()) {
  return <Navigate to={ROUTES.login} replace state={{ from: location }} />
}
return children
```
- **`path="*"` last; `/login` first**; `/login` outside guard (no loop). 
- **`replace`** so protected URLs/`/login` don't stack in history. 
- **No protected flash:** localStorage read is synchronous; `<Navigate>` renders nothing protected. **`<Navigate>` on initial render** is fine under `BrowserRouter`. (The `<StaticRouter>` "must not be used on initial render" warning in my test is SSR-only.)
- The `<Navigate>`-on-first-render warning pattern… fine. **`StrictMode`** double-render harmless.

*Alternatives:* top-level `<Routes>`+`<Outlet/>` layout (cleaner but restructures app); App-level `if` + no outer `<Routes>` + string-compare `/login` (simplest but loses RR matching incl. trailing slash); `createBrowserRouter` (overkill). Chosen: verified outer `<Routes>` + `path="*"`. 

### D2. `App` restructure; `useVideoList` moves inside `AppShell`

Extract `function AppShell()`. Move `<Header/>`, `<main>`, inner `<Routes>`, and `useVideoList()` **inside** `AppShell`, which is only rendered when authed. **Effect:** `/api/videos` (or network source) is **not** fetched pre-auth. (Not security—endpoint still open—but avoids needless work.) Note existing `VideoPlayerPage` also calls `useVideoList()` itself; unchanged. `ROUTES` add `login: '/login'`. 

### D3. Session storage: `localStorage`, single key, minimal payload, absolute 2h

```
KEY = 'tiktool.session'      value = { "expiresAt": <ms epoch> }   (no user; single shared password; no token)
SESSION_TTL_MS = 2 * 60 * 60 * 1000   // 2 hours, ABSOLUTE cap from login
```
- `login(password)`: if `!ENV.APP_PASSWORD` → `false` (**fail closed**); if `password !== ENV.APP_PASSWORD` → `false`; else `localStorage.setItem(KEY, JSON.stringify({ expiresAt: Date.now() + SESSION_TTL_MS }))` in `try/catch` → `true`.
- `isAuthenticated()`: `try/catch`; `getItem`; no key→false; `JSON.parse` guarded; `typeof expiresAt==='number'` & finite; **`Date.now() < expiresAt`**; on expired→`removeItem`; corrupt→`removeItem`. Sync read in render. 
- **Absolute 2h, not sliding** (Q2). Boundary `Date.now() >= expiresAt` → expired. 
- **`localStorage`, not `sessionStorage`** (sessionStorage dies with tab = shorter than 2h; no cross-tab). **localStorage is already shared across tabs**, but we don't sync them (Q4). 
- Pure module `src/auth/auth.js`; no React.

### D4. Check on render/navigation only — no timers (Q3)

No `setTimeout`/`setInterval`. Requirement = redirect **on route access**; any navigation re-render re-checks `Date.now()`. Idle page not auto-bounced at exactly T+2h; it self-corrects on next render/nav/reload. (Flagged optional hardening, not implemented.) 

### D5. `useSyncExternalStore`? — NOT for core (considered)

Reading external `localStorage` in render is safe for this app (sync, boolean result; re-render on nav; we `navigate` after `login`/`logout`). React-idiomatic `useSyncExternalStore(subscribe, isAuthenticated)` would also enable **multi-tab `storage` sync** (`Q4` chose no) and idle-expiry notify. Considered; **not used** to keep code simplest. 

### D6. Redirect-back `from` (Q5)

`state={{ from: location }}`; `Login` reads `location.state?.from`; after success `navigate(from ?? ROUTES.home, { replace: true })`. `from` is full `Location`; restore `pathname` (+`search`/`hash` if desired); **never** restore `from.pathname === ROUTES.login`; fallback `ROUTES.home`. `state.from` in `history.state`, not in `tiktool.session`. Works across reload of `/login`. 

### D7. Logout (Q: simple button)

`Header` `<nav>` gains `<button>Logout</button>` (`useNavigate`): `logout(); navigate(ROUTES.login, { replace: true })`. `logout()` `try/catch removeItem`. `replace`. Header only rendered inside `AppShell` (authed). (English label; centralize strings.) Also works for expired (clearing already-cleared key harmless).

### D8. Password config (Q1: Option B + fail closed)

`src/config/env.js` add `APP_PASSWORD: import.meta.env.VITE_APP_PASSWORD || ''`. Check `password === ENV.APP_PASSWORD`. **If `VITE_APP_PASSWORD` unset/empty → no login possible** (no default password; no empty-password login since `!ENV.APP_PASSWORD → false` and `password` required). `.env.example` `VITE_APP_PASSWORD=`. README documents. `.env` already gitignored. 
- **Vite inlines `VITE_*`** into client bundle → not a real secret; **UI-only** (honesty note in proposal + spec). 
- **Restart `vite dev` / rebuild** to pick up change; set at **build time** for `vite build`. 

### D9. Login UI (Q6; simple; English; reuse styling)

`src/pages/Login.jsx`, public, renders its own full-screen dark container (no `AppShell`/`Header`): centered card; app name; one `<input type="password">` (`autoFocus`, `autoComplete="current-password"`, `required`, `aria-label`/`<label>`); submit; `e.preventDefault()`; error `Incorrect password`; optional `Password not configured`. Reuse `bg-[#09090b] text-gray-100 font-sans`, indigo accents, rounded card. **English strings centralized** (no i18n lib). `/login` route name fixed. *(Q6 wasn't explicitly answered; default = English per recommendation; app is mixed + `lang="es"`.)* 

### D10. Minimal file plan

```
NEW src/auth/auth.js          pure: SESSION_KEY, SESSION_TTL_MS, login, logout, isAuthenticated, password check
NEW src/auth/RequireAuth.jsx  guard (useLocation + <Navigate>)
NEW src/pages/Login.jsx       login view
EDIT src/App.jsx              outer <Routes> /login + * guard; extract AppShell; move useVideoList + Header inside; keep inner <Routes>
EDIT src/components/layout/Header.jsx  Logout button
EDIT src/config/routes.js     ROUTES.login='/login'
EDIT src/config/env.js        APP_PASSWORD
EDIT .env.example             VITE_APP_PASSWORD=
EDIT README.md                document password + 2h session + logout
```
No new dependencies. No backend. `src/main.jsx` unchanged (already `BrowserRouter`+`StrictMode`).

## Risks / Trade-offs

- **[Client-side gate ≠ security]** password in `VITE_*` bundle; `/api/videos`, `/@fs`, static files, thumbnails ungated; `localStorage` editable; system clock trusted; no SSR. → Mitigation: state honestly (proposal/spec); recommend Option C backend if real protection needed; nothing claims otherwise.
- **[App is a Vite dev-server app]** `/api/videos` dev-only; static `vite build` lacks it; production `VITE_*` must be set at build; `VITE_APP_PASSWORD` readable in built JS. → Mitigation: document; scope; not fixing prod-static here.
- **[Fail closed vs convenience]** unset `VITE_APP_PASSWORD` → no login. → Mitigation: `.env.example`, docs, clear message. (Could fall back to a default, but that's fail-open; not chosen.)
- **[`localStorage` unavailable]** privacy mode / disabled / quota → `try/catch`; unauthenticated; login can't persist. → Mitigation: graceful; note. 
- **[Expiry while idle]** no timer → idle page not auto-bounced at T+2h; corrected on next render/nav. → Mitigation: requirement is route-access; optional scheduled re-check noted. 
- **[Multi-tab]** other tab not instantly synced. → Mitigation: corrects on render/nav; `localStorage` shared; optional `storage` noted. 
- **[Cross-request state]** `state.from` in history state; lost if `/login` opened directly. → Mitigation: fallback home; no `/login` restore. 
- **[StrictMode]** double render/effects; `login()` idempotent; no effects added. → safe. 
- **[Corrupt storage]** invalid JSON/type → clear + unauthenticated. → safe. 
- **[Language]** app mixed + `lang="es"`. → English strings centralized; note `lang`. 
- **[No catch-all]** unknown routes when authed render empty. → optional inner `path="*"`→home noted; not required. 

## Migration Plan

1. Ship artifacts; no data migration, no backend, no dependency changes.
2. Set `VITE_APP_PASSWORD` in `.env` (dev) and at build/deploy; restart `vite dev` / rebuild.
3. Code lands additively; existing routes unchanged; inner `<Routes>` preserved; `useVideoList` moved inside `AppShell`.
4. Clients: existing `localStorage` unaffected; new key `tiktool.session` created on login. Stale key harmless.
5. Verify with `bun run lint`, `format:check`, `typecheck`, `build`, `ci`; manual checks per spec scenarios (see tasks).

**Rollback:** see proposal. Revert edits; delete `src/auth/`, `src/pages/Login.jsx`; remove `VITE_APP_PASSWORD` line; `localStorage.removeItem('tiktool.session')`; revert `openspec/specs/authentication/` + change dir. No persisted server state.

## Open Questions

- **Q6 (language):** not explicitly answered; default **English** + note app mixed + `lang="es"`. Easy to switch.
- **Q7 (`/login` name):** original requirement says "login" view; `/login` + `ROUTES.login`. 
- **Optional hardening (not chosen, easy later):** scheduled re-check at `expiresAt`; `useSyncExternalStore` + multi-tab `storage`; inner `path="*"`→home; restore `search`/`hash`; authed-user-at-`/login`→home; optional 2h-expiry notice.
- **Option C (real security):** separate change if ever needed (backend, gate data, `httpOnly` cookie, non-`VITE_` secret). 
- **Unset-password policy:** confirm fail-closed acceptable (no default). 
- **`RequireAuth` reading render-time storage** vs `useSyncExternalStore`: acceptable; upgrade noted.
