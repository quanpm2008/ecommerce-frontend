/**
 * Order Service (/api/v1/orders/**) and Payment Service (/api/v1/payments/**) DTOs
 * synced with order-service and payment-service source code.
 */
import type { IsoDateTime, Uuid, Vnd } from './common'
import type { Address, SellerRef } from './identity'

export type CheckoutSource = 'CART' | 'BUY_NOW'

/** Backend uses AWAITING_PAYMENT | PAID | CLOSED (with closeReason); legacy mocks may include PAYMENT_FAILED | EXPIRED | CANCELLED. */
export type CheckoutSessionStatus =
  | 'AWAITING_PAYMENT'
  | 'PAID'
  | 'CLOSED'
  | 'PAYMENT_FAILED'
  | 'EXPIRED'
  | 'CANCELLED'

export type CheckoutCloseReason = 'PAYMENT_FAILED' | 'EXPIRED'

export type OrderStatus =
  | 'AWAITING_PAYMENT'
  | 'PAYMENT_FAILED'
  | 'EXPIRED'
  | 'PAID'
  | 'PACKING'
  | 'DELIVERED'
  | 'CONFIRMED'
  | 'CANCELLED'

export type CancelledBy = 'CUSTOMER' | 'SELLER' | 'SYSTEM' | 'ADMIN'

export type CustomerCancelReason =
  | 'CHANGED_MIND'
  | 'ORDERED_BY_MISTAKE'
  | 'FOUND_BETTER_PRICE'
  | 'ADDRESS_CHANGE'
  | 'OTHER'

export type SellerRejectReason = 'DEFECTIVE' | 'OUT_OF_STOCK_ACTUAL' | 'CANNOT_DELIVER' | 'OTHER'

export type PaymentStatus = 'PENDING' | 'SUCCESS' | 'FAILED'
export type RefundStatus = 'PENDING' | 'SUCCESS' | 'FAILED'
export type RefundScope = 'ORDER' | 'FULL_CHECKOUT'
export type RefundReason = 'CUSTOMER_CANCEL' | 'SELLER_REJECT' | 'SELLER_CANCEL' | 'SELLER_TIMEOUT' | 'LATE_PAYMENT'
export type PaymentRefundState = 'NONE' | 'PARTIALLY_REFUNDED' | 'REFUNDED'
export type PaymentIssueType = 'PAYMENT_PENDING' | 'REFUND_FAILED' | 'REFUND_STUCK' | 'MANUAL_REVIEW'

export type SessionAction = 'OPEN_PAYMENT_LINK' | 'PAY' | 'CANCEL'
export type OrderAction =
  | 'PAY'
  | 'CANCEL_SESSION'
  | 'CANCEL'
  | 'CONFIRM_RECEIPT'
  | 'REVIEW'
  | 'START_PACKING'
  | 'MARK_DELIVERED'
  | 'REJECT'

export type ShippingAddress = Pick<
  Address,
  'recipientName' | 'recipientPhone' | 'provinceCode' | 'provinceName' | 'wardCode' | 'wardName' | 'addressDetail'
>

/** Short readable code when backend returns UUIDs without human-readable codes. */
export function shortOrderCode(id: string, code?: string | null): string {
  if (code) return code.startsWith('#') ? code : `#${code}`
  return `#DH-${id.slice(0, 8).toUpperCase()}`
}

export function shortCheckoutCode(id: string, code?: string | null): string {
  if (code) return code.startsWith('#') ? code : `#${code}`
  return `#TT-${id.slice(0, 8).toUpperCase()}`
}

/* ---------- Checkout (II.7, II.7b) ---------- */

export type CheckoutPreviewItem = {
  productId: Uuid
  productName: string
  coverImageUrl: string | null
  unitPriceVnd: Vnd
  quantity: number
  lineTotalVnd: Vnd
}

export type CheckoutPreviewOrder = {
  seller: SellerRef
  items: CheckoutPreviewItem[]
  orderTotalVnd: Vnd
}

