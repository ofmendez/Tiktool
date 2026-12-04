import { getVideoModifiedTime } from './libraryIndex.js'

const nameCollator = new Intl.Collator('es', { numeric: true, sensitivity: 'base' })

function getVideoType(video) {
  const extension = video?.name?.match(/\.([^.]+)$/)?.[1]
  if (extension) return extension.toLocaleLowerCase()

  const format = video?.metadata?.format
  return typeof format === 'string' && format !== 'unknown'
    ? format.toLocaleLowerCase()
    : video?.sourceType || ''
}

function getFolderStats(folders, videos, currentPath) {
  const stats = new Map(folders.map((folder) => [folder, { size: 0, mtime: 0 }]))
  const prefix = currentPath ? `${currentPath}/` : ''

  for (const video of videos) {
    const relativePath = video.relativePath
    if (!relativePath || !relativePath.startsWith(prefix)) continue

    const childPath = relativePath.slice(prefix.length)
    const folder = childPath.split('/')[0]
    const folderStats = stats.get(folder)
    if (!folderStats || !childPath.includes('/')) continue

    folderStats.size += Number(video.metadata?.size) || 0
    folderStats.mtime = Math.max(folderStats.mtime, getVideoModifiedTime(video))
  }

  return stats
}

function compareByName(a, b) {
  return nameCollator.compare(a, b)
}

function sortByCriterion(items, criterion, direction, getValue, getName) {
  const multiplier = direction === 'desc' ? -1 : 1

  return items
    .map((item) => ({ item, value: getValue(item), name: getName(item) }))
    .sort((a, b) => {
      const primary =
        typeof a.value === 'number' && typeof b.value === 'number'
          ? a.value - b.value
          : compareByName(String(a.value ?? ''), String(b.value ?? ''))

      return multiplier * (primary || compareByName(a.name, b.name))
    })
    .map(({ item }) => item)
}

export function sortLibraryContent({
  folders,
  files,
  videos = [],
  currentPath = '',
  folderStats: indexedFolderStats,
  criterion = 'name',
  direction = 'asc',
}) {
  const folderStats = indexedFolderStats || getFolderStats(folders, videos, currentPath)

  const sortedFolders = sortByCriterion(
    folders,
    criterion,
    direction,
    (folder) => {
      if (criterion === 'newest') return folderStats.get(folder)?.mtime || 0
      if (criterion === 'size') return folderStats.get(folder)?.size || 0
      return criterion === 'type' ? 'folder' : folder
    },
    (folder) => folder,
  )

  const sortedFiles = sortByCriterion(
    files,
    criterion,
    direction,
    (file) => {
      if (criterion === 'type') return getVideoType(file)
      if (criterion === 'newest') return getVideoModifiedTime(file)
      if (criterion === 'size') return Number(file.metadata?.size) || 0
      return file.name
    },
    (file) => file.name,
  )

  return { folders: sortedFolders, files: sortedFiles }
}
