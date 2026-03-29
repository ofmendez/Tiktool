import { Suspense, lazy } from 'react'
import { Routes, Route } from 'react-router'
import { useVideoList } from '@/hooks/useVideoList'
import { Header } from '@/components/layout/Header'
import { LoadingView, ErrorView } from '@/components/feedback/States'
import { ErrorBoundary } from '@/components/feedback/ErrorBoundary'
import { ROUTES } from '@/config/routes'

const Library = lazy(() => import('@/pages/Library').then((m) => ({ default: m.Library })))

export default function App() {
  const { videos, loading, error } = useVideoList()

  return (
    <div className="min-h-screen bg-[#09090b] text-gray-100 font-sans selection:bg-indigo-500/30">
      <Header />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-6">
        <ErrorBoundary>
          {loading && <LoadingView />}
          {error && <ErrorView message={error} />}
          {!loading && !error && (
            <Suspense fallback={<LoadingView />}>
              <Routes>
                <Route path={ROUTES.home} element={<Library videos={videos} />} />
                <Route path={`${ROUTES.library}/*`} element={<Library videos={videos} />} />
              </Routes>
            </Suspense>
          )}
        </ErrorBoundary>
      </main>
    </div>
  )
}
