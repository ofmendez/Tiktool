import { createContext, useContext, useMemo, useRef } from 'react'
import { createLibraryEntryStore } from '@/utils/libraryNavigation'

const LibraryNavigationContext = createContext(null)

export function LibraryNavigationProvider({ children }) {
  const entries = useRef(null)
  if (!entries.current) entries.current = createLibraryEntryStore()
  const value = useMemo(() => entries.current, [])

  return (
    <LibraryNavigationContext.Provider value={value}>{children}</LibraryNavigationContext.Provider>
  )
}

export function useLibraryNavigation() {
  const context = useContext(LibraryNavigationContext)
  if (!context) {
    throw new Error('useLibraryNavigation must be used inside LibraryNavigationProvider')
  }
  return context
}
