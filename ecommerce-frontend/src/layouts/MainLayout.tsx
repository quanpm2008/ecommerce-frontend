import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect } from 'react'
import { Outlet, useLocation, useNavigate, useSearchParams } from 'react-router'
import { CustomerLinksProvider, CustomerShell, defaultCustomerLinks, type NavbarUser } from '../components/customer'
import { AssistantWidget } from '../features/assistant'
import NotificationDropdown, { type NotificationAudience } from '../features/notifications/NotificationDropdown'
import * as cartApi from '../services/api/cart'
import * as catalogApi from '../services/api/catalog'
import { ApiError } from '../services/api/client'
import { logout } from '../services/api/identity'
import * as notificationsApi from '../services/api/notifications'
import { useSession } from '../services/session'
import { isCustomerPaymentBlocked } from '../types'

/** Customer app frame: real navbar (guest, customer, or visiting seller/admin) + footer around every page. */
export default function MainLayout() {
  const current = useSession()
  const navigate = useNavigate()
  const location = useLocation()
  const queryClient = useQueryClient()
  const [searchParams] = useSearchParams()
  const profile = current?.profile
  const accountType = current?.accountType ?? profile?.accountType
  const isAdmin = Boolean(profile && (accountType === 'ADMIN' || profile.roles.includes('ADMIN')))
  const isSeller = Boolean(
    profile && !isAdmin && (accountType === 'SELLER' || profile.roles.includes('SELLER') || profile.sellerProfile),
  )
  const isCustomer = Boolean(profile?.customerProfile && !isAdmin && !isSeller)
  const audience: NotificationAudience = isAdmin ? 'admin' : isSeller ? 'seller' : 'customer'

  const navbarUser: NavbarUser | null = !profile
    ? null
    : isSeller
      ? {
          fullName: profile.fullName || profile.sellerProfile?.sellerName || 'Gian hàng',
          role: 'seller',
          avatarUrl: profile.avatarUrl ?? profile.sellerProfile?.logoUrl,
          sellerId: profile.sellerProfile?.sellerId ?? null,
        }
      : isAdmin
        ? {
            fullName: profile.fullName || 'Quản trị viên',
            role: 'admin',
            avatarUrl: profile.avatarUrl,
          }
        : isCustomer
          ? {
              fullName: profile.fullName,
              role: 'customer',
              avatarUrl: profile.avatarUrl,
            }
          : null

  useEffect(() => {
    if (!location.hash) {
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' })
    }
  }, [location.pathname, location.search, location.hash])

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
    enabled: Boolean(navbarUser),
    refetchInterval: 30_000,
    retry: retryTransient503,
    retryDelay: (attempt) => 800 * (attempt + 1),
  })

  return (
    <CustomerLinksProvider value={{ sellerChannel: isSeller ? '/seller' : defaultCustomerLinks.sellerChannel }}>
      <CustomerShell
        user={navbarUser}
        unreadCount={unread.data?.unreadCount ?? 0}
        notificationsSlot={
          <NotificationDropdown audience={audience} unreadCount={unread.data?.unreadCount ?? 0} variant="navbar" />
        }
        cartCount={isCustomer ? (cartSummary.data?.lineCount ?? 0) : 0}
        paymentBlocked={isCustomer && isCustomerPaymentBlocked(profile)}
        searchQuery={searchParams.get('q') ?? ''}
        fetchSuggestions={catalogApi.searchProductSuggestions}
        onSearch={(q) => {
          const trimmed = q.trim()
          navigate(trimmed ? `/search?q=${encodeURIComponent(trimmed)}` : '/search')
        }}
        onLogout={async () => {
          await logout().catch(() => undefined)
          queryClient.clear()
          navigate(isSeller ? '/seller/login' : isAdmin ? '/admin/login' : '/')
        }}
      >
        <Outlet />
        <AssistantWidget portal="storefront" />
      </CustomerShell>
    </CustomerLinksProvider>
  )
}
