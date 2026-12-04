import { useNavigate } from 'react-router'
import { useMemo } from 'react'
import { getIndexedFolderContent } from '../model/libraryIndex.js'

export function useCurrentFolder(libraryIndex, currentPath = '') {
  const navigate = useNavigate()

  const { folders, files, folderStats } = useMemo(
    () => getIndexedFolderContent(libraryIndex, currentPath),
    [libraryIndex, currentPath],
  )

  return {
    isRoot: currentPath === '',
    currentPath,
    folderName: currentPath.split('/').pop(),
    folders,
    files,
    folderStats,
    goBack: () => navigate(-1),
  }
}
