let hlsModulePromise

function loadHls() {
  if (!hlsModulePromise) {
    hlsModulePromise = import('hls.js')
      .then(({ default: Hls }) => Hls)
      .catch((error) => {
        hlsModulePromise = null
        throw error
      })
  }

  return hlsModulePromise
}

export function preloadHls() {
  return loadHls().then(
    () => undefined,
    () => undefined,
  )
}

export { loadHls }
