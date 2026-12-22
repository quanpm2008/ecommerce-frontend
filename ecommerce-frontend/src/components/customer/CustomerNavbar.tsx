import {
  IconBell,
  IconBuildingStore,
  IconFileText,
  IconLayoutDashboard,
  IconLogout,
  IconSearch,
  IconSettings,
  IconShoppingBag,
  IconUser,
} from '@tabler/icons-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useLocation, useNavigate, useSearchParams } from 'react-router'
import { buttonClasses } from '../ui/button-styles'
import AppLink from '../ui/AppLink'
import Avatar from '../ui/Avatar'
import Tag from '../ui/Tag'
import ThemeToggle from '../ui/ThemeToggle'
import { buildAuthHref, clearPendingProductAction } from '../../utils/authRedirect'
import { cn } from '../../utils/cn'
import { initials, shopInitials } from '../../utils/format'
import { useCustomerLinks } from './links'
import {
  ProductSearchBox,
  type SearchSuggestionFetcher,
} from './ProductSearchSuggest'

export type NavbarUserRole = 'customer' | 'seller' | 'admin'

/** Signed-in user shown in the storefront navbar; null = guest (Navbar/Guest). */
export type NavbarUser = {
  fullName: string
  role?: NavbarUserRole
  avatarUrl?: string | null
  /** Public shop ID when signed in as an approved seller. */
  sellerId?: string | null
}

export type CustomerNavbarProps = {
  user: NavbarUser | null
  /** Unread notifications (bell badge). Hidden when 0. */
  unreadCount?: number
  /** GET /cart/summary lineCount (bag badge). Hidden when 0. */
  cartCount?: number
  /** Prefills the search box; defaults to the `q` URL param (II.2/II.3). */
  searchQuery?: string
  /** Defaults to navigating to the search page. */
  onSearch?: (q: string) => void
  /** Optional live search suggestion fetcher (returns matching products + total). */
  fetchSuggestions?: SearchSuggestionFetcher
  /** Optional custom notifications trigger/dropdown (overrides the default link badge). */
  notificationsSlot?: ReactNode
  onLogout?: () => void
}

/**
 * Fresh Minimal sticky 56px white navbar (brand mark, pill search, links, guest/customer actions).
 */
