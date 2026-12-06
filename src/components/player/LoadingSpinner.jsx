export function LoadingSpinner() {
  return (
    <div
      role="status"
      aria-label="Cargando video"
      className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center bg-black/50"
    >
      <div className="w-12 h-12 border-4 border-white border-t-transparent rounded-full animate-spin" />
    </div>
  )
}
