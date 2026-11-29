import { LogoIcon, MenuIcon } from '@/components/layout/Icons'
import { Link, useNavigate } from 'react-router'
import { logout } from '@/auth/auth'
import { ROUTES } from '@/config/routes'

const LOGOUT_LABEL = 'Logout'

export function Header() {
  const navigate = useNavigate()

  async function handleLogout() {
    await logout()
    navigate(ROUTES.login, { replace: true })
  }

  return (
    <header className="sticky top-0 z-50 w-full bg-[#09090b]/80 backdrop-blur-xl border-b border-white/10">
      <div className="max-w-7xl mx-auto px-6 h-16 sm:h-20 flex items-center justify-between">
        {/* Logo */}
        <Link to="/" className="flex items-center gap-3 cursor-pointer group">
          <div className="w-8 h-8 sm:w-10 sm:h-10 bg-gradient-to-tr from-indigo-500 to-purple-600 rounded-lg sm:rounded-xl flex items-center justify-center shadow-lg shadow-indigo-500/30 group-hover:scale-105 transition-transform">
            <LogoIcon className="w-5 h-5 sm:w-6 sm:h-6 text-white" />
          </div>
          <h1 className="text-xl sm:text-2xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-white to-gray-400">
            Local<span className="text-indigo-400">Stream</span>
          </h1>
        </Link>

        {/* Desktop Menu Skeletons */}
        <nav className="flex items-center gap-3 sm:gap-6">
          <Link
            to={ROUTES.shares}
            className="rounded-lg px-2 py-2 text-sm text-gray-300 transition hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-300"
          >
            Shares
          </Link>
          <div className="group hidden cursor-pointer items-center gap-2 sm:flex">
            <div className="w-7 h-7 rounded-full bg-gradient-to-r from-pink-500 to-orange-400"></div>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="rounded-lg border border-white/10 px-3 py-2 text-sm text-gray-300 transition hover:border-white/20 hover:text-white"
          >
            {LOGOUT_LABEL}
          </button>
        </nav>

        {/* Mobile Menu Button */}
        <button className="sm:hidden text-gray-400 hover:text-white p-2">
          <MenuIcon className="w-6 h-6" />
        </button>
      </div>
    </header>
  )
}
