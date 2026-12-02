import {
  IconCircleCheck,
  IconInfoCircle,
  IconPhoto,
  IconPlayerPlay,
  IconShoppingBagPlus,
  IconStar,
  IconStarFilled,
} from '@tabler/icons-react'
import { useState, type ReactNode } from 'react'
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

  /** Guests: sign in first, then come back to this page (II.4 note). */
  const requireSignIn = () => {
    if (signedIn) return false
    const back = new URLSearchParams(location.search)
    back.set('qty', String(quantity))
    navigate(links.login, { state: { from: `${location.pathname}?${back}` } })
    return true
  }

  const addToCart = async () => {
    if (requireSignIn()) return
    setAdding(true)
    setCartMessage(undefined)
    const error = await onAddToCart(quantity)
    setAdding(false)
    setCartMessage(error ? { ok: false, text: error } : { ok: true, text: `Đã thêm ${quantity} sản phẩm vào giỏ.` })
  }

  const ratingCount = reviewSummary?.ratingCount ?? product.ratingCount
  const rating = reviewSummary?.ratingAverage ?? product.ratingAverage

  return (
    <PageContainer className="flex flex-col gap-8 pb-14 pt-6">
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

      <div className="flex flex-col gap-8 lg:flex-row lg:gap-14">
        <Gallery product={product} placeholderFor={placeholderFor} />

        <section className="flex min-w-0 flex-1 flex-col">
          <div>
            <Tag>{product.category.categoryName}</Tag>
          </div>
          <div className="flex flex-col gap-2.5 pt-2.5">
            <h1 className="text-h1 text-text">{product.productName}</h1>
            {ratingCount > 0 && (
              <p className="flex items-center gap-2 text-body">
                <IconStar aria-hidden size={16} className="text-star" />
                <span className="font-medium text-text">{formatRating(rating)}</span>
                <span aria-hidden className="text-text-3">
                  ·
                </span>
                <a href="#reviews" className="text-text-2 hover:text-text">
                  {ratingCount} đánh giá
                </a>
              </p>
            )}
          </div>
          <div className="flex flex-col gap-1 py-[26px]">
            <p className="text-price-l text-text">{formatVnd(product.priceVnd)}</p>
            <p className="text-small text-text-3">Giá đã bao gồm mọi chi phí. Miễn phí vận chuyển.</p>
          </div>

          <dl className="border-t border-line">
            <div className="flex flex-wrap items-center gap-y-2 border-b border-line py-4">
              <dt className="w-[120px] text-small text-text-3">Người bán</dt>
              <dd className="flex items-center gap-2.5">
                <AppLink href={links.seller(seller.sellerId)} className="text-body font-medium text-text hover:underline">
                  {seller.sellerName}
                </AppLink>
                <Tag tone="green">Đã duyệt</Tag>
              </dd>
            </div>
            <div className="flex flex-wrap items-center gap-y-2 border-b border-line py-4">
              <dt className="w-[120px] text-small text-text-3">Số lượng</dt>
              <dd className="flex items-center gap-3.5">
                <QtyStepper value={quantity} onChange={setQuantity} max={maxQty} />
                {outOfStock ? (
                  <Tag>Hết hàng</Tag>
                ) : (
                  <span className="text-small text-text-3">Còn {product.availableQuantity} sản phẩm</span>
                )}
              </dd>
            </div>
          </dl>

          <div className="flex flex-col gap-3 pb-[18px] pt-6 sm:flex-row">
            <Button
              variant="secondary"
              size="l"
              className="flex-1"
              icon={<IconShoppingBagPlus size={20} />}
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
              onClick={() => !requireSignIn() && onBuyNow(quantity)}
            >
              Mua ngay
            </Button>
          </div>
          {cartMessage && (
            <Alert tone={cartMessage.ok ? 'success' : 'danger'} className="mb-3 flex items-center gap-2">
              {cartMessage.ok && <IconCircleCheck aria-hidden size={18} className="shrink-0" />}
              <span className="flex-1">{cartMessage.text}</span>
              {cartMessage.ok && (
                <AppLink href={links.cart} className="font-medium underline">
                  Xem giỏ hàng
                </AppLink>
              )}
            </Alert>
          )}
          <p className="flex items-start gap-2.5 rounded-xl bg-soft px-4 py-3 text-small text-text-2">
            <IconInfoCircle aria-hidden size={18} className="shrink-0" />
            Đơn được giao trong tối đa 7 ngày. Nếu người bán không xử lý kịp, đơn tự hủy và bạn được hoàn tiền.
          </p>
        </section>
      </div>

      <section aria-label="Người bán" className="flex flex-wrap items-center gap-4 rounded-card border border-line bg-surface px-6 py-5">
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
        <section aria-labelledby="related" className="flex flex-col gap-5 pt-2">
          <h2 id="related" className="text-h2 text-text">
            Có thể bạn cũng thích
          </h2>
          <div className="grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3 md:gap-x-6 lg:grid-cols-4">
            {related.slice(0, 4).map((item) => (
              <ProductCard key={item.productId} product={item} placeholder={placeholderFor?.(item.productId)} />
            ))}
          </div>
        </section>
      )}
    </PageContainer>
  )
}

