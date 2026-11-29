export function ErrorOverlay({ isSupported, onRetry }) {
  return (
    <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/70 text-white">
      <p className="mb-4">Video cannot be played</p>
      {isSupported === false && (
        <p className="text-sm text-gray-300 mb-4">Supported formats: MP4, WebM</p>
      )}
      <button
        onClick={onRetry}
        className="px-4 py-2 bg-white text-black rounded-lg hover:bg-gray-200 transition-colors"
      >
        Retry
      </button>
    </div>
  )
}
