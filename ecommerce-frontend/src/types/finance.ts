/**
 * Finance Service DTOs (/api/v1/finance/**) for Seller (III.5, III.8) & Admin (IV.1, IV.8).
 */
import type { IsoDateTime, Uuid, Vnd } from './common'

export type WalletOwnerType = 'SELLER' | 'PLATFORM'
export type SettlementStatus = 'PENDING' | 'PENDING_REFUND' | 'SETTLED' | 'REFUNDED'
export type WalletTransactionType =
  | 'PAYMENT_RECEIVED'
  | 'SETTLEMENT_RELEASED'
  | 'REFUND_DEBIT'
  | 'WITHDRAWAL_COMPLETED'
export type WalletReferenceType = 'PAYMENT' | 'ORDER' | 'REFUND' | 'WITHDRAWAL'

export type WithdrawDisabledReason =
  | 'WALLET_INCONSISTENT'
  | 'WALLET_FROZEN'
  | 'BELOW_MINIMUM_PENDING_EXISTS'
  | 'BELOW_MINIMUM'
  | (string & {})

export type WalletView = {
  walletId: Uuid
  ownerType: WalletOwnerType
  sellerId: Uuid | null
  sellerName?: string | null
  pendingBalanceVnd: Vnd
  availableBalanceVnd: Vnd
  totalWithdrawnVnd: Vnd
  minWithdrawalVnd: Vnd
  allowBelowMinimumFullWithdrawal: boolean
  isFrozen: boolean
  canWithdraw: boolean
  withdrawDisabledReason: WithdrawDisabledReason | null
  isSimulated: boolean
}

export type WalletTransaction = {
  walletTransactionId: Uuid
  transactionType: WalletTransactionType
  referenceType: WalletReferenceType
  referenceId: Uuid
  settlementId: Uuid | null
  withdrawalId: Uuid | null
  orderId: Uuid | null
  pendingDeltaVnd: Vnd
  availableDeltaVnd: Vnd
  withdrawnDeltaVnd: Vnd
  createdAt: IsoDateTime
}

export type SettlementView = {
  settlementId: Uuid
  orderId: Uuid
  paymentId: Uuid
  sellerId?: Uuid | null
  grossAmountVnd: Vnd
  commissionBpsSnapshot: number
  commissionAmountVnd: Vnd
  sellerAmountVnd: Vnd
  status: SettlementStatus
  createdAt: IsoDateTime
  settledAt: IsoDateTime | null
  isSimulated: boolean
}

export type SellerSettlementSummary = {
  settledCommissionVnd: Vnd
  settledSellerAmountVnd: Vnd
  pendingSellerAmountVnd: Vnd
  refundedGrossVnd: Vnd
}

export type WithdrawalReceipt = {
  withdrawalId: Uuid
  withdrawalCode: string
  amountVnd: Vnd
  availableBeforeVnd: Vnd
  availableAfterVnd: Vnd
  destination: string
  withdrawnAt: IsoDateTime
  sellerId?: Uuid | null
  isSimulated: boolean
}

export type AdminFinanceSummary = {
  sellerPendingVnd: Vnd
  platformPendingVnd: Vnd
  commissionSettledVnd: Vnd
  sellerAvailableVnd: Vnd
  totalWithdrawnVnd: Vnd
  frozenWalletCount: number
  frozenAvailableVnd: Vnd
  isSimulated: boolean
}

export type InconsistentWallet = {
  walletId: Uuid
  sellerId: Uuid | null
  differenceVnd: Vnd
}

export type ReconciliationReport = {
  status: 'COMPLETE' | 'DIFFERENCE' | 'INCOMPLETE'
  checkedAt: IsoDateTime
  sourceReadAt: Record<string, IsoDateTime>
  missingSources: string[]
  balanced: boolean
  totals: {
    ORDER?: {
      paidCheckoutCount: number
      paidCheckoutTotalVnd: Vnd
      readAt: IsoDateTime
    }
    PAYMENT?: {
      capturedVnd: Vnd
      refundedVnd: Vnd
      unsettledRefundVnd: Vnd
      unsettledFullCheckoutRefundVnd: Vnd
      readAt: IsoDateTime
    }
    FINANCE?: {
      sellerPendingVnd: Vnd
      platformPendingVnd: Vnd
      commissionSettledVnd: Vnd
      sellerAvailableVnd: Vnd
      totalWithdrawnVnd: Vnd
      frozenWalletCount: number
      frozenAvailableVnd: Vnd
      readAt: IsoDateTime
    }
  }
  differenceVnd: Vnd | null
  inconsistentWallets: InconsistentWallet[]
}
