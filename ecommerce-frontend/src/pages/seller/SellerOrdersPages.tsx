import {
  IconAlertTriangle,
  IconArrowLeft,
  IconHourglass,
  IconInfoCircle,
  IconMapPin,
  IconPackage,
  IconPhone,
  IconReceipt,
  IconSearch,
  IconTruck,
} from '@tabler/icons-react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router'
import Alert from '../../components/ui/Alert'
import Avatar from '../../components/ui/Avatar'
import Button from '../../components/ui/Button'
import EmptyState from '../../components/ui/EmptyState'
import Modal from '../../components/ui/Modal'
import Pagination from '../../components/ui/Pagination'
import Radio from '../../components/ui/Radio'
import Tag from '../../components/ui/Tag'
import TextareaField from '../../components/ui/TextareaField'
import TextField from '../../components/ui/TextField'
import { formatAddress } from '../../features/account/format'
import { ListError } from '../../features/catalog/components/ProductGrid'
import ProductImage from '../../features/catalog/components/ProductImage'
import {
  cancelReasonLabel,
  cancelledByLabel,
  formatRemainingTime,
  SELLER_REJECT_REASONS,
  sellerOrderBadge,
} from '../../features/orders'
import { ApiError } from '../../services/api/client'
import * as ordersApi from '../../services/api/orders'
import { SELLER_ORDER_TABS, shortOrderCode, type SellerOrderSummary, type SellerRejectReason } from '../../types'
import { cn } from '../../utils/cn'
import { formatDate, formatDateTime, formatPhone, formatVnd, initials } from '../../utils/format'

type SellerOrderTabKey = (typeof SELLER_ORDER_TABS)[number]['key']

