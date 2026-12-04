import assert from 'node:assert/strict'
import test from 'node:test'
import { buildCrumbs, MAX_LABEL_LENGTH, truncate } from './breadcrumbs.js'

test('builds cumulative folder paths for breadcrumb navigation', () => {
  assert.deepEqual(buildCrumbs('Series/Season 2'), [
    { label: 'Series', path: 'Series' },
    { label: 'Season 2', path: 'Series/Season 2' },
  ])
  assert.deepEqual(buildCrumbs(''), [])
})

test('truncates long breadcrumb labels at the shared limit', () => {
  const label = 'x'.repeat(MAX_LABEL_LENGTH + 2)

  assert.equal(truncate(label), `${'x'.repeat(MAX_LABEL_LENGTH)}…`)
  assert.equal(truncate('Short'), 'Short')
})
