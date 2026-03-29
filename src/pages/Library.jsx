import { Hero } from '@/components/layout/Hero'
import { Breadcrumb } from '@/components/layout/Breadcrumb'
import { FolderGrid } from '@/components/layout/FolderGrid'
import { VideoGrid } from '@/components/video/VideoGrid'
import { EmptyView } from '@/components/feedback/States'
import { useCurrentFolder } from '@/hooks/useCurrentFolder'

export function Library({ videos }) {
  const { isRoot, currentPath, folders, files } = useCurrentFolder(videos)

  const isEmpty = folders.length === 0 && files.length === 0

  return (
    <div className="flex flex-col gap-6">
      {isRoot ? (
        <Hero />
      ) : (
        <Breadcrumb currentPath={currentPath} />
      )}

      {isEmpty ? (
        <EmptyView />
      ) : (
        <>
          <FolderGrid folders={folders} basePath={currentPath} />
          <VideoGrid videos={files} />
        </>
      )}
    </div>
  )
}
