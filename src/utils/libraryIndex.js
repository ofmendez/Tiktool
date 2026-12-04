function createDirectory(path) {
  return {
    path,
    children: new Map(),
    files: [],
    size: 0,
    mtime: 0,
  }
}

function normalizePath(path) {
  return String(path || '')
    .replaceAll('\\', '/')
    .split('/')
    .filter(Boolean)
    .join('/')
}

export function getVideoModifiedTime(video) {
  const value =
    video?.metadata?.mtime ??
    video?.metadata?.modifiedAt ??
    video?.metadata?.updatedAt ??
    video?.metadata?.createdAt

  if (typeof value === 'number') {
    if (!Number.isFinite(value)) return 0
    return value > 0 && value < 1_000_000_000_000 ? value * 1000 : value
  }

  const timestamp = Date.parse(value)
  return Number.isFinite(timestamp) ? timestamp : 0
}

export function createLibraryIndex(videos) {
  const root = createDirectory('')
  const directoriesByPath = new Map([['', root]])
  const videosById = new Map()

  for (const video of videos) {
    const id = video.id ?? video.videoId
    if (id !== undefined && id !== null) videosById.set(String(id), video)

    const segments = normalizePath(video.relativePath).split('/').filter(Boolean)
    if (segments.length > 0) segments.pop()

    let directory = root
    let directoryPath = ''
    const ancestors = [root]

    for (const segment of segments) {
      directoryPath = directoryPath ? `${directoryPath}/${segment}` : segment
      let child = directory.children.get(segment)
      if (!child) {
        child = createDirectory(directoryPath)
        directory.children.set(segment, child)
        directoriesByPath.set(directoryPath, child)
      }
      directory = child
      ancestors.push(directory)
    }

    directory.files.push(video)
    const size = Number(video.metadata?.size)
    const videoSize = Number.isFinite(size) ? size : 0
    const mtime = getVideoModifiedTime(video)

    for (const ancestor of ancestors) {
      ancestor.size += videoSize
      ancestor.mtime = Math.max(ancestor.mtime, mtime)
    }
  }

  return { videos, videosById, directoriesByPath, root }
}

export function getIndexedFolderContent(libraryIndex, folderPath = '') {
  const normalizedPath = normalizePath(folderPath)
  const directory = libraryIndex.directoriesByPath.get(normalizedPath)
  if (!directory) return { folders: [], files: [], folderStats: new Map() }

  return {
    folders: Array.from(directory.children.keys()),
    files: directory.files,
    folderStats: directory.children,
  }
}

export function getLibraryFolderPath(pathname, libraryRoute = '/library') {
  if (pathname === '/' || pathname === libraryRoute || pathname === `${libraryRoute}/`) return ''

  const prefix = `${libraryRoute}/`
  if (!pathname.startsWith(prefix)) return null

  return pathname
    .slice(prefix.length)
    .split('/')
    .filter(Boolean)
    .map((segment) => {
      try {
        return decodeURIComponent(segment)
      } catch {
        return segment
      }
    })
    .join('/')
}
