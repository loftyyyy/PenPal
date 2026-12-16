import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { ShieldOff } from 'lucide-react'
import { useAuth } from '../../context/auth'
import Spinner from './Spinner'
import EmptyState from './EmptyState'

// Wraps every page that needs a logged-in user.
export function ProtectedRoute() {
  const { status } = useAuth()
  const location = useLocation()

  if (status === 'loading') return <Spinner label="Restoring your session" className="h-full" />
  if (status === 'unauthenticated') {
    // A visitor opening the site root sees the introduction first; deep links go straight to sign-in.
    if (location.pathname === '/') return <Navigate to="/welcome" replace />
    return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />
  }
  return <Outlet />
}

// Admin-only pages. This hides the UI; the backend still enforces access.
export function AdminRoute() {
  const { isAdmin } = useAuth()
  if (!isAdmin) {
    return (
      <div className="ui-page mx-auto mt-12 max-w-md">
        <EmptyState icon={ShieldOff} title="Admin access required">
          Your account is an assessor account. Ask an administrator if you need access to this page.
        </EmptyState>
      </div>
    )
  }
  return <Outlet />
}