export type CheckoutIssue = {
  productId: Uuid
  cartItemId: Uuid | null
  code: 'PRODUCT_NOT_SELLABLE' | 'INSUFFICIENT_STOCK' | 'QUANTITY_LIMIT_EXCEEDED'
  availableQuantity?: number
}

export type CheckoutBlocker = {
  code: 'PROFILE_INCOMPLETE' | 'CHECKOUT_PENDING_EXISTS' | 'CUSTOMER_PAYMENT_BLOCKED'
  checkoutSessionId?: Uuid
  [key: string]: unknown
}

/** POST /v1/orders/checkout/preview */
export type CheckoutPreviewRequest =
  | { source: 'CART'; cartItemIds: Uuid[] }
  | { source: 'BUY_NOW'; buyNowItem: { productId: Uuid; quantity: number } }

export type CheckoutPreview = {
  source: CheckoutSource
  orders: CheckoutPreviewOrder[]
  shippingFeeVnd: Vnd
  totalAmountVnd: Vnd
  defaultAddress: Address | null
  issues: CheckoutIssue[]
  blockers: CheckoutBlocker[]
  canPlaceOrder: boolean
  /** Signed quote token returned by order-service for POST /v1/orders/checkout/pay. */
  quoteToken?: string | null
  isSimulated: boolean
}

/** POST /v1/orders/checkout/pay (Idempotency-Key UUID header required). */
export type CheckoutPayRequest = {
  quoteToken: string
  addressId: Uuid
}

/** Legacy alias kept for preview compatibility. */
export type CreateCheckoutSessionRequest = CheckoutPreviewRequest & { addressId: Uuid }

/* ---------- Orders (II.8, II.9, II.9b) ---------- */

export type OrderSummary = {
  orderId: Uuid
  orderCode?: string
  checkoutSessionId: Uuid
  checkoutCode?: string
  seller: SellerRef
  status: OrderStatus
  totalAmountVnd: Vnd
  itemCount: number
  firstItem: { productName: string; coverImageUrl: string | null } | null
  createdAt: IsoDateTime
  paidAt: IsoDateTime | null
  refundStatus: RefundStatus | null
}

/** GET /v1/orders/checkout-sessions/{id}, /current, POST /checkout/pay. */
export type CheckoutSession = {
  checkoutSessionId: Uuid
  checkoutCode?: string
  source: CheckoutSource
  status: CheckoutSessionStatus
  closeReason?: CheckoutCloseReason | null
  paymentStatus: 'NONE' | PaymentStatus | null
  paymentUrl?: string | null
  totalAmountVnd: Vnd
  shippingFeeVnd: Vnd
  expiresAt: IsoDateTime
  paidAt: IsoDateTime | null
  shippingAddress: ShippingAddress
  orders: OrderSummary[]
  allowedActions: SessionAction[]
  isSimulated: boolean
}

export type OrderItem = {
  orderItemId: Uuid
  productId: Uuid
  productName: string
  coverImageUrl: string | null
  unitPriceVnd: Vnd
  quantity: number
  lineTotalVnd: Vnd
}

export type OrderTimelineEntry = {
  status: OrderStatus
  at: IsoDateTime
  actor: CancelledBy | string
}

export type OrderCancellation = {
  cancelledByType: CancelledBy
  reasonCode: CustomerCancelReason | SellerRejectReason | (string & {})
  reasonNote: string | null
  cancelledAt: IsoDateTime
}

export type Refund = {
  refundId: Uuid
  paymentId: Uuid
  orderId: Uuid | null
  scope: RefundScope
  amountVnd: Vnd
  reason: RefundReason
  status: RefundStatus
  retryCycle?: number
  retryCount: number
  customerRetryRequired?: boolean
  canRetryRefund?: boolean
  providerRefundId: string | null
  createdAt: IsoDateTime
  completedAt: IsoDateTime | null
  isSimulated: boolean
}

export type OrderReviewSummaryItem = {
  orderItemId: Uuid
  productId: Uuid
  hasReviewed: boolean
  reviewId: Uuid | null
  canReview: boolean
}

