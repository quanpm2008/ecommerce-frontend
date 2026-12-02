import type {
  AdminFinanceSummary,
  PageMeta,
  ReconciliationReport,
  SellerSettlementSummary,
  SettlementStatus,
  SettlementView,
  WalletOwnerType,
  WalletTransaction,
  WalletTransactionType,
  WalletView,
  WithdrawalReceipt,
} from '../../types'
import { apiRequest, apiRequestFull, apiRequestWithMeta, buildQuery, newIdempotencyKey } from './client'

/** Finance Service (/api/v1/finance/**) */
const BASE = '/v1/finance'

/* ---------- Seller Finance (III.5, III.8, III.P3, III.P4) ---------- */

export function getSellerWallet() {
  return apiRequest<WalletView>(`${BASE}/seller/wallet`)
}

export function listSellerWalletTransactions(
  params: {
    type?: WalletTransactionType
    from?: string
    to?: string
    page?: number
    size?: number
  } = {},
) {
  return apiRequestWithMeta<WalletTransaction[], PageMeta>(
    `${BASE}/seller/wallet/transactions${buildQuery({
      type: params.type,
      from: params.from,
      to: params.to,
      page: params.page ?? 1,
      size: params.size ?? 20,
    })}`,
  )
}

export async function listSellerSettlements(
  params: {
    status?: readonly SettlementStatus[]
    orderId?: string
    from?: string
    to?: string
    page?: number
    size?: number
  } = {},
) {
  const res = await apiRequestFull<SettlementView[], PageMeta, SellerSettlementSummary>(
    `${BASE}/seller/settlements${buildQuery({
      status: params.status && params.status.length > 0 ? params.status : undefined,
      orderId: params.orderId,
      from: params.from,
      to: params.to,
      page: params.page ?? 1,
      size: params.size ?? 20,
    })}`,
  )
  return { data: res.data ?? [], meta: res.meta, summary: res.summary }
}

/**
 * POST /v1/finance/seller/withdrawals — strict single-field `{ amountVnd }` + canonical UUID `Idempotency-Key`.
 */
export function createSellerWithdrawal(amountVnd: number, idempotencyKey = newIdempotencyKey()) {
  return apiRequest<WithdrawalReceipt>(`${BASE}/seller/withdrawals`, {
    method: 'POST',
    headers: { 'Idempotency-Key': idempotencyKey },
    body: { amountVnd },
  })
}

export function listSellerWithdrawals(params: { from?: string; to?: string; page?: number; size?: number } = {}) {
  return apiRequestWithMeta<WithdrawalReceipt[], PageMeta>(
    `${BASE}/seller/withdrawals${buildQuery({
      from: params.from,
      to: params.to,
      page: params.page ?? 1,
      size: params.size ?? 20,
    })}`,
  )
}

export function getSellerWithdrawal(withdrawalId: string) {
  return apiRequest<WithdrawalReceipt>(`${BASE}/seller/withdrawals/${withdrawalId}`)
}

/* ---------- Admin Finance (IV.1, IV.8, IV.9) ---------- */

export function getAdminFinanceSummary() {
  return apiRequest<AdminFinanceSummary>(`${BASE}/admin/summary`)
}

export function getAdminReconciliation() {
  return apiRequest<ReconciliationReport>(`${BASE}/admin/reconciliation`)
}

export function listAdminWallets(
  params: { ownerType?: WalletOwnerType; sellerId?: string; frozen?: boolean; page?: number; size?: number } = {},
) {
  return apiRequestWithMeta<WalletView[], PageMeta>(
    `${BASE}/admin/wallets${buildQuery({
      ownerType: params.ownerType,
      sellerId: params.sellerId,
      frozen: params.frozen,
      page: params.page ?? 1,
      size: params.size ?? 20,
    })}`,
  )
}

export function listAdminWalletTransactions(
  walletId: string,
  params: { type?: WalletTransactionType; from?: string; to?: string; page?: number; size?: number } = {},
) {
  return apiRequestWithMeta<WalletTransaction[], PageMeta>(
    `${BASE}/admin/wallets/${walletId}/transactions${buildQuery({
      type: params.type,
      from: params.from,
      to: params.to,
      page: params.page ?? 1,
      size: params.size ?? 20,
    })}`,
  )
}

export function listAdminWithdrawals(
  params: { sellerId?: string; withdrawalCode?: string; from?: string; to?: string; page?: number; size?: number } = {},
) {
  return apiRequestWithMeta<WithdrawalReceipt[], PageMeta>(
    `${BASE}/admin/withdrawals${buildQuery({
      sellerId: params.sellerId,
      withdrawalCode: params.withdrawalCode,
      from: params.from,
      to: params.to,
      page: params.page ?? 1,
      size: params.size ?? 20,
    })}`,
  )
}

export function listAdminSettlements(
  params: { sellerId?: string; orderId?: string; status?: readonly SettlementStatus[]; page?: number; size?: number } = {},
) {
  return apiRequestWithMeta<SettlementView[], PageMeta>(
    `${BASE}/admin/settlements${buildQuery({
      sellerId: params.sellerId,
      orderId: params.orderId,
      status: params.status && params.status.length > 0 ? params.status : undefined,
      page: params.page ?? 1,
      size: params.size ?? 20,
    })}`,
  )
}
