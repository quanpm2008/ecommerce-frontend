import type {
  AdminOrderDetail,
  AdminOrderStats,
  AdminOrderSummary,
  CancelOrderRequest,
  CheckoutPayRequest,
  CheckoutPreview,
  CheckoutPreviewRequest,
  CheckoutSession,
  CustomerOrderDetail,
  InventoryItem,
  OrderStatus,
  OrderSummary,
  PageMeta,
  RejectOrderRequest,
  SellerOrderDetail,
  SellerOrderSummary,
  StockMovement,
} from '../../types'
import { apiRequest, apiRequestFull, apiRequestWithMeta, buildQuery, newIdempotencyKey } from './client'

/** Order Service (/api/v1/orders/**) */
const BASE = '/v1/orders'

/* ---------- Customer Checkout & Orders (II.7, II.7b, II.8, II.9, II.9b) ---------- */

export function previewCheckout(body: CheckoutPreviewRequest) {
  return apiRequest<CheckoutPreview>(`${BASE}/checkout/preview`, { method: 'POST', body })
}

/**
 * POST /v1/orders/checkout/pay — requires strict canonical UUID Idempotency-Key.
 * May return HTTP 202 when status is AWAITING_PAYMENT and paymentUrl is still null (poll GET checkout-sessions/{id}).
 */
export function payCheckout(body: CheckoutPayRequest, idempotencyKey = newIdempotencyKey()) {
  return apiRequestFull<CheckoutSession>(`${BASE}/checkout/pay`, {
    method: 'POST',
    headers: { 'Idempotency-Key': idempotencyKey },
    body,
  })
}

export function getCurrentCheckoutSession() {
  return apiRequest<CheckoutSession | null>(`${BASE}/checkout-sessions/current`)
}

export function getCheckoutSession(checkoutSessionId: string) {
  return apiRequest<CheckoutSession>(`${BASE}/checkout-sessions/${checkoutSessionId}`)
}

export function listMyOrders(
  params: {
    status?: readonly OrderStatus[]
    checkoutSessionId?: string
    q?: string
    page?: number
    size?: number
  } = {},
) {
  return apiRequestWithMeta<OrderSummary[], PageMeta>(
    `${BASE}/me${buildQuery({
      status: params.status && params.status.length > 0 ? params.status : undefined,
      checkoutSessionId: params.checkoutSessionId,
      q: params.q,
      page: params.page ?? 1,
      size: params.size ?? 20,
    })}`,
  )
}

export function getMyOrderDetail(orderId: string) {
  return apiRequest<CustomerOrderDetail>(`${BASE}/me/${orderId}`)
}

export function cancelMyOrder(orderId: string, body: CancelOrderRequest) {
  return apiRequest<CustomerOrderDetail>(`${BASE}/me/${orderId}/cancel`, {
    method: 'POST',
    body,
  })
}

export function confirmMyOrderReceipt(orderId: string) {
  return apiRequest<CustomerOrderDetail>(`${BASE}/me/${orderId}/confirm-receipt`, {
    method: 'POST',
  })
}

/* ---------- Seller Orders & Inventory (III.2, III.3, III.4b) ---------- */

export function listSellerOrders(
  params: {
    status?: readonly OrderStatus[]
    q?: string
    dueBefore?: string
    sort?: string
    page?: number
    size?: number
  } = {},
) {
  return apiRequestWithMeta<SellerOrderSummary[], PageMeta>(
    `${BASE}/seller/orders${buildQuery({
      status: params.status && params.status.length > 0 ? params.status : undefined,
      q: params.q,
      dueBefore: params.dueBefore,
      sort: params.sort,
      page: params.page ?? 1,
      size: params.size ?? 20,
    })}`,
  )
}

export function getSellerOrderDetail(orderId: string) {
  return apiRequest<SellerOrderDetail>(`${BASE}/seller/orders/${orderId}`)
}

export function startSellerOrderPacking(orderId: string) {
  return apiRequest<SellerOrderDetail>(`${BASE}/seller/orders/${orderId}/start-packing`, { method: 'POST' })
}

export function markSellerOrderDelivered(orderId: string) {
  return apiRequest<SellerOrderDetail>(`${BASE}/seller/orders/${orderId}/mark-delivered`, { method: 'POST' })
}

export function rejectSellerOrder(orderId: string, body: RejectOrderRequest) {
  return apiRequest<SellerOrderDetail>(`${BASE}/seller/orders/${orderId}/reject`, {
    method: 'POST',
    body,
  })
}

export function listSellerInventory(params: { productIds?: string[]; page?: number; size?: number } = {}) {
  return apiRequest<InventoryItem[]>(
    `${BASE}/seller/inventory${buildQuery({
      productIds: params.productIds,
      page: params.page ?? 1,
      size: params.size ?? 20,
    })}`,
  )
}

export function updateSellerInventory(
  productId: string,
  body: { onHandQuantity: number; version: number; note?: string },
) {
  return apiRequest<InventoryItem>(`${BASE}/seller/inventory/${productId}`, {
    method: 'PUT',
    body,
  })
}

export function listSellerStockMovements(productId: string, params: { page?: number; size?: number } = {}) {
  return apiRequestWithMeta<StockMovement[], PageMeta>(
    `${BASE}/seller/inventory/${productId}/movements${buildQuery({
      page: params.page ?? 1,
      size: params.size ?? 20,
    })}`,
  )
}

/* ---------- Admin Orders (IV.1, IV.8, IV.9) ---------- */

export function getAdminOrderStats(from: string, to: string) {
  return apiRequest<AdminOrderStats>(`${BASE}/admin/stats${buildQuery({ from, to })}`)
}

export function listAdminOrders(
  params: {
    status?: readonly OrderStatus[] | OrderStatus
    orderId?: string
    checkoutSessionId?: string
    sellerId?: string
    customerId?: string
    overdue?: 'SELLER' | 'CUSTOMER'
    sort?: string
    page?: number
    size?: number
  } = {},
) {
  return apiRequestWithMeta<AdminOrderSummary[], PageMeta>(
    `${BASE}/admin/orders${buildQuery({
      status: params.status,
      orderId: params.orderId,
      checkoutSessionId: params.checkoutSessionId,
      sellerId: params.sellerId,
      customerId: params.customerId,
      overdue: params.overdue,
      sort: params.sort,
      page: params.page ?? 1,
      size: params.size ?? 20,
    })}`,
  )
}

export function getAdminOrderDetail(orderId: string) {
  return apiRequest<AdminOrderDetail>(`${BASE}/admin/orders/${orderId}`)
}
