import { IconBuildingStore, IconClock, IconReceipt } from '@tabler/icons-react'
import { useEffect, useState } from 'react'
import { useCustomerLinks } from '../../../components/customer'
import AppLink from '../../../components/ui/AppLink'
import { buttonClasses } from '../../../components/ui/button-styles'
import EmptyState from '../../../components/ui/EmptyState'
import Pagination from '../../../components/ui/Pagination'
import Tag from '../../../components/ui/Tag'
import {
  CUSTOMER_ORDER_TABS,
  shortCheckoutCode,
  shortOrderCode,
  type CheckoutSession,
  type OrderSummary,
  type PageMeta,
} from '../../../types'
import { cn } from '../../../utils/cn'
import { formatCountdown, formatDateTime, formatVnd } from '../../../utils/format'
import AccountShell from '../../account/components/AccountShell'
import { ListError } from '../../catalog/components/ProductGrid'
import { checkoutSessionBadge, customerOrderBadge } from '../orderStatus'

export type OrderTabKey = (typeof CUSTOMER_ORDER_TABS)[number]['key']

type GroupedCheckout = {
  checkoutSessionId: string
  checkoutCode: string
  createdAt: string
  orders: OrderSummary[]
  totalAmountVnd: number
  isAwaitingPayment: boolean
  expiresAt?: string
}

/**
 * II.8 Đơn mua · UC-B07.
 * Groups orders by checkoutSessionId, matching Figma 7:1298.
 */
