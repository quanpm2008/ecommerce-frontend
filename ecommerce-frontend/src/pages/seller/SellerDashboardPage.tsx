import {
  IconArrowRight,
  IconBan,
  IconBox,
  IconChartBar,
  IconChevronRight,
  IconHourglass,
  IconPackage,
  IconReceipt,
  IconRefresh,
  IconWallet,
  IconX,
} from '@tabler/icons-react'
import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { Link } from 'react-router'
import { BannerPattern } from '../../components/ui/GeometricArt'
import Tag from '../../components/ui/Tag'
import * as catalogApi from '../../services/api/catalog'
import * as financeApi from '../../services/api/finance'
import * as ordersApi from '../../services/api/orders'
import { useSession } from '../../services/session'
import { formatVnd } from '../../utils/format'

function currentMonthRange() {
  const now = new Date()
  const y = now.getFullYear()
  const m = String(now.getMonth() + 1).padStart(2, '0')
  const lastDay = new Date(y, now.getMonth() + 1, 0).getDate()
  return {
    from: `${y}-${m}-01`,
    to: `${y}-${m}-${String(lastDay).padStart(2, '0')}`,
    label: `tháng ${now.getMonth() + 1}/${y}`,
  }
}

/**
 * III.1 Tổng quan (trang chủ seller) matching Figma 9:236.
 */
