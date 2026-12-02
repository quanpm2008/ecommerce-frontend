import { useQueries, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router'
import AccountShell from '../../features/account/components/AccountShell'
import NotificationsList from '../../features/notifications/NotificationsList'
import { CheckoutSessionDetailScreen, OrderListScreen, type OrderTabKey } from '../../features/orders'
import * as catalogApi from '../../services/api/catalog'
import { ApiError } from '../../services/api/client'
import * as notificationsApi from '../../services/api/notifications'
import * as ordersApi from '../../services/api/orders'
import * as paymentsApi from '../../services/api/payments'
import { useSession } from '../../services/session'
import { CUSTOMER_ORDER_TABS, type CustomerOrderDetail, type NotificationItem } from '../../types'

/** II.8 Đơn mua · UC-B07 */
export function OrdersListPage() {
  const current = useSession()
  const [params, setParams] = useSearchParams()
  const tabRaw = (params.get('tab') ?? 'all') as OrderTabKey
  const activeTab: OrderTabKey = CUSTOMER_ORDER_TABS.some((t) => t.key === tabRaw) ? tabRaw : 'all'
  const page = Math.max(1, Number(params.get('page') ?? '1') || 1)
  const statuses = CUSTOMER_ORDER_TABS.find((t) => t.key === activeTab)?.statuses ?? []

  const orders = useQuery({
    queryKey: ['orders', 'me', { activeTab, page }],
    queryFn: () => ordersApi.listMyOrders({ status: statuses, page, size: 20 }),
  })

  const pendingSession = useQuery({
    queryKey: ['orders', 'checkout-session', 'current'],
    queryFn: ordersApi.getCurrentCheckoutSession,
    retry: false,
  })

  const profile = current?.profile
  if (!profile) return null

  return (
    <OrderListScreen
      fullName={profile.fullName}
      canChangePassword={profile.authMethod === 'LOCAL'}
      activeTab={activeTab}
      onTabChange={(nextTab) => {
        const next = new URLSearchParams()
        if (nextTab !== 'all') next.set('tab', nextTab)
        setParams(next)
      }}
      orders={orders.data?.data ?? []}
      pendingSession={pendingSession.data}
      meta={orders.data?.meta}
      page={page}
      onPageChange={(nextPage) => {
        const next = new URLSearchParams(params)
        if (nextPage <= 1) next.delete('page')
        else next.set('page', String(nextPage))
        setParams(next)
        window.scrollTo({ top: 0, behavior: 'smooth' })
      }}
      loading={orders.isPending}
      error={orders.isError ? 'Không tải được danh sách đơn mua. Vui lòng thử lại.' : undefined}
      onRetry={() => void orders.refetch()}
    />
  )
}

/** II.9 & II.9b Chi tiết phiên thanh toán / đơn hàng (also `/checkout/:checkoutSessionId` return page). */
export function OrderSessionDetailPage() {
  const { checkoutSessionId = '' } = useParams()
  const queryClient = useQueryClient()

  const sessionQuery = useQuery({
    queryKey: ['orders', 'checkout-session', checkoutSessionId],
    queryFn: () => ordersApi.getCheckoutSession(checkoutSessionId),
    enabled: Boolean(checkoutSessionId),
    // Poll every 3s while awaiting payment (waiting for paymentUrl or returning from payment-simulator)
    refetchInterval: (query) => (query.state.data?.status === 'AWAITING_PAYMENT' ? 3000 : false),
  })

  const orderIds = sessionQuery.data?.orders.map((o) => o.orderId) ?? []
  const orderDetailQueries = useQueries({
    queries: orderIds.map((orderId) => ({
      queryKey: ['orders', 'me', 'detail', orderId],
      queryFn: () => ordersApi.getMyOrderDetail(orderId),
      enabled: Boolean(orderId),
    })),
  })

  const orderDetails = orderDetailQueries
    .map((q) => q.data)
    .filter((d): d is CustomerOrderDetail => Boolean(d))

  const refreshAll = async () => {
    await queryClient.invalidateQueries({ queryKey: ['orders', 'checkout-session', checkoutSessionId] })
    await queryClient.invalidateQueries({ queryKey: ['orders', 'me'] })
    await queryClient.invalidateQueries({ queryKey: ['notifications'] })
  }

  return (
    <CheckoutSessionDetailScreen
      sessionData={sessionQuery.data}
      orderDetails={orderDetails}
      loading={sessionQuery.isPending || (orderIds.length > 0 && orderDetailQueries.some((q) => q.isPending))}
      error={sessionQuery.isError ? 'Không tìm thấy đơn hàng hoặc không tải được dữ liệu.' : undefined}
      onRetry={() => void refreshAll()}
      onCancelOrder={async (orderId, reasonCode, reasonNote) => {
        try {
          await ordersApi.cancelMyOrder(orderId, { reasonCode, reasonNote })
          await refreshAll()
        } catch (error) {
          return error instanceof ApiError ? error.message || 'Không hủy được đơn hàng.' : 'Không hủy được đơn hàng.'
        }
      }}
      onConfirmReceipt={async (orderId) => {
        try {
          await ordersApi.confirmMyOrderReceipt(orderId)
          await refreshAll()
        } catch (error) {
          return error instanceof ApiError ? error.message || 'Không xác nhận được đơn hàng.' : 'Không xác nhận được đơn hàng.'
        }
      }}
      onCreateReview={async (productId, payload) => {
        try {
          await catalogApi.createProductReview(productId, payload)
          await refreshAll()
        } catch (error) {
          return error instanceof ApiError ? error.message || 'Không gửi được đánh giá.' : 'Không gửi được đánh giá.'
        }
      }}
      onRetryRefund={async (refundId, expectedRetryCycle) => {
        try {
          await paymentsApi.retryRefund(refundId, expectedRetryCycle)
          await refreshAll()
        } catch (error) {
          return error instanceof ApiError ? error.message || 'Không thể thử lại hoàn tiền.' : 'Không thể thử lại hoàn tiền.'
        }
      }}
    />
  )
}

/** II.11 Thông báo khách hàng · UC-G01 */
export function CustomerNotificationsPage() {
  const current = useSession()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [page, setPage] = useState(1)
  const [markingAll, setMarkingAll] = useState(false)

  const list = useQuery({
    queryKey: ['notifications', 'me', { page }],
    queryFn: () => notificationsApi.listNotifications({ page, size: 20 }),
  })

  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: ['notifications'] })
  }

  const handleSelect = async (item: NotificationItem) => {
    if (!item.isRead) {
      await notificationsApi.markNotificationRead(item.notificationId).catch(() => undefined)
      refresh()
    }
    if (item.reference?.type === 'CHECKOUT_SESSION') {
      navigate(`/account/orders/${item.reference.id}`)
    } else if (item.reference?.type === 'ORDER' || item.reference?.type === 'REFUND') {
      navigate('/account/orders')
    } else if (item.reference?.type === 'PRODUCT') {
      navigate(`/products/${item.reference.id}`)
    }
  }

  const profile = current?.profile
  if (!profile) return null

  return (
    <AccountShell fullName={profile.fullName} canChangePassword={profile.authMethod === 'LOCAL'} title="Thông báo">
      <NotificationsList
        items={list.data?.data ?? []}
        meta={list.data?.meta}
        page={page}
        onPageChange={setPage}
        loading={list.isPending}
        error={list.isError ? 'Không tải được thông báo.' : undefined}
        onRetry={() => void list.refetch()}
        onSelect={(item) => void handleSelect(item)}
        markingAll={markingAll}
        onMarkAllRead={async () => {
          setMarkingAll(true)
          await notificationsApi.markAllNotificationsRead().catch(() => undefined)
          setMarkingAll(false)
          refresh()
        }}
        onDelete={async (id) => {
          await notificationsApi.deleteNotification(id).catch(() => undefined)
          refresh()
        }}
      />
    </AccountShell>
  )
}
