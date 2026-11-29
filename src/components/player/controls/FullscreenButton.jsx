export function FullscreenButton({ onToggle }) {
  return (
    <button
      onClick={onToggle}
      className="text-white hover:text-white/80 transition-transform hover:scale-110"
    >
      <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
        <path d="M7 14H5v5h5v-2H7v-3zm-2-4h2V7h3V5H5v5zm12 7h-3v2h5v-5h-2v3zM14 5v2h3v3h2V5h-5z" />
      </svg>
    </button>
  )
}
