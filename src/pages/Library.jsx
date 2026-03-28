import { useLocation, useNavigate } from 'react-router'
import { Hero } from '@/components/layout/Hero'
import { VideoGrid } from '@/components/video/VideoGrid'
import { FolderCard } from '@/components/layout/FolderCard'
import { EmptyView } from '@/components/feedback/States'
import { getFolderContent } from '@/utils/folderHelper'

export function Library({ videos }) {
  const location = useLocation()
  const navigate = useNavigate()
  
  // Extraemos la ruta desde la URL ("/folder/Vacaciones/Playa" -> "Vacaciones/Playa")
  const decodedPath = decodeURIComponent(location.pathname)
  const currentPath = decodedPath.startsWith('/folder/') 
    ? decodedPath.replace('/folder/', '') 
    : ''

  const { folders, files } = getFolderContent(videos, currentPath)
  const isRoot = currentPath === ''

  return (
    <div className="flex flex-col gap-8">
      {isRoot && <Hero />}
      
      {!isRoot && (
        <div className="flex items-center gap-4 mb-2">
          <button 
            onClick={() => navigate(-1)}
            className="text-gray-400 hover:text-white px-4 py-2 bg-white/5 rounded-lg border border-white/10 transition-colors cursor-pointer text-sm font-medium"
          >
            ← Volver
          </button>
          <h2 className="text-xl sm:text-2xl font-bold text-white flex flex-wrap items-center gap-2">
            <span className="text-gray-500">Carpetas /</span> 
            <span className="text-indigo-400">{currentPath.split('/').pop()}</span>
          </h2>
        </div>
      )}

      {folders.length === 0 && files.length === 0 && <EmptyView />}

      {folders.length > 0 && (
        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4">
          {folders.map(folder => (
            <FolderCard 
              key={folder}
              name={folder} 
              basePath={currentPath}
            />
          ))}
        </div>
      )}

      {files.length > 0 && <VideoGrid videos={files} />}
    </div>
  )
}
