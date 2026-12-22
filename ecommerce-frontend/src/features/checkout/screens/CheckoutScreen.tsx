import {
  IconAlertTriangle,
  IconBuildingStore,
  IconCheck,
  IconClock,
  IconCreditCard,
  IconHome,
  IconInfoCircle,
  IconMapPin,
  IconRefresh,
  IconShieldCheck,
} from '@tabler/icons-react'
import { useState, type ReactNode } from 'react'
import { PageContainer, useCustomerLinks } from '../../../components/customer'
import Alert from '../../../components/ui/Alert'
import AppLink from '../../../components/ui/AppLink'
import Button from '../../../components/ui/Button'
import { buttonClasses } from '../../../components/ui/button-styles'
import { BannerPattern } from '../../../components/ui/GeometricArt'
import Modal from '../../../components/ui/Modal'
import Tag from '../../../components/ui/Tag'
import type { Address, CheckoutIssue, CheckoutPreview } from '../../../types'
import { cn } from '../../../utils/cn'
import { formatPhone, formatVnd } from '../../../utils/format'
import { formatAddress } from '../../account/format'
import ProductImage from '../../catalog/components/ProductImage'
import { ListError } from '../../catalog/components/ProductGrid'
import AddressPickerModal from '../components/AddressPickerModal'

/** What can go wrong when pressing "Đặt hàng" (POST /orders/checkout-sessions). */
export type PlaceOrderResult =
  /** CHECKOUT_PENDING_EXISTS — a session is already awaiting payment. */
  | { pendingCheckoutSessionId: string }
  /** CHECKOUT_ITEMS_INVALID — out of stock / no longer sold / over the limit. */
  | { issues: CheckoutIssue[] }
  | { formError: string }

export type CheckoutScreenProps = {
  /** POST /orders/checkout/preview — `source` CART = II.7, BUY_NOW = II.7b. */
  preview?: CheckoutPreview
  loading?: boolean
  error?: string
  onRetry?: () => void
  /** GET /customers/me/addresses — choices for II.P4. */
  addresses: Address[]
  /**
   * Create the session with the chosen address. Resolve with nothing on
   * success (the integrator then opens II.9b). The integrator keeps one
   * Idempotency-Key per visit so repeated presses never create two sessions.
   */
  onPlaceOrder: (addressId: string) => Promise<PlaceOrderResult | void>
  /** Mock/preview only. */
  placeholderFor?: (productId: string, size?: number) => ReactNode
}

const ISSUE_TEXT: Record<CheckoutIssue['code'], (issue: CheckoutIssue) => string> = {
  PRODUCT_NOT_SELLABLE: () => 'không còn bán',
  INSUFFICIENT_STOCK: (issue) => `chỉ còn ${issue.availableQuantity ?? 0} sản phẩm`,
  QUANTITY_LIMIT_EXCEEDED: () => 'vượt số lượng tối đa mỗi đơn',
}

/**
 * II.7 Thanh toán (xác nhận đặt hàng) · UC-B04 and II.7b Mua ngay · UC-B10.
 * - "Đặt hàng" creates 1 checkout session with N orders (one per shop) and
 *   holds the stock without charging; then II.9b (awaiting payment).
 * - "Đổi địa chỉ" opens II.P4 (choose only; no add/edit here).
 * - Missing phone / no address → error + link to the account pages.
 * - A session already awaiting payment → popup with a link to it.
 * - Invalid lines → nothing is created; list them and go back (cart / product).
 * - No vouchers, shipping options or notes.
 */
export default function CheckoutScreen({ preview, loading, error, onRetry, ...rest }: CheckoutScreenProps) {
  if (error) {
    return (
      <PageContainer className="py-10">
        <ListError message={error} onRetry={onRetry} />
      </PageContainer>
    )
  }
  if (loading || !preview) {
    return (
      <PageContainer className="flex flex-col gap-4 py-10">
        <div aria-busy className="h-8 w-56 animate-pulse rounded bg-soft" />
        <div className="flex gap-8">
          <div className="h-72 flex-1 animate-pulse rounded-card bg-soft" />
          <div className="hidden h-72 w-[400px] animate-pulse rounded-card bg-soft lg:block" />
        </div>
      </PageContainer>
    )
  }
  return <Checkout preview={preview} {...rest} />
}

