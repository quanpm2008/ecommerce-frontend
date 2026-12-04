import type {
  Address,
  Cart,
  CartItem,
  CheckoutIssue,
  CheckoutPreview,
  MediaItem,
  Page,
  ProductDetail,
  Review,
  ReviewSummary,
} from '../../types'
import type { PlaceOrderResult } from '../../features/checkout'
import type { ReviewFilter } from '../../features/catalog'
import { categories, findProduct, listProducts, sellers } from './catalog'

/**
 * In-memory "backend" for batch 2 (II.4, II.6, II.7, II.7b), shaped exactly
 * like the API DTOs. Cart mutations persist while the preview tab is open.
 */
const wait = (ms = 350) => new Promise((resolve) => setTimeout(resolve, ms))

/** Toggled from the preview toolbar. */
export const scenario = {
  paymentBlocked: false,
  pendingCheckout: false,
  noAddress: false,
  /** Next "Đặt hàng" fails with CHECKOUT_ITEMS_INVALID. */
  itemsInvalidOnPlace: false,
}

/** Stock per product (availableQuantity). Missing = 23. */
const STOCK: Record<string, number> = { 'p-3': 0, 'p-6': 2 }
const stockOf = (productId: string) => STOCK[productId] ?? 23
const MAX_PER_ORDER = 10

/* ---------- II.4 ---------- */

export async function getProductDetail(productId: string): Promise<ProductDetail | null> {
  await wait()
  const card = findProduct(productId)
  if (!card) return null
  const { categoryId, Icon: _icon, createdAt: _createdAt, ...rest } = card
  void _icon
  void _createdAt
  const media: MediaItem[] =
    productId === 'p-1'
      ? [
          { mediaType: 'IMAGE', url: '', sortOrder: 0, isCover: true },
          { mediaType: 'IMAGE', url: '', sortOrder: 1, isCover: false },
          { mediaType: 'VIDEO', url: '', sortOrder: 2, isCover: false },
          ...[3, 4, 5, 6, 7].map((i) => ({ mediaType: 'IMAGE' as const, url: '', sortOrder: i, isCover: false })),
        ]
      : []
  return {
    ...rest,
    stockStatus: stockOf(productId) > 0 ? 'IN_STOCK' : 'OUT_OF_STOCK',
    description:
      productId === 'p-1'
        ? 'Áo thun 100% cotton, định lượng 220gsm, form rộng phù hợp mặc hằng ngày. Vải mềm, thấm hút tốt, không xù sau nhiều lần giặt. Giặt máy ở nhiệt độ thường, không dùng chất tẩy.'
        : `${card.productName} chính hãng, đóng gói cẩn thận. Đổi trả theo chính sách của người bán.`,
    category: categories.find((c) => c.categoryId === categoryId)!,
    media,
    availableQuantity: stockOf(productId),
    maxPerOrder: MAX_PER_ORDER,
    seller: sellers.find((s) => s.sellerId === card.sellerId)!,
  }
}

export function sellerOf(sellerId: string) {
  return sellers.find((s) => s.sellerId === sellerId)
}

const REVIEWERS = ['Nguyễn T***', 'Lê H***', 'Phạm M***', 'Trần A***', 'Vũ Q***', 'Đỗ L***']
const REVIEW_TEXT = [
  'Áo đẹp, vải mát, đúng mô tả. Giao đúng hẹn.',
  'Chất vải ổn, form hơi rộng so với size thường mặc.',
  'Đóng gói cẩn thận, shop phản hồi nhanh.',
  'Màu ngoài đời hơi khác ảnh một chút nhưng vẫn ổn.',
  'Mua lần thứ hai, vẫn hài lòng.',
]
const allReviews: Review[] = Array.from({ length: 12 }, (_, i) => ({
  reviewId: `r-${i + 1}`,
  productId: 'p-1',
  orderItemId: `oi-${i + 1}`,
  rating: [5, 4, 5, 5, 3, 5, 4, 5, 2, 5, 5, 4][i],
  content: REVIEW_TEXT[i % REVIEW_TEXT.length],
  media:
    i === 0
      ? [
          { mediaType: 'IMAGE', url: '', sortOrder: 0, isCover: false },
          { mediaType: 'VIDEO', url: '', sortOrder: 1, isCover: false },
        ]
      : i === 1
        ? [{ mediaType: 'IMAGE', url: '', sortOrder: 0, isCover: false }]
        : [],
  reviewerDisplayName: REVIEWERS[i % REVIEWERS.length],
  isMine: false,
  createdAt: new Date(Date.UTC(2026, 9, 12 - i, 3)).toISOString(),
  updatedAt: new Date(Date.UTC(2026, 9, 12 - i, 3)).toISOString(),
}))

