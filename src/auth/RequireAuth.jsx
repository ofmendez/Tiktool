import { useEffect, useState } from 'react'
import { Navigate, useLocation } from 'react-router'
import { isAuthenticated } from '@/auth/auth'
import { ROUTES } from '@/config/routes'
import { LoadingView } from '@/components/feedback/States'

export function RequireAuth({ children }) {
  const location = useLocation()
  const [status, setStatus] = useState('checking')

  useEffect(() => {
    const controller = new AbortController()
    setStatus('checking')

    isAuthenticated(controller.signal)
      .then((authenticated) => setStatus(authenticated ? 'authenticated' : 'unauthenticated'))
      .catch(() => {
        if (!controller.signal.aborted) setStatus('unauthenticated')
      })

    return () => controller.abort()
  }, [location.key])

  if (status === 'checking') return <LoadingView />
  if (status === 'unauthenticated') {
    return <Navigate to={ROUTES.login} replace state={{ from: location }} />
  }

  return children
}