/** GET /v1/orders/me/{orderId} */
export type CustomerOrderDetail = OrderSummary & {
  shippingFeeVnd: Vnd
  items: OrderItem[]
  shippingAddress: ShippingAddress
  trackingNumber?: string | null
  sellerActionDueAt: IsoDateTime | null
  deliveredAt: IsoDateTime | null
  customerConfirmDueAt: IsoDateTime | null
  confirmedAt: IsoDateTime | null
  cancellation: OrderCancellation | null
  refund: Refund | null
  refundPendingCreation: boolean
  reviewSummary: OrderReviewSummaryItem[]
  timeline: OrderTimelineEntry[]
  allowedActions: OrderAction[]
  isSimulated: boolean
}

/** POST /v1/orders/me/{orderId}/cancel. reasonNote required when OTHER. */
export type CancelOrderRequest = {
  reasonCode: CustomerCancelReason
  reasonNote?: string
}

/** POST /v1/orders/seller/orders/{orderId}/reject. reasonNote required when OTHER. */
export type RejectOrderRequest = {
  reasonCode: SellerRejectReason
  reasonNote?: string
}

export const CUSTOMER_ORDER_TABS = [
  { key: 'all', label: 'Tất cả', statuses: [] },
  { key: 'awaiting-payment', label: 'Chờ thanh toán', statuses: ['AWAITING_PAYMENT'] },
  { key: 'processing', label: 'Đang xử lý', statuses: ['PAID', 'PACKING'] },
  { key: 'delivered', label: 'Chờ xác nhận', statuses: ['DELIVERED'] },
  { key: 'confirmed', label: 'Hoàn tất', statuses: ['CONFIRMED'] },
  { key: 'cancelled', label: 'Đã hủy / Thất bại', statuses: ['CANCELLED', 'PAYMENT_FAILED', 'EXPIRED'] },
] as const satisfies ReadonlyArray<{ key: string; label: string; statuses: readonly OrderStatus[] }>

export const SELLER_ORDER_TABS = [
  { key: 'all', label: 'Tất cả', statuses: [] },
  { key: 'paid', label: 'Chờ xử lý', statuses: ['PAID'] },
  { key: 'packing', label: 'Đang đóng gói', statuses: ['PACKING'] },
  { key: 'delivered', label: 'Đã giao – chờ khách xác nhận', statuses: ['DELIVERED'] },
  { key: 'confirmed', label: 'Đã xác nhận', statuses: ['CONFIRMED'] },
  { key: 'cancelled', label: 'Đã hủy', statuses: ['CANCELLED'] },
] as const satisfies ReadonlyArray<{ key: string; label: string; statuses: readonly OrderStatus[] }>

/* ---------- Seller Orders & Inventory (III.2, III.3, III.4b) ---------- */

export type SellerOrderSummary = {
  orderId: Uuid
  checkoutSessionId: Uuid
  status: OrderStatus
  totalAmountVnd: Vnd
  paidAt: IsoDateTime | null
  sellerActionDueAt: IsoDateTime | null
  customerConfirmDueAt: IsoDateTime | null
  items: Array<{ productName: string; quantity: number }>
  allowedActions: OrderAction[]
}

export type SellerOrderDetail = {
  orderId: Uuid
  checkoutSessionId: Uuid
  status: OrderStatus
  totalAmountVnd: Vnd
  shippingFeeVnd: Vnd
  items: OrderItem[]
  shippingAddress: ShippingAddress
  paidAt: IsoDateTime | null
  sellerActionDueAt: IsoDateTime | null
  deliveredAt: IsoDateTime | null
  customerConfirmDueAt: IsoDateTime | null
  confirmedAt: IsoDateTime | null
  cancellation: OrderCancellation | null
  timeline: OrderTimelineEntry[]
  allowedActions: OrderAction[]
  commissionBps: number
  commissionAmountVnd: Vnd
  sellerAmountVnd: Vnd
  isSimulated: boolean
}