/** III.2 Quản lý đơn hàng · UC-D02 (Figma 9:530) */
export function SellerOrdersPage() {
  const queryClient = useQueryClient()
  const [params, setParams] = useSearchParams()
  const tabRaw = (params.get('tab') ?? 'all') as SellerOrderTabKey
  const activeTab: SellerOrderTabKey = SELLER_ORDER_TABS.some((t) => t.key === tabRaw) ? tabRaw : 'all'
  const page = Math.max(1, Number(params.get('page') ?? '1') || 1)
  const qParam = params.get('q') ?? ''
  const [searchInput, setSearchInput] = useState(qParam)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [deliverTarget, setDeliverTarget] = useState<SellerOrderSummary | null>(null)
  const [bannerError, setBannerError] = useState<string>()

  const statuses = SELLER_ORDER_TABS.find((t) => t.key === activeTab)?.statuses ?? []

  const orders = useQuery({
    queryKey: ['seller', 'orders', { activeTab, q: qParam, page }],
    queryFn: () =>
      ordersApi.listSellerOrders({
        status: statuses,
        q: qParam.trim() || undefined,
        sort: 'paidAt,desc',
        page,
        size: 15,
      }),
  })

  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: ['seller', 'orders'] })
    void queryClient.invalidateQueries({ queryKey: ['seller', 'kpi'] })
  }

  const handleStartPacking = async (orderId: string) => {
    setBannerError(undefined)
    setBusyId(orderId)
    try {
      await ordersApi.startSellerOrderPacking(orderId)
      refresh()
    } catch (error) {
      setBannerError(error instanceof ApiError ? error.message : 'Không cập nhật được trạng thái đơn.')
    } finally {
      setBusyId(null)
    }
  }

  const handleMarkDelivered = async (orderId: string) => {
    setBannerError(undefined)
    try {
      await ordersApi.markSellerOrderDelivered(orderId)
      refresh()
    } catch (error) {
      return error instanceof ApiError ? error.message : 'Không xác nhận giao hàng được.'
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <h1 className="text-h1 text-text">Quản lý đơn hàng</h1>

      <div className="flex items-center gap-6 overflow-x-auto border-b border-line" role="tablist">
        {SELLER_ORDER_TABS.map((tab) => {
          const active = tab.key === activeTab
          return (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => {
                const next = new URLSearchParams()
                if (tab.key !== 'all') next.set('tab', tab.key)
                if (qParam) next.set('q', qParam)
                setParams(next)
              }}
              className={cn(
                'shrink-0 border-b-2 pb-3 text-body transition-colors',
                active ? 'border-text font-medium text-text' : 'border-transparent text-text-2 hover:text-text',
              )}
            >
              {tab.label}
            </button>
          )
        })}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault()
          const next = new URLSearchParams(params)
          if (searchInput.trim()) next.set('q', searchInput.trim())
          else next.delete('q')
          next.delete('page')
          setParams(next)
        }}
        className="flex max-w-sm items-center gap-2"
      >
        <div className="relative flex-1">
          <IconSearch size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-text-3" />
          <input
            type="search"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Tìm theo mã đơn (UUID)..."
            className="h-11 w-full rounded-field border border-line-strong bg-surface pl-9 pr-3.5 text-body text-text placeholder:text-placeholder focus:border-accent focus:outline-none"
          />
        </div>
        <Button type="submit" variant="secondary" size="m">
          Tìm
        </Button>
      </form>

      {bannerError && <Alert>{bannerError}</Alert>}

      {orders.isError ? (
        <ListError message="Không tải được danh sách đơn hàng." onRetry={() => void orders.refetch()} />
      ) : orders.isPending ? (
        <div className="h-64 animate-pulse rounded-card bg-soft" aria-busy />
      ) : (orders.data?.data.length ?? 0) === 0 ? (
        <div className="rounded-card border border-line bg-surface">
          <EmptyState
            icon={<IconReceipt size={26} />}
            title="Chưa có đơn hàng nào"
            description="Đơn hàng mới từ khách hàng sẽ xuất hiện tại đây."
          />
        </div>
      ) : (
        <div className="overflow-x-auto rounded-card border border-line bg-surface">
          <table className="w-full min-w-[760px] text-left">
            <thead>
              <tr className="border-b border-line bg-soft text-caption font-medium text-text-2">
                <th className="px-5 py-3">Mã đơn</th>
                <th className="px-4 py-3">Sản phẩm</th>
                <th className="px-4 py-3">Tổng đơn</th>
                <th className="px-4 py-3">Trạng thái</th>
                <th className="px-4 py-3">Hạn phản hồi</th>
                <th className="px-5 py-3 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {orders.data!.data.map((order) => {
                const badge = sellerOrderBadge(order.status)
                const dueSeller = formatRemainingTime(order.sellerActionDueAt)
                const first = order.items[0]
                const extraCount = order.items.length - 1
                const canPack = order.allowedActions.includes('START_PACKING')
                const canDeliver = order.allowedActions.includes('MARK_DELIVERED')

                return (
                  <tr key={order.orderId} className="hover:bg-soft/60">
                    <td className="px-5 py-4">
                      <Link
                        to={`/seller/orders/${order.orderId}`}
                        className="text-body font-medium text-text hover:text-accent"
                      >
                        {shortOrderCode(order.orderId)}
                      </Link>
                    </td>
                    <td className="px-4 py-4">
                      <div className="flex items-center gap-3">
                        <span className="flex size-10 shrink-0 items-center justify-center rounded-[10px] bg-soft text-text-3">
                          <IconPackage size={18} />
                        </span>
                        <span className="max-w-[220px] truncate text-body text-text">
                          {first ? `${first.productName} x${first.quantity}` : 'Đơn hàng'}
                          {extraCount > 0 ? ` (+${extraCount})` : ''}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-4 text-price text-text">{formatVnd(order.totalAmountVnd)}</td>
                    <td className="px-4 py-4">
                      <Tag tone={badge.tone}>{badge.label}</Tag>
                    </td>
                    <td className="px-4 py-4 text-small text-text-2">
                      {order.status === 'PAID' || order.status === 'PACKING' ? (
                        dueSeller ? (
                          <span className={cn('inline-flex items-center gap-1', dueSeller.urgent && 'font-medium text-warn')}>
                            {dueSeller.urgent && <IconHourglass size={14} />}
                            {dueSeller.text}
                          </span>
                        ) : (
                          '—'
                        )
                      ) : order.status === 'DELIVERED' && order.customerConfirmDueAt ? (
                        `Khách xác nhận trước ${formatDate(order.customerConfirmDueAt)}`
                      ) : (
                        '—'
                      )}
                    </td>
                    <td className="px-5 py-4 text-right">
                      <div className="flex items-center justify-end gap-2">
                        {canPack ? (
                          <Button
                            variant="secondary"
                            size="s"
                            loading={busyId === order.orderId}
                            onClick={() => void handleStartPacking(order.orderId)}
                          >
                            Bắt đầu đóng gói
                          </Button>
                        ) : canDeliver ? (
                          <Button size="s" onClick={() => setDeliverTarget(order)}>
                            Xác nhận đã giao
                          </Button>
                        ) : null}
                        <Link
                          to={`/seller/orders/${order.orderId}`}
                          className="px-2 py-1 text-small font-medium text-text-2 hover:text-accent"
                        >
                          Xem
                        </Link>
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}

      {orders.data?.meta && orders.data.meta.totalPages > 1 && (
        <Pagination
          page={page}
          totalPages={orders.data.meta.totalPages}
          onPageChange={(nextPage) => {
            const next = new URLSearchParams(params)
            if (nextPage <= 1) next.delete('page')
            else next.set('page', String(nextPage))
            setParams(next)
          }}
        />
      )}

      <MarkDeliveredModal
        open={deliverTarget !== null}
        orderCode={deliverTarget ? shortOrderCode(deliverTarget.orderId) : ''}
        onClose={() => setDeliverTarget(null)}
        onConfirm={async () => {
          if (!deliverTarget) return
          return handleMarkDelivered(deliverTarget.orderId)
        }}
      />
    </div>
  )
}

