export function Hero() {
  return (
    <div className="mb-8 sm:mb-12 relative overflow-hidden rounded-2xl sm:rounded-3xl bg-gradient-to-r from-indigo-900/40 to-purple-900/40 border border-white/5 p-6 sm:p-12">
      <div className="absolute top-0 right-0 -mt-16 -mr-16 w-64 h-64 bg-indigo-500/20 rounded-full blur-3xl"></div>
      <h2 className="text-3xl sm:text-5xl font-extrabold text-white tracking-tight relative z-10">
        Tu Biblioteca
      </h2>
      <p className="text-gray-400 mt-2 sm:mt-4 text-sm sm:text-lg max-w-xl relative z-10">
        Encuentra y reproduce todos los videos escaneados desde tu disco local.
      </p>
    </div>
  )
}
