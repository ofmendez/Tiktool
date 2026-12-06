import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'
import { createPlaybackLoadingGuard } from './playbackLoading.js'
import { handlePlayerKeyboardShortcut } from './playerKeyboard.js'

const spinnerSource = fs.readFileSync(new URL('./LoadingSpinner.jsx', import.meta.url), 'utf8')
const controlsSource = fs.readFileSync(
  new URL('./controls/ControlsOverlay.jsx', import.meta.url),
  'utf8',
)

test('loading feedback cannot capture pointer input and custom controls stack above it', () => {
  assert.match(spinnerSource, /pointer-events-none/)
  assert.match(spinnerSource, /z-10/)
  assert.match(controlsSource, /z-20/)
})

test('loading guard bounds loadstart and buffering without extending the deadline', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  let timedOut = 0
  const guard = createPlaybackLoadingGuard({
    timeoutMs: 100,
    onTimeout: () => {
      timedOut += 1
    },
  })

  assert.equal(guard.start(), true)
  t.mock.timers.tick(50)
  assert.equal(guard.start(), false)
  t.mock.timers.tick(50)
  assert.equal(timedOut, 1)
  assert.equal(guard.isFailed(), true)

  // Further waiting events cannot silently restart a failed attempt.
  assert.equal(guard.start(), false)
  t.mock.timers.tick(200)
  assert.equal(timedOut, 1)
})

test('ready media clears the deadline and explicit retry starts a fresh bounded attempt', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  let timedOut = 0
  const guard = createPlaybackLoadingGuard({
    timeoutMs: 100,
    onTimeout: () => {
      timedOut += 1
    },
  })

  guard.start()
  t.mock.timers.tick(50)
  guard.ready()
  t.mock.timers.tick(100)
  assert.equal(timedOut, 0)

  guard.fail()
  assert.equal(guard.start(), false)
  assert.equal(guard.start(true), true)
  t.mock.timers.tick(100)
  assert.equal(timedOut, 1)
})

test('keyboard shortcuts operate on a focused player while native button keys remain native', async () => {
  const playerTarget = { closest: () => null }
  const buttonTarget = { closest: () => ({}) }
  const container = { contains: (target) => target === playerTarget || target === buttonTarget }
  const video = {
    paused: true,
    duration: 60,
    currentTime: 20,
    volume: 0.5,
    playCalls: 0,
    play() {
      this.playCalls += 1
      return Promise.resolve()
    },
    pause() {
      this.paused = true
    },
  }
  let prevented = 0
  const event = (key, target) => ({
    key,
    target,
    preventDefault() {
      prevented += 1
    },
  })

  assert.equal(handlePlayerKeyboardShortcut(event(' ', playerTarget), { video, container }), true)
  assert.equal(video.playCalls, 1)
  assert.equal(prevented, 1)

  assert.equal(
    handlePlayerKeyboardShortcut(event('ArrowLeft', playerTarget), { video, container }),
    true,
  )
  assert.equal(video.currentTime, 15)

  assert.equal(handlePlayerKeyboardShortcut(event(' ', buttonTarget), { video, container }), false)
  assert.equal(prevented, 2)
  await Promise.resolve()
})
