import { Link } from 'react-router'
import { HomeIcon } from '@/components/layout/Icons'
import { BreadcrumbCollapsed } from '@/components/layout/BreadcrumbCollapsed'
import {
  buildCrumbs,
  truncate,
  MAX_VISIBLE_CRUMBS,
} from '@/features/library/navigation/breadcrumbs'
import { ROUTES, libraryPath } from '@/config/routes'

function Separator() {
  return (
    <span className="text-gray-600 select-none" aria-hidden="true">
      /
    </span>
  )
}

function BreadcrumbCrumb({ crumb, isLast }) {
  if (isLast) {
    return (
      <span
        className="text-white font-semibold text-sm truncate max-w-[140px] sm:max-w-[240px]"
        title={crumb.label}
        aria-current="page"
      >
        {truncate(crumb.label)}
      </span>
    )
  }
  return (
    <Link
      to={libraryPath(crumb.path)}
      className="text-gray-400 hover:text-indigo-400 text-sm truncate max-w-[100px] sm:max-w-[200px] transition-colors"
      title={crumb.label}
    >
      {truncate(crumb.label)}
    </Link>
  )
}

export function Breadcrumb({ currentPath }) {
  const crumbs = buildCrumbs(currentPath)
  const isDeep = crumbs.length > MAX_VISIBLE_CRUMBS

  const visibleCrumbs = isDeep ? [crumbs[0], ...crumbs.slice(-2)] : crumbs
  const collapsedCrumbs = isDeep ? crumbs.slice(1, -2) : []

  return (
    <nav aria-label="Navegación de carpetas" className="flex items-center gap-1.5 flex-wrap">
      <Link
        to={ROUTES.home}
        className="text-gray-400 hover:text-white flex items-center gap-1.5 transition-colors group/home"
        title="Inicio"
      >
        <HomeIcon className="w-4 h-4 group-hover/home:text-indigo-400 transition-colors" />
        <span className="text-sm hidden sm:inline">Inicio</span>
      </Link>

      {crumbs.length > 0 && (
        <>
          <Separator />
          <BreadcrumbCrumb
            crumb={visibleCrumbs[0]}
            isLast={visibleCrumbs.length === 1 && !isDeep}
          />

          {isDeep && (
            <>
              <Separator />
              <BreadcrumbCollapsed crumbs={collapsedCrumbs} />
            </>
          )}

          {visibleCrumbs.slice(isDeep ? 1 : 1).map((crumb, i, arr) => (
            <span key={crumb.path} className="flex items-center gap-1.5">
              <Separator />
              <BreadcrumbCrumb crumb={crumb} isLast={i === arr.length - 1} />
            </span>
          ))}
        </>
      )}
    </nav>
  )
}
