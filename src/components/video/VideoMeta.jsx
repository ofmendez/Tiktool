import { LocalIcon, NetworkIcon } from '@/components/layout/Icons'

export function VideoMeta({ video, viewMode = 'default' }) {
  const isNetwork = video.sourceType === 'network'
  const isCompact = viewMode === 'compact'
  const isList = viewMode === 'list'

  return (
    <div
      className={`${isCompact ? 'hidden' : 'flex'} min-w-0 flex-1 flex-col ${
        isList ? 'justify-center p-3' : 'justify-end p-4'
      }`}
    >
      <h3
        className="text-white font-medium text-[15px] sm:text-base leading-tight line-clamp-2"
        title={video.name}
      >
        {video.name}
      </h3>
      <p
        className={`${isList || isCompact ? 'hidden' : 'flex'} mt-1 items-center gap-1.5 text-xs text-gray-400 sm:text-sm`}
      >
        {isNetwork ? (
          <NetworkIcon className="w-3.5 h-3.5" />
        ) : (
          <LocalIcon className="w-3.5 h-3.5" />
        )}
        {isNetwork ? 'Archivo de Red' : 'Archivo Local'}
      </p>
    </div>
  )
}
