export function createPlaybackLoadingGuard({ timeoutMs, onTimeout }) {
  let timer = null
  let failed = false

  function clear() {
    if (timer !== null) {
      clearTimeout(timer)
      timer = null
    }
  }

  return {
    start(retry = false) {
      if (failed && !retry) return false
      if (retry) failed = false
      if (timer !== null) return false

      timer = setTimeout(() => {
        timer = null
        failed = true
        onTimeout()
      }, timeoutMs)
      return true
    },
    ready() {
      failed = false
      clear()
    },
    fail() {
      failed = true
      clear()
    },
    clear,
    isFailed() {
      return failed
    },
  }
}