export default function CustomerNavbar({
  user,
  unreadCount = 0,
  cartCount = 0,
  searchQuery,
  onSearch,
  fetchSuggestions,
  notificationsSlot,
  onLogout,
}: CustomerNavbarProps) {
  const links = useCustomerLinks()
  const location = useLocation()
  const [params] = useSearchParams()
  const query = searchQuery ?? params.get('q') ?? ''
  const currentPath = location.pathname + location.search
  const loginHref = buildAuthHref(links.login, currentPath, 'customer')
  const registerHref = buildAuthHref(links.register, currentPath, 'customer')
  const role: NavbarUserRole | null = user ? (user.role ?? 'customer') : null
  const isCustomer = role === 'customer'
  const notificationsHref =
    role === 'seller' ? '/seller/notifications' : role === 'admin' ? '/admin/notifications' : links.notifications
  const portalNav =
    role === 'seller'
      ? { href: '/seller', label: 'Kênh Người Bán' }
      : role === 'admin'
        ? { href: '/admin', label: 'Trang quản trị' }
        : { href: links.sellerChannel, label: 'Bán hàng cùng sàn' }

  return (
    <header className="sticky top-0 z-30 border-b border-line bg-surface/95 backdrop-blur-sm">
        <div className="mx-auto flex h-[56px] w-full max-w-[1280px] items-center gap-3 px-4 sm:gap-5 sm:px-6">
          <AppLink
            href={links.home}
            aria-label="sàn. — Trang chủ"
            className="flex shrink-0 items-center gap-2 text-[19px] font-bold leading-none tracking-tight text-text"
          >
            <span
              aria-hidden
              className="flex size-6 items-center justify-center rounded-[6px] bg-[#18181b] text-[13px] font-bold leading-none text-[var(--color-hero)]"
            >
              s
            </span>
            <span>sàn.</span>
          </AppLink>

          <NavbarSearch
            key={query}
            initialQuery={query}
            onSearch={onSearch}
            fetchSuggestions={fetchSuggestions}
          />

          <div className={cn('flex shrink-0 items-center', user ? 'gap-4' : 'gap-2.5 sm:gap-3.5')}>
            <nav aria-label="Khám phá" className="hidden shrink-0 items-center gap-4 text-small font-medium text-text-2 md:flex">
              <AppLink href={links.categories} className="whitespace-nowrap transition-colors hover:text-text">
                Danh mục
              </AppLink>
              <AppLink href={links.sellers} className="whitespace-nowrap transition-colors hover:text-text">
                Người bán
              </AppLink>
              <AppLink
                href={portalNav.href}
                className={cn(
                  'hidden whitespace-nowrap transition-colors hover:text-text lg:inline',
                  role === 'seller' || role === 'admin' ? 'font-semibold text-accent' : 'text-text-3',
                )}
              >
                {portalNav.label}
              </AppLink>
            </nav>

            <span aria-hidden className="hidden h-4 w-px bg-line md:block" />

            <ThemeToggle />

            {user ? (
              <>
                {notificationsSlot ?? (
                  <BadgeLink href={notificationsHref} label="Thông báo" count={unreadCount} icon={<IconBell size={20} />} />
                )}
                {isCustomer && (
                  <BadgeLink href={links.cart} label="Giỏ hàng" count={cartCount} icon={<IconShoppingBag size={20} />} />
                )}
                <AccountMenu user={user} onLogout={onLogout} />
              </>
            ) : (
              <>
                <BadgeLink href={links.cart} label="Giỏ hàng" count={0} icon={<IconShoppingBag size={20} />} />
                <AppLink
                  href={loginHref}
                  state={{ from: currentPath }}
                  onClick={() => clearPendingProductAction()}
                  className={buttonClasses({ variant: 'secondary', size: 's' })}
                >
                  Đăng nhập
                </AppLink>
                <AppLink
                  href={registerHref}
                  state={{ from: currentPath }}
                  onClick={() => clearPendingProductAction()}
                  className={cn(buttonClasses({ size: 's' }), 'max-sm:hidden')}
                >
                  Đăng ký
                </AppLink>
              </>
            )}
          </div>
      </div>
    </header>
  )
}

function NavbarSearch({
  initialQuery,
  onSearch,
  fetchSuggestions,
}: {
  initialQuery: string
  onSearch?: (q: string) => void
  fetchSuggestions?: SearchSuggestionFetcher
}) {
  const links = useCustomerLinks()
  const navigate = useNavigate()

  return (
    <ProductSearchBox
      initialQuery={initialQuery}
      fetchSuggestions={fetchSuggestions}
      onSubmitSearch={(q) => (onSearch ? onSearch(q) : navigate(links.search({ q })))}
      className="min-w-0 flex-1"
      renderForm={({ inputProps, onSubmit }) => (
        <form role="search" onSubmit={onSubmit}>
          <label className="flex h-[36px] items-center gap-2 rounded-full bg-soft px-3.5 transition-colors duration-200 focus-within:bg-surface focus-within:ring-1 focus-within:ring-text/20">
            <IconSearch aria-hidden size={16} className="shrink-0 text-text-3" />
            <input
              {...inputProps}
              placeholder="Tìm sản phẩm hoặc người bán…"
              className="min-w-0 flex-1 bg-transparent text-small text-text outline-none placeholder:text-text-3"
            />
          </label>
        </form>
      )}
    />
  )
}

function BadgeLink({ href, label, count, icon }: { href: string; label: string; count: number; icon: ReactNode }) {
  return (
    <AppLink
      href={href}
      aria-label={count > 0 ? `${label} (${count})` : label}
      className="relative flex size-8 items-center justify-center rounded-lg text-text transition-colors hover:bg-soft"
    >
      {icon}
      {count > 0 && (
        <span className="absolute -right-0.5 -top-0.5 flex h-[17px] min-w-[17px] items-center justify-center rounded-full bg-accent px-1 text-[10.5px] font-semibold tabular-nums leading-none text-white">
          {count > 99 ? '99+' : count}
        </span>
      )}
    </AppLink>
  )
}

