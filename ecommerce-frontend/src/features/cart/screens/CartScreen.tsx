import { IconAlertTriangle, IconBuildingStore, IconChevronRight, IconInfoCircle, IconShieldCheck, IconShoppingBag, IconTrash } from '@tabler/icons-react'
import { useState, type ReactNode } from 'react'
import { PageContainer, useCustomerLinks } from '../../../components/customer'
import Alert from '../../../components/ui/Alert'
import AppLink from '../../../components/ui/AppLink'
import Button from '../../../components/ui/Button'
import { buttonClasses } from '../../../components/ui/button-styles'
import Checkbox from '../../../components/ui/Checkbox'
import EmptyState from '../../../components/ui/EmptyState'
import { BannerPattern } from '../../../components/ui/GeometricArt'
import QtyStepper from '../../../components/ui/QtyStepper'
import Tag from '../../../components/ui/Tag'
import type { Cart, CartGroup, CartItem } from '../../../types'
import { cn } from '../../../utils/cn'
import { formatVnd } from '../../../utils/format'
import ProductImage from '../../catalog/components/ProductImage'
import { ListError } from '../../catalog/components/ProductGrid'

export type CartScreenProps = {
  /** GET /cart (also returned by every cart mutation). */
  cart?: Cart
  loading?: boolean
  error?: string
  onRetry?: () => void
  /** P-10 limit per line (also capped by availableQuantity). */
  maxPerLine?: number
  /** PATCH /cart/items/{id}. Resolve with an error message, or nothing. */
  onQuantityChange: (cartItemId: string, quantity: number) => Promise<string | void>
  /** DELETE /cart/items/{id} for each id (no bulk API). */
  onRemove: (cartItemIds: string[]) => Promise<string | void>
  /** Go to II.7 with the selected lines (selection is FE-only state). */
  onCheckout: (cartItemIds: string[]) => void
  /** Mock/preview only. */
  placeholderFor?: (productId: string, size?: number) => ReactNode
}

/**
 * II.6 Giỏ hàng · UC-B03 (signed-in customers only — no guest cart).
 * - "Chỉ còn X" / "Hết hàng" lines cannot be selected; the customer lowers the quantity.
 * - Products no longer sold are dropped by the API and listed in `removedItems`.
 * - Payment-blocked customers: checkout disabled + explanation (`cart.paymentBlocked`).
 * - Summary card sticks while scrolling.
 */
export default function CartScreen({ cart, loading, error, onRetry, ...rest }: CartScreenProps) {
  const links = useCustomerLinks()

  if (error) {
    return (
      <PageContainer className="py-10">
        <ListError message={error} onRetry={onRetry} />
      </PageContainer>
    )
  }
  if (loading || !cart) {
    return (
      <PageContainer className="flex flex-col gap-4 py-10">
        <div aria-busy className="h-8 w-40 animate-pulse rounded bg-soft" />
        <div className="h-64 animate-pulse rounded-card bg-soft" />
      </PageContainer>
    )
  }
  if (cart.groups.length === 0) {
    return (
      <div className="flex flex-col">
        <div className="relative overflow-hidden border-b border-[var(--color-hero-border)] bg-[var(--color-hero-soft)] py-5">
          <BannerPattern variant="soft" className="absolute inset-y-0 right-0 h-full w-[380px]" />
          <PageContainer className="relative">
            <h1 className="text-h1 text-text">Giỏ hàng</h1>
          </PageContainer>
        </div>
        <PageContainer className="flex flex-col gap-4 pb-14 pt-6">
          <RemovedNotice cart={cart} />
          <div className="rounded-card border border-line bg-surface">
            <EmptyState
              icon={<IconShoppingBag size={26} />}
              title="Giỏ hàng của bạn đang trống"
              description="Hãy tìm vài món bạn thích và thêm vào giỏ."
              action={
                <AppLink href={links.home} className={buttonClasses()}>
                  Mua sắm ngay
                </AppLink>
              }
            />
          </div>
        </PageContainer>
      </div>
    )
  }
  return <CartContent cart={cart} {...rest} />
}

function RemovedNotice({ cart }: { cart: Cart }) {
  if (cart.removedItems.length === 0) return null
  const names = cart.removedItems.map((item) => `“${item.productName}”`).join(', ')
  return (
    <p role="status" className="flex items-start gap-2.5 rounded-xl bg-soft px-4 py-3 text-small text-text-2">
      <IconInfoCircle aria-hidden size={18} className="shrink-0" />
      {names} đã ngừng bán nên được xóa khỏi giỏ.
    </p>
  )
}

