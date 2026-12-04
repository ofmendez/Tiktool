import assert from 'node:assert/strict'
import test from 'node:test'
import {
  clearDirectReturnMarker,
  createLibraryEntryStore,
  getVideoFolderPath,
  restoreLibraryScroll,
  scrollToLibraryCard,
  shouldPrepareDirectVideoFallback,
  videoCardDomId,
} from './libraryNavigation.js'

test('videos without a relative path or parent folder belong to the root library', () => {
  assert.equal(getVideoFolderPath(undefined), '')
  assert.equal(getVideoFolderPath({}), '')
  assert.equal(getVideoFolderPath({ relativePath: 'clip.mp4' }), '')
})

test('video folder lookup supports nested paths and Windows separators', () => {
  assert.equal(getVideoFolderPath({ relativePath: 'Series/Season 2/clip.mp4' }), 'Series/Season 2')
  assert.equal(
    getVideoFolderPath({ relativePath: 'Series\\Season 2\\clip.mp4' }),
    'Series/Season 2',
  )
})

test('library positions are isolated by history entry key', () => {
  const store = createLibraryEntryStore()
  const firstVisit = { pathname: '/library/Series', folderPath: 'Series', scrollY: 245.5 }
  const secondVisit = { pathname: '/library/Series', folderPath: 'Series', scrollY: 912 }

  store.saveLibraryEntry('first-entry', firstVisit)
  store.saveLibraryEntry('second-entry', secondVisit)

  assert.equal(store.getLibraryEntry('first-entry'), firstVisit)
  assert.equal(store.getLibraryEntry('second-entry'), secondVisit)
})

test('consuming a direct return removes only its one-time marker', () => {
  assert.equal(clearDirectReturnMarker({ directVideoReturn: { videoId: 'video-1' } }), null)
  assert.deepEqual(
    clearDirectReturnMarker({
      directVideoReturn: { videoId: 'video-1' },
      otherState: 'preserved',
    }),
    { otherState: 'preserved' },
  )
})

test('origin restoration uses the exact saved offset and ignores other paths', () => {
  const scrollCalls = []
  const restoreFrames = []
  const browserWindow = {
    scrollTo: (...args) => scrollCalls.push(args),
    requestAnimationFrame: (callback) => {
      restoreFrames.push(callback)
      return restoreFrames.length
    },
  }

  assert.equal(
    restoreLibraryScroll(
      { pathname: '/library/Series', scrollY: 348.25 },
      '/library/Series',
      browserWindow,
    ),
    1,
  )
  assert.equal(
    restoreLibraryScroll({ pathname: '/library/Series', scrollY: 348 }, '/', browserWindow),
    false,
  )
  assert.deepEqual(scrollCalls, [[0, 348.25]])

  restoreFrames[0]()
  assert.equal(
    restoreLibraryScroll(
      { pathname: '/library/Series', scrollY: 348.25 },
      '/library/Series',
      browserWindow,
    ),
    2,
  )
  restoreFrames[1]()
  assert.deepEqual(scrollCalls, [
    [0, 348.25],
    [0, 348.25],
    [0, 348.25],
    [0, 348.25],
  ])
})

test('direct returns target a stable card id and animate unless reduced motion is preferred', () => {
  const calls = []
  let scheduled
  let handled = false
  const target = { scrollIntoView: (options) => calls.push(['card', options]) }
  const browserWindow = {
    scrollTo: (...args) => calls.push(['top', ...args]),
    matchMedia: () => ({ matches: false }),
    requestAnimationFrame: (callback) => {
      scheduled = callback
      return 17
    },
  }
  const browserDocument = {
    getElementById: (id) => (id === videoCardDomId('video/42') ? target : null),
  }

  assert.equal(
    scrollToLibraryCard('video/42', browserWindow, browserDocument, () => {
      handled = true
    }),
    17,
  )
  assert.deepEqual(calls, [['top', 0, 0]])
  assert.equal(handled, false)
  scheduled()
  assert.deepEqual(calls[1], ['card', { behavior: 'smooth', block: 'center' }])
  assert.equal(handled, true)
})

test('direct returns skip smooth animation when reduced motion is preferred', () => {
  const calls = []
  const target = { scrollIntoView: (options) => calls.push(options) }
  let handled = false
  const browserWindow = {
    scrollTo: (...args) => calls.push(args),
    matchMedia: () => ({ matches: true }),
  }

  assert.equal(
    scrollToLibraryCard('video-1', browserWindow, { getElementById: () => target }, () => {
      handled = true
    }),
    null,
  )
  assert.deepEqual(calls, [[0, 0], { behavior: 'auto', block: 'center' }])
  assert.equal(handled, true)
})

test('direct return resets to the top even if the target card is missing', () => {
  const scrollCalls = []
  let handled = false
  const browserWindow = {
    scrollTo: (...args) => scrollCalls.push(args),
    matchMedia: () => ({ matches: false }),
  }

  assert.equal(
    scrollToLibraryCard('missing', browserWindow, { getElementById: () => null }, () => {
      handled = true
    }),
    null,
  )
  assert.deepEqual(scrollCalls, [[0, 0]])
  assert.equal(handled, true)
})

test('a missing video keeps the existing not-found flow without preparing a fallback', () => {
  assert.equal(shouldPrepareDirectVideoFallback(undefined, null, 'missing', null), false)
  assert.equal(shouldPrepareDirectVideoFallback({ id: 'found' }, null, 'found', null), true)
  assert.equal(
    shouldPrepareDirectVideoFallback(
      { id: 'found' },
      { libraryOriginKey: 'entry-1' },
      'found',
      null,
    ),
    false,
  )
  assert.equal(shouldPrepareDirectVideoFallback({ id: 'found' }, null, 'found', 'found'), false)
})
