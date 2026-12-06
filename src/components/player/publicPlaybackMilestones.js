const PREFIX = 'public-playback'
const recordedMilestones = new Set()

export function resetPublicPlaybackMilestones() {
  recordedMilestones.clear()
  try {
    for (const entry of performance.getEntriesByType('mark')) {
      if (entry.name.startsWith(PREFIX)) performance.clearMarks(entry.name)
    }
    for (const entry of performance.getEntriesByType('measure')) {
      if (entry.name.startsWith(PREFIX)) performance.clearMeasures(entry.name)
    }
  } catch {
    // Performance data is optional and remains local to this page.
  }
}

export function markPublicPlaybackMilestone(milestone) {
  if (recordedMilestones.has(milestone)) return
  recordedMilestones.add(milestone)
  const markName = `${PREFIX}-${milestone}`
  try {
    performance.mark(markName)
    if (milestone !== 'session-ready') {
      performance.measure(`${PREFIX}-session-to-${milestone}`, `${PREFIX}-session-ready`, markName)
    }
  } catch {
    // Performance marks are optional and must never affect playback.
  }
}
