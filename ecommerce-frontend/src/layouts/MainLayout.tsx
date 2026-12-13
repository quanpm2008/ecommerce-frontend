import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Outlet, useNavigate, useSearchParams } from 'react-router'
import { CustomerShell } from '../components/customer'
import { AssistantWidget } from '../features/assistant'
import * as cartApi from '../services/api/cart'
import { logout } from '../services/api/identity'
import * as notificationsApi from '../services/api/notifications'
import { useSession } from '../services/session'
import { isCustomerPaymentBlocked } from '../types'

/** Customer app frame: real navbar (guest or signed in) + footer around every page. */
export default function MainLayout() {
  const current = useSession()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [searchParams] = useSearchParams()
  const profile = current?.profile
  const isCustomer = Boolean(profile?.customerProfile)

  const cartSummary = useQuery({
    queryKey: ['cart', 'summary'],
    queryFn: cartApi.getCartSummary,
    enabled: isCustomer && !isCustomerPaymentBlocked(profile),
    retry: false,
  })

  const unread = useQuery({
    queryKey: ['notifications', 'unread-count'],
    queryFn: notificationsApi.getUnreadNotificationCount,
    enabled: Boolean(profile),
    refetchInterval: 30_000,
    retry: false,
  })

  return (
    <CustomerShell
      user={profile ? { fullName: profile.fullName } : null}
      unreadCount={unread.data?.unreadCount ?? 0}
      cartCount={cartSummary.data?.lineCount ?? 0}
      paymentBlocked={isCustomerPaymentBlocked(profile)}
      searchQuery={searchParams.get('q') ?? ''}
      onSearch={(q) => {
        const trimmed = q.trim()
        navigate(trimmed ? `/search?q=${encodeURIComponent(trimmed)}` : '/search')
      }}
      onLogout={async () => {
        await logout().catch(() => undefined)
        queryClient.clear()
        navigate('/')
      }}
    >
      <Outlet />
      <AssistantWidget portal="storefront" />
    </CustomerShell>
  )
}
