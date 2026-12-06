import { Suspense, lazy, useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import { matchPath, Route, Routes, useLocation } from 'react-router'
import { RequireAuth } from '@/auth/RequireAuth'
import { useVideoList } from '@/features/library/hooks/useVideoList'
import { Header } from '@/components/layout/Header'
import { LoadingView, ErrorView } from '@/components/feedback/States'
import { ErrorBoundary } from '@/components/feedback/ErrorBoundary'
import { ROUTES } from '@/config/routes'
import { Login } from '@/pages/Login'
import { LibraryNavigationProvider } from '@/features/library/navigation/LibraryNavigationContext'
import { createLibraryIndex } from '@/features/library/model/libraryIndex'
import { getLibraryFolderPath } from '@/features/library/navigation/libraryPath'
import { pauseActiveHoverCard } from '@/components/video/hoverPreviewManager'

const Library = lazy(() => import('@/pages/Library').then((m) => ({ default: m.Library })))
const VideoPlayerPage = lazy(() =>
  import('@/pages/VideoPlayerPage').then((m) => ({ default: m.VideoPlayerPage })),
)
const ShareManagerPage = lazy(() =>
  import('@/pages/ShareManagerPage').then((m) => ({ default: m.ShareManagerPage })),
)
const PublicWatchPage = lazy(() =>
  import('@/pages/PublicWatchPage').then((m) => ({ default: m.PublicWatchPage })),
)
const PrivacyPolicyPage = lazy(() =>
  import('@/pages/PrivacyPolicyPage').then((m) => ({ default: m.PrivacyPolicyPage })),
)

export default function App() {
  return (
    <Routes>
      <Route path={ROUTES.login} element={<Login />} />
      <Route
        path={ROUTES.privacy}
        element={
          <Suspense fallback={<LoadingView />}>
            <PrivacyPolicyPage />
          </Suspense>
        }
      />
      <Route
        path={ROUTES.watch}
        element={
          <Suspense fallback={<LoadingView />}>
            <PublicWatchPage />
          </Suspense>
        }
      />
      <Route
        path="*"
        element={
          <RequireAuth>
            <AppShell />
          </RequireAuth>
        }
      />
    </Routes>
  )
}

function AppShell() {
  const { videos, loading, error } = useVideoList()
  const location = useLocation()
  const lastLibraryLocation = useRef(null)
  const currentFolderPath = getLibraryFolderPath(location.pathname, ROUTES.library)
  const isLibraryRoute = currentFolderPath !== null
  const isVideoRoute = Boolean(matchPath(ROUTES.video, location.pathname))
  const libraryLocation = isLibraryRoute
    ? location
    : isVideoRoute
      ? lastLibraryLocation.current
      : null
  const libraryFolderPath = libraryLocation
    ? getLibraryFolderPath(libraryLocation.pathname, ROUTES.library)
    : ''
  const libraryIndex = useMemo(() => createLibraryIndex(videos), [videos])

  useLayoutEffect(() => {
    if (isLibraryRoute) lastLibraryLocation.current = location
  }, [isLibraryRoute, location])

  useEffect(() => {
    const previousScrollRestoration = window.history.scrollRestoration
    window.history.scrollRestoration = 'manual'

    return () => {
      window.history.scrollRestoration = previousScrollRestoration
    }
  }, [])

  useEffect(() => {
    if (isVideoRoute) pauseActiveHoverCard()
  }, [isVideoRoute])

  return (
    <div className="min-h-screen bg-[#09090b] text-gray-100 font-sans selection:bg-indigo-500/30">
      <Header />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-6">
        <ErrorBoundary>
          {loading && <LoadingView />}
          {error && <ErrorView message={error} />}
          {!loading && !error && (
            <LibraryNavigationProvider>
              {libraryLocation && (
                <Suspense fallback={<LoadingView />}>
                  <div
                    hidden={!isLibraryRoute}
                    inert={!isLibraryRoute}
                    aria-hidden={!isLibraryRoute}
                  >
                    <Library
                      libraryIndex={libraryIndex}
                      folderPath={libraryFolderPath}
                      libraryLocation={libraryLocation}
                      active={isLibraryRoute}
                    />
                  </div>
                </Suspense>
              )}
              <Suspense fallback={<LoadingView />}>
                <Routes>
                  <Route
                    path={ROUTES.video}
                    element={<VideoPlayerPage libraryIndex={libraryIndex} />}
                  />
                  <Route path={ROUTES.shares} element={<ShareManagerPage videos={videos} />} />
                  <Route path={ROUTES.shareVideo} element={<ShareManagerPage />} />
                </Routes>
              </Suspense>
            </LibraryNavigationProvider>
          )}
        </ErrorBoundary>
      </main>
    </div>
  )
}