function Checkout({
  preview,
  addresses,
  onPlaceOrder,
  placeholderFor,
}: Omit<CheckoutScreenProps, 'loading' | 'error' | 'onRetry'> & { preview: CheckoutPreview }) {
  const links = useCustomerLinks()
  const buyNow = preview.source === 'BUY_NOW'
  const [addressId, setAddressId] = useState(preview.defaultAddress?.addressId)
  const [picking, setPicking] = useState(false)
  const [placing, setPlacing] = useState(false)
  const [issues, setIssues] = useState<CheckoutIssue[]>(preview.issues)
  const [formError, setFormError] = useState<string>()
  // UC-B04/B10: a session already awaiting payment is pointed out right away, not only on "Đặt hàng".
  const [pendingSessionId, setPendingSessionId] = useState<string | undefined>(
    () => preview.blockers.find((b) => b.code === 'CHECKOUT_PENDING_EXISTS')?.checkoutSessionId,
  )

  const address = addresses.find((a) => a.addressId === addressId) ?? preview.defaultAddress ?? undefined
  const blockerCodes = new Set(preview.blockers.map((b) => b.code))
  const pendingBlocker = preview.blockers.find((b) => b.code === 'CHECKOUT_PENDING_EXISTS')
  const paymentBlocked = blockerCodes.has('CUSTOMER_PAYMENT_BLOCKED')
  const profileIncomplete = blockerCodes.has('PROFILE_INCOMPLETE') || !address
  const firstItem = preview.orders[0]?.items[0]
  const backHref = buyNow && firstItem ? links.product(firstItem.productId) : links.cart
  /** UC-B10/B04: after completing the profile, come back to the product page / cart. */
  const returnTo = { href: backHref, label: buyNow ? 'Quay lại trang sản phẩm' : 'Quay lại giỏ hàng' }
  const productNames = new Map(preview.orders.flatMap((o) => o.items).map((i) => [i.productId, i.productName]))
  const itemCount = preview.orders.reduce((n, o) => n + o.items.reduce((m, i) => m + i.quantity, 0), 0)
  const canPlace = !paymentBlocked && !profileIncomplete && issues.length === 0

  const placeOrder = async () => {
    if (pendingBlocker) {
      setPendingSessionId(pendingBlocker.checkoutSessionId)
      return
    }
    if (!address || placing) return
    setPlacing(true)
    setFormError(undefined)
    const result = await onPlaceOrder(address.addressId)
    setPlacing(false)
    if (!result) return
    if ('pendingCheckoutSessionId' in result) setPendingSessionId(result.pendingCheckoutSessionId)
    else if ('issues' in result) setIssues(result.issues)
    else setFormError(result.formError)
  }

  return (
    <div className="flex flex-col">
      <div className="relative overflow-hidden border-b border-[var(--color-hero-border)] bg-[var(--color-hero-soft)] py-5">
        <BannerPattern variant="soft" className="absolute inset-y-0 right-0 h-full w-[380px]" />
        <PageContainer className="relative flex flex-wrap items-center justify-between gap-3">
          <div>
            {buyNow ? (
              <div className="flex flex-wrap items-center gap-3">
                <h1 className="text-h1 text-text">Thanh toán</h1>
                <Tag tone="hero">Mua ngay — không qua giỏ hàng</Tag>
              </div>
            ) : (
              <>
                <h1 className="sr-only">Xác nhận đơn hàng</h1>
                <Steps />
              </>
            )}
          </div>
          <div className="hidden items-center gap-2 rounded-full border border-[var(--color-hero-border)] bg-surface/90 px-3 py-1 text-caption font-medium text-text-2 lg:flex">
            <span className="flex size-5 items-center justify-center rounded-full bg-[var(--color-hero)] text-[#18181b]">
              <IconShieldCheck aria-hidden size={13} />
            </span>
            <span>Bảo vệ đơn hàng 7 ngày · Tự hoàn tiền nếu trễ hạn</span>
          </div>
        </PageContainer>
      </div>

      <PageContainer className="flex flex-col gap-6 pb-14 pt-6">

      <div className="flex flex-col gap-8 lg:flex-row lg:items-start">
        <div className="flex min-w-0 flex-1 flex-col gap-4">
          {paymentBlocked && (
            <Callout tone="warn">Tài khoản đang bị hạn chế thanh toán nên chưa thể đặt hàng mới.</Callout>
          )}
          {issues.length > 0 && (
            <Callout tone="warn">
              <span className="flex flex-col gap-1.5">
                <span className="font-medium">Chưa thể đặt hàng. Vui lòng sửa các sản phẩm sau:</span>
                <ul className="list-disc pl-4">
                  {issues.map((issue) => (
                    <li key={issue.cartItemId ?? issue.productId}>
                      {productNames.get(issue.productId) ?? 'Sản phẩm'}: {ISSUE_TEXT[issue.code](issue)}
                    </li>
                  ))}
                </ul>
                <AppLink href={backHref} className="w-fit font-medium underline">
                  {buyNow ? 'Quay lại trang sản phẩm' : 'Quay lại giỏ hàng'}
                </AppLink>
              </span>
            </Callout>
          )}

          <section aria-labelledby="ship-to" className="flex flex-col gap-3 rounded-card border border-line bg-surface p-5 sm:p-6">
            <div className="flex items-center gap-2.5">
              <IconMapPin aria-hidden size={20} className="text-accent" />
              <h2 id="ship-to" className="text-h3 text-text">
                Giao đến
              </h2>
              {addresses.length > 0 && (
                <button type="button" onClick={() => setPicking(true)} className="ml-auto text-small font-medium text-accent hover:text-accent-dark">
                  Đổi địa chỉ
                </button>
              )}
            </div>
            {address ? (
              <div className="flex items-start gap-3.5 rounded-xl border border-accent/45 bg-accent-soft/35 p-4">
                <IconHome aria-hidden size={20} className="shrink-0 text-accent" />
                <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <p className="text-body">
                    <span className="font-medium text-text">{address.recipientName}</span>
                    <span className="text-text-3"> · {formatPhone(address.recipientPhone)}</span>
                  </p>
                  <p className="text-small text-text-2">{formatAddress(address)}</p>
                </div>
                {address.isDefault && <Tag>Dùng gần nhất</Tag>}
              </div>
            ) : null}
            {profileIncomplete ? (
              <Callout tone="danger">
                {address ? (
                  <>
                    Tài khoản chưa có số điện thoại.{' '}
                    <AppLink href={links.account} state={{ returnTo }} className="font-medium underline">
                      Bổ sung trong Hồ sơ
                    </AppLink>
                  </>
                ) : (
                  <>
                    Bạn chưa có địa chỉ nhận hàng.{' '}
                    <AppLink href={links.addresses} state={{ returnTo }} className="font-medium underline">
                      Thêm địa chỉ
                    </AppLink>
                  </>
                )}
              </Callout>
            ) : (
              <p className="text-caption text-text-3">
                Thêm hoặc sửa địa chỉ trong{' '}
                <AppLink href={links.addresses} className="underline hover:text-text">
                  Tài khoản › Địa chỉ
                </AppLink>
                .
              </p>
            )}
          </section>

          {preview.orders.map((order, i) => (
            <section key={order.seller.sellerId} aria-label={order.seller.sellerName} className="flex flex-col gap-1 rounded-card border border-line bg-surface px-5 py-5 sm:px-6">
              <div className="flex items-center gap-2.5 pb-2">
                <IconBuildingStore aria-hidden size={18} className="text-accent" />
                <h2 className="text-h3 text-text">{order.seller.sellerName}</h2>
                <span className="text-small text-text-3">· {buyNow ? '1 đơn' : `Đơn ${i + 1}/${preview.orders.length}`}</span>
                <span className="ml-auto text-price text-text">{formatVnd(order.orderTotalVnd)}</span>
              </div>
              <ul>
                {order.items.map((item) => (
                  <li key={item.productId} className="flex items-center gap-3.5 border-t border-line py-3">
                    <ProductImage
                      src={item.coverImageUrl}
                      className="size-14 shrink-0 rounded-[10px]"
                      iconSize={18}
                      placeholder={placeholderFor?.(item.productId, 18)}
                    />
                    <div className="flex min-w-0 flex-1 flex-col">
                      <p className="text-body text-text">{item.productName}</p>
                      <p className="text-small text-text-3">x{item.quantity}</p>
                    </div>
                    <p className="text-price text-text">{formatVnd(item.lineTotalVnd)}</p>
                  </li>
                ))}
              </ul>
            </section>
          ))}

          {buyNow && (
            <Callout tone="neutral">
              Muốn đổi số lượng hoặc mua thêm sản phẩm khác, hãy quay lại trang sản phẩm hoặc dùng giỏ hàng.
            </Callout>
          )}
        </div>

        <aside className="flex w-full shrink-0 flex-col gap-2.5 rounded-card border border-line bg-surface p-[26px] lg:sticky lg:top-[92px] lg:w-[400px]">
          <h2 className="text-h3 text-text">Tóm tắt thanh toán</h2>
          <p className="text-small text-text-3">
            {preview.orders.length} đơn · {itemCount} sản phẩm
          </p>
          {buyNow ? (
            <Row label="Tổng tiền hàng" value={formatVnd(preview.totalAmountVnd - preview.shippingFeeVnd)} />
          ) : (
            preview.orders.map((order) => <Row key={order.seller.sellerId} label={order.seller.sellerName} value={formatVnd(order.orderTotalVnd)} />)
          )}
          {preview.shippingFeeVnd === 0 ? (
            <p className="flex items-center justify-between gap-3 text-body text-text-2">
              <span>Phí vận chuyển</span>
              <span className="shrink-0 whitespace-nowrap rounded-full bg-[var(--color-hero)] px-2.5 py-0.5 text-[11px] font-semibold text-[#18181b]">
                Miễn phí
              </span>
            </p>
          ) : (
            <Row label="Phí vận chuyển" value={formatVnd(preview.shippingFeeVnd)} />
          )}
          <hr className="border-dashed border-line" />
          <p className="flex items-baseline justify-between pt-1.5">
            <span className="text-body font-medium text-text">Tổng thanh toán</span>
            <span className="text-number text-text">{formatVnd(preview.totalAmountVnd)}</span>
          </p>
          <div className="flex items-center gap-3 rounded-xl bg-soft p-3.5">
            <IconCreditCard aria-hidden size={20} className="shrink-0 text-text" />
            <div className="flex min-w-0 flex-1 flex-col">
              <span className="text-small font-medium text-text">Thanh toán giả lập</span>
              <span className="text-caption text-text-3">Không thu tiền thật</span>
            </div>
            <Tag tone="sim" icon={<IconRefresh aria-hidden size={13} />}>
              Giả lập
            </Tag>
          </div>
          {formError && <Alert>{formError}</Alert>}
          <Button size="l" block loading={placing} disabled={!canPlace} onClick={placeOrder}>
            Đặt hàng
          </Button>
          <p className="flex items-start gap-2 text-caption text-text-3">
            <IconClock aria-hidden size={16} className="shrink-0" />
            Sau khi đặt, hàng được giữ cho bạn trong thời gian giữ hàng để hoàn tất thanh toán.
          </p>
        </aside>
      </div>

      <AddressPickerModal
        open={picking}
        addresses={addresses}
        value={address?.addressId}
        onClose={() => setPicking(false)}
        onConfirm={(id) => {
          setAddressId(id)
          setPicking(false)
        }}
      />

      <Modal open={pendingSessionId !== undefined} onClose={() => setPendingSessionId(undefined)} title="Bạn đang có đơn chờ thanh toán">
        <div className="flex flex-col gap-4">
          <h2 className="text-h2 text-text">Bạn đang có đơn chờ thanh toán</h2>
          <p className="text-body text-text-2">
            Mỗi lúc chỉ có một lần thanh toán đang chờ. Hãy thanh toán hoặc hủy đơn đó trước khi đặt đơn mới.
          </p>
          <div className="flex justify-end gap-2.5">
            <Button variant="secondary" onClick={() => setPendingSessionId(undefined)}>
              Đóng
            </Button>
            {pendingSessionId && (
              <AppLink href={links.checkout(pendingSessionId)} className={buttonClasses()}>
                Xem đơn chờ thanh toán
              </AppLink>
            )}
          </div>
        </div>
      </Modal>
      </PageContainer>
    </div>
  )
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <p className="flex items-center justify-between gap-3 text-body text-text-2">
      <span className="truncate">{label}</span>
      <span className="shrink-0">{value}</span>
    </p>
  )
}

