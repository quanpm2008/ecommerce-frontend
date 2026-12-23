import {
  IconAlertTriangle,
  IconArrowLeft,
  IconCheck,
  IconClipboardCheck,
  IconPhoto,
  IconReceipt,
  IconSearch,
} from '@tabler/icons-react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router'
import Alert from '../../components/ui/Alert'
import Button from '../../components/ui/Button'
import { buttonClasses } from '../../components/ui/button-styles'
import Chip from '../../components/ui/Chip'
import EmptyState from '../../components/ui/EmptyState'
import Modal from '../../components/ui/Modal'
import Pagination from '../../components/ui/Pagination'
import SelectField from '../../components/ui/SelectField'
import Tag, { type TagTone } from '../../components/ui/Tag'
import TextareaField from '../../components/ui/TextareaField'
import * as catalogApi from '../../services/api/catalog'
import { ApiError } from '../../services/api/client'
import * as financeApi from '../../services/api/finance'
import * as ordersApi from '../../services/api/orders'
import * as paymentsApi from '../../services/api/payments'
import {
  shortCheckoutCode,
  shortOrderCode,
  type OrderStatus,
  type PaymentIssueType,
  type PaymentRefundState,
  type PaymentStatus,
  type RefundReason,
  type RefundStatus,
  type SettlementStatus,
  type WalletOwnerType,
  type WalletTransactionType,
} from '../../types'
import { cn } from '../../utils/cn'
import { formatDateTime, formatPhone, formatVnd } from '../../utils/format'

const ORDER_STATUS_META: Record<OrderStatus, { label: string; tone: TagTone }> = {
  AWAITING_PAYMENT: { label: 'Chờ thanh toán', tone: 'neutral' },
  PAYMENT_FAILED: { label: 'Thanh toán thất bại', tone: 'danger' },
  EXPIRED: { label: 'Hết hạn thanh toán', tone: 'neutral' },
  PAID: { label: 'Đã thanh toán', tone: 'info' },
  PACKING: { label: 'Đang đóng gói', tone: 'info' },
  DELIVERED: { label: 'Đã giao — chờ xác nhận', tone: 'warn' },
  CONFIRMED: { label: 'Đã xác nhận', tone: 'green' },
  CANCELLED: { label: 'Đã hủy', tone: 'danger' },
}

const PAYMENT_STATUS_META: Record<PaymentStatus, { label: string; tone: TagTone }> = {
  PENDING: { label: 'Đang chờ', tone: 'warn' },
  SUCCESS: { label: 'Thành công', tone: 'green' },
  FAILED: { label: 'Thất bại', tone: 'danger' },
}

const REFUND_STATE_META: Record<PaymentRefundState, { label: string; tone: TagTone }> = {
  NONE: { label: 'Chưa hoàn', tone: 'neutral' },
  PARTIALLY_REFUNDED: { label: 'Hoàn một phần', tone: 'warn' },
  REFUNDED: { label: 'Đã hoàn đủ', tone: 'info' },
}

const REFUND_STATUS_META: Record<RefundStatus, { label: string; tone: TagTone }> = {
  PENDING: { label: 'Đang hoàn tiền', tone: 'warn' },
  SUCCESS: { label: 'Đã hoàn tiền', tone: 'green' },
  FAILED: { label: 'Hoàn tiền lỗi', tone: 'danger' },
}

const REFUND_REASON_LABELS: Record<RefundReason, string> = {
  CUSTOMER_CANCEL: 'Khách hàng hủy đơn',
  SELLER_REJECT: 'Người bán từ chối đơn',
  SELLER_CANCEL: 'Người bán hủy đơn',
  SELLER_TIMEOUT: 'Người bán quá hạn 7 ngày',
  LATE_PAYMENT: 'Thanh toán trễ sau khi hết hạn',
}

const SETTLEMENT_STATUS_META: Record<SettlementStatus, { label: string; tone: TagTone }> = {
  PENDING: { label: 'Chờ quyết toán', tone: 'warn' },
  PENDING_REFUND: { label: 'Chờ hoàn tiền', tone: 'warn' },
  SETTLED: { label: 'Đã quyết toán', tone: 'green' },
  REFUNDED: { label: 'Đã hoàn tiền', tone: 'neutral' },
}

const ISSUE_TYPE_META: Record<PaymentIssueType, { label: string; tone: TagTone }> = {
  PAYMENT_PENDING: { label: 'Thanh toán chưa rõ', tone: 'warn' },
  REFUND_FAILED: { label: 'Hoàn tiền lỗi', tone: 'danger' },
  REFUND_STUCK: { label: 'Hoàn tiền chờ lâu', tone: 'warn' },
  MANUAL_REVIEW: { label: 'Cần rà soát thủ công', tone: 'danger' },
}

const ACTOR_LABELS: Record<string, string> = {
  CUSTOMER: 'Khách hàng',
  SELLER: 'Người bán',
  SYSTEM: 'Hệ thống',
  ADMIN: 'Quản trị viên',
}

const WALLET_TX_META: Record<WalletTransactionType, { label: string; tone: TagTone }> = {
  PAYMENT_RECEIVED: { label: 'Nhận tiền thanh toán', tone: 'info' },
  SETTLEMENT_RELEASED: { label: 'Quyết toán khả dụng', tone: 'green' },
  REFUND_DEBIT: { label: 'Trừ tiền hoàn đơn', tone: 'warn' },
  WITHDRAWAL_COMPLETED: { label: 'Rút tiền thành công', tone: 'neutral' },
}

const WITHDRAW_REASON_LABELS: Record<string, string> = {
  WALLET_INCONSISTENT: 'Ví lệch số dư',
  WALLET_FROZEN: 'Ví bị đóng băng',
  BELOW_MINIMUM_PENDING_EXISTS: 'Dưới hạn mức tối thiểu (còn tiền chờ)',
  BELOW_MINIMUM: 'Dưới hạn mức tối thiểu 10.000đ',
}

type AdminFinanceTab = 'issues' | 'orders' | 'wallets' | 'withdrawals'

function getErrorMessage(err: unknown, fallback: string) {
  if (err instanceof ApiError) return err.message
  if (err instanceof Error) return err.message
  return fallback
}

/* ========================================================================== */
/* IV.8 Đơn & khoản tiền — AdminOrdersFinancePage                             */
/* ========================================================================== */

