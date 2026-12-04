import test from 'node:test'
import assert from 'node:assert/strict'
import { sortLibraryContent } from './librarySort.js'
import { createLibraryIndex, getIndexedFolderContent } from './libraryIndex.js'

const videos = [
  {
    name: 'zeta.mp4',
    relativePath: 'Series/zeta.mp4',
    metadata: { size: 500, mtime: '2025-01-02T00:00:00.000Z' },
  },
  {
    name: 'alpha.mkv',
    relativePath: 'Series/alpha.mkv',
    metadata: { size: 900, mtime: '2025-01-05T00:00:00.000Z' },
  },
  {
    name: 'inside.mp4',
    relativePath: 'Archive/inside.mp4',
    metadata: { size: 200, mtime: '2025-01-03T00:00:00.000Z' },
  },
]

test('sorts names and file types in either direction', () => {
  const sorted = sortLibraryContent({
    folders: ['Series', 'Archive'],
    files: videos.slice(0, 2),
    videos,
    currentPath: '',
    criterion: 'type',
    direction: 'asc',
  })

  assert.deepEqual(sorted.folders, ['Archive', 'Series'])
  assert.deepEqual(
    sorted.files.map((file) => file.name),
    ['alpha.mkv', 'zeta.mp4'],
  )

  const descending = sortLibraryContent({
    folders: [],
    files: videos.slice(0, 2),
    videos,
    currentPath: '',
    criterion: 'name',
    direction: 'desc',
  })

  assert.deepEqual(
    descending.files.map((file) => file.name),
    ['zeta.mp4', 'alpha.mkv'],
  )
})

test('sorts folders by their newest descendant and aggregate size', () => {
  const newest = sortLibraryContent({
    folders: ['Series', 'Archive'],
    files: [],
    videos,
    currentPath: '',
    criterion: 'newest',
    direction: 'desc',
  })
  const largest = sortLibraryContent({
    folders: ['Series', 'Archive'],
    files: [],
    videos,
    currentPath: '',
    criterion: 'size',
    direction: 'desc',
  })

  assert.deepEqual(newest.folders, ['Series', 'Archive'])
  assert.deepEqual(largest.folders, ['Series', 'Archive'])
})

test('sorts files by modification time and size', () => {
  const newest = sortLibraryContent({
    folders: [],
    files: videos.slice(0, 2),
    videos,
    currentPath: 'Series',
    criterion: 'newest',
    direction: 'desc',
  })
  const smallest = sortLibraryContent({
    folders: [],
    files: videos.slice(0, 2),
    videos,
    currentPath: 'Series',
    criterion: 'size',
    direction: 'asc',
  })

  assert.deepEqual(
    newest.files.map((file) => file.name),
    ['alpha.mkv', 'zeta.mp4'],
  )
  assert.deepEqual(
    smallest.files.map((file) => file.name),
    ['zeta.mp4', 'alpha.mkv'],
  )
})

test('uses indexed folder aggregates without rescanning the inventory', () => {
  const index = createLibraryIndex(videos)
  const { folders, files, folderStats } = getIndexedFolderContent(index)
  const sorted = sortLibraryContent({
    folders,
    files,
    folderStats,
    criterion: 'newest',
    direction: 'desc',
  })

  assert.deepEqual(sorted.folders, ['Series', 'Archive'])
})
