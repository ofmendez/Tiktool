import { getPlaybackErrorMessage } from './playbackErrors'

export function ErrorOverlay({ errorKind, isSupported, onRetry, onReopenShare }) {
  return (
    <div
      role="alert"
      className="absolute inset-0 z-30 flex flex-col items-center justify-center bg-black/80 px-5 text-center text-white"
    >
      <p className="mb-4 max-w-lg text-sm leading-6">
        {getPlaybackErrorMessage(errorKind || (isSupported === false ? 'unsupported' : 'media'))}
      </p>
      {isSupported === false && (
        <p className="mb-4 text-sm text-gray-300">Formatos compatibles: MP4 y WebM.</p>
      )}
      <button
        type="button"
        onClick={onRetry}
        className="rounded-lg bg-white px-4 py-2 text-sm font-medium text-black transition-colors hover:bg-gray-200 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
      >
        Reintentar
      </button>
      {errorKind === 'session' && onReopenShare && (
        <button
          type="button"
          onClick={onReopenShare}
          className="mt-3 rounded-sm text-sm text-gray-200 underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
        >
          Volver al enlace original
        </button>
      )}
    </div>
  )
}
