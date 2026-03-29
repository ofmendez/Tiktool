import { useParams, useNavigate } from 'react-router'
import { useMemo } from 'react'
import { getFolderContent } from '@/utils/folderHelper'

export function useCurrentFolder(videos) {
  const { '*': currentPath = '' } = useParams()
  const navigate = useNavigate()

  const { folders, files } = useMemo(() => {
    return getFolderContent(videos, currentPath)
  }, [videos, currentPath])

  return {
    isRoot: currentPath === '',
    currentPath,
    folderName: currentPath.split('/').pop(),
    folders,
    files,
    goBack: () => navigate(-1),
  }
}