export type InventoryItem = {
  productId: Uuid
  productName: string
  onHandQuantity: number
  reservedQuantity: number
  availableQuantity: number
  version: number
  updatedAt: IsoDateTime
}

export type StockMovementType = 'IMPORT' | 'MANUAL_ADJUST' | 'SOLD' | 'RESTOCK'

export type StockMovement = {
  movementId: Uuid
  movementType: StockMovementType
  quantityDelta: number
  orderItemId: Uuid | null
  orderId: Uuid | null
  actorType: 'USER' | 'SYSTEM'
  note: string | null
  createdAt: IsoDateTime
}

/* ---------- Admin Orders & Payments (IV.1, IV.8, IV.9) ---------- */

export type AdminOrderStats = {
  countByStatus: {
    PAID: number
    PACKING: number
    DELIVERED: number
    CONFIRMED: number
    CANCELLED: number
  }
  overdueSellerCount: number
  overdueCustomerCount: number
  expiredCheckoutCount: number
}

export type AdminOrderSummary = {
  orderId: Uuid
  checkoutSessionId: Uuid
  status: OrderStatus
  totalAmountVnd: Vnd
  paidAt: IsoDateTime | null
  seller: SellerRef
  createdAt: IsoDateTime
  itemCount: number
  firstItem: { productName: string; coverImageUrl: string | null } | null
  refundStatus: RefundStatus | null
  sellerActionDueAt: IsoDateTime | null
  customerConfirmDueAt: IsoDateTime | null
  customerId: Uuid
  customerName: string
}

export type AdminOrderDetail = {
  orderId: Uuid
  checkoutSessionId: Uuid
  status: OrderStatus
  totalAmountVnd: Vnd
  shippingFeeVnd: Vnd
  items: OrderItem[]
  shippingAddress: ShippingAddress
  paidAt: IsoDateTime | null
  sellerActionDueAt: IsoDateTime | null
  deliveredAt: IsoDateTime | null
  customerConfirmDueAt: IsoDateTime | null
  confirmedAt: IsoDateTime | null
  cancellation: OrderCancellation | null
  timeline: OrderTimelineEntry[]
  allowedActions: OrderAction[]
  commissionBps: number
  commissionAmountVnd: Vnd
  sellerAmountVnd: Vnd
  seller?: SellerRef
  customer: {
    customerId: Uuid
    fullName: string
    email: string
  }
  checkoutSession: {
    checkoutSessionId: Uuid
    status: CheckoutSessionStatus
    expiresAt: IsoDateTime
    paidAt: IsoDateTime | null
  }
  isSimulated: boolean
}

/* ---------- Payment (II.P1, IV.8, IV.9) ---------- */

export type Payment = {
  paymentId: Uuid
  checkoutSessionId: Uuid
  amountVnd: Vnd
  currency: 'VND' | string
  provider: string
  status: PaymentStatus
  collectionClosedAt?: IsoDateTime | null
  providerTransactionId: string | null
  errorCode: string | null
  refundedAmountVnd: Vnd
  refundState: PaymentRefundState
  paymentUrl?: string | null
  expiresAt?: IsoDateTime | null
  createdAt: IsoDateTime
  completedAt: IsoDateTime | null
  isSimulated: boolean
}

export type AdminPaymentView = Payment & {
  refunds: Refund[]
  manualNote: string | null
}

export type PaymentIssue = {
  issueType: PaymentIssueType
  paymentId: Uuid | null
  refundId: Uuid | null
  checkoutSessionId: Uuid | null
  orderId: Uuid | null
  amountVnd: Vnd
  since: IsoDateTime
  retryCount: number
  displayReason: string
  nextRetryAt: IsoDateTime | null
}

export type AdminPaymentSummary = {
  collectedVnd: Vnd
  refundedVnd: Vnd
  pendingRefundVnd: Vnd
  pendingPaymentCount: number
  failedRefundCount: number
  isSimulated: boolean
}