function CartContent({
  cart,
  maxPerLine = 99,
  onQuantityChange,
  onRemove,
  onCheckout,
  placeholderFor,
}: Omit<CartScreenProps, 'loading' | 'error' | 'onRetry'> & { cart: Cart }) {
  const items = cart.groups.flatMap((group) => group.items)
  const selectable = items.filter((item) => item.selectable)
  const [picked, setPicked] = useState<Set<string>>(() => new Set(selectable.map((item) => item.cartItemId)))
  const [busy, setBusy] = useState<Set<string>>(new Set())
  const [message, setMessage] = useState<string>()

  // Lines that stopped being selectable (e.g. quantity above stock) leave the selection.
  const selected = selectable.filter((item) => picked.has(item.cartItemId))
  const selectedIds = selected.map((item) => item.cartItemId)
  const total = selected.reduce((sum, item) => sum + item.lineTotalVnd, 0)
  const allPicked = selectable.length > 0 && selected.length === selectable.length

  const toggle = (ids: string[], on: boolean) =>
    setPicked((current) => {
      const next = new Set(current)
      ids.forEach((id) => (on ? next.add(id) : next.delete(id)))
      return next
    })

  const withBusy = async (ids: string[], action: () => Promise<string | void>) => {
    setBusy((current) => new Set([...current, ...ids]))
    setMessage(undefined)
    const error = await action()
    setBusy((current) => new Set([...current].filter((id) => !ids.includes(id))))
    if (error) setMessage(error)
  }

  const sellerCount = cart.groups.length
  // Figma counts lines ("5 sản phẩm"), not units.
  const productCount = cart.summary.lineCount

  return (
    <div className="flex flex-col">
      <div className="relative overflow-hidden border-b border-[var(--color-hero-border)] bg-[var(--color-hero-soft)] py-5">
        <BannerPattern variant="soft" className="absolute inset-y-0 right-0 h-full w-[380px]" />
        <PageContainer className="relative flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <h1 className="text-h1 text-text">Giỏ hàng</h1>
            <p className="text-small tabular-nums text-text-2">
              {productCount} sản phẩm từ {sellerCount} người bán
            </p>
          </div>
          <div className="hidden items-center gap-2 rounded-full border border-[var(--color-hero-border)] bg-surface/90 px-3 py-1 text-caption font-medium text-text-2 md:flex">
            <span className="flex size-5 items-center justify-center rounded-full bg-[var(--color-hero)] text-[#18181b]">
              <IconShieldCheck aria-hidden size={13} />
            </span>
            <span>Miễn phí vận chuyển · Tự hoàn tiền nếu giao trễ 7 ngày</span>
          </div>
        </PageContainer>
      </div>

      <PageContainer className="flex flex-col gap-6 pb-14 pt-6">

      <div className="flex flex-col gap-8 lg:flex-row lg:items-start">
        <div className="flex min-w-0 flex-1 flex-col gap-4">
          <RemovedNotice cart={cart} />
          {message && <Alert>{message}</Alert>}

          {cart.groups.map((group) => (
            <GroupCard
              key={group.seller.sellerId}
              group={group}
              picked={picked}
              busy={busy}
              maxPerLine={maxPerLine}
              onToggle={toggle}
              onQuantity={(item, quantity) => withBusy([item.cartItemId], () => onQuantityChange(item.cartItemId, quantity))}
              onRemove={(item) => withBusy([item.cartItemId], () => onRemove([item.cartItemId]))}
              placeholderFor={placeholderFor}
            />
          ))}

          <div className="flex items-center gap-3 px-6 py-1">
            <Checkbox
              checked={allPicked}
              disabled={selectable.length === 0}
              onChange={(event) => toggle(selectable.map((item) => item.cartItemId), event.target.checked)}
              label={`Chọn tất cả (${selectable.length})`}
            />
            <button
              type="button"
              disabled={selectedIds.length === 0}
              onClick={() => withBusy(selectedIds, () => onRemove(selectedIds))}
              className="text-body text-text-3 hover:text-danger disabled:pointer-events-none disabled:opacity-50"
            >
              Xóa đã chọn
            </button>
          </div>
        </div>

        <aside className="flex w-full shrink-0 flex-col gap-3 rounded-card border border-line bg-surface p-6 lg:sticky lg:top-[92px] lg:w-[360px]">
          <h2 className="text-h3 text-text">Tóm tắt</h2>
          {cart.paymentBlocked && (
            <p className="flex items-start gap-2 rounded-xl bg-warn-soft px-3.5 py-2.5 text-small text-warn">
              <IconAlertTriangle aria-hidden size={16} className="mt-0.5 shrink-0" />
              Tài khoản đang bị hạn chế thanh toán nên chưa thể đặt hàng.
            </p>
          )}
          <SummaryRow label={`Tạm tính (${selected.length} sản phẩm)`} value={formatVnd(total)} />
          <p className="flex items-center justify-between gap-3 text-body text-text-2">
            <span>Phí vận chuyển</span>
            <span className="shrink-0 whitespace-nowrap rounded-full bg-[var(--color-hero)] px-2.5 py-0.5 text-[11px] font-semibold text-[#18181b]">
              Miễn phí
            </span>
          </p>
          <hr className="border-line" />
          <p className="flex items-baseline justify-between">
            <span className="text-body font-medium text-text">Tổng</span>
            <span className="text-number tabular-nums text-text">{formatVnd(total)}</span>
          </p>
          <Button size="l" block disabled={selected.length === 0 || cart.paymentBlocked || busy.size > 0} onClick={() => onCheckout(selectedIds)}>
            Thanh toán ({selected.length})
          </Button>
          <p className="text-caption text-text-3">Mỗi người bán sẽ tạo một đơn riêng. Bạn thanh toán một lần cho tất cả.</p>
        </aside>
      </div>
      </PageContainer>
    </div>
  )
}