/** Avatar opens the account menu (role-aware for customer, seller, and admin sessions). */
function AccountMenu({ user, onLogout }: { user: NavbarUser; onLogout?: () => void }) {
  const links = useCustomerLinks()
  const location = useLocation()
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const role: NavbarUserRole = user.role ?? 'customer'
  const avatarText = role === 'seller' ? shopInitials(user.fullName) : initials(user.fullName)
  const avatarTone = role === 'admin' ? 'blue' : 'green'
  const sellerStoreHref = role === 'seller' && user.sellerId ? links.seller(user.sellerId) : null
  const isOnOwnStore = Boolean(sellerStoreHref && location.pathname === sellerStoreHref)

  useEffect(() => {
    if (!open) return
    const close = (event: MouseEvent | KeyboardEvent) => {
      if (event instanceof KeyboardEvent ? event.key === 'Escape' : !ref.current?.contains(event.target as Node)) {
        setOpen(false)
      }
    }
    document.addEventListener('mousedown', close)
    document.addEventListener('keydown', close)
    return () => {
      document.removeEventListener('mousedown', close)
      document.removeEventListener('keydown', close)
    }
  }, [open])

  const itemClass = 'flex h-9 w-full items-center gap-2.5 rounded-field px-3 text-small text-text-2 hover:bg-soft hover:text-text'

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Tài khoản: ${user.fullName}`}
        onClick={() => setOpen(!open)}
        className="flex items-center gap-2 rounded-full"
      >
        <Avatar initials={avatarText} imageUrl={user.avatarUrl} tone={avatarTone} />
      </button>
      {open && (
        <div
          role="menu"
          className="absolute right-0 top-[calc(100%+8px)] w-60 rounded-card border border-line bg-surface p-1.5 drop-shadow-card"
        >
          <div className="flex items-center justify-between gap-2 px-3 pb-1.5 pt-1">
            <p className="min-w-0 truncate text-small font-semibold text-text">{user.fullName}</p>
            {role === 'seller' && <Tag tone="green">Người bán</Tag>}
            {role === 'admin' && <Tag tone="info">Quản trị</Tag>}
          </div>

          {role === 'seller' ? (
            <>
              <AppLink role="menuitem" href="/seller" className={itemClass} onClick={() => setOpen(false)}>
                <IconLayoutDashboard size={16} /> Kênh Người Bán
              </AppLink>
              <AppLink role="menuitem" href="/seller/profile" className={itemClass} onClick={() => setOpen(false)}>
                <IconUser size={16} /> Hồ sơ người bán
              </AppLink>
              {sellerStoreHref && !isOnOwnStore && (
                <AppLink role="menuitem" href={sellerStoreHref} className={itemClass} onClick={() => setOpen(false)}>
                  <IconBuildingStore size={16} /> Gian hàng của tôi
                </AppLink>
              )}
            </>
          ) : role === 'admin' ? (
            <>
              <AppLink role="menuitem" href="/admin" className={itemClass} onClick={() => setOpen(false)}>
                <IconLayoutDashboard size={16} /> Trang quản trị
              </AppLink>
              <AppLink role="menuitem" href="/admin/account" className={itemClass} onClick={() => setOpen(false)}>
                <IconSettings size={16} /> Tài khoản
              </AppLink>
            </>
          ) : (
            <>
              <AppLink role="menuitem" href={links.account} className={itemClass} onClick={() => setOpen(false)}>
                <IconUser size={16} /> Hồ sơ
              </AppLink>
              <AppLink role="menuitem" href={links.orders} className={itemClass} onClick={() => setOpen(false)}>
                <IconFileText size={16} /> Đơn mua
              </AppLink>
            </>
          )}

          {onLogout && (
            <>
              <hr className="my-1 border-line" />
              <button
                type="button"
                role="menuitem"
                className="flex h-9 w-full items-center gap-2.5 rounded-field px-3 text-left text-small text-danger hover:bg-danger-soft"
                onClick={() => {
                  setOpen(false)
                  onLogout()
                }}
              >
                <IconLogout size={16} /> Đăng xuất
              </button>
            </>
          )}
        </div>
      )}
    </div>
  )
}
