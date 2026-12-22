import { IconArrowLeft, IconArrowRight, IconBell, IconRefresh, IconTrash } from '@tabler/icons-react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import { ApiError } from '../../services/api/client'
import * as notificationsApi from '../../services/api/notifications'
import type { NotificationItem } from '../../types'
import { cn } from '../../utils/cn'
import { formatDateTime } from '../../utils/format'
import { buttonClasses } from '../../components/ui/button-styles'
import { notificationActionLabel, notificationDestination, notificationVisual, relativeOrDate } from './notificationUtils'

export type NotificationAudience = 'customer' | 'seller' | 'admin'

export default function NotificationDropdown({
  audience,
  unreadCount,
  variant = 'navbar',
}: {
  audience: NotificationAudience
  unreadCount: number
  variant?: 'navbar' | 'portal'
}) {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [open, setOpen] = useState(false)
  const [unreadOnly, setUnreadOnly] = useState(false)
  const [size, setSize] = useState(20)
  const [markingAll, setMarkingAll] = useState(false)
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [selectedItem, setSelectedItem] = useState<NotificationItem | null>(null)
  const containerRef = useRef<HTMLDivElement>(null)

  const closeDropdown = () => {
    setOpen(false)
    setSelectedItem(null)
  }

  useEffect(() => {
    if (!open) return
    const handleMouseDown = (event: MouseEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) {
        setOpen(false)
        setSelectedItem(null)
      }
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false)
        setSelectedItem(null)
      }
    }
    document.addEventListener('mousedown', handleMouseDown)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('mousedown', handleMouseDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [open])

  const list = useQuery({
    queryKey: ['notifications', 'dropdown', { unreadOnly, size }],
    queryFn: () => notificationsApi.listNotifications({ unreadOnly, page: 1, size }),
    enabled: open,
    retry: (count, error) => error instanceof ApiError && error.status === 503 && count < 2,
    retryDelay: (attempt) => 800 * (attempt + 1),
  })

  const items = list.data?.data ?? []
  const meta = list.data?.meta
  const canMarkAll = unreadCount > 0 || items.some((item) => !item.isRead)

  const invalidateNotifications = () => {
    void queryClient.invalidateQueries({ queryKey: ['notifications'] })
  }

  const handleSelectItem = async (item: NotificationItem) => {
    setSelectedItem({ ...item, isRead: true })
    if (!item.isRead) {
      await notificationsApi.markNotificationRead(item.notificationId).catch(() => undefined)
      invalidateNotifications()
    }
  }

  const handleMarkAllRead = async () => {
    if (markingAll) return
    setMarkingAll(true)
    await notificationsApi.markAllNotificationsRead().catch(() => undefined)
    setMarkingAll(false)
    invalidateNotifications()
  }

  const handleDelete = async (notificationId: string) => {
    if (deletingId) return
    setDeletingId(notificationId)
    await notificationsApi.deleteNotification(notificationId).catch(() => undefined)
    setDeletingId(null)
    if (selectedItem?.notificationId === notificationId) {
      setSelectedItem(null)
    }
    invalidateNotifications()
  }

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={unreadCount > 0 ? `Thông báo (${unreadCount})` : 'Thông báo'}
        onClick={() => {
          if (open) {
            closeDropdown()
          } else {
            setSelectedItem(null)
            setOpen(true)
          }
        }}
        className={
          variant === 'navbar'
            ? 'relative flex size-8 items-center justify-center rounded-lg text-text transition-colors hover:bg-soft'
            : 'relative flex size-10 items-center justify-center rounded-full text-text-2 transition-colors hover:bg-soft hover:text-text'
        }
      >
        <IconBell size={20} />
        {unreadCount > 0 && (
          <span
            className={
              variant === 'navbar'
                ? 'absolute -right-0.5 -top-0.5 flex h-[17px] min-w-[17px] items-center justify-center rounded-full bg-accent px-1 text-[10.5px] font-semibold tabular-nums leading-none text-white'
                : 'absolute right-1 top-1 flex min-w-[18px] items-center justify-center rounded-full bg-accent px-1 text-[11px] font-semibold leading-[18px] text-white'
            }
          >
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Thông báo"
          className="absolute right-0 top-[calc(100%+8px)] z-50 w-[360px] max-w-[calc(100vw-24px)] overflow-hidden rounded-card border border-line bg-surface shadow-lg"
        >
          {selectedItem ? (
            (() => {
              const { Icon, bg } = notificationVisual(selectedItem.type)
              const dest = notificationDestination(audience, selectedItem)
              const isDeleting = deletingId === selectedItem.notificationId
              return (
                <div className="flex flex-col">
                  <div className="flex items-center justify-between gap-2 border-b border-line px-4 py-3">
                    <button
                      type="button"
                      onClick={() => setSelectedItem(null)}
                      className="inline-flex items-center gap-1.5 text-small font-medium text-text-2 transition-colors hover:text-text"
                    >
                      <IconArrowLeft aria-hidden size={16} />
                      Quay lại
                    </button>
                    <button
                      type="button"
                      aria-label="Xóa thông báo"
                      disabled={isDeleting}
                      onClick={() => void handleDelete(selectedItem.notificationId)}
                      className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-caption font-medium text-text-3 transition-colors hover:bg-danger-soft hover:text-danger disabled:opacity-40"
                    >
                      <IconTrash aria-hidden size={14} />
                      Xóa
                    </button>
                  </div>

                  <div className="flex max-h-[380px] flex-col gap-3.5 overflow-y-auto px-4 py-4">
                    <div className="flex items-start gap-3">
                      <span className={cn('flex size-10 shrink-0 items-center justify-center rounded-full', bg)}>
                        <Icon aria-hidden size={20} />
                      </span>
                      <div className="min-w-0 flex-1">
                        <h3 className="text-body font-semibold leading-snug text-text">{selectedItem.title}</h3>
                        <p className="mt-0.5 text-[11px] text-text-3">{formatDateTime(selectedItem.createdAt)}</p>
                      </div>
                    </div>

                    <p className="whitespace-pre-wrap break-words rounded-xl border border-line bg-soft/60 px-3.5 py-3 text-small leading-relaxed text-text-2">
                      {selectedItem.content}
                    </p>

                    {dest && (
                      <button
                        type="button"
                        onClick={() => {
                          closeDropdown()
                          navigate(dest)
                        }}
                        className={buttonClasses({ variant: 'primary', size: 's', block: true })}
                      >
                        <span>{notificationActionLabel(audience, selectedItem)}</span>
                        <IconArrowRight aria-hidden size={15} />
                      </button>
                    )}
                  </div>
                </div>
              )
            })()
          ) : (
            <>
              <div className="flex items-center justify-between gap-2 border-b border-line px-4 py-3">
                <div className="flex items-center gap-2">
                  <h2 className="text-body font-semibold text-text">Thông báo</h2>
                  {unreadCount > 0 && (
                    <span className="rounded-full bg-accent-soft px-2 py-0.5 text-[11px] font-semibold tabular-nums text-accent-dark">
                      {unreadCount} mới
                    </span>
                  )}
                </div>
                {canMarkAll && (
                  <button
                    type="button"
                    disabled={markingAll}
                    onClick={() => void handleMarkAllRead()}
                    className="text-caption font-medium text-accent transition-colors hover:text-accent-dark disabled:opacity-50"
                  >
                    {markingAll ? 'Đang xử lý…' : 'Đánh dấu đã đọc'}
                  </button>
                )}
              </div>

              <div className="flex items-center gap-1.5 border-b border-line bg-bg/40 px-4 py-2">
                <button
                  type="button"
                  onClick={() => {
                    setUnreadOnly(false)
                    setSize(20)
                  }}
                  className={cn(
                    'rounded-full px-3 py-1 text-caption font-medium transition-colors',
                    !unreadOnly ? 'bg-text text-surface' : 'text-text-2 hover:bg-soft hover:text-text',
                  )}
                >
                  Tất cả
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setUnreadOnly(true)
                    setSize(20)
                  }}
                  className={cn(
                    'rounded-full px-3 py-1 text-caption font-medium transition-colors',
                    unreadOnly ? 'bg-text text-surface' : 'text-text-2 hover:bg-soft hover:text-text',
                  )}
                >
                  Chưa đọc
                </button>
              </div>

              <div className="max-h-[380px] overflow-y-auto">
                {list.isPending ? (
                  <div className="flex flex-col gap-2.5 p-3.5" aria-busy>
                    {[0, 1, 2].map((i) => (
                      <div key={i} className="flex animate-pulse items-start gap-3">
                        <div className="size-9 shrink-0 rounded-full bg-soft" />
                        <div className="flex-1 space-y-1.5">
                          <div className="h-3.5 w-3/4 rounded bg-soft" />
                          <div className="h-3 w-full rounded bg-soft" />
                        </div>
                      </div>
                    ))}
                  </div>
                ) : list.isError ? (
                  <div className="flex flex-col items-center gap-2 px-4 py-8 text-center">
                    <p className="text-small text-text-2">Không tải được thông báo.</p>
                    <button
                      type="button"
                      onClick={() => void list.refetch()}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-line px-3 py-1.5 text-caption font-medium text-text hover:bg-soft"
                    >
                      <IconRefresh aria-hidden size={14} />
                      Thử lại
                    </button>
                  </div>
                ) : items.length === 0 ? (
                  <div className="flex flex-col items-center gap-1.5 px-4 py-10 text-center text-text-3">
                    <IconBell aria-hidden size={22} />
                    <p className="text-small text-text-2">
                      {unreadOnly ? 'Không có thông báo chưa đọc' : 'Chưa có thông báo nào'}
                    </p>
                  </div>
                ) : (
                  <div className="divide-y divide-line/60">
                    {items.map((item) => {
                      const { Icon, bg } = notificationVisual(item.type)
                      const isDeleting = deletingId === item.notificationId
                      return (
                        <div
                          key={item.notificationId}
                          className={cn(
                            'group flex items-start gap-2.5 px-3.5 py-3 transition-colors',
                            !item.isRead ? 'bg-[var(--color-hero-soft)] hover:bg-soft/80' : 'hover:bg-soft/60',
                          )}
                        >
                          <button
                            type="button"
                            onClick={() => void handleSelectItem(item)}
                            className="flex min-w-0 flex-1 items-start gap-3 text-left"
                          >
                            <span className={cn('flex size-9 shrink-0 items-center justify-center rounded-full', bg)}>
                              <Icon aria-hidden size={18} />
                            </span>
                            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                              <span className={cn('text-small text-text', !item.isRead && 'font-semibold')}>
                                {item.title}
                              </span>
                              <span className="line-clamp-2 text-caption text-text-2">{item.content}</span>
                              <span className="mt-0.5 text-[11px] text-text-3">{relativeOrDate(item.createdAt)}</span>
                            </span>
                          </button>

                          <div className="flex shrink-0 flex-col items-center gap-2 pt-0.5">
                            {!item.isRead && <span aria-label="Chưa đọc" className="size-2 rounded-full bg-accent" />}
                            <button
                              type="button"
                              aria-label="Xóa thông báo"
                              disabled={isDeleting}
                              onClick={() => void handleDelete(item.notificationId)}
                              className="rounded-full p-1 text-text-3 opacity-0 transition-opacity hover:bg-soft hover:text-danger focus:opacity-100 group-hover:opacity-100 disabled:opacity-40"
                            >
                              <IconTrash size={14} />
                            </button>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                )}
              </div>

              {meta && items.length < meta.totalItems && (
                <button
                  type="button"
                  onClick={() => setSize((prev) => Math.min(50, prev + 20))}
                  className="w-full border-t border-line bg-surface px-4 py-2.5 text-center text-caption font-medium text-accent transition-colors hover:bg-soft"
                >
                  Xem thêm thông báo
                </button>
              )}
            </>
          )}
        </div>
      )}
    </div>
  )
}
