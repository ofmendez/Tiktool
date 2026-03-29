import { Link } from 'react-router'
import { FolderIcon } from '@/components/layout/Icons'
import { libraryPath } from '@/config/routes'

export function FolderCard({ name, basePath }) {
  const targetPath = basePath ? `${basePath}/${name}` : name

  return (
    <Link
      to={libraryPath(targetPath)}
      className="group bg-white/5 border border-white/10 rounded-2xl p-5 flex flex-col items-center gap-3 hover:bg-white/10 hover:border-indigo-500/50 hover:-translate-y-1 transition-all duration-300 cursor-pointer shadow-lg text-center"
    >
      <div className="w-14 h-14 bg-indigo-500/20 text-indigo-400 rounded-2xl flex items-center justify-center group-hover:scale-110 transition-transform">
        <FolderIcon className="w-7 h-7" />
      </div>
      <h3 className="text-white font-medium text-sm sm:text-base w-full truncate px-2" title={name}>
        {name}
      </h3>
    </Link>
  )
}
