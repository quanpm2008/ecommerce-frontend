import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Outlet, useNavigate, useSearchParams } from 'react-router'
import { CustomerShell } from '../components/customer'
import { AssistantWidget } from '../features/assistant'
import NotificationDropdown from '../features/notifications/NotificationDropdown'
import * as cartApi from '../services/api/cart'
import * as catalogApi from '../services/api/catalog'
import { ApiError } from '../services/api/client'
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

  const retryTransient503 = (count: number, error: unknown) => error instanceof ApiError && error.status === 503 && count < 2

  const cartSummary = useQuery({
    queryKey: ['cart', 'summary'],
    queryFn: cartApi.getCartSummary,
    enabled: isCustomer && !isCustomerPaymentBlocked(profile),
    retry: retryTransient503,
    retryDelay: (attempt) => 800 * (attempt + 1),
  })

  const unread = useQuery({
    queryKey: ['notifications', 'unread-count'],
    queryFn: notificationsApi.getUnreadNotificationCount,
    enabled: Boolean(profile),
    refetchInterval: 30_000,
    retry: retryTransient503,
    retryDelay: (attempt) => 800 * (attempt + 1),
  })

  return (
    <CustomerShell
      user={profile ? { fullName: profile.fullName } : null}
      unreadCount={unread.data?.unreadCount ?? 0}
      notificationsSlot={<NotificationDropdown audience="customer" unreadCount={unread.data?.unreadCount ?? 0} variant="navbar" />}
      cartCount={cartSummary.data?.lineCount ?? 0}
      paymentBlocked={isCustomerPaymentBlocked(profile)}
      searchQuery={searchParams.get('q') ?? ''}
      fetchSuggestions={catalogApi.searchProductSuggestions}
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
