import assert from 'node:assert/strict'
import test from 'node:test'
import {
  pauseActiveHoverCard,
  pauseActiveHoverCardForOwner,
  registerActiveHoverCard,
} from '../components/video/hoverPreviewManager.js'

test('only the active hover preview remains active and route changes pause it', () => {
  const deactivated = []
  const releaseFirst = registerActiveHoverCard(() => deactivated.push('first'))

  registerActiveHoverCard(() => deactivated.push('second'))
  assert.deepEqual(deactivated, ['first'])

  pauseActiveHoverCard()
  assert.deepEqual(deactivated, ['first', 'second'])

  releaseFirst()
  pauseActiveHoverCard()
  assert.deepEqual(deactivated, ['first', 'second'])
})

test('a held preview remains active for its owner and can be stopped selectively', () => {
  const owner = {}
  const otherOwner = {}
  let deactivated = 0
  const release = registerActiveHoverCard(() => deactivated++, owner)

  registerActiveHoverCard(() => deactivated++, owner)
  pauseActiveHoverCard(owner)
  pauseActiveHoverCardForOwner(otherOwner)
  assert.equal(deactivated, 0)

  pauseActiveHoverCardForOwner(owner)
  assert.equal(deactivated, 1)

  release()
  pauseActiveHoverCard()
  assert.equal(deactivated, 1)
})
