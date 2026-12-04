import { memo } from 'react'
import { FolderCard } from '@/components/layout/FolderCard'

const GRID_CLASSES = {
  large: 'grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3',
  default: 'grid-cols-2 gap-4 md:grid-cols-4 lg:grid-cols-6',
  comfortable: 'grid-cols-2 gap-6 md:grid-cols-3 lg:grid-cols-4',
  compact: 'grid-cols-3 gap-2 md:grid-cols-6 xl:grid-cols-8',
  list: 'grid-cols-1 gap-2',
}

export const FolderGrid = memo(function FolderGrid({
  folders,
  basePath,
  viewMode = 'default',
  navigateTo,
}) {
  if (!folders || folders.length === 0) return null

  return (
    <div className={`grid ${GRID_CLASSES[viewMode] || GRID_CLASSES.default}`}>
      {folders.map((folder) => (
        <FolderCard
          key={folder}
          name={folder}
          basePath={basePath}
          viewMode={viewMode}
          navigateTo={navigateTo}
        />
      ))}
    </div>
  )
})
