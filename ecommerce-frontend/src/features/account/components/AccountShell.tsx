import { IconArrowLeft, IconEdit, IconFileText, IconLock, IconMapPin, IconUser } from '@tabler/icons-react'
import type { ReactNode } from 'react'
import { useLocation } from 'react-router'
import { PageContainer, useCustomerLinks } from '../../../components/customer'
import AppLink from '../../../components/ui/AppLink'
import Avatar from '../../../components/ui/Avatar'
import { BannerPattern } from '../../../components/ui/GeometricArt'
import SidebarItem from '../../../components/ui/SidebarItem'
import { useSession } from '../../../services/session'
import { initials } from '../../../utils/format'

/**
 * Left account menu shared by II.8, II.10, II.10b, II.10c, II.11.
 * "Đổi mật khẩu" is hidden for Google accounts (II.10c note).
 */
export default function AccountShell({
  fullName,
  avatarUrl,
  canChangePassword = true,
  title,
  action,
  children,
}: {
  fullName: string
  avatarUrl?: string | null
  canChangePassword?: boolean
  /** Page heading (H1) next to the menu. */
  title: string
  /** Right side of the heading row, e.g. "Thêm địa chỉ". */
  action?: ReactNode
  children: ReactNode
}) {
  const links = useCustomerLinks()
  const current = useSession()
  const resolvedAvatarUrl = avatarUrl ?? current?.profile?.avatarUrl
  // Sent by II.7/II.7b when the profile is incomplete (UC-B04, B10): offer the way back.
  const returnTo = (useLocation().state as { returnTo?: { href: string; label: string } } | null)?.returnTo

  return (
    <div className="flex flex-col">
      <div className="relative overflow-hidden border-b border-[var(--color-hero-border)] bg-[var(--color-hero-soft)] py-4">
        <BannerPattern variant="soft" className="absolute inset-y-0 right-0 h-full w-[380px]" />
        <PageContainer className="relative flex min-h-10 flex-wrap items-center justify-between gap-3">
          <h1 className="text-h1 text-text">{title}</h1>
          {action}
        </PageContainer>
      </div>

      <PageContainer className="flex flex-col gap-6 pb-14 pt-6 lg:flex-row lg:items-start lg:gap-8">
        <aside className="flex shrink-0 flex-col gap-1 rounded-card border border-line bg-surface p-3 lg:w-[236px]">
          <div className="flex items-center gap-3 border-b border-line px-1 pb-3.5 mb-1">
            <Avatar size="m" initials={initials(fullName)} imageUrl={resolvedAvatarUrl} />
            <div className="flex min-w-0 flex-col">
              <p className="truncate text-body font-semibold text-text">{fullName}</p>
              <AppLink href={links.account} className="flex items-center gap-1 text-caption font-medium text-accent hover:text-accent-dark">
                <IconEdit aria-hidden size={13} />
                Sửa hồ sơ
              </AppLink>
            </div>
          </div>
          <nav aria-label="Tài khoản" className="flex gap-1 overflow-x-auto whitespace-nowrap lg:flex-col lg:overflow-visible [&>a]:shrink-0">
          <SidebarItem to={links.account} end icon={<IconUser size={20} />}>
            Hồ sơ
          </SidebarItem>
          <SidebarItem to={links.addresses} icon={<IconMapPin size={20} />}>
            Địa chỉ
          </SidebarItem>
          {canChangePassword && (
            <SidebarItem to={links.changePassword} icon={<IconLock size={20} />}>
              Đổi mật khẩu
            </SidebarItem>
          )}
          <SidebarItem to={links.orders} icon={<IconFileText size={20} />}>
            Đơn mua
          </SidebarItem>
        </nav>
      </aside>

      <section className="flex min-w-0 flex-1 flex-col gap-5">
        {returnTo && (
          <AppLink
            href={returnTo.href}
            className="flex w-fit items-center gap-1.5 rounded-full bg-accent-soft px-3.5 py-1.5 text-small font-medium text-accent-dark hover:bg-accent-soft/70"
          >
            <IconArrowLeft aria-hidden size={16} />
            {returnTo.label} sau khi cập nhật
          </AppLink>
        )}
        {children}
      </section>
      </PageContainer>
    </div>
  )
}

/** White card used for the account forms and lists. */
export function AccountCard({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`rounded-card border border-line bg-surface p-5 sm:p-6 ${className}`}>{children}</div>
}
