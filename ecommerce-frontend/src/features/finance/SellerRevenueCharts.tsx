import { IconArrowRight, IconChartBar } from '@tabler/icons-react'
import { useState } from 'react'
import { Link } from 'react-router'
import EmptyState from '../../components/ui/EmptyState'
import { ListError } from '../../features/catalog/components/ProductGrid'
import type { SellerSettlementSummary, SettlementStatus, SettlementView, WalletView } from '../../types'
import { formatDate, formatVnd } from '../../utils/format'

function formatCompactVnd(value: number): string {
  const abs = Math.abs(value)
  if (abs >= 1_000_000_000) return `${(value / 1_000_000_000).toFixed(1).replace(/\.0$/, '').replace('.', ',')}tỷ`
  if (abs >= 1_000_000) return `${(value / 1_000_000).toFixed(1).replace(/\.0$/, '').replace('.', ',')}tr`
  if (abs >= 1_000) return `${Math.round(value / 1_000)}k`
  return `${value}đ`
}

function toDayKey(iso: string): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso.slice(0, 10)
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

function formatDayShort(dayKey: string): string {
  const parts = dayKey.split('-')
  return parts.length === 3 ? `${parts[2]}/${parts[1]}` : dayKey
}

type DayBucket = {
  dayKey: string
  label: string
  settledNet: number
  pendingNet: number
  commission: number
  refunded: number
  totalVolume: number
  orderCount: number
}

const CHART_SERIES = [
  { key: 'settledNet' as const, label: 'Đã quyết toán', color: 'var(--color-success)' },
  { key: 'pendingNet' as const, label: 'Chờ quyết toán', color: 'var(--color-warn)' },
  { key: 'commission' as const, label: 'Hoa hồng sàn', color: 'var(--color-accent)' },
  { key: 'refunded' as const, label: 'Hoàn khách', color: 'var(--color-danger)' },
]

const STATUS_ROWS: Array<{ status: SettlementStatus; label: string; color: string }> = [
  { status: 'SETTLED', label: 'Đã vào khả dụng', color: 'var(--color-success)' },
  { status: 'PENDING', label: 'Chờ quyết toán', color: 'var(--color-warn)' },
  { status: 'PENDING_REFUND', label: 'Đang hoàn khách', color: 'var(--color-info)' },
  { status: 'REFUNDED', label: 'Đã hoàn khách', color: 'var(--color-text-3)' },
]

