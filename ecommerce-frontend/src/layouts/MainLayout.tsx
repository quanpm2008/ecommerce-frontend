import { Outlet, useNavigate } from 'react-router'
import { CustomerShell } from '../components/customer'
import { logout } from '../services/api/identity'
import { useSession } from '../services/session'

/** Customer app frame: real navbar (guest or signed in) + footer around every page. */
export default function MainLayout() {
  const current = useSession()
  const navigate = useNavigate()
  const profile = current?.profile

  return (
    <CustomerShell
      user={profile ? { fullName: profile.fullName } : null}
      // Notifications (II.11) and cart (II.6) are not wired yet.
      unreadCount={0}
      cartCount={0}
      paymentBlocked={profile?.customerProfile?.paymentBlocked ?? false}
      onLogout={async () => {
        await logout().catch(() => undefined)
        navigate('/')
      }}
    >
      <Outlet />
    </CustomerShell>
  )
}
