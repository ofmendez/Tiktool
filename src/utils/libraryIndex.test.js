import assert from 'node:assert/strict'
import test from 'node:test'
import {
  createLibraryIndex,
  getIndexedFolderContent,
  getLibraryFolderPath,
} from './libraryIndex.js'

test('the library index resolves root, nested folders, and videos by ID', () => {
  const rootVideo = { id: 'root', relativePath: 'root.mp4', metadata: { size: 10, mtime: 100 } }
  const nestedVideo = {
    id: 'nested',
    relativePath: 'Series/Season 1/episode.mp4',
    metadata: { size: 20, mtime: 200 },
  }
  const networkVideo = { id: 'network', relativePath: null, metadata: { size: 5 } }
  const index = createLibraryIndex([rootVideo, nestedVideo, networkVideo])

  assert.deepEqual(getIndexedFolderContent(index, '').files, [rootVideo, networkVideo])
  assert.deepEqual(getIndexedFolderContent(index, 'Series').folders, ['Season 1'])
  assert.deepEqual(getIndexedFolderContent(index, 'Series/Season 1').files, [nestedVideo])
  assert.equal(index.videosById.get('nested'), nestedVideo)
  assert.equal(index.directoriesByPath.get('Series').size, 20)
  assert.equal(index.directoriesByPath.get('Series').mtime, 200_000)
})

test('a 5,000-video directory is indexed once and returns its stable file array', () => {
  const videos = Array.from({ length: 5000 }, (_, index) => ({
    id: `video-${index}`,
    relativePath: `Series/video-${index}.mp4`,
    metadata: { size: index + 1, mtime: index + 1 },
  }))
  const libraryIndex = createLibraryIndex(videos)

  const firstRead = getIndexedFolderContent(libraryIndex, 'Series')
  const secondRead = getIndexedFolderContent(libraryIndex, 'Series')

  assert.equal(firstRead.files.length, 5000)
  assert.equal(firstRead.files, secondRead.files)
  assert.equal(libraryIndex.videosById.get('video-4999'), videos[4999])
  assert.equal(libraryIndex.directoriesByPath.get('Series').size, 12_502_500)
})

test('library folder lookup normalizes encoded paths and rejects unrelated routes', () => {
  assert.equal(getLibraryFolderPath('/'), '')
  assert.equal(getLibraryFolderPath('/library/Series%20One/Season%202'), 'Series One/Season 2')
  assert.equal(getLibraryFolderPath('/library'), '')
  assert.equal(getLibraryFolderPath('/video/video-1'), null)
})
