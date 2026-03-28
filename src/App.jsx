import { useVideoList } from '@/hooks/useVideoList'
import { Header } from '@/components/layout/Header'
import { Hero } from '@/components/layout/Hero'
import { VideoGrid } from '@/components/video/VideoGrid'
import { LoadingView, ErrorView, EmptyView } from '@/components/feedback/States'

export default function App() {
  const { videos, loading, error } = useVideoList()

  return (
    <div className="min-h-screen bg-[#09090b] text-gray-100 font-sans selection:bg-indigo-500/30">
      <Header />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-12">
        <Hero />

        {loading && <LoadingView />}
        {error && <ErrorView message={error} />}
        {!loading && !error && videos.length === 0 && <EmptyView />}
        {!loading && !error && videos.length > 0 && <VideoGrid videos={videos} />}
      </main>
    </div>
  )
}
