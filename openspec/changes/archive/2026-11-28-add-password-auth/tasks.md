## 1. Config & routes

- [x] 1.1 Add `login: '/login'` to `ROUTES` in `src/config/routes.js` (name `ROUTES.login`)
- [x] 1.2 Add `APP_PASSWORD: import.meta.env.VITE_APP_PASSWORD || ''` to `src/config/env.js` `ENV`
- [x] 1.3 Add `VITE_APP_PASSWORD=` (placeholder, no real secret) to `.env.example`

## 2. Auth core (`src/auth/auth.js`, no React)

- [x] 2.1 `SESSION_KEY = 'tiktool.session'`, `SESSION_TTL_MS = 2 * 60 * 60 * 1000`
- [x] 2.2 `login(password)`: fail closed if `!ENV.APP_PASSWORD` or `password !== ENV.APP_PASSWORD`; on match `try/catch localStorage.setItem(KEY, JSON.stringify({ expiresAt: Date.now() + SESSION_TTL_MS }))` → `true`
- [x] 2.3 `isAuthenticated()`: `try/catch`; `getItem`; no key→`false`; guarded `JSON.parse`; `typeof expiresAt==='number'` & finite; `Date.now() < expiresAt`; expired→`removeItem`→`false`; corrupt→`removeItem`→`false`; sync
- [x] 2.4 `logout()`: `try/catch localStorage.removeItem(KEY)`

## 3. Route guard (`src/auth/RequireAuth.jsx`)

- [x] 3.1 `useLocation()`; if `!isAuthenticated()` render `<Navigate to={ROUTES.login} replace state={{ from: location }} />`
- [x] 3.2 Otherwise render `children`
- [x] 3.3 Re-check on every render (navigation); no timers; no `storage` listener (per design D4/D5)

## 4. Login page (`src/pages/Login.jsx`, public)

- [x] 4.1 Single `<input type="password">` (`autoFocus`, `autoComplete="current-password"`, `required`, `aria-label`/`<label>`); submit; `e.preventDefault()`
- [x] 4.2 On `login(password)` success: `navigate(from ?? ROUTES.home, { replace: true })`, `from = location.state?.from`, never restore `/login`, restore `pathname` (+`search`/`hash` optional)
- [x] 4.3 On failure: no session; inline error "Incorrect password"; stay on `/login`; optional "Password not configured"
- [x] 4.4 Simple dark standalone layout (`bg-[#09090b] text-gray-100 font-sans`, indigo accent, rounded card); English strings centralized; renders without `AppShell`/`Header`; `/login` always reachable

## 5. `App` restructure (`src/App.jsx`)

- [x] 5.1 Outer `<Routes>`: `<Route path={ROUTES.login} element={<Login/>}/>` + `<Route path="*" element={<RequireAuth><AppShell/></RequireAuth>}/>`
- [x] 5.2 Extract `AppShell`; move `useVideoList()`, `<Header/>`, `<main>`, inner `<Routes>`, loading/error handling, `ErrorBoundary`, `Suspense` inside `AppShell`
- [x] 5.3 Keep inner routes unchanged: `ROUTES.home`, `${ROUTES.library}/*`, `ROUTES.video`
- [x] 5.4 Ensure `useVideoList`/`/api/videos` only runs when authed; `/login` is outside the guard; `path="*"` last; no redirect loop
- [x] 5.5 `src/main.jsx` unchanged (`BrowserRouter` + `StrictMode`); `<Navigate>` works under `BrowserRouter`

## 6. Logout (`src/components/layout/Header.jsx`)

- [x] 6.1 Add simple `Logout` `<button>` in `Header` `<nav>`; `useNavigate`; on click `logout(); navigate(ROUTES.login, { replace: true })`
- [x] 6.2 `logout()` clears `tiktool.session` safely; safe when already absent; no throw

## 7. Docs

- [x] 7.1 `README.md`: document `VITE_APP_PASSWORD`, restart `vite dev`/rebuild, set at build time, fail-closed when unset, 2-hour `localStorage` session, logout, and honest scope (client-side UI gate; `/api/videos`/`/@fs`/static files not protected; `VITE_*` inlined; app is Vite dev-server; Option C out of scope)

## 8. Verification (matches `specs/authentication/spec.md`; no app code written in explore/plan mode)

- [ ] 8.1 `bun run lint`, `bun run format:check`, `bun run typecheck`, `bun run build`, `bun run ci`
- [ ] 8.2 Unauthenticated: `/`, `/library`, `/library/a/b`, `/video/123`, unknown route, reload → redirect `/login` (`replace`); protected not rendered; no `/api/videos` before auth
- [ ] 8.3 `/login` reachable in any session state; `/login/` ok
- [ ] 8.4 Correct password → session; wrong/empty → error, no session; `VITE_APP_PASSWORD` unset → fail closed
- [ ] 8.5 2h: valid within `[T0, T0+2h)`; `Date.now() >= expiresAt` → expired + removed + `/login`; not sliding; persists across reload
- [ ] 8.6 Corrupt `tiktool.session` (bad JSON / non-numeric `expiresAt`) → unauthenticated + removed + no throw; `localStorage` throws → no crash
- [ ] 8.7 Redirect-back: deep link preserved; no `from` → home; `from=/login` → home; `replace`
- [ ] 8.8 Logout: clears key + `/login` + `replace`; safe when absent; re-auth required after
- [ ] 8.9 `StrictMode` double render safe; `login()` idempotent; no effects added
- [x] 8.10 `openspec validate add-password-auth` passes
