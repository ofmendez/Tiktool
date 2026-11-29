import { useState } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { login } from '@/auth/auth'
import { ROUTES } from '@/config/routes'

const COPY = {
  brandStart: 'Local',
  brandEnd: 'Stream',
  description: 'Enter your password to continue.',
  passwordLabel: 'Password',
  submit: 'Continue',
  incorrectPassword: 'Incorrect password',
}

export function Login() {
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const location = useLocation()
  const navigate = useNavigate()

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    setIsSubmitting(true)

    try {
      if (!(await login(password))) {
        setError(COPY.incorrectPassword)
        return
      }

      const from = location.state?.from
      const destination = from?.pathname === ROUTES.login ? ROUTES.home : (from ?? ROUTES.home)

      navigate(destination, { replace: true })
    } catch {
      setError('Unable to sign in. Check that the local service is available and try again.')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#09090b] px-4 font-sans text-gray-100 selection:bg-indigo-500/30">
      <section className="w-full max-w-sm rounded-2xl border border-white/10 bg-white/[0.04] p-8 shadow-2xl shadow-black/30">
        <div className="mb-8 text-center">
          <h1 className="text-2xl font-bold tracking-tight">
            {COPY.brandStart}
            <span className="text-indigo-400">{COPY.brandEnd}</span>
          </h1>
          <p className="mt-2 text-sm text-gray-400">{COPY.description}</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <label htmlFor="password" className="mb-2 block text-sm font-medium text-gray-200">
              {COPY.passwordLabel}
            </label>
            <input
              autoFocus
              autoComplete="current-password"
              id="password"
              name="password"
              onChange={(event) => setPassword(event.target.value)}
              required
              type="password"
              value={password}
              className="w-full rounded-lg border border-white/15 bg-black/30 px-3 py-2.5 text-gray-100 outline-none transition focus:border-indigo-400 focus:ring-2 focus:ring-indigo-500/30"
            />
          </div>

          {error && (
            <p role="alert" className="text-sm text-red-400">
              {error}
            </p>
          )}

          <button
            disabled={isSubmitting}
            type="submit"
            className="w-full rounded-lg bg-indigo-500 px-4 py-2.5 font-semibold text-white transition hover:bg-indigo-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-300 disabled:cursor-wait disabled:opacity-60"
          >
            {isSubmitting ? 'Signing in…' : COPY.submit}
          </button>
        </form>
      </section>
    </main>
  )
}
