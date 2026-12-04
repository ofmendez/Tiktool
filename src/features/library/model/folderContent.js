export function getFolderContent(videos, currentPath = '') {
  const folders = new Set()
  const files = []

  // Asegurar que el currentPath termina con "/" si no está vacío para búsqueda estricta.
  const prefix = currentPath ? (currentPath.endsWith('/') ? currentPath : `${currentPath}/`) : ''

  for (const video of videos) {
    if (!video.relativePath) {
      // Los vídeos de red no tienen jerarquía de carpetas y se muestran en la raíz.
      files.push(video)
      continue
    }

    if (video.relativePath.startsWith(prefix)) {
      const remainingPath = video.relativePath.slice(prefix.length)
      const parts = remainingPath.split('/')

      if (parts.length === 1) {
        files.push(video)
      } else {
        folders.add(parts[0])
      }
    }
  }

  return {
    folders: Array.from(folders).sort((a, b) => a.localeCompare(b)),
    files,
  }
}
