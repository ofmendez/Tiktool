import { createContext, useContext, useReducer, useEffect, useRef, useCallback } from 'react'

const PlaybackContext = createContext(null)

const initialState = {
  status: 'idle',
  currentTime: 0,
  duration: 0,
  volume: 1,
  isMuted: false,
  isFullscreen: false,
  progress: {},
}

function playbackReducer(state, action) {
  switch (action.type) {
    case 'LOADING':
      return { ...state, status: 'loading' }
    case 'PLAYING':
      return { ...state, status: 'playing' }
    case 'PAUSED':
      return { ...state, status: 'paused', currentTime: action.payload.currentTime }
    case 'ENDED':
      return { ...state, status: 'ended', currentTime: action.payload.currentTime }
    case 'TIME_UPDATE':
      return { ...state, currentTime: action.payload.currentTime }
    case 'DURATION_LOADED':
      return { ...state, duration: action.payload.duration }
    case 'SET_VOLUME':
      return { ...state, volume: action.payload.volume, isMuted: action.payload.volume === 0 }
    case 'TOGGLE_MUTE':
      return { ...state, isMuted: !state.isMuted }
    case 'SET_FULLSCREEN':
      return { ...state, isFullscreen: action.payload.isFullscreen }
    case 'LOAD_PROGRESS':
      return { ...state, progress: action.payload.progress }
    case 'ERROR':
      return { ...state, status: 'error', error: action.payload.error }
    default:
      return state
  }
}

export function PlaybackProvider({ children }) {
  const [state, dispatch] = useReducer(playbackReducer, initialState)

  return <PlaybackContext.Provider value={{ state, dispatch }}>{children}</PlaybackContext.Provider>
}

export function usePlayback() {
  const context = useContext(PlaybackContext)
  if (!context) {
    throw new Error('usePlayback must be used within a PlaybackProvider')
  }
  return context
}

export function usePlaybackState(videoId) {
  const { state, dispatch } = usePlayback()
  const progressKey = `video_progress_${videoId}`
  const saveIntervalRef = useRef(null)

  const saveProgress = useCallback(() => {
    if (state.currentTime > 0 && state.duration > 0) {
      const progress = { currentTime: state.currentTime, duration: state.duration }
      localStorage.setItem(progressKey, JSON.stringify(progress))
      dispatch({ type: 'LOAD_PROGRESS', payload: { progress } })
    }
  }, [state.currentTime, state.duration, progressKey, dispatch])

  const loadProgress = useCallback(() => {
    const saved = localStorage.getItem(progressKey)
    if (saved) {
      try {
        const progress = JSON.parse(saved)
        dispatch({ type: 'LOAD_PROGRESS', payload: { progress } })
        return progress
      } catch (e) {
        return null
      }
    }
    return null
  }, [progressKey, dispatch])

  useEffect(() => {
    if (state.status === 'playing') {
      saveIntervalRef.current = setInterval(saveProgress, 5000)
    }
    return () => {
      if (saveIntervalRef.current) {
        clearInterval(saveIntervalRef.current)
      }
    }
  }, [state.status, saveProgress])

  return { ...state, loadProgress, saveProgress }
}
