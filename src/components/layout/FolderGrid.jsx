import { FolderCard } from '@/components/layout/FolderCard'

export function FolderGrid({ folders, basePath }) {
  if (!folders || folders.length === 0) return null

  return (
    <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4">
      {folders.map((folder) => (
        <FolderCard key={folder} name={folder} basePath={basePath} />
      ))}
    </div>
  )
}