/** III.3 Chi tiết đơn hàng (đơn của shop) · UC-D02 (Figma 9:756) */
export function SellerOrderDetailPage() {
  const { orderId = '' } = useParams()
  const queryClient = useQueryClient()
  const [rejectOpen, setRejectOpen] = useState(false)
  const [deliverOpen, setDeliverOpen] = useState(false)
  const [packingBusy, setPackingBusy] = useState(false)
  const [actionError, setActionError] = useState<string>()
  const [actionSuccess, setActionSuccess] = useState<string>()

  const detail = useQuery({
    queryKey: ['seller', 'orders', 'detail', orderId],
    queryFn: () => ordersApi.getSellerOrderDetail(orderId),
    enabled: Boolean(orderId),
  })

  const refresh = async () => {
    await queryClient.invalidateQueries({ queryKey: ['seller', 'orders'] })
    await queryClient.invalidateQueries({ queryKey: ['seller', 'kpi'] })
  }

  if (detail.isError) {
    return <ListError message="Không tải được chi tiết đơn hàng." onRetry={() => void detail.refetch()} />
  }
  if (detail.isPending || !detail.data) {
    return <div className="h-80 animate-pulse rounded-card bg-soft" aria-busy />
  }

  const order = detail.data
  const orderCode = shortOrderCode(order.orderId)
  const badge = sellerOrderBadge(order.status)
  const remaining = formatRemainingTime(order.sellerActionDueAt)
  const canPack = order.allowedActions.includes('START_PACKING')
  const canDeliver = order.allowedActions.includes('MARK_DELIVERED')
  const canReject = order.allowedActions.includes('REJECT')

  return (
    <div className="flex flex-col gap-5">
      <Link
        to="/seller/orders"
        className="inline-flex w-fit items-center gap-1.5 text-small text-text-2 hover:text-text"
      >
        <IconArrowLeft size={16} />
        Quản lý đơn hàng
      </Link>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-h1 text-text">Đơn {orderCode}</h1>
          <Tag tone={badge.tone}>{badge.label}</Tag>
        </div>
        {(order.status === 'PAID' || order.status === 'PACKING') && remaining && (
          <Tag tone="warn" icon={<IconHourglass size={13} />}>
            Hạn phản hồi: {remaining.text}
          </Tag>
        )}
      </div>

      {actionError && <Alert>{actionError}</Alert>}
      {actionSuccess && <Alert tone="success">{actionSuccess}</Alert>}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        {/* Left 2 cols: Sản phẩm + Mốc thời gian */}
        <div className="flex flex-col gap-5 lg:col-span-2">
          <section className="flex flex-col gap-4 rounded-card border border-line bg-surface p-6">
            <h2 className="text-h3 text-text">Sản phẩm</h2>
            <div className="overflow-x-auto rounded-xl border border-line">
              <table className="w-full text-left">
                <thead>
                  <tr className="bg-soft text-caption font-medium text-text-2">
                    <th className="px-4 py-2.5">Sản phẩm</th>
                    <th className="px-3 py-2.5">Đơn giá</th>
                    <th className="px-3 py-2.5">SL</th>
                    <th className="px-4 py-2.5 text-right">Thành tiền</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {order.items.map((item) => (
                    <tr key={item.orderItemId}>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <ProductImage src={item.coverImageUrl} className="size-11 shrink-0 rounded-[8px]" iconSize={16} />
                          <span className="text-body text-text">{item.productName}</span>
                        </div>
                      </td>
                      <td className="px-3 py-3 text-body text-text-2">{formatVnd(item.unitPriceVnd)}</td>
                      <td className="px-3 py-3 text-body text-text-2">{item.quantity}</td>
                      <td className="px-4 py-3 text-right text-price text-text">{formatVnd(item.lineTotalVnd)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="flex flex-col items-end gap-1 text-small text-text-2">
              <p>
                Tổng đơn: <strong className="text-h3 text-text">{formatVnd(order.totalAmountVnd)}</strong>
              </p>
              <p>
                Hoa hồng ({(order.commissionBps / 100).toFixed(2).replace(/\.00$/, '')}%):{' '}
                <span>{formatVnd(order.commissionAmountVnd)}</span> · Thực nhận dự kiến:{' '}
                <strong className="font-medium text-accent">{formatVnd(order.sellerAmountVnd)}</strong>
              </p>
            </div>
          </section>

          <section className="flex flex-col gap-4 rounded-card border border-line bg-surface p-6">
            <h2 className="text-h3 text-text">Mốc thời gian</h2>
            <ol className="flex flex-col gap-4">
              {order.timeline.map((entry, idx) => (
                <li key={`${entry.status}-${entry.at}-${idx}`} className="flex items-start gap-3">
                  <span className="mt-1.5 size-2.5 shrink-0 rounded-full bg-accent" />
                  <div>
                    <p className="text-body font-medium text-text">{sellerOrderBadge(entry.status).label}</p>
                    <p className="text-caption text-text-3">{formatDateTime(entry.at)}</p>
                  </div>
                </li>
              ))}
              {(order.status === 'PAID' || order.status === 'PACKING') && order.sellerActionDueAt && (
                <li className="flex items-start gap-3">
                  <span className="mt-1.5 size-2.5 shrink-0 rounded-full border-2 border-line-strong bg-surface" />
                  <div>
                    <p className="text-body text-text-2">Hạn giao hoặc từ chối</p>
                    <p className="text-caption text-text-3">{formatDateTime(order.sellerActionDueAt)}</p>
                  </div>
                </li>
              )}
            </ol>
          </section>

          {order.cancellation && (
            <Alert tone="warn">
              <strong>{cancelledByLabel(order.cancellation.cancelledByType)}</strong> –{' '}
              {cancelReasonLabel(order.cancellation.reasonCode)}
              {order.cancellation.reasonNote ? `: ${order.cancellation.reasonNote}` : ''} (
              {formatDateTime(order.cancellation.cancelledAt)}).
            </Alert>
          )}
        </div>

        {/* Right col: Người nhận */}
        <aside className="h-fit rounded-card border border-line bg-surface p-6">
          <h2 className="mb-4 text-h3 text-text">Người nhận</h2>
          <div className="flex items-center gap-3 pb-4">
            <Avatar initials={initials(order.shippingAddress.recipientName)} size="s" tone="gray" />
            <span className="text-body font-medium text-text">{order.shippingAddress.recipientName}</span>
          </div>
          <div className="flex flex-col gap-2.5 text-small text-text-2">
            <p className="flex items-center gap-2">
              <IconPhone size={16} className="shrink-0 text-text-3" />
              {formatPhone(order.shippingAddress.recipientPhone)}
            </p>
            <p className="flex items-start gap-2">
              <IconMapPin size={16} className="mt-0.5 shrink-0 text-text-3" />
              <span>{formatAddress(order.shippingAddress)}</span>
            </p>
          </div>
        </aside>
      </div>

      {/* Action bar */}
      {(canPack || canDeliver || canReject) && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-card border border-line bg-surface px-6 py-4">
          <p className="flex items-center gap-2 text-small text-text-2">
            <IconInfoCircle size={17} className="shrink-0 text-text-3" />
            {order.sellerActionDueAt
              ? `Phải chọn giao hoặc từ chối trước ${formatDateTime(order.sellerActionDueAt)}`
              : 'Chọn thao tác xử lý cho đơn hàng này.'}
          </p>
          <div className="flex flex-wrap items-center gap-2.5">
            {canReject && (
              <Button variant="secondary" onClick={() => setRejectOpen(true)}>
                Từ chối giao hàng
              </Button>
            )}
            {canPack && (
              <Button
                loading={packingBusy}
                onClick={async () => {
                  setActionError(undefined)
                  setActionSuccess(undefined)
                  setPackingBusy(true)
                  try {
                    await ordersApi.startSellerOrderPacking(order.orderId)
                    await refresh()
                    setActionSuccess('Đã chuyển đơn sang trạng thái Đang đóng gói.')
                  } catch (error) {
                    setActionError(error instanceof ApiError ? error.message : 'Không cập nhật được trạng thái.')
                  } finally {
                    setPackingBusy(false)
                  }
                }}
              >
                Bắt đầu đóng gói
              </Button>
            )}
            {canDeliver && (
              <Button icon={<IconTruck size={18} />} onClick={() => setDeliverOpen(true)}>
                Xác nhận đã giao
              </Button>
            )}
          </div>
        </div>
      )}

      {/* III.P1 Popup từ chối giao hàng */}
      <RejectOrderModal
        open={rejectOpen}
        orderCode={orderCode}
        totalAmountVnd={order.totalAmountVnd}
        onClose={() => setRejectOpen(false)}
        onConfirm={async (reasonCode, reasonNote) => {
          setActionError(undefined)
          setActionSuccess(undefined)
          try {
            await ordersApi.rejectSellerOrder(order.orderId, { reasonCode, reasonNote })
            await refresh()
            setActionSuccess('Đã từ chối giao hàng và hoàn tồn kho.')
          } catch (error) {
            return error instanceof ApiError ? error.message : 'Không thể từ chối đơn hàng.'
          }
        }}
      />

      {/* III.P2 Popup xác nhận đã giao */}
      <MarkDeliveredModal
        open={deliverOpen}
        orderCode={orderCode}
        onClose={() => setDeliverOpen(false)}
        onConfirm={async () => {
          setActionError(undefined)
          setActionSuccess(undefined)
          try {
            await ordersApi.markSellerOrderDelivered(order.orderId)
            await refresh()
            setActionSuccess('Đã xác nhận giao hàng thành công.')
          } catch (error) {
            return error instanceof ApiError ? error.message : 'Không xác nhận giao hàng được.'
          }
        }}
      />
    </div>
  )
}

/** III.P1 Popup từ chối giao hàng · UC-D02 */
function RejectOrderModal({
  open,
  orderCode,
  totalAmountVnd,
  onClose,
  onConfirm,
}: {
  open: boolean
  orderCode: string
  totalAmountVnd: number
  onClose: () => void
  onConfirm: (reasonCode: SellerRejectReason, reasonNote?: string) => Promise<string | void>
}) {
  const [reasonCode, setReasonCode] = useState<SellerRejectReason>('DEFECTIVE')
  const [note, setNote] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string>()

  const submit = async () => {
    setError(undefined)
    if (reasonCode === 'OTHER' && !note.trim()) {
      setError('Vui lòng nhập mô tả khi chọn lý do "Khác".')
      return
    }
    setSubmitting(true)
    const err = await onConfirm(reasonCode, note.trim() || undefined)
    setSubmitting(false)
    if (err) setError(err)
    else {
      setNote('')
      setReasonCode('DEFECTIVE')
      onClose()
    }
  }

  return (
    <Modal open={open} onClose={onClose} title="Từ chối giao hàng" maxWidth="max-w-[520px]">
      <div className="flex flex-col gap-5">
        <div className="pr-8">
          <h2 className="text-h2 text-text">Từ chối giao hàng</h2>
          <p className="text-small text-text-2">
            Đơn {orderCode} · {formatVnd(totalAmountVnd)}
          </p>
        </div>

        {error && <Alert>{error}</Alert>}

        <fieldset className="flex flex-col gap-2.5">
          <legend className="mb-1 text-small font-medium text-text-2">Lý do *</legend>
          {SELLER_REJECT_REASONS.map((r) => (
            <Radio
              key={r.code}
              name="reject-reason"
              label={r.label}
              checked={reasonCode === r.code}
              onChange={() => setReasonCode(r.code)}
            />
          ))}
        </fieldset>

        <TextareaField
          label={reasonCode === 'OTHER' ? 'Mô tả *' : 'Mô tả'}
          placeholder="Nhập mô tả..."
          value={note}
          maxLength={500}
          onChange={(e) => setNote(e.target.value)}
        />

        <div className="flex items-start gap-2.5 rounded-xl bg-danger-soft px-4 py-3 text-small text-danger">
          <IconAlertTriangle size={18} className="mt-0.5 shrink-0" />
          <span>
            Phần hàng sẽ bị hủy, hoàn kho và hoàn {formatVnd(totalAmountVnd)} cho khách (giả lập). Không thể hoàn tác.
          </span>
        </div>

        <div className="flex justify-end gap-2.5">
          <Button variant="secondary" onClick={onClose} disabled={submitting}>
            Quay lại
          </Button>
          <Button variant="danger" loading={submitting} onClick={() => void submit()}>
            Xác nhận từ chối
          </Button>
        </div>
      </div>
    </Modal>
  )
}

/** III.P2 Popup xác nhận đã giao · UC-D02 */
function MarkDeliveredModal({
  open,
  orderCode,
  onClose,
  onConfirm,
}: {
  open: boolean
  orderCode: string
  onClose: () => void
  onConfirm: () => Promise<string | void>
}) {
  const [trackingCode, setTrackingCode] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string>()

  return (
    <Modal open={open} onClose={onClose} title="Xác nhận đã giao" maxWidth="max-w-[520px]">
      <div className="flex flex-col gap-5">
        <div className="pr-8">
          <h2 className="text-h2 text-text">Xác nhận đã giao</h2>
          <p className="text-small text-text-2">Đơn {orderCode}</p>
        </div>

        {error && <Alert>{error}</Alert>}

        <div className="flex items-start gap-2.5 rounded-xl bg-soft px-4 py-3 text-small text-text-2">
          <IconInfoCircle size={18} className="mt-0.5 shrink-0 text-text-3" />
          <span>
            Sau khi xác nhận, khách có 7 ngày để bấm &ldquo;Đã nhận hàng&rdquo;; quá hạn hệ thống tự xác nhận. Không thể
            từ chối sau bước này.
          </span>
        </div>

        <TextField
          label="Mã vận đơn (tùy chọn)"
          placeholder="VD: GHN123456"
          value={trackingCode}
          onChange={(e) => setTrackingCode(e.target.value)}
        />

        <div className="flex justify-end gap-2.5">
          <Button variant="secondary" onClick={onClose} disabled={submitting}>
            Hủy
          </Button>
          <Button
            icon={<IconTruck size={18} />}
            loading={submitting}
            onClick={async () => {
              setError(undefined)
              setSubmitting(true)
              const err = await onConfirm()
              setSubmitting(false)
              if (err) setError(err)
              else {
                setTrackingCode('')
                onClose()
              }
            }}
          >
            Xác nhận đã giao
          </Button>
        </div>
      </div>
    </Modal>
  )
}
