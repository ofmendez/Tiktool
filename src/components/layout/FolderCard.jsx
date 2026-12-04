import { memo } from 'react'
import { FolderIcon } from '@/components/layout/Icons'
import { libraryPath } from '@/config/routes'

const CARD_CLASSES = {
  large: 'flex-col gap-4 rounded-2xl p-6 text-center',
  default: 'flex-col gap-3 rounded-2xl p-5 text-center',
  comfortable: 'flex-col gap-4 rounded-2xl p-6 text-center',
  compact: 'flex-col gap-2 rounded-2xl p-3 text-center',
  list: 'flex-row justify-start gap-3 rounded-xl px-4 py-3 text-left',
}

const ICON_CLASSES = {
  large: 'h-16 w-16',
  default: 'h-14 w-14',
  comfortable: 'h-16 w-16',
  compact: 'h-10 w-10 rounded-xl',
  list: 'h-10 w-10 shrink-0 rounded-xl',
}

const GLYPH_CLASSES = {
  compact: 'h-5 w-5',
  list: 'h-5 w-5',
}

function FolderCardComponent({ name, basePath, viewMode = 'default', navigateTo }) {
  const targetPath = basePath ? `${basePath}/${name}` : name

  return (
    <a
      href={libraryPath(targetPath)}
      onClick={(event) => {
        if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
          return

        event.preventDefault()
        navigateTo(libraryPath(targetPath))
      }}
      className={`group flex items-center border border-white/10 bg-white/5 shadow-lg transition-all duration-300 hover:-translate-y-1 hover:border-indigo-500/50 hover:bg-white/10 ${CARD_CLASSES[viewMode] || CARD_CLASSES.default}`}
    >
      <div
        className={`flex items-center justify-center rounded-2xl bg-indigo-500/20 text-indigo-400 transition-transform group-hover:scale-110 ${ICON_CLASSES[viewMode] || ICON_CLASSES.default}`}
      >
        <FolderIcon className={GLYPH_CLASSES[viewMode] || 'h-7 w-7'} />
      </div>
      <h3
        className={`truncate font-medium text-white ${
          viewMode === 'compact'
            ? 'w-full px-0 text-xs'
            : viewMode === 'list'
              ? 'min-w-0 flex-1 text-left'
              : 'w-full px-2 text-sm sm:text-base'
        }`}
        title={name}
      >
        {name}
      </h3>
    </a>
  )
}

export const FolderCard = memo(FolderCardComponent)
