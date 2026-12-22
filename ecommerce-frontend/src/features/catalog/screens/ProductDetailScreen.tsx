import {
  IconCircleCheck,
  IconPhoto,
  IconPlayerPlay,
  IconShieldCheck,
  IconShoppingBagPlus,
  IconStar,
  IconStarFilled,
} from '@tabler/icons-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useLocation, useNavigate, useSearchParams } from 'react-router'
import { PageContainer, useCustomerLinks } from '../../../components/customer'
import Alert from '../../../components/ui/Alert'
import AppLink from '../../../components/ui/AppLink'
import Avatar from '../../../components/ui/Avatar'
import { toneFor } from '../../../components/ui/avatar-tone'
import Button from '../../../components/ui/Button'
import { buttonClasses } from '../../../components/ui/button-styles'
import Chip from '../../../components/ui/Chip'
import EmptyState from '../../../components/ui/EmptyState'
import Pagination from '../../../components/ui/Pagination'
import QtyStepper from '../../../components/ui/QtyStepper'
import Tag from '../../../components/ui/Tag'
import type { MediaItem, PageMeta, ProductCard as ProductCardData, ProductDetail, Review, ReviewSummary } from '../../../types'
import {
  buildAuthHref,
  clearPendingProductAction,
  consumePendingProductAction,
  savePendingProductAction,
} from '../../../utils/authRedirect'
import { cn } from '../../../utils/cn'
import { formatDate, formatMonthYear, formatRating, formatVnd, initials, shopInitials } from '../../../utils/format'
import ProductCard from '../components/ProductCard'
import ProductImage from '../components/ProductImage'
import type { SellerSummary } from '../types'

/** Review filter chips: a star count, "with photos/videos", or all. */
export type ReviewFilter = 1 | 2 | 3 | 4 | 5 | 'media' | undefined

export type ProductDetailScreenProps = {
  /** GET /products/{id}; `null` = 404 (hidden / removed / never existed). */
  product: ProductDetail | null
  /** API gap: product count / join date of the shop. Defaults to product.seller. */
  seller?: SellerSummary
  signedIn: boolean
  /** Signed in with a non-customer portal session (seller/admin) viewing the public storefront. */
  nonCustomerRole?: 'seller' | 'admin'
  /** Customer banned after paying (UC-A03): "Mua ngay" disabled (UC-B10); adding to cart still allowed. */
  paymentBlocked?: boolean
  /** POST /cart/items. Resolve with an error message, or nothing on success. */
  onAddToCart: (quantity: number) => Promise<string | void>
  /** UC-B10: go to II.7b with this product only (the integrator navigates). */
  onBuyNow: (quantity: number) => void
  /** GET /products/{id}/reviews */
  reviews: Review[]
  reviewSummary?: ReviewSummary
  reviewsMeta?: PageMeta
  reviewFilter?: ReviewFilter
  onReviewFilterChange: (filter: ReviewFilter) => void
  onReviewsPageChange: (page: number) => void
  reviewsLoading?: boolean
  /** GET /products/{id}/related — block hidden when empty (F01, "Could"). */
  related: ProductCardData[]
  /** GET /products/{id}/alternatives — shown when product is out of stock and list is non-empty. */
  alternatives?: ProductCardData[]
  /** Mock/preview only: icon instead of missing photos. */
  placeholderFor?: (productId: string, size?: number) => ReactNode
}

/**
 * II.4 Chi tiết sản phẩm · UC-B01, B03, B10, C01, F01.
 * - Guests pressing "Thêm vào giỏ" / "Mua ngay" go to I.3 and come back here
 *   with the chosen quantity (`?qty=`), without ordering automatically (UC-B10).
 * - Out of stock: "Hết hàng" replaces the stock count; can still be added to
 *   the cart but not bought now.
 * - No size/colour variants, vouchers, shipping options or chat.
 */
