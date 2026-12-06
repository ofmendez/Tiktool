import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'

const watchPage = fs.readFileSync(new URL('./PublicWatchPage.jsx', import.meta.url), 'utf8')
const app = fs.readFileSync(new URL('../App.jsx', import.meta.url), 'utf8')

test('privacy details open separately and leave the active player mounted', () => {
  assert.match(watchPage, /to="\/privacy"\s+target="_blank"\s+rel="noopener noreferrer"/)
  assert.match(app, /path={ROUTES\.privacy}/)
  assert.match(watchPage, /<PlaybackProvider>[\s\S]*?<VideoPlayer[\s\S]*?<\/PlaybackProvider>/)
})

test('analytics availability controls only the preference, not the player', () => {
  assert.match(watchPage, /deviceAnalyticsEnabled \? \([\s\S]*?\) : \([\s\S]*?\)/)
  assert.match(watchPage, /body\.deviceAnalyticsOptOut = analyticsOptedOut/)
  assert.match(watchPage, /<PlaybackProvider>/)
  assert.doesNotMatch(
    watchPage,
    /deviceAnalyticsEnabled\s*&&\s*<PlaybackProvider>|analyticsOptedOut\s*&&\s*<PlaybackProvider>/,
  )
})
