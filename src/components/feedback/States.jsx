import { ErrorIcon, EmptyIcon } from '@/components/layout/Icons'

export function LoadingView() {
  return (
    <div className="flex flex-col items-center justify-center py-20 sm:py-32">
      <div className="w-12 h-12 sm:w-16 sm:h-16 border-4 border-indigo-500/20 border-t-indigo-500 rounded-full animate-spin"></div>
      <p className="text-indigo-400 mt-6 font-medium animate-pulse sm:text-lg">
        Escaneando archivos locales...
      </p>
    </div>
  )
}

export function ErrorView({ message }) {
  return (
    <div className="bg-red-500/10 border border-red-500/20 p-6 sm:p-8 rounded-2xl sm:rounded-3xl text-center max-w-2xl mx-auto my-10 sm:my-16">
      <div className="w-12 h-12 sm:w-16 sm:h-16 bg-red-500/20 rounded-full flex items-center justify-center mx-auto mb-4">
        <ErrorIcon className="w-6 h-6 sm:w-8 sm:h-8 text-red-500" />
      </div>
      <h3 className="text-red-400 font-bold text-lg sm:text-xl">{message}</h3>
      <p className="text-red-400/80 mt-2 sm:mt-3 text-sm sm:text-base">
        Verifica que LOCAL_VIDEOS_PATH exista.
      </p>
    </div>
  )
}

export function EmptyView() {
  return (
    <div className="text-center py-20 sm:py-32 bg-white/5 border border-white/10 rounded-2xl sm:rounded-3xl backdrop-blur-sm">
      <EmptyIcon className="w-16 h-16 sm:w-20 sm:h-20 text-gray-600 mx-auto mb-4 sm:mb-6" />
      <p className="text-xl sm:text-2xl text-gray-300 font-semibold">
        No se encontraron videos disponibles.
      </p>
      <p className="text-gray-500 mt-2 sm:mt-3 text-sm sm:text-lg">
        Agrega archivos en tu carpeta local para que aparezcan aquí.
      </p>
    </div>
  )
}
