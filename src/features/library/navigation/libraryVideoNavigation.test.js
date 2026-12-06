import assert from 'node:assert/strict'
import test from 'node:test'
import { createLibraryIndex } from '../model/libraryIndex.js'
import { getAdjacentLibraryVideo, getLibraryVideoSequence } from '../model/libraryVideoSequence.js'
import {
  createLibraryVideoNavigationState,
  createLibraryVideoRouteReplacement,
  getLibraryVideoNavigationContext,
  getLibraryVideoNavigationDirection,
  getLibraryVideoWrapNotice,
  isLibraryVideoNavigationControl,
} from './libraryVideoNavigation.js'

const videos = [
  { id: 'alpha', name: 'alpha.mp4', relativePath: 'Series/alpha.mp4', metadata: { size: 100 } },
  { id: 'beta', name: 'beta.mp4', relativePath: 'Series/beta.mp4', metadata: { size: 900 } },
]
const libraryIndex = createLibraryIndex(videos)

test('a new library open captures the newly selected sort order', () => {
  const nameSortedState = createLibraryVideoNavigationState({
    libraryOriginKey: 'library-entry',
    folderPath: 'Series',
    sortBy: 'name',
    sortDirection: 'asc',
  })
  const sizeSortedState = createLibraryVideoNavigationState({
    libraryOriginKey: 'library-entry',
    folderPath: 'Series',
    sortBy: 'size',
    sortDirection: 'desc',
  })
  const nameContext = getLibraryVideoNavigationContext(nameSortedState)
  const sizeContext = getLibraryVideoNavigationContext(sizeSortedState)

  assert.deepEqual(
    getLibraryVideoSequence(libraryIndex, {
      folderPath: nameContext.folderPath,
      criterion: nameContext.sortBy,
      direction: nameContext.sortDirection,
    }).map((video) => video.id),
    ['alpha', 'beta'],
  )
  assert.deepEqual(
    getLibraryVideoSequence(libraryIndex, {
      folderPath: sizeContext.folderPath,
      criterion: sizeContext.sortBy,
      direction: sizeContext.sortDirection,
    }).map((video) => video.id),
    ['beta', 'alpha'],
  )
})

test('route transitions replace the active player and retain the original library return context', () => {
  const originState = createLibraryVideoNavigationState({
    libraryOriginKey: 'library-entry',
    folderPath: 'Series',
    sortBy: 'name',
    sortDirection: 'asc',
    playbackStartTime: 123,
  })
  const transition = createLibraryVideoRouteReplacement(videos[1], originState)

  assert.equal(transition.to, '/video/beta')
  assert.equal(transition.options.replace, true)
  assert.equal(transition.options.state.libraryOriginKey, 'library-entry')
  assert.deepEqual(transition.options.state.libraryVideoNavigation, {
    folderPath: 'Series',
    sortBy: 'name',
    sortDirection: 'asc',
  })
  assert.equal('playbackStartTime' in transition.options.state, false)
})

test('direct video URLs do not create a folder sequence or route transition', () => {
  const directUrlState = { directFallbackPreparedFor: 'alpha' }

  assert.equal(getLibraryVideoNavigationContext(directUrlState), null)
  assert.equal(createLibraryVideoRouteReplacement(videos[1], directUrlState), null)
})

test('wrap notices are directional and absent when navigation does not wrap', () => {
  assert.equal(
    getLibraryVideoWrapNotice(true, 'next'),
    'Has llegado al final de la carpeta. Continuando desde el principio.',
  )
  assert.equal(
    getLibraryVideoWrapNotice(true, 'previous'),
    'Has llegado al principio de la carpeta. Continuando desde el final.',
  )
  assert.equal(getLibraryVideoWrapNotice(false, 'next'), null)
})

test('vertical gesture direction matches the requested adjacent video', () => {
  assert.equal(getLibraryVideoNavigationDirection(-120), 'next')
  assert.equal(getLibraryVideoNavigationDirection(120), 'previous')
  assert.equal(getLibraryVideoNavigationDirection(0), null)
  assert.equal(getLibraryVideoNavigationDirection(Number.NaN), null)
})

test('library gestures ignore explicit player controls and native control hit areas', () => {
  const buttonTarget = {
    closest: (selector) => (selector.includes('button') ? {} : null),
  }
  const nativeVideoTarget = {
    closest: (selector) =>
      selector === 'video[controls]' ? { getBoundingClientRect: () => ({ bottom: 400 }) } : null,
  }

  assert.equal(isLibraryVideoNavigationControl(buttonTarget, 100), true)
  assert.equal(isLibraryVideoNavigationControl(nativeVideoTarget, 360), true)
  assert.equal(isLibraryVideoNavigationControl(nativeVideoTarget, 300), false)
})

test('public shared playback state cannot enable owner-only video navigation', () => {
  const publicPlaybackState = { shareId: 'public-share', status: 'ready' }
  const context = getLibraryVideoNavigationContext(publicPlaybackState)
  const sequence = context
    ? getLibraryVideoSequence(libraryIndex, {
        folderPath: context.folderPath,
        criterion: context.sortBy,
        direction: context.sortDirection,
      })
    : []

  assert.equal(context, null)
  assert.deepEqual(getAdjacentLibraryVideo(sequence, 'alpha', 'next'), {
    video: null,
    wrapped: false,
  })
  assert.equal(createLibraryVideoRouteReplacement(videos[1], publicPlaybackState), null)
})
