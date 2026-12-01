import type { ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router'
import { accessDenied } from '../features/auth/integration'
import type { AuthRole } from '../features/auth'
import { useSession } from '../services/session'

const LOGIN: Record<AuthRole, string> = { customer: '/login', seller: '/seller/login', admin: '/admin/login' }

/**
 * Guards pages that need a signed-in user of a given app (customer account
 * pages, seller and admin areas): no session, or a profile that may not use
 * this app → that app's login page, which remembers where to come back.
 * The backend still checks every request; this only avoids empty screens.
 */
export default function RequireRole({ role, children }: { role: AuthRole; children: ReactNode }) {
  const current = useSession()
  const location = useLocation()
  if (!current || accessDenied(role, current.profile)) {
    return <Navigate to={LOGIN[role]} replace state={{ from: location.pathname + location.search }} />
  }
  return children
}
