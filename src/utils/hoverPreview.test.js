import assert from 'node:assert/strict'
import test from 'node:test'
import { getHoverPreviewSource, isHlsSource } from './hoverPreview.js'

test('prefers a direct browser-playable stream for hover previews', () => {
  assert.equal(
    getHoverPreviewSource({
      url: '/api/private/playback/manifest.m3u8?video=one',
      directPlaybackUrl: '/api/private/playback/stream/one',
    }),
    '/api/private/playback/stream/one',
  )
})

test('keeps HLS sources available for hover preview players', () => {
  const source = getHoverPreviewSource({
    url: '/api/private/playback/manifest.m3u8?video=one',
  })

  assert.equal(source, '/api/private/playback/manifest.m3u8?video=one')
  assert.equal(isHlsSource(source), true)
  assert.equal(isHlsSource('/api/private/playback/stream/one'), false)
  assert.equal(getHoverPreviewSource(null), null)
})
