import assert from 'node:assert/strict'
import test from 'node:test'
import { getFolderContent } from './folderContent.js'

const videos = [
  { name: 'root.mp4', relativePath: 'root.mp4' },
  { name: 'episode.mp4', relativePath: 'Series/episode.mp4' },
  { name: 'bonus.mp4', relativePath: 'Series/Extras/bonus.mp4' },
  { name: 'network.mp4', relativePath: null },
]

test('lists root files and immediate folders without leaking nested files into the root', () => {
  const content = getFolderContent(videos)

  assert.deepEqual(content.folders, ['Series'])
  assert.deepEqual(
    content.files.map((video) => video.name),
    ['root.mp4', 'network.mp4'],
  )
})

test('lists direct files and child folders while retaining pathless network videos', () => {
  const content = getFolderContent(videos, 'Series')

  assert.deepEqual(content.folders, ['Extras'])
  assert.deepEqual(
    content.files.map((video) => video.name),
    ['episode.mp4', 'network.mp4'],
  )
})

test('does not treat similarly prefixed folders as children', () => {
  const content = getFolderContent(
    [{ name: 'clip.mp4', relativePath: 'Series 2/clip.mp4' }],
    'Series',
  )

  assert.deepEqual(content, { folders: [], files: [] })
})
