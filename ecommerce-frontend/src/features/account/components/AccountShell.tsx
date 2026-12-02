import { IconArrowLeft, IconBell, IconEdit, IconFileText, IconLock, IconMapPin, IconUser } from '@tabler/icons-react'
import type { ReactNode } from 'react'
import { useLocation } from 'react-router'
import { PageContainer, useCustomerLinks } from '../../../components/customer'
import AppLink from '../../../components/ui/AppLink'
import Avatar from '../../../components/ui/Avatar'
import SidebarItem from '../../../components/ui/SidebarItem'
import { initials } from '../../../utils/format'

/**
 * Left account menu shared by II.8, II.10, II.10b, II.10c, II.11.
 * "Đổi mật khẩu" is hidden for Google accounts (II.10c note).
 */
export default function AccountShell({
  fullName,
  canChangePassword = true,
  title,
  action,
  children,
}: {
  fullName: string
  canChangePassword?: boolean
  /** Page heading (H1) next to the menu. */
  title: string
  /** Right side of the heading row, e.g. "Thêm địa chỉ". */
  action?: ReactNode
  children: ReactNode
}) {
  const links = useCustomerLinks()
  // Sent by II.7/II.7b when the profile is incomplete (UC-B04, B10): offer the way back.
  const returnTo = (useLocation().state as { returnTo?: { href: string; label: string } } | null)?.returnTo

  return (
    <PageContainer className="flex flex-col gap-6 pb-14 pt-8 lg:flex-row lg:items-start lg:gap-8">
      <aside className="flex shrink-0 flex-col gap-1 lg:w-[232px]">
        <div className="flex items-center gap-3 pb-4">
          <Avatar size="m" initials={initials(fullName)} />
          <div className="flex min-w-0 flex-col">
            <p className="truncate text-body font-medium text-text">{fullName}</p>
            <AppLink href={links.account} className="flex items-center gap-1 text-caption text-text-3 hover:text-text">
              <IconEdit aria-hidden size={14} />
              Sửa hồ sơ
            </AppLink>
          </div>
        </div>
        <nav aria-label="Tài khoản" className="-mx-4 flex gap-1 overflow-x-auto px-4 whitespace-nowrap lg:mx-0 lg:flex-col lg:overflow-visible lg:px-0 [&>a]:shrink-0">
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
          <SidebarItem to={links.notifications} icon={<IconBell size={20} />}>
            Thông báo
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
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-h1 text-text">{title}</h1>
          {action}
        </div>
        {children}
      </section>
    </PageContainer>
  )
}

/** White card used for the account forms and lists. */
export function AccountCard({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`rounded-card border border-line bg-surface p-5 sm:p-6 ${className}`}>{children}</div>
}
