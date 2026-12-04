import { Link } from 'react-router'
import { FolderIcon } from '@/components/layout/Icons'
import { truncate } from '@/features/library/navigation/breadcrumbs'
import { libraryPath } from '@/config/routes'

export function BreadcrumbCollapsed({ crumbs }) {
  return (
    <span className="relative group/collapsed">
      <button className="text-gray-500 hover:text-white text-sm px-1.5 py-0.5 rounded transition-colors">
        …
      </button>
      <div className="absolute top-full left-0 mt-1 z-50 hidden group-hover/collapsed:flex flex-col gap-1 bg-[#1a1a2e] border border-white/10 rounded-xl shadow-2xl p-2 min-w-max">
        {crumbs.map((crumb) => (
          <Link
            key={crumb.path}
            to={libraryPath(crumb.path)}
            className="flex items-center gap-2 text-gray-400 hover:text-white hover:bg-white/5 px-3 py-1.5 rounded-lg text-sm transition-colors"
            title={crumb.label}
          >
            <FolderIcon className="w-3.5 h-3.5 shrink-0 text-indigo-400" />
            {truncate(crumb.label)}
          </Link>
        ))}
      </div>
    </span>
  )
}
