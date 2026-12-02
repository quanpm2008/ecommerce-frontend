import {
  IconArrowBackUp,
  IconArrowLeft,
  IconBuildingStore,
  IconCheck,
  IconChevronRight,
  IconClock,
  IconHourglass,
  IconMapPin,
  IconRefresh,
  IconStar,
} from '@tabler/icons-react'
import { useEffect, useState } from 'react'
import { PageContainer, useCustomerLinks } from '../../../components/customer'
import Alert from '../../../components/ui/Alert'
import AppLink from '../../../components/ui/AppLink'
import Button from '../../../components/ui/Button'
import Tag from '../../../components/ui/Tag'
import {
  shortCheckoutCode,
  shortOrderCode,
  type CheckoutSession,
  type CustomerCancelReason,
  type CustomerOrderDetail,
  type OrderItem,
} from '../../../types'
import { cn } from '../../../utils/cn'
import { formatCountdown, formatDateTime, formatPhone, formatVnd } from '../../../utils/format'
import { formatAddress } from '../../account/format'
import { ListError } from '../../catalog/components/ProductGrid'
import ProductImage from '../../catalog/components/ProductImage'
import CancelOrderModal from '../components/CancelOrderModal'
import PaymentConfirmModal from '../components/PaymentConfirmModal'
import ReviewModal from '../components/ReviewModal'
import {
  cancelReasonLabel,
  cancelledByLabel,
  checkoutSessionBadge,
  customerOrderBadge,
  formatRemainingTime,
  ORDER_PROGRESS_STEPS,
  orderProgressStep,
} from '../orderStatus'

/**
 * II.9 Chi tiết đơn hàng (đã thanh toán) & II.9b (chờ thanh toán) · UC-B05, B07, B08, B09, C01.
 * Also handles returning from payment-simulator (`/checkout/:checkoutSessionId`).
 */
