import assert from 'node:assert/strict'
import test from 'node:test'
import { createLibraryIndex } from './libraryIndex.js'
import { getAdjacentLibraryVideo, getLibraryVideoSequence } from './libraryVideoSequence.js'

const videos = [
  {
    id: 'alpha',
    name: 'alpha.mp4',
    relativePath: 'Series/alpha.mp4',
    metadata: { size: 400, mtime: '2025-01-02T00:00:00.000Z' },
  },
  {
    id: 'beta',
    name: 'beta.mkv',
    relativePath: 'Series/beta.mkv',
    metadata: { size: 200, mtime: '2025-01-03T00:00:00.000Z' },
  },
  {
    id: 'gamma',
    name: 'gamma.mp4',
    relativePath: 'Series/gamma.mp4',
    metadata: { size: 900, mtime: '2025-01-01T00:00:00.000Z' },
  },
  {
    id: 'nested',
    name: 'nested.mp4',
    relativePath: 'Series/Season 1/nested.mp4',
    metadata: { size: 10000, mtime: '2025-02-01T00:00:00.000Z' },
  },
]

function getIds(options) {
  return getLibraryVideoSequence(createLibraryIndex(videos), {
    folderPath: 'Series',
    ...options,
  }).map((video) => video.id)
}

test('uses each library sort criterion and direction for direct folder videos', () => {
  const cases = [
    ['name', 'asc', ['alpha', 'beta', 'gamma']],
    ['name', 'desc', ['gamma', 'beta', 'alpha']],
    ['type', 'asc', ['beta', 'alpha', 'gamma']],
    ['type', 'desc', ['gamma', 'alpha', 'beta']],
    ['newest', 'asc', ['gamma', 'alpha', 'beta']],
    ['newest', 'desc', ['beta', 'alpha', 'gamma']],
    ['size', 'asc', ['beta', 'alpha', 'gamma']],
    ['size', 'desc', ['gamma', 'alpha', 'beta']],
  ]

  for (const [criterion, direction, expected] of cases) {
    assert.deepEqual(getIds({ criterion, direction }), expected, `${criterion} ${direction}`)
  }
})

test('excludes nested-folder videos from the current folder sequence', () => {
  assert.deepEqual(getIds({ criterion: 'size', direction: 'desc' }), ['gamma', 'alpha', 'beta'])
})

test('selects adjacent videos and wraps at both sequence boundaries', () => {
  const sequence = createLibraryIndex(videos).directoriesByPath.get('Series').files.slice(0, 3)

  assert.deepEqual(getAdjacentLibraryVideo(sequence, 'beta', 'next'), {
    video: sequence[2],
    wrapped: false,
  })
  assert.deepEqual(getAdjacentLibraryVideo(sequence, 'alpha', 'previous'), {
    video: sequence[2],
    wrapped: true,
  })
  assert.deepEqual(getAdjacentLibraryVideo(sequence, 'gamma', 'next'), {
    video: sequence[0],
    wrapped: true,
  })
})

test('a one-video sequence stays selected without wrapping', () => {
  const [onlyVideo] = createLibraryIndex(videos).directoriesByPath.get('Series').files
  const sequence = [onlyVideo]

  assert.deepEqual(getAdjacentLibraryVideo(sequence, onlyVideo.id, 'next'), {
    video: onlyVideo,
    wrapped: false,
  })
  assert.deepEqual(getAdjacentLibraryVideo(sequence, onlyVideo.id, 'previous'), {
    video: onlyVideo,
    wrapped: false,
  })
})

test('does not select a video for an unknown current ID or direction', () => {
  const sequence = createLibraryIndex(videos).directoriesByPath.get('Series').files

  assert.deepEqual(getAdjacentLibraryVideo(sequence, 'missing', 'next'), {
    video: null,
    wrapped: false,
  })
  assert.deepEqual(getAdjacentLibraryVideo(sequence, 'alpha', 'up'), {
    video: null,
    wrapped: false,
  })
})
