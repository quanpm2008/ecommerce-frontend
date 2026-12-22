import {
  IconAlertTriangle,
  IconArrowBackUp,
  IconCash,
  IconCircleCheck,
  IconHourglass,
  IconRefresh,
  IconWallet,
} from '@tabler/icons-react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useRef, useState } from 'react'
import { Link } from 'react-router'
import Alert from '../../components/ui/Alert'
import Button from '../../components/ui/Button'
import Chip from '../../components/ui/Chip'
import EmptyState from '../../components/ui/EmptyState'
import Modal from '../../components/ui/Modal'
import Pagination from '../../components/ui/Pagination'
import Tag from '../../components/ui/Tag'
import TextField from '../../components/ui/TextField'
import { ListError } from '../../features/catalog/components/ProductGrid'
import SellerRevenueCharts from '../../features/finance/SellerRevenueCharts'
import { ApiError, newIdempotencyKey } from '../../services/api/client'
import * as financeApi from '../../services/api/finance'
import {
  shortOrderCode,
  type SettlementStatus,
  type WalletTransactionType,
  type WalletView,
  type WithdrawalReceipt,
} from '../../types'
import { cn } from '../../utils/cn'
import { formatDate, formatDateTime, formatVnd } from '../../utils/format'

function defaultMonthDates() {
  const now = new Date()
  const y = now.getFullYear()
  const m = String(now.getMonth() + 1).padStart(2, '0')
  const last = new Date(y, now.getMonth() + 1, 0).getDate()
  return { from: `${y}-${m}-01`, to: `${y}-${m}-${String(last).padStart(2, '0')}` }
}

function settlementTag(status: SettlementStatus) {
  switch (status) {
    case 'SETTLED':
      return { label: 'Đã vào khả dụng', tone: 'green' as const }
    case 'PENDING':
      return { label: 'Chờ quyết toán', tone: 'warn' as const }
    case 'PENDING_REFUND':
      return { label: 'Đang hoàn khách', tone: 'warn' as const }
    case 'REFUNDED':
      return { label: 'Đã hoàn khách', tone: 'neutral' as const }
  }
}

function walletTxTag(type: WalletTransactionType) {
  switch (type) {
    case 'SETTLEMENT_RELEASED':
      return { label: 'Quyết toán', tone: 'green' as const }
    case 'PAYMENT_RECEIVED':
      return { label: 'Ghi chờ', tone: 'info' as const }
    case 'REFUND_DEBIT':
      return { label: 'Hoàn tiền đơn hủy', tone: 'neutral' as const }
    case 'WITHDRAWAL_COMPLETED':
      return { label: 'Rút tiền', tone: 'outline' as const }
  }
}

function withdrawDisabledText(reason?: string | null): string {
  switch (reason) {
    case 'WALLET_FROZEN':
      return 'Ví đang bị đóng băng do tài khoản bị hạn chế.'
    case 'WALLET_INCONSISTENT':
      return 'Ví đang tạm khóa rút tiền để đối soát số dư.'
    case 'BELOW_MINIMUM':
      return 'Số dư khả dụng chưa đạt mức rút tối thiểu 10.000đ.'
    case 'BELOW_MINIMUM_PENDING_EXISTS':
      return 'Số dư khả dụng nhỏ hơn 10.000đ và còn khoản chờ quyết toán.'
    default:
      return 'Hiện chưa thể rút tiền.'
  }
}

