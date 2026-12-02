import type {
  CheckoutSessionStatus,
  CustomerCancelReason,
  OrderStatus,
  RefundStatus,
  SellerRejectReason,
} from '../../types'

export type StatusBadge = {
  label: string
  tone: 'neutral' | 'green' | 'warn' | 'danger' | 'info'
}

export function customerOrderBadge(status: OrderStatus, refundStatus?: RefundStatus | null): StatusBadge {
  switch (status) {
    case 'AWAITING_PAYMENT':
      return { label: 'Chờ thanh toán', tone: 'warn' }
    case 'PAID':
      return { label: 'Chờ người bán xử lý', tone: 'info' }
    case 'PACKING':
      return { label: 'Đang đóng gói', tone: 'info' }
    case 'DELIVERED':
      return { label: 'Đã giao — chờ bạn xác nhận', tone: 'green' }
    case 'CONFIRMED':
      return { label: 'Đã xác nhận', tone: 'neutral' }
    case 'CANCELLED':
      if (refundStatus === 'PENDING') return { label: 'Đã hủy · đang hoàn tiền', tone: 'warn' }
      if (refundStatus === 'FAILED') return { label: 'Đã hủy · hoàn tiền lỗi', tone: 'danger' }
      if (refundStatus === 'SUCCESS') return { label: 'Đã hủy · đã hoàn tiền', tone: 'neutral' }
      return { label: 'Đã hủy', tone: 'neutral' }
    case 'PAYMENT_FAILED':
      return { label: 'Thanh toán thất bại', tone: 'danger' }
    case 'EXPIRED':
      return { label: 'Hết hạn thanh toán', tone: 'neutral' }
  }
}

export function sellerOrderBadge(status: OrderStatus): StatusBadge {
  switch (status) {
    case 'PAID':
      return { label: 'Chờ xử lý', tone: 'info' }
    case 'PACKING':
      return { label: 'Đang đóng gói', tone: 'info' }
    case 'DELIVERED':
      return { label: 'Đã giao', tone: 'green' }
    case 'CONFIRMED':
      return { label: 'Đã xác nhận', tone: 'neutral' }
    case 'CANCELLED':
      return { label: 'Đã hủy', tone: 'neutral' }
    case 'AWAITING_PAYMENT':
      return { label: 'Chờ thanh toán', tone: 'warn' }
    case 'PAYMENT_FAILED':
      return { label: 'Thanh toán thất bại', tone: 'danger' }
    case 'EXPIRED':
      return { label: 'Hết hạn', tone: 'neutral' }
  }
}

export function checkoutSessionBadge(
  status: CheckoutSessionStatus,
  closeReason?: string | null,
  orders?: Array<{ status: OrderStatus }>,
): StatusBadge {
  if (status === 'AWAITING_PAYMENT') return { label: 'Chờ thanh toán', tone: 'warn' }
  if (status === 'PAYMENT_FAILED' || (status === 'CLOSED' && closeReason === 'PAYMENT_FAILED')) {
    return { label: 'Thanh toán thất bại', tone: 'danger' }
  }
  if (status === 'EXPIRED' || (status === 'CLOSED' && closeReason === 'EXPIRED')) {
    return { label: 'Hết hạn thanh toán', tone: 'neutral' }
  }
  if (status === 'CANCELLED' || status === 'CLOSED') {
    return { label: 'Đã đóng', tone: 'neutral' }
  }
  // PAID session: summarize from orders if available
  if (orders && orders.length > 0) {
    if (orders.every((o) => o.status === 'CONFIRMED')) return { label: 'Hoàn tất', tone: 'green' }
    if (orders.every((o) => o.status === 'CANCELLED')) return { label: 'Đã hủy', tone: 'neutral' }
  }
  return { label: 'Đang xử lý', tone: 'info' }
}

export const CUSTOMER_CANCEL_REASONS: ReadonlyArray<{ code: CustomerCancelReason; label: string }> = [
  { code: 'CHANGED_MIND', label: 'Đổi ý' },
  { code: 'ORDERED_BY_MISTAKE', label: 'Đặt nhầm' },
  { code: 'FOUND_BETTER_PRICE', label: 'Tìm được giá tốt hơn' },
  { code: 'ADDRESS_CHANGE', label: 'Thay đổi địa chỉ' },
  { code: 'OTHER', label: 'Khác' },
]

export const SELLER_REJECT_REASONS: ReadonlyArray<{ code: SellerRejectReason; label: string }> = [
  { code: 'DEFECTIVE', label: 'Hàng lỗi / hỏng' },
  { code: 'OUT_OF_STOCK_ACTUAL', label: 'Hết hàng thực tế' },
  { code: 'CANNOT_DELIVER', label: 'Không giao được đến địa chỉ' },
  { code: 'OTHER', label: 'Khác' },
]

export function cancelReasonLabel(code?: string | null): string {
  const found =
    CUSTOMER_CANCEL_REASONS.find((r) => r.code === code) ?? SELLER_REJECT_REASONS.find((r) => r.code === code)
  return found ? found.label : code || 'Lý do khác'
}

export function cancelledByLabel(actor?: string | null): string {
  switch (actor) {
    case 'CUSTOMER':
      return 'Bạn đã hủy đơn'
    case 'SELLER':
      return 'Người bán từ chối giao hàng'
    case 'SYSTEM':
      return 'Hệ thống tự hủy (quá hạn)'
    case 'ADMIN':
      return 'Quản trị viên hủy đơn'
    default:
      return 'Đơn đã hủy'
  }
}

/** 0..5 completed segments for the 5-step order progress bar (II.9). */
export function orderProgressStep(status: OrderStatus): number {
  switch (status) {
    case 'PAID':
      return 2
    case 'PACKING':
      return 3
    case 'DELIVERED':
      return 4
    case 'CONFIRMED':
      return 5
    default:
      return 0
  }
}

export const ORDER_PROGRESS_STEPS = ['Đã thanh toán', 'Chờ xử lý', 'Đang đóng gói', 'Đã giao', 'Đã xác nhận'] as const

/** Human-friendly remaining time until an ISO deadline (e.g. "còn 6 ngày 20 giờ", "còn 18 giờ"). */
export function formatRemainingTime(dueAt?: string | null, nowMs = Date.now()): { text: string; urgent: boolean } | null {
  if (!dueAt) return null
  const diffMs = new Date(dueAt).getTime() - nowMs
  if (!Number.isFinite(diffMs)) return null
  if (diffMs <= 0) return { text: 'Đã quá hạn', urgent: true }
  const totalHours = Math.floor(diffMs / 3_600_000)
  const days = Math.floor(totalHours / 24)
  const hours = totalHours % 24
  if (days >= 1) {
    return { text: hours > 0 ? `còn ${days} ngày ${hours} giờ` : `còn ${days} ngày`, urgent: days < 1 }
  }
  if (totalHours >= 1) {
    return { text: `còn ${totalHours} giờ`, urgent: true }
  }
  const mins = Math.max(1, Math.floor(diffMs / 60_000))
  return { text: `còn ${mins} phút`, urgent: true }
}