export default function ProductDetailScreen(props: ProductDetailScreenProps) {
  const links = useCustomerLinks()
  if (!props.product) {
    return (
      <PageContainer className="py-16">
        <EmptyState
          icon={<IconPhoto size={26} />}
          title="Sản phẩm không tồn tại"
          description="Sản phẩm đã ngừng bán hoặc đường dẫn không đúng."
          action={
            <AppLink href={links.home} className={buttonClasses({ variant: 'secondary', size: 's' })}>
              Về trang chủ
            </AppLink>
          }
        />
      </PageContainer>
    )
  }
  return <ProductDetail {...props} product={props.product} />
}

function ProductDetail({
  product,
  seller = product.seller,
  signedIn,
  nonCustomerRole,
  paymentBlocked = false,
  onAddToCart,
  onBuyNow,
  reviews,
  reviewSummary,
  reviewsMeta,
  reviewFilter,
  onReviewFilterChange,
  onReviewsPageChange,
  reviewsLoading,
  related,
  alternatives = [],
  placeholderFor,
}: ProductDetailScreenProps & { product: ProductDetail }) {
  const links = useCustomerLinks()
  const navigate = useNavigate()
  const location = useLocation()
  const outOfStock = product.stockStatus === 'OUT_OF_STOCK' || product.availableQuantity <= 0
  const maxQty = Math.max(1, outOfStock ? product.maxPerOrder : Math.min(product.availableQuantity, product.maxPerOrder))
  const [params] = useSearchParams()
  const [quantity, setQuantity] = useState(() => Math.min(maxQty, Math.max(1, Number(params.get('qty')) || 1)))
  const [adding, setAdding] = useState(false)
  const [cartMessage, setCartMessage] = useState<{ ok: boolean; text: string }>()

  const onAddToCartRef = useRef(onAddToCart)
  const onBuyNowRef = useRef(onBuyNow)
  useEffect(() => {
    onAddToCartRef.current = onAddToCart
    onBuyNowRef.current = onBuyNow
  })

  useEffect(() => {
    if (!signedIn) {
      clearPendingProductAction(product.productId)
      return
    }
    const pending = consumePendingProductAction(product.productId)
    if (!pending) return

    const qty = Math.min(maxQty, Math.max(1, pending.quantity))
    if (pending.type === 'add-to-cart') {
      void Promise.resolve().then(async () => {
        setQuantity(qty)
        setAdding(true)
        setCartMessage(undefined)
        const error = await onAddToCartRef.current(qty)
        setAdding(false)
        setCartMessage(error ? { ok: false, text: error } : { ok: true, text: `Đã thêm ${qty} sản phẩm vào giỏ.` })
      })
      return
    }

    void Promise.resolve().then(() => {
      setQuantity(qty)
      if (outOfStock) {
        setCartMessage({ ok: false, text: 'Sản phẩm hiện đã hết hàng.' })
        return
      }
      if (paymentBlocked) {
        setCartMessage({ ok: false, text: 'Tài khoản đang bị hạn chế thanh toán nên không thể mua ngay.' })
        return
      }
      onBuyNowRef.current(qty)
    })
  }, [signedIn, product.productId, maxQty, outOfStock, paymentBlocked])

  /** Guests: remember the interrupted action + page, sign in first, then resume. */
  const requireSignIn = (action: 'add-to-cart' | 'buy-now') => {
    if (signedIn) return false
    if (nonCustomerRole) {
      const label = nonCustomerRole === 'seller' ? 'người bán' : 'quản trị viên'
      setCartMessage({
        ok: false,
        text: `Bạn đang đăng nhập bằng tài khoản ${label}. Vui lòng dùng tài khoản khách hàng để đặt mua sản phẩm.`,
      })
      return true
    }
    const back = new URLSearchParams(location.search)
    back.set('qty', String(quantity))
    const from = `${location.pathname}?${back}`
    savePendingProductAction({ type: action, productId: product.productId, quantity })
    navigate(buildAuthHref(links.login, from, 'customer'), { state: { from } })
    return true
  }

  const addToCart = async () => {
    if (requireSignIn('add-to-cart')) return
    setAdding(true)
    setCartMessage(undefined)
    const error = await onAddToCart(quantity)
    setAdding(false)
    setCartMessage(error ? { ok: false, text: error } : { ok: true, text: `Đã thêm ${quantity} sản phẩm vào giỏ.` })
  }

  const ratingCount = reviewSummary?.ratingCount ?? product.ratingCount
  const rating = reviewSummary?.ratingAverage ?? product.ratingAverage

  return (
    <PageContainer className="flex flex-col gap-8 pb-14 pt-5">
      <nav aria-label="Đường dẫn" className="flex flex-wrap items-center gap-2 text-small text-text-3">
        <AppLink href={links.home} className="hover:text-text">
          Trang chủ
        </AppLink>
        <span aria-hidden>/</span>
        <AppLink href={links.search({ categoryId: product.category.categoryId })} className="hover:text-text">
          {product.category.categoryName}
        </AppLink>
        <span aria-hidden>/</span>
        <span aria-current="page" className="text-text-2">
          {product.productName}
        </span>
      </nav>

      {/* 7-col Gallery + 5-col Sticky Buy Box */}
      <div className="grid grid-cols-1 gap-7 lg:grid-cols-12 lg:items-start">
        <Gallery product={product} placeholderFor={placeholderFor} />

        <section className="flex min-w-0 flex-col rounded-2xl border border-line bg-surface p-5 lg:sticky lg:top-[76px] lg:col-span-5">
          <div className="flex flex-wrap items-center gap-2">
            <Tag>{product.category.categoryName}</Tag>
            {ratingCount > 0 && (
              <a
                href="#reviews"
                className="flex items-center gap-1.5 text-small text-text-2 transition-colors hover:text-text"
              >
                <IconStarFilled aria-hidden size={14} className="text-star" />
                <span className="font-semibold tabular-nums text-text">{formatRating(rating)}</span>
                <span aria-hidden className="text-text-3">
                  ·
                </span>
                <span className="tabular-nums">{ratingCount} đánh giá</span>
              </a>
            )}
          </div>

          <h1 className="mt-2.5 text-h1 text-text">{product.productName}</h1>

          <div className="mt-4 rounded-xl bg-soft px-4 py-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-price-l tabular-nums text-text">{formatVnd(product.priceVnd)}</p>
              <span className="shrink-0 whitespace-nowrap rounded-full bg-[var(--color-hero)] px-2.5 py-0.5 text-[11px] font-semibold text-[#18181b]">
                Miễn phí VC
              </span>
            </div>
            <p className="mt-0.5 text-caption text-text-3">Giá đã bao gồm mọi chi phí. Miễn phí vận chuyển.</p>
          </div>

          <dl className="mt-4 border-t border-line">
            <div className="flex flex-wrap items-center gap-y-1.5 border-b border-line py-3.5">
              <dt className="w-[104px] text-small text-text-3">Người bán</dt>
              <dd className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
                <AppLink href={links.seller(seller.sellerId)} className="truncate text-body font-semibold text-text hover:text-accent hover:underline">
                  {seller.sellerName}
                </AppLink>
                <Tag tone="green">Đã duyệt</Tag>
              </dd>
            </div>
            <div className="flex flex-wrap items-center gap-y-1.5 border-b border-line py-3.5">
              <dt className="w-[104px] text-small text-text-3">Số lượng</dt>
              <dd className="flex flex-wrap items-center gap-3">
                <QtyStepper value={quantity} onChange={setQuantity} max={maxQty} />
                {outOfStock ? (
                  <Tag>Hết hàng</Tag>
                ) : (
                  <span className="text-small tabular-nums text-text-3">Còn {product.availableQuantity} sản phẩm</span>
                )}
              </dd>
            </div>
          </dl>

          <div className="mt-5 flex flex-col gap-2.5 sm:flex-row">
            <Button
              variant="secondary"
              size="l"
              className="flex-1"
              icon={<IconShoppingBagPlus size={19} />}
              loading={adding}
              onClick={addToCart}
            >
              Thêm vào giỏ
            </Button>
            <Button
              variant="dark"
              size="l"
              className="flex-1"
              disabled={outOfStock || paymentBlocked}
              title={outOfStock ? 'Sản phẩm đang hết hàng' : paymentBlocked ? 'Tài khoản đang bị hạn chế thanh toán' : undefined}
              onClick={() => !requireSignIn('buy-now') && onBuyNow(quantity)}
            >
              Mua ngay
            </Button>
          </div>

          {cartMessage && (
            <Alert tone={cartMessage.ok ? 'success' : 'danger'} className="mt-3 flex items-center gap-2">
              {cartMessage.ok && <IconCircleCheck aria-hidden size={18} className="shrink-0" />}
              <span className="flex-1">{cartMessage.text}</span>
              {cartMessage.ok && (
                <AppLink href={links.cart} className="whitespace-nowrap font-medium underline">
                  Xem giỏ hàng
                </AppLink>
              )}
            </Alert>
          )}

          <p className="mt-4 flex items-start gap-2.5 rounded-xl border border-[var(--color-hero-border)] bg-[var(--color-hero-soft)] px-3.5 py-3 text-small text-text-2">
            <IconShieldCheck aria-hidden size={18} className="mt-0.5 shrink-0 text-accent" />
            Đơn được giao trong tối đa 7 ngày. Nếu người bán không xử lý kịp, đơn tự hủy và bạn được hoàn tiền.
          </p>
        </section>
      </div>

      {outOfStock && alternatives.length > 0 && (
        <section
          aria-labelledby="alternatives"
          className="flex flex-col gap-3 rounded-2xl border border-[var(--color-hero-border)] bg-[var(--color-hero-soft)] p-5"
        >
          <div>
            <h2 id="alternatives" className="text-h2 text-text">
              Gợi ý thay thế đang còn hàng
            </h2>
            <p className="mt-0.5 text-small text-text-2">
              Sản phẩm này hiện tạm hết hàng — tham khảo các lựa chọn tương tự còn hàng:
            </p>
          </div>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-5">
            {alternatives.slice(0, 5).map((item) => (
              <ProductCard key={item.productId} product={item} placeholder={placeholderFor?.(item.productId)} />
            ))}
          </div>
        </section>
      )}

      <section aria-label="Người bán" className="flex flex-wrap items-center gap-4 rounded-card border border-line bg-surface px-5 py-4">
        <Avatar size="l" initials={shopInitials(seller.sellerName)} imageUrl={seller.logoUrl} tone={toneFor(seller.sellerId)} />
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <p className="text-h3 text-text">{seller.sellerName}</p>
          <p className="text-small text-text-3">
            {[
              seller.description,
              seller.productCount != null && `${seller.productCount} sản phẩm`,
              seller.joinedAt && `Tham gia ${formatMonthYear(seller.joinedAt)}`,
            ]
              .filter(Boolean)
              .join(' · ')}
          </p>
        </div>
        <AppLink href={links.seller(seller.sellerId)} className={buttonClasses({ variant: 'secondary', size: 's' })}>
          Xem shop
        </AppLink>
      </section>

      <div className="flex flex-col gap-10 lg:flex-row">
        <div className="flex min-w-0 flex-1 flex-col gap-4">
          <h2 className="text-h2 text-text">Mô tả sản phẩm</h2>
          <p className="whitespace-pre-line text-body text-text-2">{product.description}</p>

          <h2 id="reviews" className="scroll-mt-24 pt-6 text-h2 text-text">
            Đánh giá
          </h2>
          <div role="group" aria-label="Lọc đánh giá" className="flex flex-wrap gap-2">
            <Chip active={reviewFilter === undefined} onClick={() => onReviewFilterChange(undefined)}>
              Tất cả
            </Chip>
            {([5, 4, 3, 2, 1] as const).map((star) => (
              <Chip key={star} active={reviewFilter === star} onClick={() => onReviewFilterChange(star)}>
                {star} sao
              </Chip>
            ))}
            {/* API gap: GET /reviews filters by rating only; "with media" needs a backend param. */}
            <Chip active={reviewFilter === 'media'} onClick={() => onReviewFilterChange('media')}>
              Có ảnh/video
            </Chip>
          </div>
          <ReviewList reviews={reviews} loading={reviewsLoading} />
          {reviewsMeta && <Pagination page={reviewsMeta.page} totalPages={reviewsMeta.totalPages} onPageChange={onReviewsPageChange} />}
        </div>

        {reviewSummary && reviewSummary.ratingCount > 0 && <RatingSummary summary={reviewSummary} />}
      </div>

      {related.length > 0 && (
        <section aria-labelledby="related" className="flex flex-col gap-4 border-t border-line pt-6">
          <h2 id="related" className="text-h2 text-text">
            Có thể bạn cũng thích
          </h2>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-5">
            {related.slice(0, 5).map((item) => (
              <ProductCard key={item.productId} product={item} placeholder={placeholderFor?.(item.productId)} />
            ))}
          </div>
        </section>
      )}
    </PageContainer>
  )
}

