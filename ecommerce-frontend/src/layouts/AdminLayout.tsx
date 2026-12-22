import {
  IconBox,
  IconCash,
  IconCategory,
  IconChevronDown,
  IconLayoutDashboard,
  IconLogout,
  IconSettings,
  IconUserCheck,
  IconUsers,
} from '@tabler/icons-react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef, useState } from 'react'
import { Link, Outlet, useNavigate } from 'react-router'
import Avatar from '../components/ui/Avatar'
import SidebarItem from '../components/ui/SidebarItem'
import Tag from '../components/ui/Tag'
import ThemeToggle from '../components/ui/ThemeToggle'
import NotificationDropdown from '../features/notifications/NotificationDropdown'
import * as identityApi from '../services/api/identity'
import * as notificationsApi from '../services/api/notifications'
import { session, useSession } from '../services/session'
import { initials } from '../utils/format'

const ADMIN_NAV = [
  { to: '/admin', end: true, label: 'Tổng quan', shortLabel: 'Tổng quan', icon: IconLayoutDashboard },
  { to: '/admin/users', end: false, label: 'Người dùng', shortLabel: 'Người dùng', icon: IconUsers },
  { to: '/admin/seller-approvals', end: false, label: 'Duyệt người bán', shortLabel: 'Duyệt bán', icon: IconUserCheck },
  { to: '/admin/products', end: false, label: 'Sản phẩm', shortLabel: 'Sản phẩm', icon: IconBox },
  { to: '/admin/categories', end: false, label: 'Danh mục', shortLabel: 'Danh mục', icon: IconCategory },
  { to: '/admin/orders', end: false, label: 'Đơn & khoản tiền', shortLabel: 'Đơn & tiền', icon: IconCash },
  { to: '/admin/account', end: false, label: 'Tài khoản', shortLabel: 'Tài khoản', icon: IconSettings },
] as const

/**
 * Admin Portal shell (Section IV).
 */
export default function AdminLayout() {
  const current = useSession()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [menuOpen, setMenuOpen] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)

  const profile = current?.profile
  const fullName = profile?.fullName || 'Quản trị viên'

  const unread = useQuery({
    queryKey: ['notifications', 'unread-count'],
    queryFn: notificationsApi.getUnreadNotificationCount,
    enabled: Boolean(profile),
    refetchInterval: 30_000,
    retry: false,
  })
  const unreadCount = unread.data?.unreadCount ?? 0

  useEffect(() => {
    identityApi.getMe().then(session.setProfile, () => undefined)
  }, [])

  useEffect(() => {
    if (!menuOpen) return
    const onMouseDown = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuOpen(false)
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false)
    }
    window.addEventListener('mousedown', onMouseDown)
    window.addEventListener('keydown', onKeyDown)
    return () => {
      window.removeEventListener('mousedown', onMouseDown)
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [menuOpen])

  const handleLogout = async () => {
    setMenuOpen(false)
    await identityApi.logout().catch(() => undefined)
    queryClient.clear()
    navigate('/admin/login', { replace: true })
  }

  return (
    <div className="flex min-h-screen flex-col bg-bg">
      <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-line bg-surface/95 px-6 backdrop-blur-sm">
        <div className="flex items-center gap-3">
          <Link to="/admin" className="flex shrink-0 items-center gap-2 text-[19px] font-bold leading-none tracking-tight text-text">
            <span
              aria-hidden
              className="flex size-6 items-center justify-center rounded-[6px] bg-[#18181b] text-[13px] font-bold leading-none text-[var(--color-hero)]"
            >
              s
            </span>
            <span>sàn.</span>
          </Link>
          <Tag tone="info">Quản trị</Tag>
        </div>

        <div className="flex items-center gap-3">
          <ThemeToggle />
          <NotificationDropdown audience="admin" unreadCount={unreadCount} variant="portal" />

          <div className="h-5 w-px bg-line" aria-hidden />

          <div className="relative" ref={menuRef}>
          <button
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            aria-expanded={menuOpen}
            className="flex items-center gap-2.5 rounded-full py-1 pl-1 pr-2 text-small font-medium text-text transition-colors hover:bg-soft"
          >
            <Avatar initials={initials(fullName)} imageUrl={profile?.avatarUrl} size="s" tone="blue" />
            <span className="hidden max-w-[220px] truncate sm:inline">Admin: {fullName}</span>
            <IconChevronDown size={15} className="text-text-3" />
          </button>

          {menuOpen && (
            <div className="absolute right-0 mt-2 w-52 rounded-card border border-line bg-surface p-1.5 drop-shadow-card">
              <div className="px-3 py-2 sm:hidden">
                <p className="truncate text-small font-medium text-text">Admin: {fullName}</p>
                {profile?.email && <p className="truncate text-caption text-text-3">{profile.email}</p>}
              </div>
              <Link
                to="/admin/account"
                onClick={() => setMenuOpen(false)}
                className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-small text-text-2 hover:bg-soft hover:text-text"
              >
                <IconSettings size={16} />
                Tài khoản
              </Link>
              <hr className="my-1 border-line" />
              <button
                type="button"
                onClick={() => void handleLogout()}
                className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-small text-danger hover:bg-danger-soft"
              >
                <IconLogout size={16} />
                Đăng xuất
              </button>
            </div>
          )}
        </div>
        </div>
      </header>

      <div className="flex flex-1">
        <aside className="hidden w-[228px] shrink-0 border-r border-line bg-surface p-3 md:block">
          <nav aria-label="Điều hướng quản trị" className="sticky top-[76px] flex flex-col gap-1">
            {ADMIN_NAV.map((item) => {
              const Icon = item.icon
              return (
                <SidebarItem key={item.to} to={item.to} end={item.end} icon={<Icon size={18} />}>
                  {item.label}
                </SidebarItem>
              )
            })}
          </nav>
        </aside>

        <main className="min-w-0 flex-1 bg-bg p-6 lg:p-8">
          <div className="mx-auto flex max-w-[1160px] flex-col gap-6">
            <nav className="flex gap-2 overflow-x-auto pb-1 md:hidden" aria-label="Điều hướng nhanh">
              {ADMIN_NAV.map((item) => (
                <Link
                  key={item.to}
                  to={item.to}
                  className="shrink-0 rounded-full border border-line bg-surface px-3.5 py-1.5 text-small text-text-2 hover:border-text hover:text-text"
                >
                  {item.shortLabel}
                </Link>
              ))}
            </nav>

            <Outlet />
          </div>
        </main>
      </div>
    </div>
  )
}
