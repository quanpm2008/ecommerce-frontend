import { useState } from 'react'
import { useLocation, useNavigate, useParams, useSearchParams } from 'react-router'
import { PageContainer, useCustomerLinks } from '../components/customer'
import { CartScreen } from '../features/cart'
import { ProductDetailScreen, type ReviewFilter } from '../features/catalog'
import { CheckoutScreen } from '../features/checkout'
import { placeholderFor } from './mocks/catalog'
import {
  addresses,
  addToCart,
  getCart,
  getProductDetail,
  listRelated,
  listReviews,
  placeOrder,
  previewCheckout,
  removeLines,
  reviewSummary,
  scenario,
  sellerOf,
  setQuantity,
  type CheckoutRequest,
} from './mocks/shopping'
import { useMockQuery } from './useMockQuery'

/**
 * Batch 2 routes of the section II preview (II.4, II.6, II.7, II.7b).
 * Each one plays the integrator: read params, call the mock API, pass props.
 */
export function ProductRoute({ signedIn, paymentBlocked }: { signedIn: boolean; paymentBlocked: boolean }) {
  const { productId = '' } = useParams()
  const navigate = useNavigate()
  const [filter, setFilter] = useState<ReviewFilter>()
  const [page, setPage] = useState(1)
  const product = useMockQuery(`product-${productId}`, () => getProductDetail(productId))
  const reviews = useMockQuery(`reviews-${productId}-${filter}-${page}`, () => listReviews(productId, filter, page))
  const related = useMockQuery(`related-${productId}`, () => listRelated(productId))

  if (product.loading) return <PageContainer className="py-16 text-center text-body text-text-3">Đang tải…</PageContainer>
  const detail = product.data ?? null
  return (
    <ProductDetailScreen
      key={productId}
      product={detail}
      seller={detail ? sellerOf(detail.sellerId) : undefined}
      signedIn={signedIn}
      paymentBlocked={paymentBlocked}
      onAddToCart={(quantity) => addToCart(productId, quantity)}
      onBuyNow={(quantity) => navigate('/checkout', { state: { buyNow: { productId, quantity } } })}
      reviews={reviews.data?.data ?? []}
      reviewsMeta={reviews.data?.meta}
      reviewSummary={productId === 'p-1' ? reviewSummary : undefined}
      reviewFilter={filter}
      onReviewFilterChange={(next) => {
        setFilter(next)
        setPage(1)
      }}
      onReviewsPageChange={setPage}
      reviewsLoading={reviews.loading}
      related={related.data ?? []}
      placeholderFor={placeholderFor}
    />
  )
}

export function CartRoute({ signedIn }: { signedIn: boolean }) {
  const navigate = useNavigate()
  const links = useCustomerLinks()
  const [version, setVersion] = useState(0)
  // Keep showing the last cart while a mutation refetches (no skeleton flash).
  const cart = useMockQuery(`cart-${version}`, getCart, { keepPrevious: true })

  if (!signedIn) {
    return (
      <PageContainer className="py-16 text-center text-body text-text-2">
        Giỏ hàng chỉ dùng khi đã đăng nhập — ứng dụng thật sẽ chuyển tới {links.login}.
      </PageContainer>
    )
  }
  const refresh = async (action: Promise<string | void>) => {
    const error = await action
    setVersion((v) => v + 1)
    return error
  }
  return (
    <CartScreen
      cart={cart.data}
      loading={!cart.data && cart.loading}
      error={cart.error}
      onRetry={cart.retry}
      maxPerLine={10}
      onQuantityChange={(id, quantity) => refresh(setQuantity(id, quantity))}
      onRemove={(ids) => refresh(removeLines(ids))}
      onCheckout={(cartItemIds) => navigate('/checkout', { state: { cartItemIds } })}
      placeholderFor={placeholderFor}
    />
  )
}

/** location.state carries the request; ?demo=cart|buynow opens a sample from the toolbar. */
export function CheckoutRoute() {
  const location = useLocation()
  const navigate = useNavigate()
  const links = useCustomerLinks()
  const [params] = useSearchParams()
  const demo = params.get('demo')
  const request: CheckoutRequest =
    (location.state as CheckoutRequest | null) ??
    (demo === 'buynow' ? { buyNow: { productId: 'p-1', quantity: 1 } } : { cartItemIds: ['ci-1', 'ci-2', 'ci-3'] })
  const preview = useMockQuery(`checkout-${location.key}`, () => previewCheckout(request))

  return (
    <CheckoutScreen
      preview={preview.data}
      loading={preview.loading}
      error={preview.error}
      onRetry={preview.retry}
      addresses={scenario.noAddress ? [] : addresses}
      onPlaceOrder={async () => {
        const result = await placeOrder(request)
        if ('sessionId' in result) {
          navigate(links.checkout(result.sessionId)) // → II.9b (batch 3)
          return
        }
        return result
      }}
      placeholderFor={placeholderFor}
    />
  )
}