export default function SellerRevenueCharts({
  settlements,
  summary,
  wallet,
  from,
  to,
  loading = false,
  error = false,
  onRetry,
}: {
  settlements: SettlementView[]
  summary?: SellerSettlementSummary
  wallet?: WalletView
  from: string
  to: string
  loading?: boolean
  error?: boolean
  onRetry?: () => void
}) {
  const [hoveredDayKey, setHoveredDayKey] = useState<string | null>(null)
  const [hoveredSliceKey, setHoveredSliceKey] = useState<string | null>(null)

  if (error) {
    return <ListError message="Không tải được dữ liệu biểu đồ." onRetry={onRetry} />
  }

  if (loading) {
    return (
      <div className="flex flex-col gap-4" aria-busy>
        <div className="h-[340px] animate-pulse rounded-card border border-line bg-surface" />
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className="h-[300px] animate-pulse rounded-card border border-line bg-surface" />
          <div className="h-[300px] animate-pulse rounded-card border border-line bg-surface" />
        </div>
      </div>
    )
  }

  const settledAmount = summary?.settledSellerAmountVnd ?? 0
  const pendingAmount = summary?.pendingSellerAmountVnd ?? 0
  const commissionAmount = summary?.settledCommissionVnd ?? 0
  const refundedAmount = summary?.refundedGrossVnd ?? 0
  const totalSummaryVolume = settledAmount + pendingAmount + commissionAmount + refundedAmount

  if (settlements.length === 0 && totalSummaryVolume === 0) {
    return (
      <div className="rounded-card border border-line bg-surface">
        <EmptyState
          icon={<IconChartBar size={26} />}
          title="Chưa có số liệu trong khoảng thời gian này"
          description="Thử chọn khoảng ngày khác để xem biểu đồ doanh thu và dòng tiền."
        />
      </div>
    )
  }

  // Group settlements by day ascending
  const bucketMap = new Map<string, DayBucket>()
  for (const row of settlements) {
    const key = toDayKey(row.createdAt)
    const bucket = bucketMap.get(key) ?? {
      dayKey: key,
      label: formatDayShort(key),
      settledNet: 0,
      pendingNet: 0,
      commission: 0,
      refunded: 0,
      totalVolume: 0,
      orderCount: 0,
    }
    bucket.orderCount += 1
    if (row.status === 'SETTLED') {
      bucket.settledNet += row.sellerAmountVnd
      bucket.commission += row.commissionAmountVnd
    } else if (row.status === 'PENDING') {
      bucket.pendingNet += row.sellerAmountVnd
      bucket.commission += row.commissionAmountVnd
    } else {
      bucket.refunded += row.grossAmountVnd
    }
    bucket.totalVolume = bucket.settledNet + bucket.pendingNet + bucket.commission + bucket.refunded
    bucketMap.set(key, bucket)
  }
  const days = Array.from(bucketMap.values()).sort((a, b) => a.dayKey.localeCompare(b.dayKey))
  const maxDayVolume = Math.max(1, ...days.map((d) => d.totalVolume))
  const activeDay = days.find((d) => d.dayKey === hoveredDayKey) ?? days[days.length - 1] ?? null

  // SVG bar chart geometry
  const chartWidth = 760
  const chartHeight = 230
  const padLeft = 58
  const padRight = 16
  const padTop = 14
  const padBottom = 30
  const plotWidth = chartWidth - padLeft - padRight
  const plotHeight = chartHeight - padTop - padBottom
  const slotWidth = days.length > 0 ? plotWidth / days.length : plotWidth
  const barWidth = Math.min(44, Math.max(14, slotWidth * 0.56))
  const labelStride = Math.max(1, Math.ceil(days.length / 10))
  const yTicks = [0, 0.333, 0.667, 1].map((ratio) => Math.round(maxDayVolume * ratio))

  // Donut chart geometry
  const donutSegments = [
    { key: 'settled', label: 'Thực nhận đã quyết toán', value: settledAmount, color: 'var(--color-success)' },
    { key: 'pending', label: 'Chờ quyết toán', value: pendingAmount, color: 'var(--color-warn)' },
    { key: 'commission', label: 'Hoa hồng sàn', value: commissionAmount, color: 'var(--color-accent)' },
    { key: 'refunded', label: 'Đã hoàn khách', value: refundedAmount, color: 'var(--color-danger)' },
  ]
  const donutTotal = Math.max(
    1,
    donutSegments.reduce((acc, s) => acc + s.value, 0),
  )
  const radius = 56
  const circumference = 2 * Math.PI * radius
  const activeSlice = donutSegments.find((s) => s.key === hoveredSliceKey) ?? null

  // Precompute donut offsets without mutating inside JSX
  const arcGeometry = donutSegments.reduce<{
    offset: number
    items: Array<(typeof donutSegments)[number] & { length: number; dashOffset: number }>
  }>(
    (acc, seg) => {
      const length = seg.value > 0 ? (seg.value / donutTotal) * circumference : 0
      const item = { ...seg, length, dashOffset: -acc.offset }
      return { offset: acc.offset + length, items: [...acc.items, item] }
    },
    { offset: 0, items: [] },
  ).items

  // Order status breakdown
  const statusMap = new Map<SettlementStatus, { count: number; gross: number }>()
  for (const row of settlements) {
    const cur = statusMap.get(row.status) ?? { count: 0, gross: 0 }
    cur.count += 1
    cur.gross += row.grossAmountVnd
    statusMap.set(row.status, cur)
  }
  const totalOrdersInPeriod = Math.max(1, settlements.length)

  // Wallet composition
  const walletAvailable = wallet?.availableBalanceVnd ?? 0
  const walletPending = wallet?.pendingBalanceVnd ?? 0
  const walletWithdrawn = wallet?.totalWithdrawnVnd ?? 0
  const walletTotal = walletAvailable + walletPending + walletWithdrawn

  return (
    <div className="flex flex-col gap-4">
      {/* 1. Stacked Daily Cashflow Bar Chart */}
      <section className="rounded-card border border-line bg-surface p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-h3 text-text">Dòng tiền theo ngày trong kỳ</h2>
            <p className="mt-0.5 text-caption text-text-3">
              Từ {formatDate(from)} đến {formatDate(to)} · {settlements.length} đơn hàng
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-caption text-text-2">
            {CHART_SERIES.map((item) => (
              <span key={item.key} className="inline-flex items-center gap-1.5">
                <span className="size-2.5 rounded-sm" style={{ backgroundColor: item.color }} aria-hidden />
                {item.label}
              </span>
            ))}
          </div>
        </div>

        {activeDay && (
          <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-1.5 rounded-xl border border-line bg-soft/60 px-3.5 py-2.5 text-caption">
            <span className="font-semibold text-text">
              Ngày {formatDayShort(activeDay.dayKey)} ({activeDay.orderCount} đơn)
            </span>
            <span className="tabular-nums text-success">Quyết toán: {formatVnd(activeDay.settledNet)}</span>
            <span className="tabular-nums text-warn">Chờ quyết toán: {formatVnd(activeDay.pendingNet)}</span>
            <span className="tabular-nums text-accent">Hoa hồng: {formatVnd(activeDay.commission)}</span>
            {activeDay.refunded > 0 && (
              <span className="tabular-nums text-danger">Hoàn khách: {formatVnd(activeDay.refunded)}</span>
            )}
          </div>
        )}

        {days.length > 0 ? (
          <div className="mt-3 overflow-x-auto">
            <svg
              viewBox={`0 0 ${chartWidth} ${chartHeight}`}
              role="img"
              aria-label="Biểu đồ cột dòng tiền theo ngày"
              className="h-auto w-full min-w-[540px]"
            >
              {yTicks.map((tick, idx) => {
                const ratio = idx / (yTicks.length - 1)
                const y = padTop + plotHeight * (1 - ratio)
                return (
                  <g key={idx}>
                    <line
                      x1={padLeft}
                      x2={chartWidth - padRight}
                      y1={y}
                      y2={y}
                      stroke="var(--color-line)"
                      strokeDasharray={idx === 0 ? undefined : '4 4'}
                    />
                    <text
                      x={padLeft - 8}
                      y={y + 4}
                      textAnchor="end"
                      fill="var(--color-text-3)"
                      fontSize="11"
                    >
                      {formatCompactVnd(tick)}
                    </text>
                  </g>
                )
              })}

              {days.map((day, index) => {
                const centerX = padLeft + slotWidth * (index + 0.5)
                const x = centerX - barWidth / 2
                const isActive = activeDay?.dayKey === day.dayKey
                let currentY = padTop + plotHeight

                const stackParts = CHART_SERIES.map((series) => {
                  const val = day[series.key]
                  const height = val > 0 ? Math.max(2, (val / maxDayVolume) * plotHeight) : 0
                  currentY -= height
                  return { key: series.key, color: series.color, height, y: currentY }
                }).filter((part) => part.height > 0)

                return (
                  <g
                    key={day.dayKey}
                    className="cursor-pointer"
                    onMouseEnter={() => setHoveredDayKey(day.dayKey)}
                    onFocus={() => setHoveredDayKey(day.dayKey)}
                    tabIndex={0}
                  >
                    <rect
                      x={centerX - slotWidth / 2}
                      y={padTop}
                      width={slotWidth}
                      height={plotHeight}
                      fill={isActive ? 'var(--color-soft)' : 'transparent'}
                      opacity={isActive ? 0.55 : 0}
                      rx={6}
                    />
                    {stackParts.map((part) => (
                      <rect
                        key={part.key}
                        x={x}
                        y={part.y}
                        width={barWidth}
                        height={part.height}
                        fill={part.color}
                        rx={2}
                        opacity={isActive ? 1 : 0.88}
                      />
                    ))}
                    {(index % labelStride === 0 || index === days.length - 1) && (
                      <text
                        x={centerX}
                        y={chartHeight - 8}
                        textAnchor="middle"
                        fill={isActive ? 'var(--color-text)' : 'var(--color-text-3)'}
                        fontWeight={isActive ? 600 : 400}
                        fontSize="11"
                      >
                        {day.label}
                      </text>
                    )}
                  </g>
                )
              })}
            </svg>
          </div>
        ) : (
          <p className="mt-4 rounded-xl bg-soft/60 px-4 py-6 text-center text-small text-text-3">
            Không có đơn hàng phát sinh theo ngày trong kỳ đã chọn.
          </p>
        )}
      </section>

      {/* Bottom 2 cards: Cashflow Donut + Order Status & Wallet */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* 2. Cashflow Donut */}
        <section className="flex flex-col justify-between gap-5 rounded-card border border-line bg-surface p-5 sm:p-6">
          <div>
            <h2 className="text-h3 text-text">Cơ cấu dòng tiền trong kỳ</h2>
            <p className="mt-0.5 text-caption text-text-3">Tỷ trọng thực nhận, chờ quyết toán, hoa hồng và hoàn tiền</p>
          </div>

          <div className="flex flex-col items-center gap-6 sm:flex-row">
            <div className="relative flex size-40 shrink-0 items-center justify-center">
              <svg viewBox="0 0 148 148" className="size-full -rotate-90" role="img" aria-label="Biểu đồ tròn cơ cấu dòng tiền">
                <circle cx="74" cy="74" r={radius} fill="none" stroke="var(--color-soft)" strokeWidth="20" />
                {arcGeometry.map((seg) =>
                  seg.length > 0 ? (
                    <circle
                      key={seg.key}
                      cx="74"
                      cy="74"
                      r={radius}
                      fill="none"
                      stroke={seg.color}
                      strokeWidth={hoveredSliceKey === seg.key ? 24 : 20}
                      strokeDasharray={`${seg.length} ${circumference}`}
                      strokeDashoffset={seg.dashOffset}
                      className="cursor-pointer transition-all duration-200"
                      opacity={hoveredSliceKey && hoveredSliceKey !== seg.key ? 0.5 : 1}
                      onMouseEnter={() => setHoveredSliceKey(seg.key)}
                      onMouseLeave={() => setHoveredSliceKey(null)}
                    />
                  ) : null,
                )}
              </svg>
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-4 text-center">
                <span className="text-[11px] text-text-3">{activeSlice ? activeSlice.label : 'Tổng phát sinh'}</span>
                <span className="mt-0.5 text-small font-bold tabular-nums text-text">
                  {formatCompactVnd(activeSlice ? activeSlice.value : totalSummaryVolume)}
                </span>
                {activeSlice && (
                  <span className="text-[11px] font-medium tabular-nums text-accent">
                    {Math.round((activeSlice.value / donutTotal) * 100)}%
                  </span>
                )}
              </div>
            </div>

            <ul className="flex w-full min-w-0 flex-1 flex-col gap-2">
              {donutSegments.map((seg) => {
                const pct = totalSummaryVolume > 0 ? Math.round((seg.value / totalSummaryVolume) * 100) : 0
                const isActive = hoveredSliceKey === seg.key
                return (
                  <li
                    key={seg.key}
                    onMouseEnter={() => setHoveredSliceKey(seg.key)}
                    onMouseLeave={() => setHoveredSliceKey(null)}
                    className={`flex cursor-pointer items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-caption transition-colors ${
                      isActive ? 'bg-soft' : 'hover:bg-soft/60'
                    }`}
                  >
                    <span className="flex min-w-0 items-center gap-2 text-text-2">
                      <span className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: seg.color }} aria-hidden />
                      <span className="truncate">{seg.label}</span>
                    </span>
                    <span className="shrink-0 tabular-nums text-text">
                      <strong className="font-semibold">{formatVnd(seg.value)}</strong>{' '}
                      <span className="text-text-3">({pct}%)</span>
                    </span>
                  </li>
                )
              })}
            </ul>
          </div>
        </section>

        {/* 3. Order Status + Wallet Balance Breakdown */}
        <section className="flex flex-col justify-between gap-5 rounded-card border border-line bg-surface p-5 sm:p-6">
          <div className="flex flex-col gap-3">
            <div>
              <h2 className="text-h3 text-text">Trạng thái tiền theo đơn</h2>
              <p className="mt-0.5 text-caption text-text-3">Phân bổ {settlements.length} đơn hàng trong kỳ</p>
            </div>

            <div className="flex flex-col gap-2.5">
              {STATUS_ROWS.map((row) => {
                const stat = statusMap.get(row.status) ?? { count: 0, gross: 0 }
                const pct = settlements.length > 0 ? Math.round((stat.count / totalOrdersInPeriod) * 100) : 0
                return (
                  <div key={row.status} className="flex flex-col gap-1">
                    <div className="flex items-center justify-between gap-2 text-caption">
                      <span className="text-text-2">{row.label}</span>
                      <span className="tabular-nums text-text">
                        <strong>{stat.count}</strong> đơn ({pct}%) · {formatVnd(stat.gross)}
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-soft">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{ width: `${pct}%`, backgroundColor: row.color }}
                      />
                    </div>
                  </div>
                )
              })}
            </div>
          </div>

          <div className="border-t border-line pt-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-small font-semibold text-text">Cơ cấu ví hiện tại</h3>
              <Link
                to="/seller/wallet"
                className="inline-flex items-center gap-1 text-caption font-medium text-accent hover:text-accent-dark"
              >
                Mở Ví &amp; rút tiền
                <IconArrowRight aria-hidden size={13} />
              </Link>
            </div>
            <div className="mt-2.5 flex h-3 w-full overflow-hidden rounded-full bg-soft">
              {walletTotal > 0 && (
                <>
                  <div
                    title={`Khả dụng: ${formatVnd(walletAvailable)}`}
                    style={{
                      width: `${(walletAvailable / walletTotal) * 100}%`,
                      backgroundColor: 'var(--color-success)',
                    }}
                  />
                  <div
                    title={`Chờ quyết toán: ${formatVnd(walletPending)}`}
                    style={{
                      width: `${(walletPending / walletTotal) * 100}%`,
                      backgroundColor: 'var(--color-warn)',
                    }}
                  />
                  <div
                    title={`Đã rút: ${formatVnd(walletWithdrawn)}`}
                    style={{
                      width: `${(walletWithdrawn / walletTotal) * 100}%`,
                      backgroundColor: 'var(--color-text-3)',
                    }}
                  />
                </>
              )}
            </div>
            <div className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1 text-caption text-text-2">
              <span className="inline-flex items-center gap-1.5 tabular-nums">
                <span className="size-2 rounded-full" style={{ backgroundColor: 'var(--color-success)' }} aria-hidden />
                Khả dụng: <strong className="text-text">{formatVnd(walletAvailable)}</strong>
              </span>
              <span className="inline-flex items-center gap-1.5 tabular-nums">
                <span className="size-2 rounded-full" style={{ backgroundColor: 'var(--color-warn)' }} aria-hidden />
                Chờ quyết toán: <strong className="text-text">{formatVnd(walletPending)}</strong>
              </span>
              <span className="inline-flex items-center gap-1.5 tabular-nums">
                <span className="size-2 rounded-full" style={{ backgroundColor: 'var(--color-text-3)' }} aria-hidden />
                Đã rút: <strong className="text-text">{formatVnd(walletWithdrawn)}</strong>
              </span>
            </div>
          </div>
        </section>
      </div>
    </div>
  )
}