export default function CheckoutSessionDetailScreen({
  sessionData,
  orderDetails,
  loading,
  error,
  onRetry,
  onCancelOrder,
  onConfirmReceipt,
  onCreateReview,
  onRetryRefund,
}: {
  sessionData?: CheckoutSession
  orderDetails: CustomerOrderDetail[]
  loading?: boolean
  error?: string
  onRetry?: () => void
  onCancelOrder: (orderId: string, reasonCode: CustomerCancelReason, reasonNote?: string) => Promise<string | void>
  onConfirmReceipt: (orderId: string) => Promise<string | void>
  onCreateReview: (
    productId: string,
    payload: { orderItemId: string; rating: number; content?: string; mediaObjectKeys?: string[] },
  ) => Promise<string | void>
  onRetryRefund: (refundId: string, expectedRetryCycle: number) => Promise<string | void>
}) {
  const links = useCustomerLinks()
  const [now, setNow] = useState(() => Date.now())
  const [payModalOpen, setPayModalOpen] = useState(false)
  const [cancelTarget, setCancelTarget] = useState<CustomerOrderDetail | null>(null)
  const [reviewTarget, setReviewTarget] = useState<{ order: CustomerOrderDetail; item: OrderItem } | null>(null)
  const [confirmingOrderId, setConfirmingOrderId] = useState<string | null>(null)
  const [retryingRefundId, setRetryingRefundId] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string>()
  const [actionSuccess, setActionSuccess] = useState<string>()

  const isAwaitingPayment = sessionData?.status === 'AWAITING_PAYMENT'
  useEffect(() => {
    if (!isAwaitingPayment) return
    const timer = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(timer)
  }, [isAwaitingPayment])

  if (error) {
    return (
      <PageContainer className="py-10">
        <ListError message={error} onRetry={onRetry} />
      </PageContainer>
    )
  }

  if (loading || !sessionData) {
    return (
      <PageContainer className="flex flex-col gap-5 py-10" aria-busy>
        <div className="h-6 w-28 animate-pulse rounded bg-soft" />
        <div className="h-36 animate-pulse rounded-card bg-soft" />
        <div className="h-56 animate-pulse rounded-card bg-soft" />
      </PageContainer>
    )
  }

  const checkoutCode = shortCheckoutCode(sessionData.checkoutSessionId, sessionData.checkoutCode)
  const totalSecondsLeft = Math.max(0, Math.floor((new Date(sessionData.expiresAt).getTime() - now) / 1000))
  const totalItemCount = orderDetails.reduce(
    (sum, o) => sum + o.items.reduce((s, item) => s + item.quantity, 0),
    0,
  ) || sessionData.orders.reduce((sum, o) => sum + o.itemCount, 0)

  const sessionBadge = checkoutSessionBadge(sessionData.status, sessionData.closeReason, sessionData.orders)

  return (
    <PageContainer className="flex flex-col gap-5 pb-14 pt-8">
      <AppLink href={links.orders} className="inline-flex w-fit items-center gap-1.5 text-small text-text-2 hover:text-text">
        <IconArrowLeft size={16} />
        Đơn mua
      </AppLink>

      {actionError && <Alert>{actionError}</Alert>}
      {actionSuccess && <Alert tone="success">{actionSuccess}</Alert>}

      {/* Header card: II.9b (AWAITING_PAYMENT) vs II.9 (PAID / CLOSED) */}
      {isAwaitingPayment ? (
        <section className="flex flex-col gap-5 rounded-card border border-line bg-surface p-6 md:flex-row md:items-center">
          <div className="flex size-[104px] shrink-0 flex-col items-center justify-center rounded-full border-4 border-warn text-center">
            <span className="text-h2 tabular-nums text-warn">{formatCountdown(totalSecondsLeft)}</span>
            <span className="text-caption text-text-3">còn lại</span>
          </div>

          <div className="flex min-w-0 flex-1 flex-col gap-1.5">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-h2 text-text">Thanh toán {checkoutCode}</h1>
              <Tag tone="warn">Chờ thanh toán</Tag>
            </div>
            <p className="text-small text-text-2">
              Hàng đang được giữ cho bạn. Hãy thanh toán trước khi hết thời gian giữ hàng.
            </p>
            <div className="pt-0.5">
              <Tag tone="sim" icon={<IconRefresh aria-hidden size={13} />}>
                Giả lập — không phát sinh tiền thật
              </Tag>
            </div>
          </div>

          <div className="flex flex-col items-start gap-3 md:items-end">
            <div className="md:text-right">
              <p className="text-caption text-text-3">Tổng thanh toán</p>
              <p className="text-number text-text">{formatVnd(sessionData.totalAmountVnd)}</p>
            </div>
            <div className="flex items-center gap-2.5">
              <Button
                loading={!sessionData.paymentUrl}
                disabled={totalSecondsLeft === 0}
                onClick={() => setPayModalOpen(true)}
              >
                {sessionData.paymentUrl ? 'Thanh toán' : 'Đang tạo liên kết...'}
              </Button>
            </div>
          </div>
        </section>
      ) : (
        <section className="flex flex-col gap-4 rounded-card border border-line bg-surface p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex flex-col gap-1">
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="text-h2 text-text">Thanh toán {checkoutCode}</h1>
                <Tag tone={sessionBadge.tone}>{sessionBadge.label}</Tag>
              </div>
              <p className="text-small text-text-3">
                {sessionData.orders[0]?.createdAt ? `Đặt lúc ${formatDateTime(sessionData.orders[0].createdAt)}` : ''}
                {sessionData.paidAt ? ` · Thanh toán thành công ${formatDateTime(sessionData.paidAt)}` : ''}
              </p>
            </div>
            <Tag tone="sim" icon={<IconRefresh aria-hidden size={13} />}>
              Giả lập — không phát sinh tiền thật
            </Tag>
          </div>

          <div className="flex flex-col justify-between gap-4 border-t border-line pt-4 sm:flex-row sm:items-end">
            <div className="flex items-start gap-2 text-small text-text-2">
              <IconMapPin aria-hidden size={17} className="mt-0.5 shrink-0 text-text-3" />
              <span>
                <strong className="font-medium text-text">{sessionData.shippingAddress.recipientName}</strong> ·{' '}
                {formatPhone(sessionData.shippingAddress.recipientPhone)} ·{' '}
                {formatAddress(sessionData.shippingAddress)}
              </span>
            </div>
            <div className="shrink-0 sm:text-right">
              <p className="text-caption text-text-3">Tổng thanh toán (1 lần)</p>
              <p className="text-number text-text">{formatVnd(sessionData.totalAmountVnd)}</p>
            </div>
          </div>
        </section>
      )}

      {/* Per-seller order cards */}
      {orderDetails.map((order) => {
        const badge = customerOrderBadge(order.status, order.refund?.status ?? order.refundStatus)
        const orderCode = shortOrderCode(order.orderId, order.orderCode)
        const activeSteps = orderProgressStep(order.status)
        const canCancel = order.allowedActions.includes('CANCEL')
        const canConfirm = order.allowedActions.includes('CONFIRM_RECEIPT')
        const reviewMap = new Map(order.reviewSummary.map((r) => [r.orderItemId, r]))
        const confirmRemaining = formatRemainingTime(order.customerConfirmDueAt, now)

        return (
          <article key={order.orderId} className="flex flex-col gap-4 rounded-card border border-line bg-surface p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2.5">
                <IconBuildingStore aria-hidden size={18} className="text-text" />
                <h2 className="text-h3 text-text">{order.seller.sellerName}</h2>
                <span className="text-small text-text-3">{orderCode}</span>
                <AppLink
                  href={links.seller(order.seller.sellerId)}
                  className="inline-flex items-center gap-0.5 text-small text-text-2 hover:text-accent"
                >
                  Xem shop
                  <IconChevronRight size={14} />
                </AppLink>
              </div>
              <Tag tone={badge.tone}>{badge.label}</Tag>
            </div>

            {/* 5-step progress bar for non-pending orders */}
            {!isAwaitingPayment && (
              <div className="grid grid-cols-5 gap-2" aria-label="Tiến độ đơn hàng">
                {ORDER_PROGRESS_STEPS.map((label, idx) => {
                  const done = idx < activeSteps
                  return (
                    <div key={label} className="flex flex-col gap-1.5">
                      <div className={cn('h-1 rounded-full', done ? 'bg-accent' : 'bg-soft-2')} />
                      <span className={cn('text-caption', done ? 'font-medium text-text' : 'text-text-3')}>{label}</span>
                    </div>
                  )
                })}
              </div>
            )}

            {/* Items */}
            <ul className="divide-y divide-line border-t border-line">
              {order.items.map((item) => {
                const reviewInfo = reviewMap.get(item.orderItemId)
                return (
                  <li key={item.orderItemId} className="flex flex-wrap items-center gap-3.5 py-3.5">
                    <ProductImage src={item.coverImageUrl} className="size-14 shrink-0 rounded-[10px]" iconSize={18} />
                    <div className="min-w-0 flex-1">
                      <AppLink
                        href={links.product(item.productId)}
                        className="text-body font-medium text-text hover:text-accent"
                      >
                        {item.productName}
                      </AppLink>
                      <p className="text-caption text-text-3">{formatVnd(item.unitPriceVnd)} / sản phẩm</p>
                    </div>
                    <span className="text-small text-text-3">x{item.quantity}</span>
                    <span className="min-w-[96px] text-right text-price text-text">{formatVnd(item.lineTotalVnd)}</span>
                    {reviewInfo?.canReview && !reviewInfo.hasReviewed && (
                      <Button
                        variant="secondary"
                        size="s"
                        icon={<IconStar size={15} />}
                        onClick={() => setReviewTarget({ order, item })}
                      >
                        Đánh giá
                      </Button>
                    )}
                    {reviewInfo?.hasReviewed && (
                      <span className="inline-flex items-center gap-1 text-caption font-medium text-accent">
                        <IconCheck size={14} /> Đã đánh giá
                      </span>
                    )}
                  </li>
                )
              })}
            </ul>

            {/* Cancellation & refund callout */}
            {order.cancellation && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-warn-soft px-4 py-3 text-small text-warn">
                <div className="flex items-start gap-2.5">
                  <IconArrowBackUp aria-hidden size={18} className="mt-0.5 shrink-0" />
                  <div>
                    <p>
                      <strong>{cancelledByLabel(order.cancellation.cancelledByType)}</strong> –{' '}
                      {cancelReasonLabel(order.cancellation.reasonCode)}
                      {order.cancellation.reasonNote ? `: ${order.cancellation.reasonNote}` : ''}.
                    </p>
                    {order.refund ? (
                      <p className="mt-0.5">
                        {order.refund.status === 'SUCCESS'
                          ? `Đã hoàn ${formatVnd(order.refund.amountVnd)} về bạn (giả lập).`
                          : order.refund.status === 'FAILED'
                            ? `Hoàn tiền ${formatVnd(order.refund.amountVnd)} thất bại.`
                            : `Đang hoàn ${formatVnd(order.refund.amountVnd)} về bạn (giả lập).`}
                      </p>
                    ) : order.refundPendingCreation ? (
                      <p className="mt-0.5">Đang khởi tạo yêu cầu hoàn tiền (giả lập)...</p>
                    ) : null}
                  </div>
                </div>
                {order.refund?.canRetryRefund && (
                  <Button
                    size="s"
                    variant="secondary"
                    loading={retryingRefundId === order.refund.refundId}
                    onClick={async () => {
                      if (!order.refund) return
                      setActionError(undefined)
                      setActionSuccess(undefined)
                      setRetryingRefundId(order.refund.refundId)
                      const err = await onRetryRefund(order.refund.refundId, order.refund.retryCycle ?? 0)
                      setRetryingRefundId(null)
                      if (err) setActionError(err)
                      else setActionSuccess('Đã gửi yêu cầu thử lại hoàn tiền.')
                    }}
                  >
                    Thử lại hoàn tiền
                  </Button>
                )}
              </div>
            )}

            {/* Footer: deadline hint + order actions */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-3">
              <div className="flex items-center gap-2 text-small text-text-2">
                {order.status === 'PAID' || order.status === 'PACKING' ? (
                  order.sellerActionDueAt ? (
                    <>
                      <IconClock aria-hidden size={16} className="text-text-3" />
                      <span>Người bán phải giao hoặc từ chối trước {formatDateTime(order.sellerActionDueAt)}</span>
                    </>
                  ) : (
                    <span>Tổng đơn: {formatVnd(order.totalAmountVnd)}</span>
                  )
                ) : order.status === 'DELIVERED' && confirmRemaining ? (
                  <>
                    <IconHourglass aria-hidden size={16} className="text-text-3" />
                    <span>Tự động xác nhận ({confirmRemaining.text}) nếu bạn không phản hồi</span>
                  </>
                ) : (
                  <span>
                    Tổng đơn: <strong className="font-medium text-text">{formatVnd(order.totalAmountVnd)}</strong>
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2.5">
                {canCancel && (
                  <Button variant="secondary" size="s" onClick={() => setCancelTarget(order)}>
                    Hủy đơn
                  </Button>
                )}
                {canConfirm && (
                  <Button
                    size="s"
                    loading={confirmingOrderId === order.orderId}
                    onClick={async () => {
                      setActionError(undefined)
                      setActionSuccess(undefined)
                      setConfirmingOrderId(order.orderId)
                      const err = await onConfirmReceipt(order.orderId)
                      setConfirmingOrderId(null)
                      if (err) setActionError(err)
                      else setActionSuccess(`Đã xác nhận nhận hàng cho đơn ${orderCode}.`)
                    }}
                  >
                    Đã nhận hàng
                  </Button>
                )}
              </div>
            </div>
          </article>
        )
      })}

      {/* II.P1 Payment Confirm Modal */}
      <PaymentConfirmModal
        open={payModalOpen}
        checkoutCode={checkoutCode}
        orderCount={sessionData.orders.length}
        itemCount={totalItemCount}
        totalAmountVnd={sessionData.totalAmountVnd}
        paymentUrl={sessionData.paymentUrl}
        onClose={() => setPayModalOpen(false)}
      />

      {/* II.P2 Cancel Order Modal */}
      <CancelOrderModal
        open={cancelTarget !== null}
        orderCode={cancelTarget ? shortOrderCode(cancelTarget.orderId, cancelTarget.orderCode) : ''}
        sellerName={cancelTarget?.seller.sellerName ?? ''}
        itemCount={cancelTarget?.itemCount ?? 0}
        totalAmountVnd={cancelTarget?.totalAmountVnd ?? 0}
        paid={Boolean(cancelTarget?.paidAt)}
        onClose={() => setCancelTarget(null)}
        onSubmit={async (reasonCode, reasonNote) => {
          if (!cancelTarget) return
          setActionError(undefined)
          setActionSuccess(undefined)
          const err = await onCancelOrder(cancelTarget.orderId, reasonCode, reasonNote)
          if (!err) setActionSuccess('Đã hủy đơn hàng.')
          return err
        }}
      />

      {/* II.P3 Review Modal */}
      <ReviewModal
        open={reviewTarget !== null}
        productName={reviewTarget?.item.productName ?? ''}
        coverImageUrl={reviewTarget?.item.coverImageUrl ?? null}
        orderCode={reviewTarget ? shortOrderCode(reviewTarget.order.orderId, reviewTarget.order.orderCode) : ''}
        sellerName={reviewTarget?.order.seller.sellerName ?? ''}
        onClose={() => setReviewTarget(null)}
        onSubmit={async (payload) => {
          if (!reviewTarget) return
          setActionError(undefined)
          setActionSuccess(undefined)
          const err = await onCreateReview(reviewTarget.item.productId, {
            orderItemId: reviewTarget.item.orderItemId,
            ...payload,
          })
          if (!err) setActionSuccess('Cảm ơn bạn đã gửi đánh giá!')
          return err
        }}
      />
    </PageContainer>
  )
}
