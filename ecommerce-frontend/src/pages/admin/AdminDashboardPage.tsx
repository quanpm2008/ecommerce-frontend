import {
  IconArrowBackUp,
  IconArrowRight,
  IconCalendar,
  IconCash,
  IconCoin,
  IconHourglass,
  IconPercentage,
  IconRefresh,
  IconUserCheck,
  IconWallet,
} from '@tabler/icons-react'
import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { Link } from 'react-router'
import Alert from '../../components/ui/Alert'
import Button from '../../components/ui/Button'
import { buttonClasses } from '../../components/ui/button-styles'
import { BannerPattern } from '../../components/ui/GeometricArt'
import Tag from '../../components/ui/Tag'
import { ApiError } from '../../services/api/client'
import * as financeApi from '../../services/api/finance'
import * as identityApi from '../../services/api/identity'
import * as ordersApi from '../../services/api/orders'
import * as paymentsApi from '../../services/api/payments'
import { formatVnd } from '../../utils/format'

function getCurrentMonthRange() {
  const now = new Date()
  const y = now.getFullYear()
  const m = String(now.getMonth() + 1).padStart(2, '0')
  const lastDay = new Date(y, now.getMonth() + 1, 0).getDate()
  return {
    from: `${y}-${m}-01`,
    to: `${y}-${m}-${String(lastDay).padStart(2, '0')}`,
  }
}

function retryOn503(failureCount: number, error: unknown) {
  return error instanceof ApiError && error.status === 503 && failureCount < 2
}

function retryDelay503(attempt: number) {
  return 800 * (attempt + 1)
}

/**
 * IV.1 Tổng quan (UC-E02) — Admin Dashboard.
 */