function Callout({ tone, children }: { tone: 'warn' | 'danger' | 'neutral'; children: ReactNode }) {
  const Icon = tone === 'neutral' ? IconInfoCircle : IconAlertTriangle
  return (
    <div
      role={tone === 'neutral' ? undefined : 'alert'}
      className={cn(
        'flex items-start gap-2.5 rounded-xl px-4 py-3 text-small',
        tone === 'warn' && 'bg-warn-soft text-warn',
        tone === 'danger' && 'bg-danger-soft text-danger',
        tone === 'neutral' && 'bg-soft text-text-2',
      )}
    >
      <Icon aria-hidden size={18} className="mt-px shrink-0" />
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  )
}

/** Giỏ hàng ✓ — 2 Xác nhận đơn — 3 Thanh toán (II.7 only). */
function Steps() {
  const links = useCustomerLinks()
  return (
    <ol className="flex flex-wrap items-center gap-3.5 text-small">
      <li className="flex items-center gap-2">
        <span className="flex size-6 items-center justify-center rounded-full bg-accent-soft text-accent-dark">
          <IconCheck aria-hidden size={13} />
        </span>
        <AppLink href={links.cart} className="text-text-3 hover:text-text">
          Giỏ hàng
        </AppLink>
      </li>
      <li aria-hidden className="h-px w-12 bg-line" />
      <li aria-current="step" className="flex items-center gap-2 font-medium text-text">
        <span className="flex size-6 items-center justify-center rounded-full bg-text text-caption text-surface">2</span>
        Xác nhận đơn
      </li>
      <li aria-hidden className="h-px w-12 bg-line" />
      <li className="flex items-center gap-2 text-text-3">
        <span className="flex size-6 items-center justify-center rounded-full border border-line-strong text-caption">3</span>
        Thanh toán
      </li>
    </ol>
  )
}