export function AdminOrdersFinancePage() {
  const queryClient = useQueryClient()
  const [searchParams, setSearchParams] = useSearchParams()

  const rawTab = searchParams.get('tab')
  const tab: AdminFinanceTab =
    rawTab === 'orders' || rawTab === 'wallets' || rawTab === 'withdrawals' ? rawTab : 'issues'
  const issueTypeParam = (searchParams.get('issueType') as PaymentIssueType | 'ALL' | null) ?? 'ALL'
  const statusParam = (searchParams.get('status') as OrderStatus | 'ALL' | null) ?? 'ALL'
  const overdueParam = (searchParams.get('overdue') as 'SELLER' | 'CUSTOMER' | 'ALL' | null) ?? 'ALL'
  const orderIdParam = searchParams.get('orderId') ?? ''
  const ownerTypeParam = (searchParams.get('ownerType') as WalletOwnerType | 'ALL' | null) ?? 'ALL'
  const frozenParam = searchParams.get('frozen') ?? 'ALL'
  const walletSellerParam = searchParams.get('sellerId') ?? ''
  const withdrawalCodeParam = searchParams.get('withdrawalCode') ?? ''
  const fromParam = searchParams.get('from') ?? ''
  const toParam = searchParams.get('to') ?? ''
  const pageParam = Math.max(1, Number(searchParams.get('page') ?? '1') || 1)

  const [orderIdDraft, setOrderIdDraft] = useState<{ base: string; value: string } | null>(null)
  const orderIdInput = orderIdDraft && orderIdDraft.base === orderIdParam ? orderIdDraft.value : orderIdParam

  const [walletSellerDraft, setWalletSellerDraft] = useState<{ base: string; value: string } | null>(null)
  const walletSellerInput =
    walletSellerDraft && walletSellerDraft.base === walletSellerParam ? walletSellerDraft.value : walletSellerParam

  const [withdrawalCodeDraft, setWithdrawalCodeDraft] = useState<{ base: string; value: string } | null>(null)
  const withdrawalCodeInput =
    withdrawalCodeDraft && withdrawalCodeDraft.base === withdrawalCodeParam
      ? withdrawalCodeDraft.value
      : withdrawalCodeParam

  const [inspectCheckoutId, setInspectCheckoutId] = useState<string | null>(null)
  const [inspectWalletId, setInspectWalletId] = useState<string | null>(null)
  const [walletTxPage, setWalletTxPage] = useState(1)
  const [handledNote, setHandledNote] = useState('')
  const [handledError, setHandledError] = useState<string | null>(null)
  const [feedback, setFeedback] = useState<string | null>(null)

  const updateParams = (patch: Record<string, string | null>) => {
    const next = new URLSearchParams(searchParams)
    for (const [k, v] of Object.entries(patch)) {
      if (!v || v === 'ALL') next.delete(k)
      else next.set(k, v)
    }
    setSearchParams(next, { replace: true })
  }

  const switchTab = (nextTab: AdminFinanceTab) => {
    const next = new URLSearchParams()
    next.set('tab', nextTab)
    setSearchParams(next, { replace: true })
  }

  const issuesQuery = useQuery({
    queryKey: ['admin', 'payment-issues', issueTypeParam, pageParam],
    queryFn: () =>
      paymentsApi.listAdminPaymentIssues({
        type: issueTypeParam === 'ALL' ? undefined : issueTypeParam,
        page: pageParam,
        size: 20,
      }),
    enabled: tab === 'issues',
  })

  const reconciliationQuery = useQuery({
    queryKey: ['admin', 'reconciliation'],
    queryFn: financeApi.getAdminReconciliation,
    enabled: tab === 'issues',
    retry: false,
  })

  const ordersQuery = useQuery({
    queryKey: ['admin', 'orders', orderIdParam, statusParam, overdueParam, pageParam],
    queryFn: () =>
      ordersApi.listAdminOrders({
        orderId: orderIdParam || undefined,
        status: statusParam === 'ALL' ? undefined : statusParam,
        overdue: overdueParam === 'ALL' ? undefined : overdueParam,
        page: pageParam,
        size: 20,
      }),
    enabled: tab === 'orders',
  })

  const walletsQuery = useQuery({
    queryKey: ['admin', 'wallets', ownerTypeParam, frozenParam, walletSellerParam, pageParam],
    queryFn: () =>
      financeApi.listAdminWallets({
        ownerType: ownerTypeParam === 'ALL' ? undefined : ownerTypeParam,
        frozen: frozenParam === 'ALL' ? undefined : frozenParam === 'true',
        sellerId: walletSellerParam || undefined,
        page: pageParam,
        size: 20,
      }),
    enabled: tab === 'wallets',
  })

  const walletTxQuery = useQuery({
    queryKey: ['admin', 'wallet-tx', inspectWalletId, walletTxPage],
    queryFn: () => financeApi.listAdminWalletTransactions(inspectWalletId!, { page: walletTxPage, size: 20 }),
    enabled: Boolean(inspectWalletId),
  })

  const withdrawalsQuery = useQuery({
    queryKey: ['admin', 'withdrawals', withdrawalCodeParam, fromParam, toParam, pageParam],
    queryFn: () =>
      financeApi.listAdminWithdrawals({
        withdrawalCode: withdrawalCodeParam || undefined,
        from: fromParam || undefined,
        to: toParam || undefined,
        page: pageParam,
        size: 20,
      }),
    enabled: tab === 'withdrawals',
  })

  const checkoutPaymentQuery = useQuery({
    queryKey: ['admin', 'payment-by-checkout', inspectCheckoutId],
    queryFn: () => paymentsApi.getAdminPaymentByCheckout(inspectCheckoutId!),
    enabled: Boolean(inspectCheckoutId),
    retry: false,
  })

  const checkoutOrdersQuery = useQuery({
    queryKey: ['admin', 'orders-by-checkout', inspectCheckoutId],
    queryFn: () => ordersApi.listAdminOrders({ checkoutSessionId: inspectCheckoutId!, page: 1, size: 10 }),
    enabled: Boolean(inspectCheckoutId),
    retry: false,
  })

  const markHandledMutation = useMutation({
    mutationFn: ({ checkoutSessionId, note }: { checkoutSessionId: string; note: string }) =>
      paymentsApi.markAdminCheckoutHandled(checkoutSessionId, note),
    onSuccess: async () => {
      setHandledNote('')
      setHandledError(null)
      setFeedback('Đã đánh dấu phiên thanh toán đã xử lý.')
      await queryClient.invalidateQueries({ queryKey: ['admin', 'payment-issues'] })
      if (inspectCheckoutId) {
        await queryClient.invalidateQueries({ queryKey: ['admin', 'payment-by-checkout', inspectCheckoutId] })
      }
    },
    onError: (err) => setHandledError(getErrorMessage(err, 'Không thể đánh dấu đã xử lý.')),
  })

  const handleOrderSearch = (e: React.FormEvent) => {
    e.preventDefault()
    updateParams({ orderId: orderIdInput.trim() || null, page: null })
  }

  const inconsistentWallets = reconciliationQuery.data?.inconsistentWallets ?? []
  const issues = issuesQuery.data?.data ?? []
  const orders = ordersQuery.data?.data ?? []
  const wallets = walletsQuery.data?.data ?? []
  const withdrawals = withdrawalsQuery.data?.data ?? []
  const meta =
    tab === 'issues'
      ? issuesQuery.data?.meta
      : tab === 'orders'
        ? ordersQuery.data?.meta
        : tab === 'wallets'
          ? walletsQuery.data?.meta
          : withdrawalsQuery.data?.meta

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <h1 className="text-h1 text-text">Đơn &amp; khoản tiền</h1>
        <p className="text-body text-text-2">
          Theo dõi các sự cố thanh toán, hoàn tiền, đối soát ví và toàn bộ đơn hàng trên sàn.
        </p>
      </div>

      {feedback && <Alert tone="success">{feedback}</Alert>}

      {/* Tabs */}
      <div className="flex flex-wrap items-center gap-1 border-b border-line" role="tablist" aria-label="Đơn và sự cố">
        {[
          { key: 'issues' as const, label: 'Việc cần xử lý' },
          { key: 'orders' as const, label: 'Tất cả đơn' },
          { key: 'wallets' as const, label: 'Ví & sổ cái' },
          { key: 'withdrawals' as const, label: 'Lệnh rút tiền' },
        ].map((item) => {
          const active = tab === item.key
          return (
            <button
              key={item.key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => switchTab(item.key)}
              className={cn(
                '-mb-px border-b-2 px-4 py-2.5 text-body transition-colors',
                active
                  ? 'border-accent font-medium text-accent'
                  : 'border-transparent text-text-2 hover:text-text',
              )}
            >
              {item.label}
            </button>
          )
        })}
      </div>

      {tab === 'issues' ? (
        <div className="flex flex-col gap-5">
          {/* Inconsistent wallets alert / table */}
          {inconsistentWallets.length > 0 && (
            <section className="flex flex-col gap-3 rounded-card border border-danger/30 bg-danger-soft/40 p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-danger">
                  <IconAlertTriangle size={20} />
                  <h2 className="text-h3">
                    Ví seller lệch số dư ({inconsistentWallets.length}) — đã chặn rút tự động
                  </h2>
                </div>
                {reconciliationQuery.data?.checkedAt && (
                  <span className="text-caption text-text-3">
                    Đối soát lúc {formatDateTime(reconciliationQuery.data.checkedAt)}
                  </span>
                )}
              </div>

              <div className="overflow-x-auto rounded-field border border-line bg-surface">
                <table className="w-full min-w-[560px] border-collapse text-left text-small">
                  <thead>
                    <tr className="border-b border-line bg-soft/60 text-caption font-medium text-text-2">
                      <th className="px-4 py-2.5">Mã ví</th>
                      <th className="px-4 py-2.5">Người bán</th>
                      <th className="px-4 py-2.5 text-right">Chênh lệch</th>
                      <th className="px-4 py-2.5 text-right">Thao tác</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {inconsistentWallets.map((w) => (
                      <tr key={w.walletId}>
                        <td className="px-4 py-2.5 font-mono text-caption text-text">{w.walletId}</td>
                        <td className="px-4 py-2.5 text-text-2">{w.sellerId ?? 'Ví sàn (PLATFORM)'}</td>
                        <td className="px-4 py-2.5 text-right font-semibold text-danger">
                          {formatVnd(w.differenceVnd)}
                        </td>
                        <td className="px-4 py-2.5 text-right">
                          {w.sellerId ? (
                            <Link
                              to={`/admin/users/sellers/${w.sellerId}`}
                              className={buttonClasses({ variant: 'secondary', size: 's' })}
                            >
                              Xem người bán
                            </Link>
                          ) : (
                            <span className="text-caption text-text-3">—</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {/* Issue type filter chips */}
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                { value: 'ALL', label: 'Tất cả sự cố' },
                { value: 'PAYMENT_PENDING', label: 'Thanh toán chưa rõ' },
                { value: 'REFUND_FAILED', label: 'Hoàn tiền lỗi' },
                { value: 'REFUND_STUCK', label: 'Hoàn tiền chờ lâu' },
                { value: 'MANUAL_REVIEW', label: 'Cần rà soát thủ công' },
              ] as const
            ).map((opt) => (
              <Chip
                key={opt.value}
                active={issueTypeParam === opt.value}
                onClick={() => updateParams({ issueType: opt.value, page: null })}
              >
                {opt.label}
              </Chip>
            ))}
          </div>

          {issuesQuery.error && (
            <Alert tone="danger">{getErrorMessage(issuesQuery.error, 'Không tải được danh sách sự cố thanh toán.')}</Alert>
          )}

          <div className="overflow-hidden rounded-card border border-line bg-surface">
            {issuesQuery.isLoading ? (
              <div className="p-10 text-center text-body text-text-3">Đang tải danh sách việc cần xử lý...</div>
            ) : issues.length === 0 ? (
              <EmptyState
                icon={<IconClipboardCheck size={26} />}
                title="Không có sự cố nào cần xử lý"
                description="Các giao dịch thanh toán và hoàn tiền hiện đang hoạt động ổn định."
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[820px] border-collapse text-left">
                  <thead>
                    <tr className="border-b border-line bg-soft/60 text-caption font-medium text-text-2">
                      <th className="px-5 py-3.5">Loại sự cố</th>
                      <th className="px-4 py-3.5">Đơn / Phiên thanh toán</th>
                      <th className="px-4 py-3.5 text-right">Số tiền</th>
                      <th className="px-4 py-3.5">Phát sinh từ</th>
                      <th className="px-4 py-3.5">Chi tiết</th>
                      <th className="px-5 py-3.5 text-right">Thao tác</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line text-body">
                    {issues.map((issue, idx) => {
                      const metaType = ISSUE_TYPE_META[issue.issueType]
                      const rowKey = `${issue.issueType}-${issue.orderId ?? ''}-${issue.checkoutSessionId ?? ''}-${issue.refundId ?? idx}`
                      return (
                        <tr key={rowKey} className="transition-colors hover:bg-soft/40">
                          <td className="px-5 py-3.5">
                            <Tag tone={metaType.tone}>{metaType.label}</Tag>
                          </td>
                          <td className="px-4 py-3.5 text-small">
                            {issue.orderId ? (
                              <p className="font-medium text-text">{shortOrderCode(issue.orderId)}</p>
                            ) : null}
                            {issue.checkoutSessionId ? (
                              <p className="text-caption text-text-3">
                                Phiên {shortCheckoutCode(issue.checkoutSessionId)}
                              </p>
                            ) : null}
                          </td>
                          <td className="px-4 py-3.5 text-right text-price text-text">{formatVnd(issue.amountVnd)}</td>
                          <td className="px-4 py-3.5 text-small text-text-2">
                            <p>{formatDateTime(issue.since)}</p>
                            {issue.retryCount > 0 && (
                              <p className="text-caption text-text-3">
                                Đã thử lại {issue.retryCount} lần
                                {issue.nextRetryAt ? ` · Lần tới ${formatDateTime(issue.nextRetryAt)}` : ''}
                              </p>
                            )}
                          </td>
                          <td className="max-w-[260px] px-4 py-3.5 text-small text-text-2">
                            {issue.displayReason || '—'}
                          </td>
                          <td className="px-5 py-3.5 text-right">
                            {issue.orderId ? (
                              <Link
                                to={`/admin/orders/${issue.orderId}`}
                                className={buttonClasses({ variant: 'secondary', size: 's' })}
                              >
                                Xem chi tiết
                              </Link>
                            ) : issue.checkoutSessionId ? (
                              <Button
                                variant="secondary"
                                size="s"
                                onClick={() => {
                                  setInspectCheckoutId(issue.checkoutSessionId)
                                  setHandledNote('')
                                  setHandledError(null)
                                }}
                              >
                                Xem chi tiết
                              </Button>
                            ) : (
                              <span className="text-caption text-text-3">—</span>
                            )}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      ) : tab === 'orders' ? (
        <div className="flex flex-col gap-5">
          {/* Orders filter bar */}
          <div className="flex flex-wrap items-end gap-3 rounded-card border border-line bg-surface p-4">
            <form onSubmit={handleOrderSearch} className="flex min-w-[240px] flex-1 items-end gap-2">
              <div className="flex flex-1 flex-col gap-1.5">
                <label htmlFor="admin-order-id-search" className="text-small font-medium text-text-2">
                  Tìm theo mã đơn (UUID)
                </label>
                <div className="relative">
                  <IconSearch
                    size={16}
                    aria-hidden
                    className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-text-3"
                  />
                  <input
                    id="admin-order-id-search"
                    type="search"
                    value={orderIdInput}
                    onChange={(e) => setOrderIdDraft({ base: orderIdParam, value: e.target.value })}
                    placeholder="Nhập mã UUID đơn hàng..."
                    className="h-11 w-full rounded-field border border-line-strong bg-surface pl-10 pr-3.5 text-body text-text outline-none transition-colors placeholder:text-text-3 focus:border-accent focus:ring-2 focus:ring-accent-soft"
                  />
                </div>
              </div>
              <Button type="submit" variant="secondary" size="m">
                Tìm
              </Button>
            </form>

            <SelectField
              label="Trạng thái đơn"
              className="w-full sm:w-[210px]"
              value={statusParam}
              onChange={(e) => updateParams({ status: e.target.value, page: null })}
              options={[
                { value: 'ALL', label: 'Tất cả trạng thái' },
                { value: 'AWAITING_PAYMENT', label: 'Chờ thanh toán' },
                { value: 'PAID', label: 'Đã thanh toán' },
                { value: 'PACKING', label: 'Đang đóng gói' },
                { value: 'DELIVERED', label: 'Đã giao — chờ xác nhận' },
                { value: 'CONFIRMED', label: 'Đã xác nhận' },
                { value: 'CANCELLED', label: 'Đã hủy' },
                { value: 'PAYMENT_FAILED', label: 'Thanh toán thất bại' },
                { value: 'EXPIRED', label: 'Hết hạn thanh toán' },
              ]}
            />

            <SelectField
              label="Quá hạn xử lý"
              className="w-full sm:w-[200px]"
              value={overdueParam}
              onChange={(e) => updateParams({ overdue: e.target.value, page: null })}
              options={[
                { value: 'ALL', label: 'Tất cả' },
                { value: 'SELLER', label: 'Seller quá 7 ngày' },
                { value: 'CUSTOMER', label: 'Khách quá 7 ngày' },
              ]}
            />
          </div>

          {ordersQuery.error && (
            <Alert tone="danger">{getErrorMessage(ordersQuery.error, 'Không tải được danh sách đơn hàng.')}</Alert>
          )}

          <div className="overflow-hidden rounded-card border border-line bg-surface">
            {ordersQuery.isLoading ? (
              <div className="p-10 text-center text-body text-text-3">Đang tải danh sách đơn hàng...</div>
            ) : orders.length === 0 ? (
              <EmptyState
                icon={<IconReceipt size={26} />}
                title="Không có đơn hàng nào"
                description="Thử thay đổi bộ lọc trạng thái, quá hạn hoặc mã đơn."
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[860px] border-collapse text-left">
                  <thead>
                    <tr className="border-b border-line bg-soft/60 text-caption font-medium text-text-2">
                      <th className="px-5 py-3.5">Đơn hàng</th>
                      <th className="px-4 py-3.5">Khách hàng</th>
                      <th className="px-4 py-3.5">Người bán</th>
                      <th className="px-4 py-3.5 text-right">Tổng tiền</th>
                      <th className="px-4 py-3.5">Trạng thái</th>
                      <th className="px-4 py-3.5">Ngày tạo</th>
                      <th className="px-5 py-3.5 text-right">Thao tác</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line text-body">
                    {orders.map((order) => {
                      const st = ORDER_STATUS_META[order.status]
                      const rf = order.refundStatus ? REFUND_STATUS_META[order.refundStatus] : null
                      return (
                        <tr key={order.orderId} className="transition-colors hover:bg-soft/40">
                          <td className="px-5 py-3.5">
                            <p className="font-medium text-text">{shortOrderCode(order.orderId)}</p>
                            <p className="max-w-[220px] truncate text-caption text-text-3">
                              {order.firstItem?.productName ?? `${order.itemCount} sản phẩm`}
                              {order.itemCount > 1 ? ` (+${order.itemCount - 1})` : ''}
                            </p>
                          </td>
                          <td className="px-4 py-3.5 text-small text-text-2">{order.customerName}</td>
                          <td className="px-4 py-3.5 text-small text-text-2">{order.seller.sellerName}</td>
                          <td className="px-4 py-3.5 text-right text-price text-text">
                            {formatVnd(order.totalAmountVnd)}
                          </td>
                          <td className="px-4 py-3.5">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <Tag tone={st.tone}>{st.label}</Tag>
                              {rf && <Tag tone={rf.tone}>{rf.label}</Tag>}
                            </div>
                          </td>
                          <td className="px-4 py-3.5 text-small text-text-2">{formatDateTime(order.createdAt)}</td>
                          <td className="px-5 py-3.5 text-right">
                            <Link
                              to={`/admin/orders/${order.orderId}`}
                              className={buttonClasses({ variant: 'secondary', size: 's' })}
                            >
                              Xem chi tiết
                            </Link>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      ) : tab === 'wallets' ? (
        <div className="flex flex-col gap-5">
          {/* Wallets filter bar */}
          <div className="flex flex-wrap items-end gap-3 rounded-card border border-line bg-surface p-4">
            <form
              onSubmit={(e) => {
                e.preventDefault()
                updateParams({ sellerId: walletSellerInput.trim() || null, page: null })
              }}
              className="flex min-w-[240px] flex-1 items-end gap-2"
            >
              <div className="flex flex-1 flex-col gap-1.5">
                <label htmlFor="admin-wallet-seller-search" className="text-small font-medium text-text-2">
                  Lọc theo Seller ID (UUID)
                </label>
                <div className="relative">
                  <IconSearch
                    size={16}
                    aria-hidden
                    className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-text-3"
                  />
                  <input
                    id="admin-wallet-seller-search"
                    type="search"
                    value={walletSellerInput}
                    onChange={(e) => setWalletSellerDraft({ base: walletSellerParam, value: e.target.value })}
                    placeholder="Nhập UUID người bán..."
                    className="h-11 w-full rounded-field border border-line-strong bg-surface pl-10 pr-3.5 text-body text-text outline-none transition-colors placeholder:text-text-3 focus:border-accent focus:ring-2 focus:ring-accent-soft"
                  />
                </div>
              </div>
              <Button type="submit" variant="secondary" size="m">
                Tìm
              </Button>
            </form>

            <SelectField
              label="Loại ví"
              className="w-full sm:w-[170px]"
              value={ownerTypeParam}
              onChange={(e) => updateParams({ ownerType: e.target.value, page: null })}
              options={[
                { value: 'ALL', label: 'Tất cả' },
                { value: 'SELLER', label: 'Ví Seller' },
                { value: 'PLATFORM', label: 'Ví Sàn' },
              ]}
            />

            <SelectField
              label="Trạng thái đóng băng"
              className="w-full sm:w-[190px]"
              value={frozenParam}
              onChange={(e) => updateParams({ frozen: e.target.value, page: null })}
              options={[
                { value: 'ALL', label: 'Tất cả' },
                { value: 'false', label: 'Bình thường' },
                { value: 'true', label: 'Đang đóng băng' },
              ]}
            />
          </div>

          {walletsQuery.error && (
            <Alert tone="danger">{getErrorMessage(walletsQuery.error, 'Không tải được danh sách ví.')}</Alert>
          )}

          <div className="overflow-hidden rounded-card border border-line bg-surface">
            {walletsQuery.isLoading ? (
              <div className="p-10 text-center text-body text-text-3">Đang tải danh sách ví...</div>
            ) : wallets.length === 0 ? (
              <EmptyState icon={<IconReceipt size={26} />} title="Không có ví phù hợp" />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[760px] border-collapse text-left">
                  <thead>
                    <tr className="border-b border-line bg-soft/60 text-caption font-medium text-text-2">
                      <th className="px-5 py-3.5">Chủ ví</th>
                      <th className="px-4 py-3.5">Loại</th>
                      <th className="px-4 py-3.5 text-right">Chờ quyết toán</th>
                      <th className="px-4 py-3.5 text-right">Khả dụng</th>
                      <th className="px-4 py-3.5 text-right">Đã rút</th>
                      <th className="px-4 py-3.5">Trạng thái</th>
                      <th className="px-5 py-3.5 text-right">Thao tác</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line text-body">
                    {wallets.map((w) => (
                      <tr key={w.walletId} className="transition-colors hover:bg-soft/40">
                        <td className="px-5 py-3.5">
                          {w.sellerId ? (
                            <Link
                              to={`/admin/users/sellers/${w.sellerId}`}
                              className="font-medium text-text hover:text-accent hover:underline"
                            >
                              {w.sellerName || w.sellerId}
                            </Link>
                          ) : (
                            <span className="font-medium text-text">Ví nền tảng (PLATFORM)</span>
                          )}
                          <p className="font-mono text-caption text-text-3">{w.walletId}</p>
                        </td>
                        <td className="px-4 py-3.5">
                          <Tag tone={w.ownerType === 'PLATFORM' ? 'info' : 'neutral'}>{w.ownerType}</Tag>
                        </td>
                        <td className="px-4 py-3.5 text-right tabular-nums text-small text-text-2">
                          {formatVnd(w.pendingBalanceVnd)}
                        </td>
                        <td className="px-4 py-3.5 text-right text-price tabular-nums text-text">
                          {formatVnd(w.availableBalanceVnd)}
                        </td>
                        <td className="px-4 py-3.5 text-right tabular-nums text-small text-text-2">
                          {formatVnd(w.totalWithdrawnVnd)}
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="flex flex-col items-start gap-1">
                            <Tag tone={w.isFrozen ? 'danger' : 'green'}>
                              {w.isFrozen ? 'Đang đóng băng' : 'Bình thường'}
                            </Tag>
                            {w.withdrawDisabledReason && (
                              <span className="text-caption text-text-3">
                                {WITHDRAW_REASON_LABELS[w.withdrawDisabledReason] ?? w.withdrawDisabledReason}
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-5 py-3.5 text-right">
                          <Button
                            variant="secondary"
                            size="s"
                            onClick={() => {
                              setInspectWalletId(w.walletId)
                              setWalletTxPage(1)
                            }}
                          >
                            Xem sổ cái
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-5">
          {/* Withdrawals filter bar */}
          <div className="flex flex-wrap items-end gap-3 rounded-card border border-line bg-surface p-4">
            <form
              onSubmit={(e) => {
                e.preventDefault()
                updateParams({ withdrawalCode: withdrawalCodeInput.trim() || null, page: null })
              }}
              className="flex min-w-[240px] flex-1 items-end gap-2"
            >
              <div className="flex flex-1 flex-col gap-1.5">
                <label htmlFor="admin-withdrawal-code-search" className="text-small font-medium text-text-2">
                  Tìm theo mã rút tiền
                </label>
                <div className="relative">
                  <IconSearch
                    size={16}
                    aria-hidden
                    className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-text-3"
                  />
                  <input
                    id="admin-withdrawal-code-search"
                    type="search"
                    value={withdrawalCodeInput}
                    onChange={(e) =>
                      setWithdrawalCodeDraft({ base: withdrawalCodeParam, value: e.target.value })
                    }
                    placeholder="VD: WD-..."
                    className="h-11 w-full rounded-field border border-line-strong bg-surface pl-10 pr-3.5 text-body text-text outline-none transition-colors placeholder:text-text-3 focus:border-accent focus:ring-2 focus:ring-accent-soft"
                  />
                </div>
              </div>
              <Button type="submit" variant="secondary" size="m">
                Tìm
              </Button>
            </form>

            <label className="flex flex-col gap-1.5 text-small font-medium text-text-2">
              <span>Từ ngày</span>
              <input
                type="date"
                value={fromParam}
                max={toParam || undefined}
                onChange={(e) => updateParams({ from: e.target.value || null, page: null })}
                className="h-11 rounded-field border border-line-strong bg-surface px-3 text-body text-text outline-none focus:border-accent"
              />
            </label>

            <label className="flex flex-col gap-1.5 text-small font-medium text-text-2">
              <span>Đến ngày</span>
              <input
                type="date"
                value={toParam}
                min={fromParam || undefined}
                onChange={(e) => updateParams({ to: e.target.value || null, page: null })}
                className="h-11 rounded-field border border-line-strong bg-surface px-3 text-body text-text outline-none focus:border-accent"
              />
            </label>
          </div>

          {withdrawalsQuery.error && (
            <Alert tone="danger">{getErrorMessage(withdrawalsQuery.error, 'Không tải được danh sách rút tiền.')}</Alert>
          )}

          <div className="overflow-hidden rounded-card border border-line bg-surface">
            {withdrawalsQuery.isLoading ? (
              <div className="p-10 text-center text-body text-text-3">Đang tải danh sách lệnh rút...</div>
            ) : withdrawals.length === 0 ? (
              <EmptyState icon={<IconReceipt size={26} />} title="Chưa có lệnh rút tiền nào" />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[760px] border-collapse text-left">
                  <thead>
                    <tr className="border-b border-line bg-soft/60 text-caption font-medium text-text-2">
                      <th className="px-5 py-3.5">Mã rút tiền</th>
                      <th className="px-4 py-3.5">Người bán</th>
                      <th className="px-4 py-3.5 text-right">Số tiền rút</th>
                      <th className="px-4 py-3.5 text-right">Số dư trước → sau</th>
                      <th className="px-4 py-3.5">Đích nhận</th>
                      <th className="px-5 py-3.5">Thời gian</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line text-body">
                    {withdrawals.map((wd) => (
                      <tr key={wd.withdrawalId} className="transition-colors hover:bg-soft/40">
                        <td className="px-5 py-3.5 font-mono text-small font-medium text-text">{wd.withdrawalCode}</td>
                        <td className="px-4 py-3.5 text-small">
                          {wd.sellerId ? (
                            <Link
                              to={`/admin/users/sellers/${wd.sellerId}`}
                              className="font-mono text-caption text-accent hover:underline"
                            >
                              {wd.sellerId}
                            </Link>
                          ) : (
                            '—'
                          )}
                        </td>
                        <td className="px-4 py-3.5 text-right text-price tabular-nums text-text">
                          {formatVnd(wd.amountVnd)}
                        </td>
                        <td className="px-4 py-3.5 text-right text-small tabular-nums text-text-2">
                          {formatVnd(wd.availableBeforeVnd)} → {formatVnd(wd.availableAfterVnd)}
                        </td>
                        <td className="px-4 py-3.5 text-small text-text-2">{wd.destination}</td>
                        <td className="px-5 py-3.5 text-small text-text-2">{formatDateTime(wd.withdrawnAt)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Wallet Ledger Modal */}
      <Modal
        open={Boolean(inspectWalletId)}
        onClose={() => setInspectWalletId(null)}
        title="Sổ cái giao dịch ví"
        maxWidth="max-w-[740px]"
      >
        <div className="flex flex-col gap-4">
          <div>
            <h2 className="text-h2 text-text">Sổ cái giao dịch ví</h2>
            <p className="font-mono text-caption text-text-3">{inspectWalletId}</p>
          </div>

          {walletTxQuery.error && (
            <Alert tone="danger">{getErrorMessage(walletTxQuery.error, 'Không tải được sổ cái ví.')}</Alert>
          )}

          {walletTxQuery.isLoading ? (
            <p className="py-6 text-center text-small text-text-3">Đang tải giao dịch ví...</p>
          ) : (walletTxQuery.data?.data?.length ?? 0) === 0 ? (
            <EmptyState icon={<IconReceipt size={24} />} title="Ví chưa có giao dịch nào" />
          ) : (
            <div className="overflow-x-auto rounded-field border border-line">
              <table className="w-full min-w-[600px] border-collapse text-left text-small">
                <thead>
                  <tr className="border-b border-line bg-soft/60 text-caption font-medium text-text-2">
                    <th className="px-3.5 py-2.5">Loại bút toán</th>
                    <th className="px-3.5 py-2.5">Tham chiếu</th>
                    <th className="px-3.5 py-2.5 text-right">Chờ Δ</th>
                    <th className="px-3.5 py-2.5 text-right">Khả dụng Δ</th>
                    <th className="px-3.5 py-2.5 text-right">Đã rút Δ</th>
                    <th className="px-3.5 py-2.5">Thời gian</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {walletTxQuery.data!.data.map((tx) => {
                    const metaTx = WALLET_TX_META[tx.transactionType]
                    return (
                      <tr key={tx.walletTransactionId}>
                        <td className="px-3.5 py-2.5">
                          <Tag tone={metaTx.tone}>{metaTx.label}</Tag>
                        </td>
                        <td className="px-3.5 py-2.5 font-mono text-caption text-text-2">
                          {tx.referenceType} · {tx.referenceId.slice(0, 8)}
                        </td>
                        <td className="px-3.5 py-2.5 text-right tabular-nums text-text-2">
                          {tx.pendingDeltaVnd > 0 ? `+${formatVnd(tx.pendingDeltaVnd)}` : formatVnd(tx.pendingDeltaVnd)}
                        </td>
                        <td className="px-3.5 py-2.5 text-right tabular-nums font-medium text-text">
                          {tx.availableDeltaVnd > 0
                            ? `+${formatVnd(tx.availableDeltaVnd)}`
                            : formatVnd(tx.availableDeltaVnd)}
                        </td>
                        <td className="px-3.5 py-2.5 text-right tabular-nums text-text-2">
                          {tx.withdrawnDeltaVnd > 0
                            ? `+${formatVnd(tx.withdrawnDeltaVnd)}`
                            : formatVnd(tx.withdrawnDeltaVnd)}
                        </td>
                        <td className="px-3.5 py-2.5 text-caption text-text-3">{formatDateTime(tx.createdAt)}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}

          {walletTxQuery.data?.meta && walletTxQuery.data.meta.totalPages > 1 && (
            <Pagination
              page={walletTxQuery.data.meta.page}
              totalPages={walletTxQuery.data.meta.totalPages}
              onPageChange={setWalletTxPage}
            />
          )}

          <div className="flex justify-end">
            <Button variant="secondary" onClick={() => setInspectWalletId(null)}>
              Đóng
            </Button>
          </div>
        </div>
      </Modal>

      {meta && meta.totalPages > 1 && (
        <Pagination
          page={meta.page}
          totalPages={meta.totalPages}
          onPageChange={(nextPage) => updateParams({ page: String(nextPage) })}
        />
      )}

      {/* Checkout Detail Modal (when an issue only has checkoutSessionId) */}
      <Modal
        open={Boolean(inspectCheckoutId)}
        onClose={() => setInspectCheckoutId(null)}
        title="Chi tiết phiên thanh toán"
        maxWidth="max-w-[580px]"
      >
        <div className="flex flex-col gap-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-h2 text-text">
                Phiên {inspectCheckoutId ? shortCheckoutCode(inspectCheckoutId) : ''}
              </h2>
              <p className="text-caption text-text-3">{inspectCheckoutId}</p>
            </div>
            {checkoutPaymentQuery.data && (
              <Tag tone={PAYMENT_STATUS_META[checkoutPaymentQuery.data.status].tone}>
                {PAYMENT_STATUS_META[checkoutPaymentQuery.data.status].label}
              </Tag>
            )}
          </div>

          {checkoutPaymentQuery.isLoading ? (
            <p className="text-small text-text-3">Đang tải thông tin thanh toán...</p>
          ) : checkoutPaymentQuery.data ? (
            <dl className="grid grid-cols-2 gap-3 rounded-field border border-line bg-soft/40 p-4 text-small">
              <div>
                <dt className="text-caption text-text-3">Mã giao dịch cổng</dt>
                <dd className="mt-0.5 font-mono text-caption text-text">
                  {checkoutPaymentQuery.data.providerTransactionId ?? '—'}
                </dd>
              </div>
              <div>
                <dt className="text-caption text-text-3">Số tiền</dt>
                <dd className="mt-0.5 text-price text-text">{formatVnd(checkoutPaymentQuery.data.amountVnd)}</dd>
              </div>
              <div>
                <dt className="text-caption text-text-3">Trạng thái hoàn tiền</dt>
                <dd className="mt-0.5">
                  <Tag tone={REFUND_STATE_META[checkoutPaymentQuery.data.refundState].tone}>
                    {REFUND_STATE_META[checkoutPaymentQuery.data.refundState].label}
                  </Tag>
                </dd>
              </div>
              <div>
                <dt className="text-caption text-text-3">Thời điểm tạo</dt>
                <dd className="mt-0.5 text-text">{formatDateTime(checkoutPaymentQuery.data.createdAt)}</dd>
              </div>
              {checkoutPaymentQuery.data.manualNote && (
                <div className="col-span-2 border-t border-line pt-2.5">
                  <dt className="text-caption text-text-3">Ghi chú đã xử lý</dt>
                  <dd className="mt-0.5 text-text">{checkoutPaymentQuery.data.manualNote}</dd>
                </div>
              )}
            </dl>
          ) : (
            <Alert tone="warn">Không tìm thấy bản ghi thanh toán cho phiên này.</Alert>
          )}

          {(checkoutOrdersQuery.data?.data?.length ?? 0) > 0 && (
            <div className="flex flex-col gap-2">
              <p className="text-small font-medium text-text-2">Đơn hàng thuộc phiên này</p>
              <ul className="divide-y divide-line rounded-field border border-line">
                {checkoutOrdersQuery.data!.data.map((o) => (
                  <li key={o.orderId} className="flex items-center justify-between gap-2 px-3.5 py-2.5 text-small">
                    <div>
                      <span className="font-medium text-text">{shortOrderCode(o.orderId)}</span>
                      <span className="ml-2 text-text-3">{o.seller.sellerName}</span>
                    </div>
                    <Link
                      to={`/admin/orders/${o.orderId}`}
                      onClick={() => setInspectCheckoutId(null)}
                      className="text-small font-medium text-accent hover:underline"
                    >
                      Mở chi tiết →
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {inspectCheckoutId && (
            <form
              onSubmit={(e) => {
                e.preventDefault()
                if (!handledNote.trim()) {
                  setHandledError('Vui lòng nhập ghi chú xử lý.')
                  return
                }
                setHandledError(null)
                markHandledMutation.mutate({ checkoutSessionId: inspectCheckoutId, note: handledNote.trim() })
              }}
              className="flex flex-col gap-3 border-t border-line pt-4"
            >
              <TextareaField
                label="Đánh dấu đã xử lý thủ công"
                placeholder="Ghi rõ kết quả đối soát hoặc hướng xử lý..."
                value={handledNote}
                onChange={(e) => setHandledNote(e.target.value)}
                required
              />
              {handledError && <Alert tone="danger">{handledError}</Alert>}
              <div className="flex items-center justify-end gap-2">
                <Button variant="secondary" onClick={() => setInspectCheckoutId(null)}>
                  Đóng
                </Button>
                <Button
                  type="submit"
                  variant="primary"
                  icon={<IconCheck size={16} />}
                  loading={markHandledMutation.isPending}
                >
                  Đánh dấu đã xử lý
                </Button>
              </div>
            </form>
          )}
        </div>
      </Modal>
    </div>
  )
}

/* ========================================================================== */
/* IV.9 Chi tiết đơn (góc nhìn admin) — AdminOrderDetailPage                  */
/* ========================================================================== */

export function AdminOrderDetailPage() {
  const { orderId } = useParams<{ orderId: string }>()
  const queryClient = useQueryClient()

  const [markOpen, setMarkOpen] = useState(false)
  const [manualNoteInput, setManualNoteInput] = useState('')
  const [markError, setMarkError] = useState<string | null>(null)
  const [feedback, setFeedback] = useState<string | null>(null)

  const orderQuery = useQuery({
    queryKey: ['admin', 'order', orderId],
    queryFn: () => ordersApi.getAdminOrderDetail(orderId!),
    enabled: Boolean(orderId),
  })

  const checkoutSessionId = orderQuery.data?.checkoutSessionId

  const paymentQuery = useQuery({
    queryKey: ['admin', 'payment-by-checkout', checkoutSessionId],
    queryFn: () => paymentsApi.getAdminPaymentByCheckout(checkoutSessionId!),
    enabled: Boolean(checkoutSessionId),
    retry: false,
  })

  const settlementsQuery = useQuery({
    queryKey: ['admin', 'settlements', 'order', orderId],
    queryFn: () => financeApi.listAdminSettlements({ orderId: orderId!, page: 1, size: 10 }),
    enabled: Boolean(orderId),
    retry: false,
  })

  const markHandledMutation = useMutation({
    mutationFn: ({ id, note }: { id: string; note: string }) => paymentsApi.markAdminCheckoutHandled(id, note),
    onSuccess: async () => {
      setMarkOpen(false)
      setManualNoteInput('')
      setMarkError(null)
      setFeedback('Đã lưu ghi chú xử lý thủ công cho phiên thanh toán.')
      if (checkoutSessionId) {
        await queryClient.invalidateQueries({ queryKey: ['admin', 'payment-by-checkout', checkoutSessionId] })
      }
      await queryClient.invalidateQueries({ queryKey: ['admin', 'payment-issues'] })
    },
    onError: (err) => setMarkError(getErrorMessage(err, 'Không thể đánh dấu đã xử lý.')),
  })

  if (orderQuery.isLoading) {
    return (
      <div className="flex flex-col gap-4">
        <Link to="/admin/orders" className="inline-flex w-fit items-center gap-1.5 text-small text-text-2 hover:text-text">
          <IconArrowLeft size={16} />
          Đơn &amp; khoản tiền
        </Link>
        <div className="rounded-card border border-line bg-surface p-10 text-center text-body text-text-3">
          Đang tải chi tiết đơn hàng...
        </div>
      </div>
    )
  }

  if (orderQuery.error || !orderQuery.data) {
    return (
      <div className="flex flex-col gap-4">
        <Link to="/admin/orders" className="inline-flex w-fit items-center gap-1.5 text-small text-text-2 hover:text-text">
          <IconArrowLeft size={16} />
          Đơn &amp; khoản tiền
        </Link>
        <Alert tone="danger">{getErrorMessage(orderQuery.error, 'Không tìm thấy đơn hàng.')}</Alert>
      </div>
    )
  }

  const order = orderQuery.data
  const payment = paymentQuery.data
  const settlement = settlementsQuery.data?.data?.[0] ?? null
  const orderStatusMeta = ORDER_STATUS_META[order.status]
  const commissionPct = (order.commissionBps / 100).toFixed(order.commissionBps % 100 === 0 ? 0 : 2)

  return (
    <div className="flex flex-col gap-6">
      <Link
        to="/admin/orders"
        className="inline-flex w-fit items-center gap-1.5 text-small font-medium text-text-2 hover:text-text"
      >
        <IconArrowLeft size={16} />
        Đơn &amp; khoản tiền
      </Link>

      {feedback && <Alert tone="success">{feedback}</Alert>}

      {/* Header */}
      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-2.5">
          <h1 className="text-h1 text-text">Đơn {shortOrderCode(order.orderId)}</h1>
          <Tag tone={orderStatusMeta.tone}>{orderStatusMeta.label}</Tag>
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-small text-text-2">
          <span>
            Khách hàng:{' '}
            <Link
              to={`/admin/users/customers/${order.customer.customerId}`}
              className="font-medium text-text hover:text-accent hover:underline"
            >
              {order.customer.fullName}
            </Link>{' '}
            ({order.customer.email})
          </span>
          {order.seller && (
            <span>
              Người bán:{' '}
              <Link
                to={`/admin/users/sellers/${order.seller.sellerId}`}
                className="font-medium text-text hover:text-accent hover:underline"
              >
                {order.seller.sellerName}
              </Link>
            </span>
          )}
        </div>
      </div>

      {/* Payment chung card */}
      <section className="flex flex-col gap-4 rounded-card border border-line bg-surface p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-h3 text-text">Payment chung</h2>
            <p className="text-caption text-text-3">
              Phiên thanh toán {shortCheckoutCode(order.checkoutSessionId)} · Trạng thái phiên:{' '}
              <strong className="text-text-2">{order.checkoutSession.status}</strong>
            </p>
          </div>
          <Button
            variant="secondary"
            size="s"
            icon={<IconCheck size={15} />}
            onClick={() => {
              setManualNoteInput(payment?.manualNote ?? '')
              setMarkError(null)
              setMarkOpen(true)
            }}
          >
            Đánh dấu đã xử lý
          </Button>
        </div>

        {paymentQuery.isLoading ? (
          <p className="text-small text-text-3">Đang tải thông tin thanh toán...</p>
        ) : payment ? (
          <>
            <dl className="grid grid-cols-1 gap-4 text-small sm:grid-cols-2 lg:grid-cols-5">
              <div>
                <dt className="text-caption text-text-3">Mã giao dịch</dt>
                <dd className="mt-1 break-all font-mono text-caption font-medium text-text">
                  {payment.providerTransactionId ?? '—'}
                </dd>
              </div>
              <div>
                <dt className="text-caption text-text-3">Số tiền thanh toán</dt>
                <dd className="mt-1 text-price text-text">{formatVnd(payment.amountVnd)}</dd>
              </div>
              <div>
                <dt className="text-caption text-text-3">Thời điểm</dt>
                <dd className="mt-1 font-medium text-text">
                  {formatDateTime(payment.completedAt ?? payment.createdAt)}
                </dd>
              </div>
              <div>
                <dt className="text-caption text-text-3">Trạng thái payment</dt>
                <dd className="mt-1">
                  <Tag tone={PAYMENT_STATUS_META[payment.status].tone}>
                    {PAYMENT_STATUS_META[payment.status].label}
                  </Tag>
                </dd>
              </div>
              <div>
                <dt className="text-caption text-text-3">Trạng thái hoàn</dt>
                <dd className="mt-1">
                  <Tag tone={REFUND_STATE_META[payment.refundState].tone}>
                    {REFUND_STATE_META[payment.refundState].label}
                  </Tag>
                </dd>
              </div>
            </dl>

            {payment.errorCode && (
              <Alert tone="danger">Mã lỗi cổng thanh toán: {payment.errorCode}</Alert>
            )}

            {payment.manualNote && (
              <Alert tone="info">
                <strong>Ghi chú xử lý thủ công:</strong> {payment.manualNote}
              </Alert>
            )}
          </>
        ) : (
          <p className="text-small text-text-3">
            Chưa có giao dịch thanh toán ghi nhận cho phiên {shortCheckoutCode(order.checkoutSessionId)}.
          </p>
        )}
      </section>

      {/* Order breakdown card */}
      <section className="flex flex-col gap-6 rounded-card border border-line bg-surface p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-h3 text-text">Chi tiết đơn hàng &amp; phân bổ tiền</h2>
          {settlement && (
            <Tag tone={SETTLEMENT_STATUS_META[settlement.status].tone}>
              Quyết toán: {SETTLEMENT_STATUS_META[settlement.status].label}
            </Tag>
          )}
        </div>

        {/* Items table */}
        <div className="overflow-x-auto rounded-field border border-line">
          <table className="w-full min-w-[560px] border-collapse text-left text-small">
            <thead>
              <tr className="border-b border-line bg-soft/60 text-caption font-medium text-text-2">
                <th className="px-4 py-3">Sản phẩm</th>
                <th className="px-4 py-3 text-right">Đơn giá</th>
                <th className="px-4 py-3 text-right">Số lượng</th>
                <th className="px-4 py-3 text-right">Thành tiền</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {order.items.map((item) => (
                <tr key={item.orderItemId}>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <AdminOrderItemThumb productId={item.productId} coverImageUrl={item.coverImageUrl} />
                      <span className="font-medium text-text">{item.productName}</span>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-right text-text-2">{formatVnd(item.unitPriceVnd)}</td>
                  <td className="px-4 py-3 text-right text-text-2">×{item.quantity}</td>
                  <td className="px-4 py-3 text-right text-price text-text">{formatVnd(item.lineTotalVnd)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Shipping address + Money split */}
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <div className="rounded-field border border-line bg-soft/40 p-4 text-small">
            <p className="text-caption font-medium text-text-3">Địa chỉ giao hàng</p>
            <p className="mt-1.5 font-medium text-text">
              {order.shippingAddress.recipientName} · {formatPhone(order.shippingAddress.recipientPhone)}
            </p>
            <p className="mt-1 text-text-2">
              {order.shippingAddress.addressDetail}, {order.shippingAddress.wardName},{' '}
              {order.shippingAddress.provinceName}
            </p>
            {(order.sellerActionDueAt || order.customerConfirmDueAt) && (
              <div className="mt-3 flex flex-col gap-1 border-t border-line pt-2.5 text-caption text-text-3">
                {order.sellerActionDueAt && (
                  <span>Hạn người bán xử lý: {formatDateTime(order.sellerActionDueAt)}</span>
                )}
                {order.customerConfirmDueAt && (
                  <span>Hạn khách xác nhận: {formatDateTime(order.customerConfirmDueAt)}</span>
                )}
              </div>
            )}
          </div>

          <div className="flex flex-col gap-2.5 rounded-field border border-line bg-soft/40 p-4 text-small">
            <div className="flex items-center justify-between">
              <span className="text-text-2">Tổng tiền đơn</span>
              <span className="text-price text-text">{formatVnd(order.totalAmountVnd)}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-text-2">Phí vận chuyển</span>
              <span className="text-text-2">{formatVnd(order.shippingFeeVnd)}</span>
            </div>
            <div className="flex items-center justify-between border-t border-line pt-2">
              <span className="text-text-2">Hoa hồng sàn ({commissionPct}%)</span>
              <span className="font-medium text-text">{formatVnd(order.commissionAmountVnd)}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-text-2">Người bán thực nhận</span>
              <span className="text-price text-accent">{formatVnd(order.sellerAmountVnd)}</span>
            </div>
            {settlement && (
              <div className="flex items-center justify-between border-t border-line pt-2 text-caption text-text-3">
                <span>Trạng thái quyết toán</span>
                <span>
                  {SETTLEMENT_STATUS_META[settlement.status].label}
                  {settlement.settledAt ? ` (${formatDateTime(settlement.settledAt)})` : ''}
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Cancellation info */}
        {order.cancellation && (
          <Alert tone="danger">
            <p className="font-medium">
              Đơn đã bị hủy bởi {ACTOR_LABELS[order.cancellation.cancelledByType] ?? order.cancellation.cancelledByType}{' '}
              lúc {formatDateTime(order.cancellation.cancelledAt)}.
            </p>
            <p className="mt-1">
              Lý do: {order.cancellation.reasonCode}
              {order.cancellation.reasonNote ? ` — ${order.cancellation.reasonNote}` : ''}
            </p>
          </Alert>
        )}

        {/* Refunds list */}
        {payment && payment.refunds.length > 0 && (
          <div className="flex flex-col gap-2.5">
            <h3 className="text-small font-semibold text-text">Khoản hoàn tiền ({payment.refunds.length})</h3>
            <div className="overflow-x-auto rounded-field border border-line">
              <table className="w-full min-w-[640px] border-collapse text-left text-small">
                <thead>
                  <tr className="border-b border-line bg-soft/60 text-caption font-medium text-text-2">
                    <th className="px-4 py-2.5">Mã hoàn / Phạm vi</th>
                    <th className="px-4 py-2.5">Lý do</th>
                    <th className="px-4 py-2.5 text-right">Số tiền</th>
                    <th className="px-4 py-2.5">Trạng thái</th>
                    <th className="px-4 py-2.5">Thời gian</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {payment.refunds.map((rf) => {
                    const rfMeta = REFUND_STATUS_META[rf.status]
                    return (
                      <tr key={rf.refundId}>
                        <td className="px-4 py-2.5">
                          <p className="font-mono text-caption text-text">{rf.providerRefundId ?? rf.refundId.slice(0, 8)}</p>
                          <p className="text-caption text-text-3">
                            {rf.scope === 'FULL_CHECKOUT' ? 'Toàn phiên' : 'Theo đơn'}
                            {rf.retryCount > 0 ? ` · Thử lại: ${rf.retryCount}` : ''}
                          </p>
                        </td>
                        <td className="px-4 py-2.5 text-text-2">{REFUND_REASON_LABELS[rf.reason] ?? rf.reason}</td>
                        <td className="px-4 py-2.5 text-right text-price text-text">{formatVnd(rf.amountVnd)}</td>
                        <td className="px-4 py-2.5">
                          <Tag tone={rfMeta.tone}>{rfMeta.label}</Tag>
                        </td>
                        <td className="px-4 py-2.5 text-caption text-text-2">
                          {formatDateTime(rf.completedAt ?? rf.createdAt)}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>

      {/* Timeline card */}
      <section className="flex flex-col gap-4 rounded-card border border-line bg-surface p-6">
        <h2 className="text-h3 text-text">Lịch sử xử lý</h2>
        {order.timeline.length === 0 ? (
          <p className="text-small text-text-3">Chưa có mốc thời gian xử lý.</p>
        ) : (
          <div className="overflow-x-auto rounded-field border border-line">
            <table className="w-full min-w-[520px] border-collapse text-left text-small">
              <thead>
                <tr className="border-b border-line bg-soft/60 text-caption font-medium text-text-2">
                  <th className="px-4 py-2.5">Thời gian</th>
                  <th className="px-4 py-2.5">Trạng thái</th>
                  <th className="px-4 py-2.5">Tác nhân</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {order.timeline.map((entry, idx) => {
                  const st = ORDER_STATUS_META[entry.status]
                  return (
                    <tr key={`${entry.status}-${entry.at}-${idx}`}>
                      <td className="px-4 py-2.5 text-text-2">{formatDateTime(entry.at)}</td>
                      <td className="px-4 py-2.5">
                        <Tag tone={st?.tone ?? 'neutral'}>{st?.label ?? entry.status}</Tag>
                      </td>
                      <td className="px-4 py-2.5 text-text-2">{ACTOR_LABELS[entry.actor] ?? entry.actor}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Mark checkout handled modal */}
      <Modal
        open={markOpen}
        onClose={() => setMarkOpen(false)}
        title="Đánh dấu đã xử lý"
        maxWidth="max-w-[460px]"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault()
            if (!manualNoteInput.trim()) {
              setMarkError('Vui lòng nhập ghi chú xử lý.')
              return
            }
            setMarkError(null)
            markHandledMutation.mutate({ id: order.checkoutSessionId, note: manualNoteInput.trim() })
          }}
          className="flex flex-col gap-5"
        >
          <div>
            <h2 className="text-h2 text-text">Đánh dấu đã xử lý</h2>
            <p className="mt-1 text-small text-text-2">
              Phiên thanh toán {shortCheckoutCode(order.checkoutSessionId)}
            </p>
          </div>

          <TextareaField
            label="Ghi chú xử lý thủ công"
            placeholder="Mô tả kết quả đối soát với cổng thanh toán hoặc hướng xử lý..."
            value={manualNoteInput}
            onChange={(e) => setManualNoteInput(e.target.value)}
            required
          />

          {markError && <Alert tone="danger">{markError}</Alert>}

          <div className="flex items-center justify-end gap-2.5 pt-1">
            <Button variant="secondary" onClick={() => setMarkOpen(false)} disabled={markHandledMutation.isPending}>
              Hủy
            </Button>
            <Button type="submit" variant="primary" loading={markHandledMutation.isPending}>
              Lưu ghi chú
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}

function AdminOrderItemThumb({ productId, coverImageUrl }: { productId: string; coverImageUrl: string | null }) {
  const initialUrl = coverImageUrl ? catalogApi.resolveMediaUrl(coverImageUrl) : ''
  const [snapshotFailed, setSnapshotFailed] = useState(false)
  const [fallbackFailed, setFallbackFailed] = useState(false)

  // Order snapshots may hold an expired S3 presigned URL; fetch a fresh signed URL from admin product detail.
  const freshProduct = useQuery({
    queryKey: ['admin', 'product-thumb', productId],
    queryFn: () => catalogApi.getAdminProduct(productId),
    enabled: (!initialUrl || snapshotFailed) && !fallbackFailed,
    staleTime: 5 * 60_000,
    retry: false,
  })

  const freshUrl = freshProduct.data?.coverImageUrl ? catalogApi.resolveMediaUrl(freshProduct.data.coverImageUrl) : ''
  const activeUrl = !snapshotFailed && initialUrl ? initialUrl : !fallbackFailed && freshUrl ? freshUrl : ''

  return (
    <div className="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-line bg-soft">
      {activeUrl ? (
        <img
          src={activeUrl}
          alt=""
          className="size-full object-cover"
          onError={() => {
            if (!snapshotFailed && initialUrl) setSnapshotFailed(true)
            else setFallbackFailed(true)
          }}
        />
      ) : (
        <IconPhoto size={16} className="text-text-3" />
      )}
    </div>
  )
}
