import { useVideoList } from '@/hooks/useVideoList';
import { Header } from '@/components/Header'; 
import { VideoCard } from '@/components/VideoCard';

export default function App() {
  const { videos, loading, error } = useVideoList('local');

  return (
    <div className="min-h-screen bg-[#09090b] text-gray-100 font-sans selection:bg-indigo-500/30">
      <Header />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-12">
        <div className="mb-8 sm:mb-12 relative overflow-hidden rounded-2xl sm:rounded-3xl bg-gradient-to-r from-indigo-900/40 to-purple-900/40 border border-white/5 p-6 sm:p-12">
          <div className="absolute top-0 right-0 -mt-16 -mr-16 w-64 h-64 bg-indigo-500/20 rounded-full blur-3xl"></div>
          <h2 className="text-3xl sm:text-5xl font-extrabold text-white tracking-tight relative z-10">
            Tu Biblioteca
          </h2>
          <p className="text-gray-400 mt-2 sm:mt-4 text-sm sm:text-lg max-w-xl relative z-10">
            Encuentra y reproduce todos los videos escaneados desde tu disco local.
          </p>
        </div>

        {loading && (
          <div className="flex flex-col items-center justify-center py-20 sm:py-32">
             <div className="w-12 h-12 sm:w-16 sm:h-16 border-4 border-indigo-500/20 border-t-indigo-500 rounded-full animate-spin"></div>
             <p className="text-indigo-400 mt-6 font-medium animate-pulse sm:text-lg">Escaneando archivos locales...</p>
          </div>
        )}

        {error && (
          <div className="bg-red-500/10 border border-red-500/20 p-6 sm:p-8 rounded-2xl sm:rounded-3xl text-center max-w-2xl mx-auto my-10 sm:my-16">
            <div className="w-12 h-12 sm:w-16 sm:h-16 bg-red-500/20 rounded-full flex items-center justify-center mx-auto mb-4">
              <svg className="w-6 h-6 sm:w-8 sm:h-8 text-red-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"></path></svg>
            </div>
            <h3 className="text-red-400 font-bold text-lg sm:text-xl">{error}</h3>
            <p className="text-red-400/80 mt-2 sm:mt-3 text-sm sm:text-base">Verifica que LOCAL_VIDEOS_PATH exista.</p>
          </div>
        )}

        {!loading && !error && videos.length === 0 && (
          <div className="text-center py-20 sm:py-32 bg-white/5 border border-white/10 rounded-2xl sm:rounded-3xl backdrop-blur-sm">
            <svg className="w-16 h-16 sm:w-20 sm:h-20 text-gray-600 mx-auto mb-4 sm:mb-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M7 4v16M17 4v16M3 8h4m10 0h4M3 12h18M3 16h4m10 0h4M4 20h16a1 1 0 001-1V5a1 1 0 00-1-1H4a1 1 0 00-1 1v14a1 1 0 001 1z"></path></svg>
            <p className="text-xl sm:text-2xl text-gray-300 font-semibold">No se encontraron videos disponibles.</p>
            <p className="text-gray-500 mt-2 sm:mt-3 text-sm sm:text-lg">Agrega archivos en tu carpeta local para que aparezcan aquí.</p>
          </div>
        )}

        {!loading && !error && videos.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6 lg:gap-8">
            {videos.map((video, index) => (
              <VideoCard key={index} video={video} />
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
