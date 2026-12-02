import type {
  AdminPaymentSummary,
  AdminPaymentView,
  PageMeta,
  Payment,
  PaymentIssue,
  PaymentIssueType,
  Refund,
  RefundStatus,
} from '../../types'
import { apiRequest, apiRequestWithMeta, buildQuery, newIdempotencyKey } from './client'

/** Payment Service (/api/v1/payments/**) */
const BASE = '/v1/payments'

/* ---------- Customer Payments & Refunds ---------- */

export function getPaymentByCheckout(checkoutSessionId: string) {
  return apiRequest<Payment | null>(`${BASE}/by-checkout/${checkoutSessionId}`)
}

export function listRefundsByCheckout(checkoutSessionId: string) {
  return apiRequestWithMeta<Refund[], PageMeta>(`${BASE}/refunds${buildQuery({ checkoutSessionId })}`)
}

/**
 * POST /v1/payments/refunds/{refundId}/retry — strict single-field body `{ expectedRetryCycle }`
 * and strict canonical UUID `Idempotency-Key`.
 */
export function retryRefund(refundId: string, expectedRetryCycle: number, idempotencyKey = newIdempotencyKey()) {
  return apiRequest<Refund>(`${BASE}/refunds/${refundId}/retry`, {
    method: 'POST',
    headers: { 'Idempotency-Key': idempotencyKey },
    body: { expectedRetryCycle },
  })
}

/* ---------- Admin Payments & Issues (IV.1, IV.8, IV.9) ---------- */

export function getAdminPaymentByCheckout(checkoutSessionId: string) {
  return apiRequest<AdminPaymentView>(`${BASE}/admin/payments/by-checkout/${checkoutSessionId}`)
}

export function listAdminPaymentIssues(params: { type?: PaymentIssueType; page?: number; size?: number } = {}) {
  return apiRequestWithMeta<PaymentIssue[], PageMeta>(
    `${BASE}/admin/issues${buildQuery({
      type: params.type,
      page: params.page ?? 1,
      size: params.size ?? 20,
    })}`,
  )
}

export function markAdminCheckoutHandled(checkoutSessionId: string, note: string) {
  return apiRequest<{ checkoutSessionId: string; manualNote: string; handledAt: string }>(
    `${BASE}/admin/checkout-sessions/${checkoutSessionId}/mark-handled`,
    {
      method: 'POST',
      body: { note },
    },
  )
}

export function listAdminRefunds(
  params: { status?: RefundStatus; orderId?: string; paymentId?: string; page?: number; size?: number } = {},
) {
  return apiRequestWithMeta<Refund[], PageMeta>(
    `${BASE}/admin/refunds${buildQuery({
      status: params.status,
      orderId: params.orderId,
      paymentId: params.paymentId,
      page: params.page ?? 1,
      size: params.size ?? 20,
    })}`,
  )
}

export function getAdminPaymentSummary(from: string, to: string) {
  return apiRequest<AdminPaymentSummary>(`${BASE}/admin/summary${buildQuery({ from, to })}`)
}