/** III.5 Doanh thu · UC-D04 (Figma 12:704) */
export function SellerRevenuePage() {
  const initial = defaultMonthDates()
  const [tab, setTab] = useState<'summary' | 'charts'>('summary')
  const [from, setFrom] = useState(initial.from)
  const [to, setTo] = useState(initial.to)
  const [page, setPage] = useState(1)

  const wallet = useQuery({
    queryKey: ['seller', 'wallet'],
    queryFn: financeApi.getSellerWallet,
    retry: false,
  })

  const settlements = useQuery({
    queryKey: ['seller', 'settlements', { from, to, page }],
    queryFn: () => financeApi.listSellerSettlements({ from, to, page, size: 15 }),
  })

  const chartSettlements = useQuery({
    queryKey: ['seller', 'settlements', 'charts', { from, to }],
    queryFn: () => financeApi.listSellerSettlements({ from, to, page: 1, size: 100 }),
    enabled: tab === 'charts',
    staleTime: 30_000,
  })

  const summary = settlements.data?.summary
  const grossSettled = (summary?.settledSellerAmountVnd ?? 0) + (summary?.settledCommissionVnd ?? 0)

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-h1 text-text">Doanh thu</h1>
          <Tag tone="sim" icon={<IconRefresh size={13} />}>
            Giả lập — không phát sinh tiền thật
          </Tag>
        </div>

        <div className="flex items-center gap-2">
          <input
            type="date"
            aria-label="Từ ngày"
            value={from}
            onChange={(e) => {
              setFrom(e.target.value)
              setPage(1)
            }}
            className="h-10 rounded-field border border-line-strong bg-surface px-3 text-small text-text focus:border-accent focus:outline-none"
          />
          <span className="text-text-3">–</span>
          <input
            type="date"
            aria-label="Đến ngày"
            value={to}
            onChange={(e) => {
              setTo(e.target.value)
              setPage(1)
            }}
            className="h-10 rounded-field border border-line-strong bg-surface px-3 text-small text-text focus:border-accent focus:outline-none"
          />
        </div>
      </div>

      <div className="flex items-center gap-6 border-b border-line" role="tablist">
        {[
          { key: 'summary' as const, label: 'Kết quả kinh doanh' },
          { key: 'charts' as const, label: 'Biểu đồ' },
        ].map((t) => (
          <button
            key={t.key}
            type="button"
            role="tab"
            aria-selected={tab === t.key}
            onClick={() => setTab(t.key)}
            className={cn(
              'border-b-2 pb-3 text-body transition-colors',
              tab === t.key ? 'border-text font-medium text-text' : 'border-transparent text-text-2 hover:text-text',
            )}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* 4 KPI cards */}
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-card border border-line bg-surface p-5">
          <p className="text-number text-text">{formatVnd(summary?.settledCommissionVnd ?? 0)}</p>
          <p className="mt-1 text-small text-text-2">Hoa hồng đã quyết toán</p>
        </div>
        <div className="rounded-card border border-line bg-surface p-5">
          <p className="text-number text-text">{formatVnd(summary?.settledSellerAmountVnd ?? 0)}</p>
          <p className="mt-1 text-small text-text-2">Tổng được nhận (đã quyết toán)</p>
        </div>
        <div className="rounded-card bg-warn-soft p-5">
          <p className="text-number text-warn">{formatVnd(summary?.pendingSellerAmountVnd ?? wallet.data?.pendingBalanceVnd ?? 0)}</p>
          <p className="mt-1 text-small text-warn">Đang chờ quyết toán (chưa rút được)</p>
        </div>
        <Link to="/seller/wallet" className="rounded-card border border-success/20 bg-success-soft p-5 transition-opacity hover:opacity-95">
          <p className="text-number text-success">{formatVnd(wallet.data?.availableBalanceVnd ?? 0)}</p>
          <p className="mt-1 text-small text-success">Số dư khả dụng (rút tại Ví &amp; rút tiền)</p>
        </Link>
      </div>

      {tab === 'summary' ? (
        <div className="flex flex-col gap-5">
          <section className="grid grid-cols-1 gap-4 rounded-card border border-line bg-surface p-6 sm:grid-cols-3">
            <div>
              <p className="text-caption text-text-3">Tổng giá trị đơn đã quyết toán</p>
              <p className="mt-1 text-h2 text-text">{formatVnd(grossSettled)}</p>
            </div>
            <div>
              <p className="text-caption text-text-3">Tổng giá trị đơn đã hoàn khách</p>
              <p className="mt-1 text-h2 text-text">{formatVnd(summary?.refundedGrossVnd ?? 0)}</p>
            </div>
            <div>
              <p className="text-caption text-text-3">Đã rút về ví ngoài (tổng cộng)</p>
              <p className="mt-1 text-h2 text-text">{formatVnd(wallet.data?.totalWithdrawnVnd ?? 0)}</p>
            </div>
          </section>

          <section className="flex flex-col gap-3">
            <h2 className="text-h3 text-text">Tiền theo từng đơn</h2>

            {settlements.isError ? (
              <ListError message="Không tải được bảng quyết toán." onRetry={() => void settlements.refetch()} />
            ) : settlements.isPending ? (
              <div className="h-52 animate-pulse rounded-card bg-soft" aria-busy />
            ) : (settlements.data?.data.length ?? 0) === 0 ? (
              <div className="rounded-card border border-line bg-surface">
                <EmptyState
                  icon={<IconCash size={26} />}
                  title="Chưa có dữ liệu quyết toán"
                  description="Khi đơn hàng được thanh toán và xác nhận, chi tiết tiền theo đơn sẽ hiện ở đây."
                />
              </div>
            ) : (
              <div className="overflow-x-auto rounded-card border border-line bg-surface">
                <table className="w-full min-w-[700px] text-left">
                  <thead>
                    <tr className="border-b border-line bg-soft text-caption font-medium text-text-2">
                      <th className="px-5 py-3">Mã đơn</th>
                      <th className="px-4 py-3 text-right">Giá trị đơn</th>
                      <th className="px-4 py-3 text-right">Hoa hồng</th>
                      <th className="px-4 py-3 text-right">Được nhận</th>
                      <th className="px-4 py-3">Ngày xác nhận</th>
                      <th className="px-5 py-3">Tình trạng tiền</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {settlements.data!.data.map((row) => {
                      const tag = settlementTag(row.status)
                      const refunded = row.status === 'REFUNDED' || row.status === 'PENDING_REFUND'
                      return (
                        <tr key={row.settlementId} className="hover:bg-soft/60">
                          <td className="px-5 py-4">
                            <Link
                              to={`/seller/orders/${row.orderId}`}
                              className="text-body font-medium text-text hover:text-accent"
                            >
                              {shortOrderCode(row.orderId)}
                            </Link>
                          </td>
                          <td className="px-4 py-4 text-right text-body text-text">{formatVnd(row.grossAmountVnd)}</td>
                          <td className="px-4 py-4 text-right text-body text-text-2">
                            {formatVnd(refunded ? 0 : row.commissionAmountVnd)}
                          </td>
                          <td
                            className={cn(
                              'px-4 py-4 text-right text-price',
                              refunded ? 'text-text-3' : 'text-text',
                            )}
                          >
                            {formatVnd(refunded ? 0 : row.sellerAmountVnd)}
                          </td>
                          <td className="px-4 py-4 text-small text-text-2">
                            {row.settledAt ? formatDate(row.settledAt) : '—'}
                          </td>
                          <td className="px-5 py-4">
                            <Tag tone={tag.tone}>{tag.label}</Tag>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}

            {settlements.data?.meta && settlements.data.meta.totalPages > 1 && (
              <Pagination page={page} totalPages={settlements.data.meta.totalPages} onPageChange={setPage} />
            )}
          </section>
        </div>
      ) : (
        <SellerRevenueCharts
          settlements={chartSettlements.data?.data ?? []}
          summary={chartSettlements.data?.summary ?? summary}
          wallet={wallet.data}
          from={from}
          to={to}
          loading={chartSettlements.isPending}
          error={chartSettlements.isError}
          onRetry={() => void chartSettlements.refetch()}
        />
      )}
    </div>
  )
}

/** III.8 Ví & rút tiền + III.P3 + III.P4 · UC-D05 (Figma 12:1270) */
export function SellerWalletPage() {
  const queryClient = useQueryClient()
  const [txPage, setTxPage] = useState(1)
  const [withdrawOpen, setWithdrawOpen] = useState(false)
  const [receipt, setReceipt] = useState<WithdrawalReceipt | null>(null)

  const wallet = useQuery({
    queryKey: ['seller', 'wallet'],
    queryFn: financeApi.getSellerWallet,
  })

  const transactions = useQuery({
    queryKey: ['seller', 'wallet', 'transactions', txPage],
    queryFn: () => financeApi.listSellerWalletTransactions({ page: txPage, size: 15 }),
  })

  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: ['seller', 'wallet'] })
    void queryClient.invalidateQueries({ queryKey: ['seller', 'settlements'] })
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-h1 text-text">Ví &amp; rút tiền</h1>
        <Tag tone="sim" icon={<IconRefresh size={13} />}>
          Giả lập — không phát sinh tiền thật
        </Tag>
      </div>

      {wallet.isError ? (
        <ListError message="Không tải được thông tin ví." onRetry={() => void wallet.refetch()} />
      ) : wallet.isPending || !wallet.data ? (
        <div className="h-44 animate-pulse rounded-card bg-soft" aria-busy />
      ) : (
        <>
          {wallet.data.isFrozen && (
            <Alert tone="danger">
              Ví đang bị đóng băng nên tạm thời không thể rút tiền cho đến khi tài khoản được gỡ hạn chế.
            </Alert>
          )}

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            {/* Dark hero card */}
            <section className="flex flex-col justify-between gap-6 rounded-card bg-[#18181b] p-6 text-white dark:border dark:border-line dark:bg-[#202026] lg:col-span-2">
              <div className="flex flex-col gap-1.5">
                <p className="text-small text-white/70">Số dư khả dụng — được rút</p>
                <p className="text-display tabular-nums text-white">{formatVnd(wallet.data.availableBalanceVnd)}</p>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-small text-white/65">
                  Tối thiểu {formatVnd(wallet.data.minWithdrawalVnd)} / lần · hoàn tất ngay
                </p>
                <Button
                  variant="hero"
                  icon={<IconCash size={18} />}
                  disabled={!wallet.data.canWithdraw}
                  onClick={() => setWithdrawOpen(true)}
                >
                  Rút tiền
                </Button>
              </div>
              {!wallet.data.canWithdraw && wallet.data.withdrawDisabledReason && (
                <p className="text-caption text-white/75">{withdrawDisabledText(wallet.data.withdrawDisabledReason)}</p>
              )}
            </section>

            {/* Right stacked cards */}
            <div className="flex flex-col gap-4">
              <div className="flex-1 rounded-card border border-line bg-surface p-5">
                <p className="flex items-center gap-2 text-small text-text-2">
                  <IconHourglass size={16} className="text-warn" />
                  Chờ quyết toán — chưa thể rút
                </p>
                <p className="mt-2 text-number text-text">{formatVnd(wallet.data.pendingBalanceVnd)}</p>
              </div>
              <div className="flex-1 rounded-card border border-line bg-surface p-5">
                <p className="flex items-center gap-2 text-small text-text-2">
                  <IconArrowBackUp size={16} className="text-text-3" />
                  Đã rút (tổng)
                </p>
                <p className="mt-2 text-number text-text">{formatVnd(wallet.data.totalWithdrawnVnd)}</p>
              </div>
            </div>
          </div>
        </>
      )}

      {/* Lịch sử biến động ví */}
      <section className="flex flex-col gap-3">
        <h2 className="text-h3 text-text">Lịch sử biến động ví</h2>

        {transactions.isError ? (
          <ListError message="Không tải được lịch sử biến động ví." onRetry={() => void transactions.refetch()} />
        ) : transactions.isPending ? (
          <div className="h-52 animate-pulse rounded-card bg-soft" aria-busy />
        ) : (transactions.data?.data.length ?? 0) === 0 ? (
          <div className="rounded-card border border-line bg-surface">
            <EmptyState
              icon={<IconWallet size={26} />}
              title="Chưa có biến động ví"
              description="Các khoản ghi chờ, quyết toán và rút tiền sẽ được lưu lại tại đây."
            />
          </div>
        ) : (
          <div className="overflow-x-auto rounded-card border border-line bg-surface">
            <table className="w-full min-w-[700px] text-left">
              <thead>
                <tr className="border-b border-line bg-soft text-caption font-medium text-text-2">
                  <th className="px-5 py-3">Thời điểm</th>
                  <th className="px-4 py-3">Mã tham chiếu</th>
                  <th className="px-4 py-3 text-right">Chờ quyết toán</th>
                  <th className="px-4 py-3 text-right">Khả dụng</th>
                  <th className="px-4 py-3 text-right">Đã rút</th>
                  <th className="px-5 py-3">Loại</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {transactions.data!.data.map((tx) => {
                  const tag = walletTxTag(tx.transactionType)
                  const refCode = tx.orderId
                    ? shortOrderCode(tx.orderId)
                    : `#${tx.referenceId.slice(0, 8).toUpperCase()}`
                  return (
                    <tr key={tx.walletTransactionId} className="hover:bg-soft/60">
                      <td className="px-5 py-4 text-small text-text-2">{formatDateTime(tx.createdAt)}</td>
                      <td className="px-4 py-4 text-body font-medium text-text">
                        {tx.orderId ? (
                          <Link to={`/seller/orders/${tx.orderId}`} className="hover:text-accent">
                            {refCode}
                          </Link>
                        ) : (
                          refCode
                        )}
                      </td>
                      <td className="px-4 py-4 text-right text-body tabular-nums text-text-2">
                        {tx.pendingDeltaVnd === 0
                          ? '—'
                          : `${tx.pendingDeltaVnd > 0 ? '+' : ''}${formatVnd(tx.pendingDeltaVnd)}`}
                      </td>
                      <td
                        className={cn(
                          'px-4 py-4 text-right text-price tabular-nums',
                          tx.availableDeltaVnd > 0
                            ? 'text-accent'
                            : tx.availableDeltaVnd < 0
                              ? 'text-text'
                              : 'text-text-3',
                        )}
                      >
                        {tx.availableDeltaVnd === 0
                          ? '—'
                          : `${tx.availableDeltaVnd > 0 ? '+' : ''}${formatVnd(tx.availableDeltaVnd)}`}
                      </td>
                      <td className="px-4 py-4 text-right text-body tabular-nums text-text-2">
                        {tx.withdrawnDeltaVnd === 0 ? '—' : `+${formatVnd(tx.withdrawnDeltaVnd)}`}
                      </td>
                      <td className="px-5 py-4">
                        <Tag tone={tag.tone}>{tag.label}</Tag>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}

        {transactions.data?.meta && transactions.data.meta.totalPages > 1 && (
          <Pagination page={txPage} totalPages={transactions.data.meta.totalPages} onPageChange={setTxPage} />
        )}
      </section>

      {/* III.P3 Withdraw Modal */}
      {wallet.data && (
        <WithdrawModal
          open={withdrawOpen}
          wallet={wallet.data}
          onClose={() => setWithdrawOpen(false)}
          onSuccess={(r) => {
            setWithdrawOpen(false)
            setReceipt(r)
            refresh()
          }}
        />
      )}

      {/* III.P4 Withdraw Success Modal */}
      <WithdrawSuccessModal receipt={receipt} onClose={() => setReceipt(null)} />
    </div>
  )
}

function WithdrawModal({
  open,
  wallet,
  onClose,
  onSuccess,
}: {
  open: boolean
  wallet: WalletView
  onClose: () => void
  onSuccess: (receipt: WithdrawalReceipt) => void
}) {
  const [amountInput, setAmountInput] = useState(String(wallet.availableBalanceVnd))
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string>()
  const keyRef = useRef(newIdempotencyKey())

  const parsedAmount = Number(amountInput.replace(/\D/g, ''))
  const quickChoices = [
    { label: 'Tất cả', value: wallet.availableBalanceVnd },
    ...(wallet.availableBalanceVnd >= 500_000 ? [{ label: '500.000', value: 500_000 }] : []),
    ...(wallet.availableBalanceVnd >= 200_000 ? [{ label: '200.000', value: 200_000 }] : []),
  ]

  const submit = async () => {
    setError(undefined)
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      return setError('Vui lòng nhập số tiền hợp lệ.')
    }
    if (parsedAmount > wallet.availableBalanceVnd) {
      return setError('Số tiền rút vượt quá số dư khả dụng.')
    }
    if (!wallet.allowBelowMinimumFullWithdrawal && parsedAmount < wallet.minWithdrawalVnd) {
      return setError(`Số tiền rút tối thiểu là ${formatVnd(wallet.minWithdrawalVnd)}.`)
    }
    if (wallet.allowBelowMinimumFullWithdrawal && parsedAmount !== wallet.availableBalanceVnd) {
      return setError('Số dư nhỏ hơn mức tối thiểu: vui lòng rút toàn bộ số dư khả dụng.')
    }
    setSubmitting(true)
    try {
      const receipt = await financeApi.createSellerWithdrawal(parsedAmount, keyRef.current)
      keyRef.current = newIdempotencyKey()
      onSuccess(receipt)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Không thể thực hiện rút tiền.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Modal open={open} onClose={onClose} title="Rút tiền" maxWidth="max-w-[520px]">
      <div className="flex flex-col gap-5">
        <div className="pr-8">
          <h2 className="text-h2 text-text">Rút tiền</h2>
          <p className="text-small text-text-2">Đích nhận: Ví ngoài giả lập</p>
        </div>

        <div className="flex items-baseline justify-between rounded-card bg-soft px-5 py-4">
          <span className="text-body text-text-2">Số dư khả dụng</span>
          <span className="text-number text-text">{formatVnd(wallet.availableBalanceVnd)}</span>
        </div>

        {error && <Alert>{error}</Alert>}

        <TextField
          label="Số tiền muốn rút (VND) *"
          inputMode="numeric"
          value={amountInput}
          onChange={(e) => setAmountInput(e.target.value)}
        />

        <div className="flex flex-wrap items-center gap-2">
          {quickChoices.map((choice) => (
            <Chip
              key={choice.label}
              active={parsedAmount === choice.value}
              onClick={() => setAmountInput(String(choice.value))}
            >
              {choice.label}
            </Chip>
          ))}
        </div>

        <div className="flex items-start gap-2.5 rounded-xl bg-warn-soft px-4 py-3 text-small text-warn">
          <IconAlertTriangle size={18} className="mt-0.5 shrink-0" />
          <span>
            Tối thiểu {formatVnd(wallet.minWithdrawalVnd)}, tối đa bằng số dư khả dụng. Tiền được trừ ngay sau khi xác
            nhận, không cần duyệt và không thể hoàn tác (giả lập, không phát sinh tiền thật).
          </span>
        </div>

        <div className="flex justify-end gap-2.5">
          <Button variant="secondary" onClick={onClose} disabled={submitting}>
            Hủy
          </Button>
          <Button loading={submitting} onClick={() => void submit()}>
            Xác nhận rút
          </Button>
        </div>
      </div>
    </Modal>
  )
}

function WithdrawSuccessModal({
  receipt,
  onClose,
}: {
  receipt: WithdrawalReceipt | null
  onClose: () => void
}) {
  return (
    <Modal open={receipt !== null} onClose={onClose} title="Rút tiền thành công" maxWidth="max-w-[520px]">
      {receipt && (
        <div className="flex flex-col gap-5">
          <h2 className="pr-8 text-h2 text-text">Rút tiền thành công</h2>

          <div className="flex flex-col items-center gap-2.5 py-2 text-center">
            <span className="flex size-16 items-center justify-center rounded-full bg-accent-soft text-accent">
              <IconCircleCheck size={32} />
            </span>
            <p className="text-price-l text-text">{formatVnd(receipt.amountVnd)}</p>
            <p className="text-body text-text-2">→ {receipt.destination}</p>
          </div>

          <dl className="grid grid-cols-[160px_1fr] gap-y-2 rounded-xl bg-soft p-4 text-small">
            <dt className="text-text-3">Mã giao dịch</dt>
            <dd className="font-medium text-text">#{receipt.withdrawalCode}</dd>
            <dt className="text-text-3">Số dư khả dụng còn lại</dt>
            <dd className="text-text">{formatVnd(receipt.availableAfterVnd)}</dd>
            <dt className="text-text-3">Biên nhận</dt>
            <dd className="text-text">Đã gửi vào Thông báo</dd>
          </dl>

          <div className="flex justify-center">
            <Tag tone="sim" icon={<IconRefresh size={13} />}>
              Giả lập — không phát sinh tiền thật
            </Tag>
          </div>

          <Button block onClick={onClose}>
            Đóng
          </Button>
        </div>
      )}
    </Modal>
  )
}
