import { Hero } from '@/components/layout/Hero'
import { Breadcrumb } from '@/components/layout/Breadcrumb'
import { FolderGrid } from '@/components/layout/FolderGrid'
import { VideoGrid } from '@/components/video/VideoGrid'
import { EmptyView } from '@/components/feedback/States'
import { useCurrentFolder } from '@/features/library/hooks/useCurrentFolder'
import { useLibraryNavigation } from '@/features/library/navigation/LibraryNavigationContext'
import { useNavigate, useNavigationType } from 'react-router'
import { useCallback, useLayoutEffect, useMemo, useRef } from 'react'
import {
  clearDirectReturnMarker,
  restoreLibraryScroll,
  scrollToLibraryCard,
} from '@/features/library/navigation/libraryNavigation'
import { sortLibraryContent } from '@/features/library/model/librarySort'
import { LibraryViewControls } from '@/components/layout/LibraryViewControls'
import { useLibraryPreferences } from '@/features/library/hooks/useLibraryPreferences'
import { preloadHls } from '@/components/player/hlsLoader'
import { videoPath } from '@/config/routes'
import { isHlsSource } from '@/components/video/hoverPreview'
import { pauseActiveHoverCard } from '@/components/video/hoverPreviewManager'
import { createLibraryVideoNavigationState } from '@/features/library/navigation/libraryVideoNavigation'

export function Library({ libraryIndex, folderPath = '', libraryLocation, active = true }) {
  const { isRoot, currentPath, folders, files, folderStats } = useCurrentFolder(
    libraryIndex,
    folderPath,
  )
  const location = libraryLocation
  const navigate = useNavigate()
  const navigateRef = useRef(navigate)
  navigateRef.current = navigate
  const navigateTo = useCallback((to, options) => navigateRef.current(to, options), [])
  const navigationType = useNavigationType()
  const { getLibraryEntry, saveLibraryEntry } = useLibraryNavigation()
  const libraryEntry = getLibraryEntry(location.key)
  const directVideoReturn = location.state?.directVideoReturn
  const { viewMode, setViewMode, sortBy, setSortBy, sortDirection, setSortDirection } =
    useLibraryPreferences()

  useLayoutEffect(() => {
    if (!active) return

    if (directVideoReturn) {
      if (navigationType !== 'POP') return

      const consumeDirectReturn = () => {
        navigate(
          {
            pathname: location.pathname,
            search: location.search,
            hash: location.hash,
          },
          { replace: true, state: clearDirectReturnMarker(location.state) },
        )
      }
      const frame = scrollToLibraryCard(
        directVideoReturn.videoId,
        window,
        document,
        consumeDirectReturn,
      )
      if (frame === null) return
      return () => window.cancelAnimationFrame(frame)
    }

    const frame = restoreLibraryScroll(libraryEntry, location.pathname, window)
    if (frame === false || frame === null) return
    return () => window.cancelAnimationFrame(frame)
  }, [
    active,
    directVideoReturn,
    libraryEntry,
    location.hash,
    location.key,
    location.pathname,
    location.search,
    location.state,
    navigate,
    navigationType,
  ])

  const sortedContent = useMemo(
    () =>
      sortLibraryContent({
        folders,
        files,
        folderStats,
        criterion: sortBy,
        direction: sortDirection,
      }),
    [folders, files, folderStats, sortBy, sortDirection],
  )

  const handleOpenVideo = useCallback(
    (video) => {
      const id = video.id || video.videoId
      pauseActiveHoverCard()
      const playbackStartTime = window.performance?.now?.()
      if (!video.directPlaybackUrl && isHlsSource(video.url)) void preloadHls()

      saveLibraryEntry(location.key, {
        entryKey: location.key,
        pathname: location.pathname,
        search: location.search,
        hash: location.hash,
        folderPath: currentPath,
        scrollY: window.scrollY,
      })
      navigateTo(videoPath(id), {
        state: createLibraryVideoNavigationState({
          libraryOriginKey: location.key,
          folderPath: currentPath,
          sortBy,
          sortDirection,
          playbackStartTime,
        }),
      })
    },
    [
      currentPath,
      location.hash,
      location.key,
      location.pathname,
      location.search,
      navigateTo,
      saveLibraryEntry,
      sortBy,
      sortDirection,
    ],
  )

  const isEmpty = folders.length === 0 && files.length === 0

  return (
    <div className="flex flex-col gap-6">
      <LibraryViewControls
        viewMode={viewMode}
        onViewModeChange={setViewMode}
        sortBy={sortBy}
        onSortByChange={setSortBy}
        sortDirection={sortDirection}
        onSortDirectionChange={setSortDirection}
      />

      {isRoot ? <Hero /> : <Breadcrumb currentPath={currentPath} />}

      {isEmpty ? (
        <EmptyView />
      ) : (
        <>
          <FolderGrid
            folders={sortedContent.folders}
            basePath={currentPath}
            viewMode={viewMode}
            navigateTo={navigateTo}
          />
          <VideoGrid
            videos={sortedContent.files}
            viewMode={viewMode}
            onOpenVideo={handleOpenVideo}
          />
        </>
      )}
    </div>
  )
}