/** Main media (7-col) + compact horizontal thumbnails ("+N" for the rest). Videos play inline. */
function Gallery({
  product,
  placeholderFor,
}: {
  product: ProductDetail
  placeholderFor?: (productId: string, size?: number) => ReactNode
}) {
  const media: MediaItem[] = product.media.length
    ? [...product.media].sort((a, b) => Number(b.isCover) - Number(a.isCover) || a.sortOrder - b.sortOrder)
    : [{ mediaType: 'IMAGE', url: product.coverImageUrl ?? '', sortOrder: 0, isCover: true }]
  const [index, setIndex] = useState(0)
  const [showAll, setShowAll] = useState(false)
  const current = media[Math.min(index, media.length - 1)]
  const visible = showAll || media.length <= 6 ? media : media.slice(0, 5)
  const hidden = media.length - visible.length

  return (
    <div className="flex min-w-0 flex-col gap-3 lg:col-span-7">
      {current.mediaType === 'VIDEO' && current.url ? (
        <video key={current.url} src={current.url} controls className="aspect-[4/3] w-full rounded-2xl bg-soft object-contain" />
      ) : (
        <ProductImage
          src={current.url || null}
          alt={product.productName}
          className="aspect-[4/3] w-full rounded-2xl bg-soft"
          placeholder={
            current.mediaType === 'VIDEO' ? <IconPlayerPlay size={96} /> : placeholderFor?.(product.productId, 140)
          }
          iconSize={96}
        />
      )}
      {media.length > 1 && (
        <div className="grid grid-cols-6 gap-2">
          {visible.map((item, i) => (
            <button
              key={`${item.url}-${i}`}
              type="button"
              aria-label={`${item.mediaType === 'VIDEO' ? 'Video' : 'Ảnh'} ${i + 1}`}
              aria-pressed={i === index}
              onClick={() => setIndex(i)}
              className={cn(
                'overflow-hidden rounded-xl border-2 transition-colors',
                i === index ? 'border-text' : 'border-transparent hover:border-line-strong',
              )}
            >
              <ProductImage
                src={item.mediaType === 'IMAGE' ? item.url || null : null}
                className="aspect-[4/3] w-full rounded-[9px]"
                placeholder={item.mediaType === 'VIDEO' ? <IconPlayerPlay size={26} /> : placeholderFor?.(product.productId, 26)}
                iconSize={26}
              />
            </button>
          ))}
          {hidden > 0 && (
            <button
              type="button"
              onClick={() => setShowAll(true)}
              className="flex aspect-[4/3] items-center justify-center rounded-xl bg-soft text-small font-semibold tabular-nums text-text-2 transition-colors hover:bg-soft-2 hover:text-text"
            >
              +{hidden}
            </button>
          )}
        </div>
      )}
    </div>
  )
}