export default function AdminDashboardPage() {
  const defaultRange = getCurrentMonthRange()
  const [from, setFrom] = useState(defaultRange.from)
  const [to, setTo] = useState(defaultRange.to)

  const paymentSummary = useQuery({
    queryKey: ['admin', 'payment-summary', from, to],
    queryFn: () => paymentsApi.getAdminPaymentSummary(from, to),
    enabled: Boolean(from && to && from <= to),
    retry: retryOn503,
    retryDelay: retryDelay503,
  })

  const financeSummary = useQuery({
    queryKey: ['admin', 'finance-summary'],
    queryFn: financeApi.getAdminFinanceSummary,
    retry: retryOn503,
    retryDelay: retryDelay503,
  })

  const reconciliation = useQuery({
    queryKey: ['admin', 'reconciliation'],
    queryFn: financeApi.getAdminReconciliation,
    retry: retryOn503,
    retryDelay: retryDelay503,
  })

  // Order progress & overdue counts (single stats endpoint)
  const orderStats = useQuery({
    queryKey: ['admin', 'order-stats', from, to],
    queryFn: () => ordersApi.getAdminOrderStats(from, to),
    enabled: Boolean(from && to && from <= to),
    retry: retryOn503,
    retryDelay: retryDelay503,
  })

  // Action queues
  const refundFailed = useQuery({
    queryKey: ['admin', 'payment-issues', 'REFUND_FAILED'],
    queryFn: () => paymentsApi.listAdminPaymentIssues({ type: 'REFUND_FAILED', page: 1, size: 1 }),
    retry: retryOn503,
    retryDelay: retryDelay503,
  })
  const refundStuck = useQuery({
    queryKey: ['admin', 'payment-issues', 'REFUND_STUCK'],
    queryFn: () => paymentsApi.listAdminPaymentIssues({ type: 'REFUND_STUCK', page: 1, size: 1 }),
    retry: retryOn503,
    retryDelay: retryDelay503,
  })
  const paymentPending = useQuery({
    queryKey: ['admin', 'payment-issues', 'PAYMENT_PENDING'],
    queryFn: () => paymentsApi.listAdminPaymentIssues({ type: 'PAYMENT_PENDING', page: 1, size: 1 }),
    retry: retryOn503,
    retryDelay: retryDelay503,
  })
  const pendingSellers = useQuery({
    queryKey: ['admin', 'sellers', 'pending-count'],
    queryFn: () => identityApi.listAdminSellers({ approvalStatus: 'PENDING', page: 1, size: 1 }),
    retry: retryOn503,
    retryDelay: retryDelay503,
  })

  const allDashboardQueries = [
    paymentSummary,
    financeSummary,
    reconciliation,
    orderStats,
    refundFailed,
    refundStuck,
    paymentPending,
    pendingSellers,
  ]
  const failedQueries = allDashboardQueries.filter((q) => q.isError)

  const collectedVnd = paymentSummary.data?.collectedVnd ?? 0
  const refundedVnd = paymentSummary.data?.refundedVnd ?? 0
  const pendingRefundAndSettlementVnd =
    (paymentSummary.data?.pendingRefundVnd ?? 0) +
    (financeSummary.data?.sellerPendingVnd ?? 0) +
    (financeSummary.data?.platformPendingVnd ?? 0)
  const commissionSettledVnd = financeSummary.data?.commissionSettledVnd ?? 0
  const totalWithdrawnVnd = financeSummary.data?.totalWithdrawnVnd ?? 0
  const sellerAvailableVnd = financeSummary.data?.sellerAvailableVnd ?? 0

  const statusCounts = orderStats.data?.countByStatus
  const expiredCheckoutCount = orderStats.data?.expiredCheckoutCount ?? 0

  const progressRows = [
    {
      label: 'Đang xử lý',
      count: (statusCounts?.PAID ?? 0) + (statusCounts?.PACKING ?? 0),
      barClass: 'bg-info',
      to: '/admin/orders?tab=orders&status=PAID',
    },
    {
      label: 'Đã giao — chờ xác nhận',
      count: statusCounts?.DELIVERED ?? 0,
      barClass: 'bg-warn',
      to: '/admin/orders?tab=orders&status=DELIVERED',
    },
    {
      label: 'Đã xác nhận',
      count: statusCounts?.CONFIRMED ?? 0,
      barClass: 'bg-success',
      to: '/admin/orders?tab=orders&status=CONFIRMED',
    },
    {
      label: 'Đã hủy',
      count: statusCounts?.CANCELLED ?? 0,
      barClass: 'bg-danger',
      to: '/admin/orders?tab=orders&status=CANCELLED',
    },
  ]

  const totalOrderCount = progressRows.reduce((acc, row) => acc + row.count, 0)

  const queueItems = [
    {
      label: 'Seller quá 7 ngày chưa giao / từ chối',
      count: orderStats.isError ? null : (orderStats.data?.overdueSellerCount ?? 0),
      to: '/admin/orders?tab=orders&overdue=SELLER',
      urgentTone: 'warn' as const,
    },
    {
      label: 'Khách quá 7 ngày chưa xác nhận',
      count: orderStats.isError ? null : (orderStats.data?.overdueCustomerCount ?? 0),
      to: '/admin/orders?tab=orders&overdue=CUSTOMER',
      urgentTone: 'warn' as const,
    },
    {
      label: 'Hoàn tiền lỗi / chờ lâu',
      count:
        refundFailed.isError || refundStuck.isError
          ? null
          : (refundFailed.data?.meta?.totalItems ?? 0) + (refundStuck.data?.meta?.totalItems ?? 0),
      to: '/admin/orders?tab=issues',
      urgentTone: 'danger' as const,
    },
    {
      label: 'Ví seller lệch số dư (đã chặn rút)',
      count: reconciliation.isError ? null : (reconciliation.data?.inconsistentWallets?.length ?? 0),
      to: '/admin/orders?tab=issues',
      urgentTone: 'danger' as const,
    },
    {
      label: 'Thanh toán chưa rõ, cần đối soát',
      count: paymentPending.isError ? null : (paymentPending.data?.meta?.totalItems ?? 0),
      to: '/admin/orders?tab=issues',
      urgentTone: 'warn' as const,
    },
    {
      label: 'Ví seller bị đóng băng do bị cấm',
      count: financeSummary.isError ? null : (financeSummary.data?.frozenWalletCount ?? 0),
      to: '/admin/users?tab=sellers&status=BANNED',
      urgentTone: 'neutral' as const,
    },
  ]

  const pendingSellerCount = pendingSellers.isError ? null : (pendingSellers.data?.meta?.totalItems ?? 0)

  return (
    <div className="flex flex-col gap-6">
      {/* Header Banner */}
      <div className="relative overflow-hidden rounded-2xl border border-[var(--color-hero-border)] bg-[var(--color-hero-soft)] px-6 py-5">
        <BannerPattern variant="soft" className="absolute inset-y-0 right-0 h-full w-[380px]" />
        <div className="relative flex flex-wrap items-end justify-between gap-4">
          <div className="flex flex-col gap-1.5">
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="text-h1 text-text">Tổng quan</h1>
              <Tag tone="sim" icon={<IconRefresh aria-hidden size={13} />}>
                Giả lập — không phát sinh tiền thật
              </Tag>
            </div>
            <p className="text-body text-text-2">Theo dõi dòng tiền toàn sàn, tiến độ đơn hàng và các mục cần xử lý.</p>
          </div>

          {/* Date range filter */}
          <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[var(--color-hero-border)] bg-surface/95 px-3.5 py-2">
            <IconCalendar size={16} className="text-accent" aria-hidden />
            <label className="flex items-center gap-1.5 text-caption text-text-2">
              <span>Từ</span>
              <input
                type="date"
                value={from}
                max={to || undefined}
                onChange={(e) => setFrom(e.target.value)}
                className="rounded-lg border border-line bg-bg px-2.5 py-1 text-small text-text outline-none focus:border-accent"
              />
            </label>
            <span className="text-text-3">–</span>
            <label className="flex items-center gap-1.5 text-caption text-text-2">
              <span>Đến</span>
              <input
                type="date"
                value={to}
                min={from || undefined}
                onChange={(e) => setTo(e.target.value)}
                className="rounded-lg border border-line bg-bg px-2.5 py-1 text-small text-text outline-none focus:border-accent"
              />
            </label>
          </div>
        </div>
      </div>

      {/* 6 KPI cards (3x2 grid) */}
      {failedQueries.length > 0 && (
        <Alert tone="warn" className="flex flex-wrap items-center justify-between gap-3">
          <span>
            Một số chỉ số ({failedQueries.length}) tạm thời chưa tải được (máy chủ đang bận). Không hiển thị số 0 giả
            cho các mục lỗi.
          </span>
          <Button
            variant="secondary"
            size="s"
            icon={<IconRefresh size={14} />}
            onClick={() => failedQueries.forEach((q) => void q.refetch())}
          >
            Thử lại
          </Button>
        </Alert>
      )}

      <section aria-label="Chỉ số tài chính" className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <div className="flex flex-col gap-2.5 rounded-card border border-line bg-surface p-5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-small text-text-2">Tổng thu</p>
            <span className="flex size-8 items-center justify-center rounded-lg bg-info-soft text-info">
              <IconCoin aria-hidden size={17} />
            </span>
          </div>
          <p className="text-number text-text">
            {paymentSummary.isLoading || paymentSummary.isError ? '—' : formatVnd(collectedVnd)}
          </p>
          <p className="text-caption text-text-3">Trong khoảng {from} → {to}</p>
        </div>

        <div className="flex flex-col gap-2.5 rounded-card border border-line bg-surface p-5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-small text-text-2">Đã hoàn</p>
            <span className="flex size-8 items-center justify-center rounded-lg bg-soft text-text-2">
              <IconArrowBackUp aria-hidden size={17} />
            </span>
          </div>
          <p className="text-number text-text">
            {paymentSummary.isLoading || paymentSummary.isError ? '—' : formatVnd(refundedVnd)}
          </p>
          <p className="text-caption text-text-3">Hoàn tiền thành công trong kỳ</p>
        </div>

        <div className="flex flex-col gap-2.5 rounded-card border border-line bg-surface p-5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-small text-text-2">Đang chờ hoàn / quyết toán</p>
            <span className="flex size-8 items-center justify-center rounded-lg bg-warn-soft text-warn">
              <IconHourglass aria-hidden size={17} />
            </span>
          </div>
          <p className="text-number text-text">
            {paymentSummary.isLoading || financeSummary.isLoading || paymentSummary.isError || financeSummary.isError
              ? '—'
              : formatVnd(pendingRefundAndSettlementVnd)}
          </p>
          <p className="text-caption text-text-3">
            Chờ hoàn {paymentSummary.isError ? '—' : formatVnd(paymentSummary.data?.pendingRefundVnd ?? 0)} · Chờ quyết
            toán{' '}
            {financeSummary.isError
              ? '—'
              : formatVnd((financeSummary.data?.sellerPendingVnd ?? 0) + (financeSummary.data?.platformPendingVnd ?? 0))}
          </p>
        </div>

        <div className="flex flex-col gap-2.5 rounded-card border border-accent/20 bg-accent-soft p-5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-small font-medium text-accent-dark">Hoa hồng đã chốt</p>
            <span className="flex size-8 items-center justify-center rounded-lg bg-accent text-white">
              <IconPercentage aria-hidden size={17} />
            </span>
          </div>
          <p className="text-number text-accent">
            {financeSummary.isLoading || financeSummary.isError ? '—' : formatVnd(commissionSettledVnd)}
          </p>
          <p className="text-caption text-accent-dark/80">Doanh thu hoa hồng đã quyết toán</p>
        </div>

        <div className="flex flex-col gap-2.5 rounded-card border border-line bg-surface p-5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-small text-text-2">Seller đã rút</p>
            <span className="flex size-8 items-center justify-center rounded-lg bg-soft text-text-2">
              <IconCash aria-hidden size={17} />
            </span>
          </div>
          <p className="text-number text-text">
            {financeSummary.isLoading || financeSummary.isError ? '—' : formatVnd(totalWithdrawnVnd)}
          </p>
          <p className="text-caption text-text-3">Tổng số tiền seller đã rút ra</p>
        </div>

        <div className="flex flex-col gap-2.5 rounded-card border border-line bg-surface p-5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-small text-text-2">Số dư khả dụng của seller</p>
            <span className="flex size-8 items-center justify-center rounded-lg bg-[var(--color-hero-soft)] text-success">
              <IconWallet aria-hidden size={17} />
            </span>
          </div>
          <p className="text-number text-text">
            {financeSummary.isLoading || financeSummary.isError ? '—' : formatVnd(sellerAvailableVnd)}
          </p>
          <p className="text-caption text-text-3">
            {financeSummary.isError
              ? '—'
              : (financeSummary.data?.frozenAvailableVnd ?? 0) > 0
                ? `Gồm ${formatVnd(financeSummary.data?.frozenAvailableVnd ?? 0)} đang đóng băng`
                : 'Có thể rút bởi người bán'}
          </p>
        </div>
      </section>

      {/* Bottom 2-column grid */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* Left card: Tiến độ đơn */}
        <section className="flex flex-col justify-between rounded-card border border-line bg-surface p-6">
          <div>
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-h3 text-text">Tiến độ đơn</h2>
                <p className="text-caption text-text-3">Trong khoảng {from} → {to}</p>
              </div>
              <span className="text-small text-text-3">
                {orderStats.isLoading || orderStats.isError ? '—' : `Tổng ${totalOrderCount.toLocaleString('vi-VN')} đơn`}
              </span>
            </div>

            <div className="mt-5 flex flex-col gap-4">
              {progressRows.map((row) => {
                const pct = totalOrderCount > 0 ? Math.round((row.count / totalOrderCount) * 100) : 0
                return (
                  <Link key={row.label} to={row.to} className="group flex flex-col gap-1.5">
                    <div className="flex items-center justify-between text-small">
                      <span className="text-text-2 transition-colors group-hover:text-text">{row.label}</span>
                      <span className="font-medium text-text">
                        {orderStats.isError ? '—' : row.count.toLocaleString('vi-VN')}{' '}
                        {!orderStats.isError && <span className="font-normal text-text-3">({pct}%)</span>}
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-soft">
                      <div
                        className={`h-full rounded-full transition-all ${row.barClass}`}
                        style={{ width: `${!orderStats.isError && row.count > 0 ? Math.max(pct, 2) : 0}%` }}
                      />
                    </div>
                  </Link>
                )
              })}
            </div>

            <div className="mt-5 flex items-center justify-between rounded-xl bg-soft/60 px-3.5 py-2.5 text-small">
              <span className="text-text-2">Phiên thanh toán hết hạn trong kỳ</span>
              <span className="font-medium tabular-nums text-text">
                {orderStats.isLoading || orderStats.isError ? '—' : expiredCheckoutCount.toLocaleString('vi-VN')}
              </span>
            </div>
          </div>

          <div className="mt-6 flex items-center justify-between border-t border-line pt-4">
            <span className="text-caption text-text-3">Nhấn vào từng nhóm để lọc danh sách đơn hàng.</span>
            <Link
              to="/admin/orders?tab=orders"
              className="inline-flex items-center gap-1 text-small font-medium text-accent hover:text-accent-dark"
            >
              Xem tất cả
              <IconArrowRight size={15} />
            </Link>
          </div>
        </section>

        {/* Right column: Hàng chờ xử lý + Seller approval banner */}
        <div className="flex flex-col gap-5">
          <section className="rounded-card border border-line bg-surface p-6">
            <h2 className="text-h3 text-text">Hàng chờ xử lý</h2>
            <ul className="mt-4 divide-y divide-line">
              {queueItems.map((item) => (
                <li key={item.label} className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <Tag
                      tone={item.count !== null && item.count > 0 ? item.urgentTone : 'neutral'}
                      className="min-w-[34px] justify-center"
                    >
                      {item.count === null ? '—' : item.count}
                    </Tag>
                    <span className="truncate text-small text-text">{item.label}</span>
                  </div>
                  <Link
                    to={item.to}
                    className="inline-flex shrink-0 items-center gap-1 text-small font-medium text-accent hover:text-accent-dark"
                  >
                    Xử lý
                    <IconArrowRight size={14} />
                  </Link>
                </li>
              ))}
            </ul>
          </section>

          <section className="flex flex-wrap items-center justify-between gap-4 rounded-card border border-accent/15 bg-accent-soft p-5">
            <div className="flex items-center gap-3.5">
              <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-surface text-accent">
                <IconUserCheck size={20} />
              </span>
              <div>
                <p className="text-h3 text-accent-dark">Hồ sơ người bán chờ duyệt</p>
                <p className="text-small text-accent-dark/80">
                  Hiện có{' '}
                  <strong className="font-semibold text-accent-dark">
                    {pendingSellerCount === null ? '—' : pendingSellerCount}
                  </strong>{' '}
                  hồ sơ đang chờ xét duyệt.
                </p>
              </div>
            </div>
            <Link to="/admin/seller-approvals" className={buttonClasses({ variant: 'primary', size: 'm' })}>
              Duyệt ngay
            </Link>
          </section>
        </div>
      </div>
    </div>
  )
}
