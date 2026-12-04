import { useEffect, useState } from 'react'
import {
  LIBRARY_PREFERENCE_DEFAULTS,
  LIBRARY_PREFERENCE_KEYS,
  LIBRARY_SORT_CRITERIA,
  LIBRARY_SORT_DIRECTIONS,
  LIBRARY_VIEW_MODES,
} from '@/features/library/model/viewPreferences'

function readPreference(key, allowedValues, fallback) {
  if (typeof window === 'undefined') return fallback

  try {
    const value = window.localStorage.getItem(key)
    return allowedValues.includes(value) ? value : fallback
  } catch {
    return fallback
  }
}

export function useLibraryPreferences() {
  const [viewMode, setViewMode] = useState(() =>
    readPreference(
      LIBRARY_PREFERENCE_KEYS.viewMode,
      LIBRARY_VIEW_MODES,
      LIBRARY_PREFERENCE_DEFAULTS.viewMode,
    ),
  )
  const [sortBy, setSortBy] = useState(() =>
    readPreference(
      LIBRARY_PREFERENCE_KEYS.sortBy,
      LIBRARY_SORT_CRITERIA,
      LIBRARY_PREFERENCE_DEFAULTS.sortBy,
    ),
  )
  const [sortDirection, setSortDirection] = useState(() =>
    readPreference(
      LIBRARY_PREFERENCE_KEYS.sortDirection,
      LIBRARY_SORT_DIRECTIONS,
      LIBRARY_PREFERENCE_DEFAULTS.sortDirection,
    ),
  )

  useEffect(() => {
    try {
      window.localStorage.setItem(LIBRARY_PREFERENCE_KEYS.viewMode, viewMode)
      window.localStorage.setItem(LIBRARY_PREFERENCE_KEYS.sortBy, sortBy)
      window.localStorage.setItem(LIBRARY_PREFERENCE_KEYS.sortDirection, sortDirection)
    } catch {
      // Las preferencias siguen disponibles durante esta visita si el almacenamiento está bloqueado.
    }
  }, [viewMode, sortBy, sortDirection])

  return {
    viewMode,
    setViewMode,
    sortBy,
    setSortBy,
    sortDirection,
    setSortDirection,
  }
}
