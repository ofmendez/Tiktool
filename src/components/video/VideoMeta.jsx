import { LocalIcon, NetworkIcon } from '@/components/layout/Icons'

export function VideoMeta({ video }) {
  const isNetwork = video.sourceType === 'network'
  return (
    <div className="p-4 flex-1 flex flex-col justify-end">
      <h3
        className="text-white font-medium text-[15px] sm:text-base leading-tight line-clamp-2"
        title={video.name}
      >
        {video.name}
      </h3>
      <p className="text-gray-400 text-xs sm:text-sm mt-1 flex items-center gap-1.5">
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