function SummaryRow({ label, value }: { label: string; value: string }) {
  return (
    <p className="flex items-center justify-between gap-3 text-body text-text-2">
      <span>{label}</span>
      <span>{value}</span>
    </p>
  )
}

function GroupCard({
  group,
  picked,
  busy,
  maxPerLine,
  onToggle,
  onQuantity,
  onRemove,
  placeholderFor,
}: {
  group: CartGroup
  picked: Set<string>
  busy: Set<string>
  maxPerLine: number
  onToggle: (ids: string[], on: boolean) => void
  onQuantity: (item: CartItem, quantity: number) => void
  onRemove: (item: CartItem) => void
  placeholderFor?: (productId: string, size?: number) => ReactNode
}) {
  const links = useCustomerLinks()
  const selectableIds = group.items.filter((item) => item.selectable).map((item) => item.cartItemId)
  const allPicked = selectableIds.length > 0 && selectableIds.every((id) => picked.has(id))

  return (
    <section aria-label={group.seller.sellerName} className="overflow-hidden rounded-card border border-line bg-surface">
      <div className="flex items-center gap-3 bg-[var(--color-hero-soft)] px-4 py-3.5 sm:px-6">
        <Checkbox
          aria-label={`Chọn tất cả của ${group.seller.sellerName}`}
          checked={allPicked}
          disabled={selectableIds.length === 0}
          onChange={(event) => onToggle(selectableIds, event.target.checked)}
        />
        <IconBuildingStore aria-hidden size={18} className="text-accent" />
        <h2 className="text-h3 text-text">{group.seller.sellerName}</h2>
        <AppLink href={links.seller(group.seller.sellerId)} className="ml-auto flex items-center gap-1 text-small font-medium text-accent hover:text-accent-dark">
          Xem shop
          <IconChevronRight aria-hidden size={16} />
        </AppLink>
      </div>

      <ul className="px-4 sm:px-6">
        {group.items.map((item) => {
          const isBusy = busy.has(item.cartItemId)
          return (
            <li key={item.cartItemId} className={cn('flex flex-wrap items-center gap-x-4 gap-y-3 border-t border-line py-[18px] sm:flex-nowrap', isBusy && 'opacity-60')}>
              <Checkbox
                aria-label={`Chọn ${item.productName}`}
                checked={item.selectable && picked.has(item.cartItemId)}
                disabled={!item.selectable}
                onChange={(event) => onToggle([item.cartItemId], event.target.checked)}
              />
              <AppLink href={links.product(item.productId)} className="shrink-0">
                <ProductImage
                  src={item.coverImageUrl}
                  alt=""
                  className="size-[76px] rounded-xl"
                  iconSize={24}
                  placeholder={placeholderFor?.(item.productId, 24)}
                />
              </AppLink>
              <div className="flex min-w-0 flex-1 flex-col items-start gap-1">
                <AppLink href={links.product(item.productId)} className="text-body font-medium text-text hover:underline">
                  {item.productName}
                </AppLink>
                <p className="text-small text-text-3">{formatVnd(item.unitPriceVnd)}</p>
                {item.lineStatus === 'INSUFFICIENT_STOCK' && <Tag tone="warn">Chỉ còn {item.availableQuantity}, hãy giảm số lượng</Tag>}
                {item.lineStatus === 'OUT_OF_STOCK' && <Tag>Hết hàng</Tag>}
              </div>
              <div className="ml-[34px] flex items-center gap-4 sm:ml-0">
                <QtyStepper
                  value={item.quantity}
                  max={maxPerLine}
                  disabled={isBusy}
                  label={`Số lượng ${item.productName}`}
                  onChange={(quantity) => onQuantity(item, quantity)}
                />
                <p className={cn('w-[120px] text-right text-price', item.selectable ? 'text-text' : 'text-text-3')}>
                  {formatVnd(item.lineTotalVnd)}
                </p>
                <button
                  type="button"
                  aria-label={`Xóa ${item.productName}`}
                  disabled={isBusy}
                  onClick={() => onRemove(item)}
                  className="rounded-full p-1 text-text-3 hover:bg-soft hover:text-danger"
                >
                  <IconTrash size={18} />
                </button>
              </div>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
