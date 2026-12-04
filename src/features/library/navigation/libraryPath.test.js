import assert from 'node:assert/strict'
import test from 'node:test'
import { getLibraryFolderPath } from './libraryPath.js'

test('resolves root and nested library paths', () => {
  assert.equal(getLibraryFolderPath('/'), '')
  assert.equal(getLibraryFolderPath('/library'), '')
  assert.equal(getLibraryFolderPath('/library/Series%20One/Season%202'), 'Series One/Season 2')
})

test('rejects paths outside the library route and tolerates malformed encoding', () => {
  assert.equal(getLibraryFolderPath('/video/video-1'), null)
  assert.equal(getLibraryFolderPath('/library/%E0%A4%A'), '%E0%A4%A')
})
