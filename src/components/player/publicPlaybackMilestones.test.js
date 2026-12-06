import assert from 'node:assert/strict'
import test from 'node:test'
import {
  markPublicPlaybackMilestone,
  resetPublicPlaybackMilestones,
} from './publicPlaybackMilestones.js'

test('public startup milestones remain local and measure from session readiness', () => {
  resetPublicPlaybackMilestones()
  markPublicPlaybackMilestone('session-ready')
  markPublicPlaybackMilestone('manifest')
  markPublicPlaybackMilestone('manifest')

  const marks = performance.getEntriesByType('mark')
  const measures = performance.getEntriesByType('measure')
  assert.equal(marks.filter((entry) => entry.name === 'public-playback-manifest').length, 1)
  assert.equal(
    measures.filter((entry) => entry.name === 'public-playback-session-to-manifest').length,
    1,
  )
  assert.doesNotMatch(JSON.stringify([...marks, ...measures]), /token|\/api\/|secret-filename/i)
  resetPublicPlaybackMilestones()
})
