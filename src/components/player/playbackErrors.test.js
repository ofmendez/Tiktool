import assert from 'node:assert/strict'
import test from 'node:test'
import {
  classifyPlaybackError,
  getPlaybackErrorMessage,
  PLAYBACK_LOADING_TIMEOUT_MS,
} from './playbackErrors.js'

test('classifies expired sessions and retryable preparation/network failures', () => {
  assert.equal(classifyPlaybackError({ response: { code: 401 } }), 'session')
  assert.equal(classifyPlaybackError({ response: { code: 410 } }), 'session')
  assert.equal(
    classifyPlaybackError({ response: { code: 503, text: '{"state":"offline"}' } }),
    'offline',
  )
  assert.equal(classifyPlaybackError({ response: { code: 503 } }), 'preparing')
  assert.equal(classifyPlaybackError({ type: 'NETWORK_ERROR' }), 'network')
  assert.equal(classifyPlaybackError({ type: 'MEDIA_ERROR' }), 'media')
  assert.equal(classifyPlaybackError({}, false), 'unsupported')
})

test('uses a bounded default and viewer-safe Spanish error copy', () => {
  assert.equal(PLAYBACK_LOADING_TIMEOUT_MS, 30_000)
  const message = getPlaybackErrorMessage('session')
  assert.match(message, /enlace original/)
  assert.doesNotMatch(message, /token|\/api\/|\/home\//i)
})
