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
