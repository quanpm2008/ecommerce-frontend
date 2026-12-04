import {
  IconAlertTriangle,
  IconArrowBackUp,
  IconBell,
  IconCash,
  IconCircleCheck,
  IconHourglass,
  IconPackage,
  IconTrash,
  IconTruck,
} from '@tabler/icons-react'
import Button from '../../components/ui/Button'
import EmptyState from '../../components/ui/EmptyState'
import Pagination from '../../components/ui/Pagination'
import type { NotificationItem, PageMeta } from '../../types'
import { cn } from '../../utils/cn'
import { formatDate } from '../../utils/format'
import { ListError } from '../catalog/components/ProductGrid'

function notificationVisual(type: string) {
  if (type.includes('DELIVERED')) return { Icon: IconTruck, bg: 'bg-accent-soft text-accent' }
  if (type.includes('REJECTED') || type.includes('CANCELLED') || type.includes('FAILED') || type.includes('REMOVED') || type.includes('BANNED')) {
    return { Icon: IconArrowBackUp, bg: 'bg-warn-soft text-warn' }
  }
  if (type.includes('PAID') || type.includes('APPROVED') || type.includes('CONFIRMED') || type.includes('FUNDS')) {
    return { Icon: IconCircleCheck, bg: 'bg-info-soft text-info' }
  }
  if (type.includes('REFUND') || type.includes('WITHDRAWAL')) {
    return { Icon: IconCash, bg: 'bg-soft text-text-2' }
  }
  if (type.includes('AUTO_') || type.includes('EXPIRED')) {
    return { Icon: IconHourglass, bg: 'bg-soft text-text-2' }
  }
  if (type.includes('ORDER')) return { Icon: IconPackage, bg: 'bg-accent-soft text-accent' }
  return { Icon: IconAlertTriangle, bg: 'bg-soft text-text-2' }
}

function relativeOrDate(iso: string): string {
  const diffSec = Math.floor((Date.now() - new Date(iso).getTime()) / 1000)
  if (diffSec < 60) return 'Vừa xong'
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)} phút trước`
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)} giờ trước`
  return formatDate(iso)
}

/**
 * Shared notification list for Customer II.11 and Seller III.7 (UC-G01).
 */
export default function NotificationsList({
  items,
  meta,
  page,
  onPageChange,
  loading,
  error,
  onRetry,
  onSelect,
  onMarkAllRead,
  onDelete,
  markingAll,
}: {
  items: NotificationItem[]
  meta?: PageMeta
  page: number
  onPageChange: (page: number) => void
  loading?: boolean
  error?: string
  onRetry?: () => void
  onSelect: (item: NotificationItem) => void
  onMarkAllRead: () => void
  onDelete?: (notificationId: string) => void
  markingAll?: boolean
}) {
  const hasUnread = items.some((i) => !i.isRead)

  if (error) return <ListError message={error} onRetry={onRetry} />

  if (loading) {
    return (
      <div className="flex flex-col gap-3 rounded-card border border-line bg-surface p-5" aria-busy>
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-16 animate-pulse rounded-xl bg-soft" />
        ))}
      </div>
    )
  }

  if (items.length === 0) {
    return (
      <div className="rounded-card border border-line bg-surface">
        <EmptyState
          icon={<IconBell size={26} />}
          title="Chưa có thông báo nào"
          description="Khi có cập nhật về đơn hàng, hoàn tiền hoặc tài khoản, thông báo sẽ hiển thị ở đây."
        />
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-4">
      {hasUnread && (
        <div className="flex justify-end">
          <Button variant="ghost" size="s" loading={markingAll} onClick={onMarkAllRead} className="text-accent hover:text-accent-dark">
            Đánh dấu tất cả đã đọc
          </Button>
        </div>
      )}

      <div className="flex flex-col gap-2 rounded-card border border-line bg-surface p-3 sm:p-4">
        {items.map((item) => {
          const { Icon, bg } = notificationVisual(item.type)
          return (
            <div
              key={item.notificationId}
              className={cn(
                'group flex items-start gap-3.5 rounded-xl px-4 py-3.5 transition-colors',
                !item.isRead ? 'bg-[var(--color-hero-soft)] hover:bg-soft/80' : 'hover:bg-soft/50',
              )}
            >
              <button
                type="button"
                onClick={() => onSelect(item)}
                className="flex min-w-0 flex-1 items-start gap-3.5 text-left"
              >
                <span className={cn('flex size-10 shrink-0 items-center justify-center rounded-full', bg)}>
                  <Icon aria-hidden size={20} />
                </span>
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className={cn('text-body text-text', !item.isRead && 'font-medium')}>{item.title}</span>
                  <span className="text-small text-text-2">{item.content}</span>
                </span>
                <span className="flex shrink-0 flex-col items-end gap-2 pt-0.5">
                  <span className="text-caption text-text-3">{relativeOrDate(item.createdAt)}</span>
                  {!item.isRead && <span aria-label="Chưa đọc" className="size-2 rounded-full bg-accent" />}
                </span>
              </button>
              {onDelete && (
                <button
                  type="button"
                  aria-label="Xóa thông báo"
                  onClick={() => onDelete(item.notificationId)}
                  className="mt-1 rounded-full p-1.5 text-text-3 opacity-0 transition-opacity hover:bg-soft hover:text-danger focus:opacity-100 group-hover:opacity-100"
                >
                  <IconTrash size={15} />
                </button>
              )}
            </div>
          )
        })}
      </div>

      {meta && meta.totalPages > 1 && (
        <Pagination page={page} totalPages={meta.totalPages} onPageChange={onPageChange} />
      )}
    </div>
  )
}
