export function buildVideoRelativePath(folderPath, name) {
  return folderPath ? `${folderPath}/${name}` : name
}

export function getFolderContent(videos, currentPath = '') {
  const folders = new Set()
  const files = []

  // Asegurar que el currentPath termina con "/" si no está vacío para busqueda estricta
  const prefix = currentPath ? (currentPath.endsWith('/') ? currentPath : `${currentPath}/`) : ''

  for (const video of videos) {
    if (!video.relativePath) {
      // Videos de red no tienen jerarquía de carpetas; se tratan como archivos raíz directamente
      files.push(video)
      continue
    }

    if (video.relativePath.startsWith(prefix)) {
      const remainingPath = video.relativePath.slice(prefix.length)
      const parts = remainingPath.split('/')

      if (parts.length === 1) {
        // Es un archivo directamente en este nivel
        files.push(video)
      } else {
        // Está en una subcarpeta, guardamos el nombre de la carpeta (el primer fragmento)
        folders.add(parts[0])
      }
    }
  }

  // Ordenar carpetas alfabéticamente
  return {
    folders: Array.from(folders).sort((a, b) => a.localeCompare(b)),
    files,
  }
}