/** Main media + up to 5 thumbnails ("+N" for the rest). Videos play inline. */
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
  const visible = showAll || media.length <= 5 ? media : media.slice(0, 4)
  const hidden = media.length - visible.length

  return (
    <div className="flex w-full shrink-0 flex-col gap-3 lg:w-[560px]">
      {current.mediaType === 'VIDEO' && current.url ? (
        <video key={current.url} src={current.url} controls className="aspect-square w-full rounded-[20px] bg-soft object-contain" />
      ) : (
        <ProductImage
          src={current.url || null}
          alt={product.productName}
          className="aspect-square w-full rounded-[20px]"
          placeholder={
            current.mediaType === 'VIDEO' ? <IconPlayerPlay size={120} /> : placeholderFor?.(product.productId, 179)
          }
          iconSize={120}
        />
      )}
      {media.length > 1 && (
        <div className="grid grid-cols-5 gap-2.5">
          {visible.map((item, i) => (
            <button
              key={`${item.url}-${i}`}
              type="button"
              aria-label={`${item.mediaType === 'VIDEO' ? 'Video' : 'Ảnh'} ${i + 1}`}
              aria-pressed={i === index}
              onClick={() => setIndex(i)}
              className={cn('overflow-hidden rounded-xl border-2', i === index ? 'border-text' : 'border-transparent')}
            >
              <ProductImage
                src={item.mediaType === 'IMAGE' ? item.url || null : null}
                className="aspect-square w-full rounded-[10px]"
                placeholder={item.mediaType === 'VIDEO' ? <IconPlayerPlay size={33} /> : placeholderFor?.(product.productId, 33)}
                iconSize={33}
              />
            </button>
          ))}
          {hidden > 0 && (
            <button
              type="button"
              onClick={() => setShowAll(true)}
              className="flex aspect-square items-center justify-center rounded-xl bg-soft text-body font-medium text-text-2 hover:text-text"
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
            <time dateTime={review.createdAt} className="ml-auto text-caption text-text-3">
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
    <aside aria-label="Tổng quan đánh giá" className="flex h-fit w-full shrink-0 flex-col gap-1.5 rounded-card border border-line bg-surface p-6 lg:w-[360px]">
      <p className="flex items-baseline gap-1.5">
        <span className="text-display text-text">{formatRating(summary.ratingAverage)}</span>
        <span className="text-body text-text-3">/ 5</span>
      </p>
      <p className="text-small text-text-3">Từ {summary.ratingCount} đánh giá đã mua hàng</p>
      <ul className="flex flex-col gap-2 pt-2">
        {(['5', '4', '3', '2', '1'] as const).map((star) => (
          <li key={star} className="flex items-center gap-2.5 text-caption">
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
