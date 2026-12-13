import {
  IconBell,
  IconBox,
  IconBuildingStore,
  IconChartBar,
  IconChevronDown,
  IconExternalLink,
  IconLayoutDashboard,
  IconLogout,
  IconReceipt,
  IconWallet,
} from '@tabler/icons-react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef, useState } from 'react'
import { Link, Outlet, useNavigate } from 'react-router'
import Alert from '../components/ui/Alert'
import Avatar from '../components/ui/Avatar'
import SidebarItem from '../components/ui/SidebarItem'
import Tag from '../components/ui/Tag'
import * as identityApi from '../services/api/identity'
import * as notificationsApi from '../services/api/notifications'
import { session, useSession } from '../services/session'
import { AssistantWidget } from '../features/assistant'
import { shopInitials } from '../utils/format'

/**
 * Seller Portal shell matching Figma page 2:4 ("Kênh Người Bán").
 */
export default function SellerLayout() {
  const current = useSession()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [menuOpen, setMenuOpen] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)

  const profile = current?.profile
  const sellerProfile = profile?.sellerProfile
  const shopName = profile?.fullName || sellerProfile?.sellerName || 'Gian hàng'
  const isBanned = sellerProfile?.status === 'BANNED' || profile?.accountStatus === 'BANNED'

  // Keep seller profile fresh
  useEffect(() => {
    identityApi.getMe().then(session.setProfile, () => undefined)
  }, [])

  // Close dropdown on outside click
  useEffect(() => {
    if (!menuOpen) return
    const onClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuOpen(false)
    }
    window.addEventListener('mousedown', onClick)
    return () => window.removeEventListener('mousedown', onClick)
  }, [menuOpen])

  const unread = useQuery({
    queryKey: ['notifications', 'unread-count'],
    queryFn: notificationsApi.getUnreadNotificationCount,
    enabled: Boolean(profile),
    refetchInterval: 30_000,
    retry: false,
  })

  const unreadCount = unread.data?.unreadCount ?? 0

  const handleLogout = async () => {
    setMenuOpen(false)
    await identityApi.logout().catch(() => undefined)
    queryClient.clear()
    navigate('/seller/login', { replace: true })
  }

  return (
    <div className="flex min-h-screen flex-col bg-bg">
      <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-line bg-surface/95 px-4 backdrop-blur-sm sm:px-6">
        <div className="flex items-center gap-3">
          <Link to="/seller" className="flex shrink-0 items-center gap-2 text-[19px] font-bold leading-none tracking-tight text-text">
            <span
              aria-hidden
              className="flex size-6 items-center justify-center rounded-[6px] bg-[#18181b] text-[13px] font-bold leading-none text-[var(--color-hero)]"
            >
              s
            </span>
            <span>sàn.</span>
          </Link>
          <Tag tone="green">Kênh Người Bán</Tag>
        </div>

        <div className="flex items-center gap-3">
          <Link
            to="/seller/notifications"
            aria-label="Thông báo"
            className="relative flex size-10 items-center justify-center rounded-full text-text-2 transition-colors hover:bg-soft hover:text-text"
          >
            <IconBell size={20} />
            {unreadCount > 0 && (
              <span className="absolute right-1 top-1 flex min-w-[18px] items-center justify-center rounded-full bg-accent px-1 text-[11px] font-semibold leading-[18px] text-white">
                {unreadCount > 99 ? '99+' : unreadCount}
              </span>
            )}
          </Link>

          <div className="h-5 w-px bg-line" aria-hidden />

          <div className="relative" ref={menuRef}>
            <button
              type="button"
              onClick={() => setMenuOpen((v) => !v)}
              className="flex items-center gap-2.5 rounded-full py-1 pl-1 pr-2 text-small font-medium text-text transition-colors hover:bg-soft"
            >
              <Avatar
                initials={shopInitials(shopName)}
                imageUrl={profile?.avatarUrl ?? sellerProfile?.logoUrl}
                size="s"
                tone="green"
              />
              <span className="hidden max-w-[160px] truncate sm:inline">{shopName}</span>
              <IconChevronDown size={15} className="text-text-3" />
            </button>

            {menuOpen && (
              <div className="absolute right-0 mt-2 w-56 rounded-card border border-line bg-surface p-1.5 drop-shadow-card">
                {sellerProfile?.sellerId && (
                  <Link
                    to={`/sellers/${sellerProfile.sellerId}`}
                    onClick={() => setMenuOpen(false)}
                    className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-small text-text-2 hover:bg-soft hover:text-text"
                  >
                    <IconExternalLink size={16} />
                    Xem trang công khai
                  </Link>
                )}
                <Link
                  to="/seller/profile"
                  onClick={() => setMenuOpen(false)}
                  className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-small text-text-2 hover:bg-soft hover:text-text"
                >
                  <IconBuildingStore size={16} />
                  Hồ sơ người bán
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
          <nav aria-label="Điều hướng người bán" className="sticky top-[76px] flex flex-col gap-1">
            <SidebarItem to="/seller" end icon={<IconLayoutDashboard size={18} />}>
              Tổng quan
            </SidebarItem>
            <SidebarItem to="/seller/orders" icon={<IconReceipt size={18} />}>
              Quản lý đơn hàng
            </SidebarItem>
            <SidebarItem to="/seller/products" icon={<IconBox size={18} />}>
              Quản lý sản phẩm
            </SidebarItem>
            <SidebarItem to="/seller/revenue" icon={<IconChartBar size={18} />}>
              Doanh thu
            </SidebarItem>
            <SidebarItem to="/seller/wallet" icon={<IconWallet size={18} />}>
              Ví &amp; rút tiền
            </SidebarItem>
            <SidebarItem to="/seller/profile" icon={<IconBuildingStore size={18} />}>
              Hồ sơ người bán
            </SidebarItem>
            <SidebarItem to="/seller/notifications" icon={<IconBell size={18} />}>
              Thông báo
            </SidebarItem>
          </nav>
        </aside>

        <main className="min-w-0 flex-1 bg-[#f7f7f9] p-5 sm:p-8">
          <div className="mx-auto flex max-w-[1040px] flex-col gap-6">
            {/* Mobile quick nav */}
            <nav className="flex gap-2 overflow-x-auto pb-1 md:hidden" aria-label="Điều hướng nhanh">
              {[
                { to: '/seller', label: 'Tổng quan' },
                { to: '/seller/orders', label: 'Đơn hàng' },
                { to: '/seller/products', label: 'Sản phẩm' },
                { to: '/seller/revenue', label: 'Doanh thu' },
                { to: '/seller/wallet', label: 'Ví' },
                { to: '/seller/profile', label: 'Hồ sơ' },
                { to: '/seller/notifications', label: 'Thông báo' },
              ].map((item) => (
                <Link
                  key={item.to}
                  to={item.to}
                  className="shrink-0 rounded-full border border-line bg-surface px-3.5 py-1.5 text-small text-text-2 hover:border-text hover:text-text"
                >
                  {item.label}
                </Link>
              ))}
            </nav>

            {isBanned && (
              <Alert tone="danger">
                Tài khoản người bán đang bị hạn chế
                {sellerProfile?.banReason ? ` (${sellerProfile.banReason})` : ''}. Bạn chỉ có thể theo dõi nghĩa vụ đơn
                hàng đang mở và rút số dư khả dụng (nếu ví không bị đóng băng).
              </Alert>
            )}

            <Outlet />
          </div>
        </main>
      </div>
      <AssistantWidget portal="seller" />
    </div>
  )
}