export default function OrderListScreen({
  fullName,
  canChangePassword = true,
  activeTab,
  onTabChange,
  orders,
  pendingSession,
  meta,
  page,
  onPageChange,
  loading,
  error,
  onRetry,
}: {
  fullName: string
  canChangePassword?: boolean
  activeTab: OrderTabKey
  onTabChange: (tab: OrderTabKey) => void
  orders: OrderSummary[]
  pendingSession?: CheckoutSession | null
  meta?: PageMeta
  page: number
  onPageChange: (page: number) => void
  loading?: boolean
  error?: string
  onRetry?: () => void
}) {
  const links = useCustomerLinks()
  const [now, setNow] = useState(() => Date.now())

  const hasPending = Boolean(pendingSession && pendingSession.status === 'AWAITING_PAYMENT')
  useEffect(() => {
    if (!hasPending) return
    const timer = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(timer)
  }, [hasPending])

  // Group orders by checkoutSessionId preserving backend order
  const groupsMap = new Map<string, GroupedCheckout>()
  for (const order of orders) {
    const existing = groupsMap.get(order.checkoutSessionId)
    if (existing) {
      existing.orders.push(order)
      existing.totalAmountVnd += order.totalAmountVnd
      if (order.status === 'AWAITING_PAYMENT') existing.isAwaitingPayment = true
    } else {
      const matchingPending =
        pendingSession && pendingSession.checkoutSessionId === order.checkoutSessionId ? pendingSession : undefined
      groupsMap.set(order.checkoutSessionId, {
        checkoutSessionId: order.checkoutSessionId,
        checkoutCode: shortCheckoutCode(order.checkoutSessionId, order.checkoutCode ?? matchingPending?.checkoutCode),
        createdAt: order.createdAt,
        orders: [order],
        totalAmountVnd: order.totalAmountVnd,
        isAwaitingPayment: order.status === 'AWAITING_PAYMENT',
        expiresAt: matchingPending?.expiresAt,
      })
    }
  }
  const groups = Array.from(groupsMap.values())

  return (
    <AccountShell fullName={fullName} canChangePassword={canChangePassword} title="Đơn mua">
      <div className="flex items-center gap-6 overflow-x-auto border-b border-line" role="tablist">
        {CUSTOMER_ORDER_TABS.map((tab) => {
          const active = tab.key === activeTab
          return (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => onTabChange(tab.key)}
              className={cn(
                'shrink-0 border-b-2 pb-3 text-body transition-colors',
                active ? 'border-accent font-semibold text-accent-dark' : 'border-transparent text-text-2 hover:text-text',
              )}
            >
              {tab.label}
            </button>
          )
        })}
      </div>

      {error ? (
        <ListError message={error} onRetry={onRetry} />
      ) : loading ? (
        <div className="flex flex-col gap-4" aria-busy>
          {[0, 1].map((i) => (
            <div key={i} className="h-44 animate-pulse rounded-card bg-soft" />
          ))}
        </div>
      ) : groups.length === 0 ? (
        <div className="rounded-card border border-line bg-surface">
          <EmptyState
            icon={<IconReceipt size={26} />}
            title="Chưa có đơn hàng nào"
            description="Các đơn hàng bạn đặt sẽ xuất hiện tại đây để theo dõi tiến độ giao nhận."
            action={
              <AppLink href={links.home} className={buttonClasses({ variant: 'primary' })}>
                Khám phá sản phẩm
              </AppLink>
            }
          />
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          {groups.map((group) => {
            const sessionTone = group.isAwaitingPayment
              ? {
                  label: group.expiresAt
                    ? `Chờ thanh toán · còn ${formatCountdown(Math.max(0, Math.floor((new Date(group.expiresAt).getTime() - now) / 1000)))}`
                    : 'Chờ thanh toán',
                  tone: 'warn' as const,
                }
              : checkoutSessionBadge(
                  group.orders.every((o) => o.status === 'PAYMENT_FAILED')
                    ? 'PAYMENT_FAILED'
                    : group.orders.every((o) => o.status === 'EXPIRED')
                      ? 'EXPIRED'
                      : 'PAID',
                  null,
                  group.orders,
                )

            return (
              <article
                key={group.checkoutSessionId}
                className="flex flex-col gap-3 rounded-card border border-line bg-surface p-5 sm:p-6"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 pb-1">
                  <div className="flex flex-wrap items-baseline gap-2">
                    <h2 className="text-h3 text-text">Thanh toán {group.checkoutCode}</h2>
                    <span className="text-small text-text-3">
                      · {group.orders.length} đơn · {formatDateTime(group.createdAt)}
                    </span>
                  </div>
                  <Tag
                    tone={sessionTone.tone}
                    icon={group.isAwaitingPayment ? <IconClock aria-hidden size={13} /> : undefined}
                  >
                    {sessionTone.label}
                  </Tag>
                </div>

                <ul className="divide-y divide-line border-y border-line">
                  {group.orders.map((order) => {
                    const badge = customerOrderBadge(order.status, order.refundStatus)
                    return (
                      <li key={order.orderId} className="flex flex-wrap items-center justify-between gap-2 py-3">
                        <div className="flex min-w-0 items-center gap-2.5">
                          <IconBuildingStore aria-hidden size={17} className="shrink-0 text-text-3" />
                          <span className="truncate text-body font-medium text-text">{order.seller.sellerName}</span>
                          <span className="text-small text-text-3">
                            {shortOrderCode(order.orderId, order.orderCode)} · {order.itemCount} sản phẩm
                          </span>
                        </div>
                        <Tag tone={badge.tone}>{badge.label}</Tag>
                      </li>
                    )
                  })}
                </ul>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <div className="flex items-baseline gap-2.5">
                    <span className="text-small text-text-2">Tổng tiền</span>
                    <span className="text-h3 text-text">{formatVnd(group.totalAmountVnd)}</span>
                  </div>
                  <div className="flex items-center gap-2.5">
                    {group.isAwaitingPayment ? (
                      <AppLink
                        href={links.checkout(group.checkoutSessionId)}
                        className={buttonClasses({ variant: 'primary', size: 's' })}
                      >
                        Thanh toán
                      </AppLink>
                    ) : (
                      <AppLink
                        href={links.checkout(group.checkoutSessionId)}
                        className={buttonClasses({ variant: 'secondary', size: 's' })}
                      >
                        Xem chi tiết
                      </AppLink>
                    )}
                  </div>
                </div>
              </article>
            )
          })}

          {meta && meta.totalPages > 1 && (
            <Pagination page={page} totalPages={meta.totalPages} onPageChange={onPageChange} className="mt-2" />
          )}
        </div>
      )}
    </AccountShell>
  )
}
