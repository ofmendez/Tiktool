import { getIndexedFolderContent } from './libraryIndex.js'
import { sortLibraryContent } from './librarySort.js'

export function getLibraryVideoSequence(
  libraryIndex,
  { folderPath = '', criterion = 'name', direction = 'asc' } = {},
) {
  const { files } = getIndexedFolderContent(libraryIndex, folderPath)

  return sortLibraryContent({
    folders: [],
    files,
    criterion,
    direction,
  }).files
}

export function getAdjacentLibraryVideo(sequence, currentVideoId, direction) {
  if (!Array.isArray(sequence) || sequence.length === 0) {
    return { video: null, wrapped: false }
  }

  const currentIndex = sequence.findIndex((video) => {
    const id = video.id ?? video.videoId
    return id !== undefined && id !== null && String(id) === String(currentVideoId)
  })
  if (currentIndex < 0 || (direction !== 'next' && direction !== 'previous')) {
    return { video: null, wrapped: false }
  }
  if (sequence.length === 1) return { video: sequence[0], wrapped: false }

  const adjacentIndex = currentIndex + (direction === 'next' ? 1 : -1)
  if (adjacentIndex < 0) return { video: sequence.at(-1), wrapped: true }
  if (adjacentIndex >= sequence.length) return { video: sequence[0], wrapped: true }

  return { video: sequence[adjacentIndex], wrapped: false }
}