export default function SellerDashboardPage() {
  const current = useSession()
  const shopName = current?.profile?.fullName ?? 'Gian hàng'
  const month = currentMonthRange()
  const [dueSoonIso] = useState(() => new Date(Date.now() + 48 * 3_600_000).toISOString())

  const paidOrders = useQuery({
    queryKey: ['seller', 'kpi', 'orders-paid'],
    queryFn: () => ordersApi.listSellerOrders({ status: ['PAID'], page: 1, size: 1 }),
  })
  const packingOrders = useQuery({
    queryKey: ['seller', 'kpi', 'orders-packing'],
    queryFn: () => ordersApi.listSellerOrders({ status: ['PACKING'], page: 1, size: 1 }),
  })
  const dueSoonOrders = useQuery({
    queryKey: ['seller', 'kpi', 'orders-due-soon'],
    queryFn: () => ordersApi.listSellerOrders({ status: ['PAID', 'PACKING'], dueBefore: dueSoonIso, page: 1, size: 1 }),
  })
  const cancelledOrders = useQuery({
    queryKey: ['seller', 'kpi', 'orders-cancelled'],
    queryFn: () => ordersApi.listSellerOrders({ status: ['CANCELLED'], page: 1, size: 1 }),
  })
  const allOrdersCount = useQuery({
    queryKey: ['seller', 'kpi', 'orders-all'],
    queryFn: () => ordersApi.listSellerOrders({ page: 1, size: 1 }),
  })
  const outOfStock = useQuery({
    queryKey: ['seller', 'kpi', 'products-oos'],
    queryFn: () => catalogApi.listSellerProducts({ stock: 'OUT_OF_STOCK', page: 1, size: 1 }),
  })
  const removedProducts = useQuery({
    queryKey: ['seller', 'kpi', 'products-removed'],
    queryFn: () => catalogApi.listSellerProducts({ status: 'REMOVED', page: 1, size: 1 }),
  })
  const wallet = useQuery({
    queryKey: ['seller', 'wallet'],
    queryFn: financeApi.getSellerWallet,
    retry: false,
  })
  const settlements = useQuery({
    queryKey: ['seller', 'settlements', 'month', month.from, month.to],
    queryFn: () => financeApi.listSellerSettlements({ from: month.from, to: month.to, page: 1, size: 1 }),
    retry: false,
  })

  const todos = [
    {
      label: 'Chờ xử lý',
      count: paidOrders.data?.meta?.totalItems ?? 0,
      to: '/seller/orders?tab=paid',
      icon: IconReceipt,
      iconBg: 'bg-info-soft text-info',
    },
    {
      label: 'Đang đóng gói',
      count: packingOrders.data?.meta?.totalItems ?? 0,
      to: '/seller/orders?tab=packing',
      icon: IconPackage,
      iconBg: 'bg-info-soft text-info',
    },
    {
      label: 'Sắp hết hạn 7 ngày',
      count: dueSoonOrders.data?.meta?.totalItems ?? 0,
      to: '/seller/orders?tab=paid&urgent=1',
      icon: IconHourglass,
      iconBg: 'bg-warn-soft text-warn',
    },
    {
      label: 'Sản phẩm hết hàng',
      count: outOfStock.data?.meta?.totalItems ?? 0,
      to: '/seller/products?tab=out-of-stock',
      icon: IconBox,
      iconBg: 'bg-soft text-text-2',
    },
    {
      label: 'Sản phẩm bị gỡ',
      count: removedProducts.data?.meta?.totalItems ?? 0,
      to: '/seller/products?tab=removed',
      icon: IconBan,
      iconBg: 'bg-danger-soft text-danger',
    },
  ]

  return (
    <div className="flex flex-col gap-7">
      <div className="relative overflow-hidden rounded-2xl border border-[var(--color-hero-border)] bg-[var(--color-hero-soft)] px-6 py-5">
        <BannerPattern variant="soft" className="absolute inset-y-0 right-0 h-full w-[340px]" />
        <div className="relative flex flex-col gap-1">
          <h1 className="text-h1 text-text">Chào {shopName}</h1>
          <p className="text-body text-text-2">Đây là những việc cần bạn xử lý hôm nay.</p>
        </div>
      </div>

      {/* Việc cần làm */}
      <section className="flex flex-col gap-3">
        <h2 className="text-h3 text-text">Việc cần làm</h2>
        <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 lg:grid-cols-5">
          {todos.map((item) => {
            const Icon = item.icon
            return (
              <Link
                key={item.label}
                to={item.to}
                className="group flex flex-col gap-3 rounded-card border border-line bg-surface p-5 transition-colors hover:border-line-strong"
              >
                <div className="flex items-center justify-between">
                  <span className={`flex size-9 items-center justify-center rounded-xl ${item.iconBg}`}>
                    <Icon size={18} />
                  </span>
                  <IconChevronRight size={16} className="text-text-3 transition-transform group-hover:translate-x-0.5" />
                </div>
                <div>
                  <p className="text-number text-text">{item.count}</p>
                  <p className="mt-0.5 text-small text-text-2">{item.label}</p>
                </div>
              </Link>
            )
          })}
        </div>
      </section>

      {/* Số liệu tháng */}
      <section className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="text-h3 text-text">Số liệu {month.label}</h2>
            <Tag tone="sim" icon={<IconRefresh aria-hidden size={13} />}>
              Giả lập — không phát sinh tiền thật
            </Tag>
          </div>
          <Link
            to="/seller/wallet"
            className="inline-flex items-center gap-1 text-small font-medium text-accent hover:text-accent-dark"
          >
            Xem Ví &amp; rút tiền
            <IconArrowRight size={15} />
          </Link>
        </div>

        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
          <div className="flex flex-col gap-3 rounded-card border border-line bg-surface p-5">
            <span className="flex size-9 items-center justify-center rounded-xl bg-info-soft text-info">
              <IconReceipt aria-hidden size={18} />
            </span>
            <div>
              <p className="text-number text-text">{allOrdersCount.data?.meta?.totalItems ?? 0}</p>
              <p className="mt-0.5 text-small text-text-2">Đơn đã thanh toán</p>
            </div>
          </div>
          <div className="flex flex-col gap-3 rounded-card border border-line bg-surface p-5">
            <span className="flex size-9 items-center justify-center rounded-xl bg-accent-soft text-accent">
              <IconChartBar aria-hidden size={18} />
            </span>
            <div>
              <p className="text-number text-text">
                {formatVnd(
                  (settlements.data?.summary?.settledSellerAmountVnd ?? 0) +
                    (settlements.data?.summary?.settledCommissionVnd ?? 0),
                )}
              </p>
              <p className="mt-0.5 text-small text-text-2">Giá trị đơn đã xác nhận</p>
            </div>
          </div>
          <div className="flex flex-col gap-3 rounded-card border border-line bg-surface p-5">
            <span className="flex size-9 items-center justify-center rounded-xl bg-danger-soft text-danger">
              <IconX aria-hidden size={18} />
            </span>
            <div>
              <p className="text-number text-text">{cancelledOrders.data?.meta?.totalItems ?? 0}</p>
              <p className="mt-0.5 text-small text-text-2">Đơn bị hủy</p>
            </div>
          </div>
          <Link
            to="/seller/wallet"
            className="flex flex-col gap-3 rounded-card border border-[var(--color-hero-border)] bg-[var(--color-hero-soft)] p-5 transition-colors hover:border-accent/40"
          >
            <span className="flex size-9 items-center justify-center rounded-xl bg-[var(--color-hero)] text-[#18181b]">
              <IconWallet aria-hidden size={18} />
            </span>
            <div>
              <p className="text-number text-success">{formatVnd(wallet.data?.availableBalanceVnd ?? 0)}</p>
              <p className="mt-0.5 text-small font-medium text-success">Số dư khả dụng (rút được)</p>
            </div>
          </Link>
        </div>
      </section>
    </div>
  )
}