export const reviewSummary: ReviewSummary = {
  ratingAverage: 4.8,
  ratingCount: 120,
  countByStar: { '5': 98, '4': 17, '3': 4, '2': 1, '1': 0 },
}

/** GET /products/{id}/reviews?rating=&page= ("media" is a UI-only filter, see API gap). */
export async function listReviews(productId: string, filter: ReviewFilter, page = 1, size = 4): Promise<Page<Review>> {
  await wait()
  const items = allReviews
    .filter((r) => r.productId === productId)
    .filter((r) => (filter === 'media' ? r.media.length > 0 : filter ? r.rating === filter : true))
  const totalPages = Math.max(1, Math.ceil(items.length / size))
  return { data: items.slice((page - 1) * size, page * size), meta: { page, size, totalItems: items.length, totalPages } }
}

export async function listRelated(productId: string) {
  const card = findProduct(productId)
  if (!card) return []
  const page = await listProducts({ categoryId: card.categoryId, size: 20 }, 20)
  return page.data.filter((p) => p.productId !== productId).slice(0, 5)
}

/* ---------- II.6 cart ---------- */

type Line = { cartItemId: string; productId: string; quantity: number }
let seq = 100
let lines: Line[] = [
  { cartItemId: 'ci-1', productId: 'p-1', quantity: 2 },
  { cartItemId: 'ci-2', productId: 'p-5', quantity: 1 },
  { cartItemId: 'ci-3', productId: 'p-2', quantity: 1 },
  { cartItemId: 'ci-4', productId: 'p-6', quantity: 3 },
  { cartItemId: 'ci-5', productId: 'p-3', quantity: 1 },
]
/** Like the API's removedItems right after a product stopped selling; cleared on the next cart change. */
let removedOnce = [{ productId: 'p-15', productName: 'Quần jean slim', reason: 'PRODUCT_NOT_SELLABLE' }]

const listeners = new Set<() => void>()
const emit = () => {
  removedOnce = []
  listeners.forEach((l) => l())
}
export const cartStore = {
  subscribe(listener: () => void) {
    listeners.add(listener)
    return () => listeners.delete(listener)
  },
  /** GET /cart/summary lineCount — navbar badge. */
  count: () => lines.length,
}

function toItem(line: Line): CartItem {
  const product = findProduct(line.productId)!
  const available = stockOf(line.productId)
  const lineStatus = available === 0 ? 'OUT_OF_STOCK' : line.quantity > available ? 'INSUFFICIENT_STOCK' : 'IN_STOCK'
  return {
    cartItemId: line.cartItemId,
    productId: line.productId,
    productName: product.productName,
    coverImageUrl: null,
    unitPriceVnd: product.priceVnd,
    quantity: line.quantity,
    availableQuantity: available,
    lineStatus,
    selectable: lineStatus === 'IN_STOCK',
    lineTotalVnd: product.priceVnd * line.quantity,
  }
}

function buildCart(): Cart {
  const groups = new Map<string, CartItem[]>()
  for (const line of lines) {
    const sellerId = findProduct(line.productId)!.sellerId
    groups.set(sellerId, [...(groups.get(sellerId) ?? []), toItem(line)])
  }
  const cart: Cart = {
    cartId: 'cart-1',
    groups: [...groups].map(([sellerId, items]) => ({
      seller: { sellerId, sellerName: sellerOf(sellerId)!.sellerName },
      items,
    })),
    removedItems: removedOnce,
    summary: { lineCount: lines.length, totalQuantity: lines.reduce((n, l) => n + l.quantity, 0) },
    paymentBlocked: scenario.paymentBlocked,
  }
  return cart
}

export async function getCart() {
  await wait()
  return buildCart()
}

/** POST /cart/items — merges with an existing line; out-of-stock products may be added. */
export async function addToCart(productId: string, quantity: number): Promise<string | void> {
  await wait()
  const existing = lines.find((l) => l.productId === productId)
  const next = (existing?.quantity ?? 0) + quantity
  if (next > MAX_PER_ORDER) return `Mỗi sản phẩm tối đa ${MAX_PER_ORDER} trong giỏ (đã có ${existing?.quantity ?? 0}).`
  if (existing) existing.quantity = next
  else lines.push({ cartItemId: `ci-${++seq}`, productId, quantity })
  emit()
}

export async function setQuantity(cartItemId: string, quantity: number): Promise<string | void> {
  await wait(250)
  const line = lines.find((l) => l.cartItemId === cartItemId)
  if (!line) return 'Sản phẩm không còn trong giỏ.'
  line.quantity = quantity
  emit()
}

export async function removeLines(ids: string[]): Promise<string | void> {
  await wait(250)
  lines = lines.filter((l) => !ids.includes(l.cartItemId))
  emit()
}

export function emptyCart() {
  lines = []
  emit()
}

/* ---------- II.7 / II.7b ---------- */