function Stars({ rating, size = 13 }: { rating: number; size?: number }) {
  return (
    <span role="img" aria-label={`${rating} trên 5 sao`} className="flex gap-0.5 text-star">
      {[1, 2, 3, 4, 5].map((i) =>
        i <= rating ? <IconStarFilled key={i} size={size} /> : <IconStar key={i} size={size} className="text-line-strong" />,
      )}
    </span>
  )
}

function ReviewList({ reviews, loading }: { reviews: Review[]; loading?: boolean }) {
  if (loading) {
    return (
      <div aria-busy className="flex flex-col">
        {[0, 1].map((i) => (
          <div key={i} className="flex animate-pulse flex-col gap-2 border-t border-line py-5">
            <span className="h-4 w-48 rounded bg-soft" />
            <span className="ml-10 h-3 w-72 max-w-full rounded bg-soft" />
          </div>
        ))}
      </div>
    )
  }
  if (reviews.length === 0) {
    return <p className="border-t border-line py-8 text-center text-body text-text-3">Chưa có đánh giá phù hợp.</p>
  }
  return (
    <ul className="flex flex-col">
      {reviews.map((review) => (
        <li key={review.reviewId} className="flex flex-col gap-2.5 border-t border-line py-5">
          <div className="flex items-center gap-2.5">
            <Avatar initials={initials(review.reviewerDisplayName).slice(0, 1)} tone="gray" />
            <span className="text-body font-medium text-text">{review.reviewerDisplayName}</span>
            <Stars rating={review.rating} />
            <time dateTime={review.createdAt} className="ml-auto text-caption tabular-nums text-text-3">
              {formatDate(review.createdAt)}
            </time>
          </div>
          <div className="flex flex-col gap-2.5 pl-10">
            {review.content && <p className="text-body text-text">{review.content}</p>}
            {review.media.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {review.media.map((item, i) =>
                  item.mediaType === 'VIDEO' ? (
                    <a
                      key={i}
                      href={item.url || undefined}
                      target="_blank"
                      rel="noreferrer"
                      aria-label="Xem video"
                      className="flex size-16 items-center justify-center rounded-[10px] bg-soft text-placeholder"
                    >
                      <IconPlayerPlay size={20} />
                    </a>
                  ) : (
                    <ProductImage key={i} src={item.url || null} className="size-16 rounded-[10px]" iconSize={20} />
                  ),
                )}
              </div>
            )}
          </div>
        </li>
      ))}
    </ul>
  )
}

function RatingSummary({ summary }: { summary: ReviewSummary }) {
  const total = Math.max(1, summary.ratingCount)
  return (
    <aside aria-label="Tổng quan đánh giá" className="flex h-fit w-full shrink-0 flex-col gap-1.5 rounded-card border border-line bg-surface p-6 lg:w-[340px]">
      <p className="flex items-baseline gap-1.5">
        <span className="text-display tabular-nums text-text">{formatRating(summary.ratingAverage)}</span>
        <span className="text-body text-text-3">/ 5</span>
      </p>
      <p className="text-small tabular-nums text-text-3">Từ {summary.ratingCount} đánh giá đã mua hàng</p>
      <ul className="flex flex-col gap-2 pt-2">
        {(['5', '4', '3', '2', '1'] as const).map((star) => (
          <li key={star} className="flex items-center gap-2.5 text-caption tabular-nums">
            <span className="w-3 text-text">{star}</span>
            <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-soft">
              <span className="block h-full rounded-full bg-text" style={{ width: `${(summary.countByStar[star] / total) * 100}%` }} />
            </span>
            <span className="w-6 text-right text-text-3">{summary.countByStar[star]}</span>
          </li>
        ))}
      </ul>
    </aside>
  )
}