export const addresses: Address[] = [
  { addressId: 'ad-1', recipientName: 'Nguyễn Văn A', recipientPhone: '0912345678', provinceCode: '01', provinceName: 'TP Hà Nội', wardCode: 'w1', wardName: 'Phường Thanh Xuân Trung', addressDetail: '12 Nguyễn Trãi', lastUsedAt: '2026-10-12T07:00:00Z', isDefault: true, createdAt: '2026-09-01T00:00:00Z' },
  { addressId: 'ad-2', recipientName: 'Nguyễn Văn A', recipientPhone: '0912345678', provinceCode: '01', provinceName: 'TP Hà Nội', wardCode: 'w2', wardName: 'Phường Cầu Giấy', addressDetail: 'Số 5 ngõ 10 Cầu Giấy', lastUsedAt: null, isDefault: false, createdAt: '2026-09-02T00:00:00Z' },
  { addressId: 'ad-3', recipientName: 'Nguyễn Văn A', recipientPhone: '0912345678', provinceCode: '01', provinceName: 'TP Hà Nội', wardCode: 'w3', wardName: 'Xã Phù Đổng', addressDetail: 'Thôn Đông', lastUsedAt: null, isDefault: false, createdAt: '2026-09-03T00:00:00Z' },
]

export type CheckoutRequest = { cartItemIds: string[] } | { buyNow: { productId: string; quantity: number } }

/** POST /orders/checkout/preview */
export async function previewCheckout(request: CheckoutRequest): Promise<CheckoutPreview> {
  await wait()
  const picked: Line[] =
    'buyNow' in request
      ? [{ cartItemId: '', productId: request.buyNow.productId, quantity: request.buyNow.quantity }]
      : lines.filter((l) => request.cartItemIds.includes(l.cartItemId))

  const bySeller = new Map<string, Line[]>()
  for (const line of picked) {
    const sellerId = findProduct(line.productId)!.sellerId
    bySeller.set(sellerId, [...(bySeller.get(sellerId) ?? []), line])
  }
  const orders = [...bySeller].map(([sellerId, sellerLines]) => {
    const items = sellerLines.map((line) => {
      const product = findProduct(line.productId)!
      return {
        productId: line.productId,
        productName: product.productName,
        coverImageUrl: null,
        unitPriceVnd: product.priceVnd,
        quantity: line.quantity,
        lineTotalVnd: product.priceVnd * line.quantity,
      }
    })
    return { seller: { sellerId, sellerName: sellerOf(sellerId)!.sellerName }, items, orderTotalVnd: items.reduce((n, i) => n + i.lineTotalVnd, 0) }
  })
  const issues = issuesFor(picked)
  const blockers: CheckoutPreview['blockers'] = []
  if (scenario.noAddress) blockers.push({ code: 'PROFILE_INCOMPLETE' })
  if (scenario.pendingCheckout) blockers.push({ code: 'CHECKOUT_PENDING_EXISTS', checkoutSessionId: 'cs-dang-cho' })
  if (scenario.paymentBlocked) blockers.push({ code: 'CUSTOMER_PAYMENT_BLOCKED' })

  return {
    source: 'buyNow' in request ? 'BUY_NOW' : 'CART',
    orders,
    shippingFeeVnd: 0,
    totalAmountVnd: orders.reduce((n, o) => n + o.orderTotalVnd, 0),
    defaultAddress: scenario.noAddress ? null : addresses[0],
    issues,
    blockers,
    canPlaceOrder: issues.length === 0 && blockers.length === 0,
    isSimulated: true,
  }
}

function issuesFor(picked: Line[]): CheckoutIssue[] {
  return picked.flatMap((line): CheckoutIssue[] => {
    const available = stockOf(line.productId)
    if (available === 0) return [{ productId: line.productId, cartItemId: line.cartItemId || null, code: 'PRODUCT_NOT_SELLABLE' }]
    if (line.quantity > available) {
      return [{ productId: line.productId, cartItemId: line.cartItemId || null, code: 'INSUFFICIENT_STOCK' as const, availableQuantity: available }]
    }
    return []
  })
}

/** POST /orders/checkout-sessions → new session id, or why not. */
export async function placeOrder(request: CheckoutRequest): Promise<{ sessionId: string } | PlaceOrderResult> {
  await wait(700)
  if (scenario.itemsInvalidOnPlace) {
    const first = 'buyNow' in request ? request.buyNow.productId : lines.find((l) => request.cartItemIds.includes(l.cartItemId))?.productId
    return { issues: [{ productId: first ?? 'p-1', cartItemId: null, code: 'INSUFFICIENT_STOCK', availableQuantity: 0 }] }
  }
  // Like the real flow: cart lines are only removed after payment succeeds (checkout.paid), not here.
  return { sessionId: `cs-${Date.now().toString(36)}` }
}
