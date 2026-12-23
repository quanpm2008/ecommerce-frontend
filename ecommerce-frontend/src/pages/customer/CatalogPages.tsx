import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router'
import { PageContainer } from '../../components/customer'
import {
  ProductDetailScreen,
  ProductSearchScreen,
  SellerScreen,
  SellerSearchScreen,
  type ReviewFilter,
} from '../../features/catalog'
import { ListError } from '../../features/catalog/components/ProductGrid'
import * as cartApi from '../../services/api/cart'
import * as catalogApi from '../../services/api/catalog'
import { ApiError } from '../../services/api/client'
import * as identityApi from '../../services/api/identity'
import { useSession } from '../../services/session'
import { isCustomerPaymentBlocked, type ProductQuery, type ProductSort } from '../../types'
import { recordRecentlyViewed } from '../../utils/recentlyViewed'

const VALID_SORTS = new Set<ProductSort>(['createdAt,desc', 'soldCount,desc', 'priceVnd,asc', 'priceVnd,desc', 'ratingAverage,desc'])

function parsePositiveInt(val: string | null): number | undefined {
  if (!val) return undefined
  const n = Number(val)
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : undefined
}

function parsePositiveNumber(val: string | null): number | undefined {
  if (!val) return undefined
  const n = Number(val)
  return Number.isFinite(n) && n > 0 ? n : undefined
}

/** II.2 Kết quả tìm kiếm sản phẩm & II.3 Kết quả tìm kiếm người bán */
export function SearchPage() {
  const [params, setParams] = useSearchParams()
  const tab = params.get('tab') === 'sellers' ? 'sellers' : 'products'
  const q = params.get('q') ?? undefined
  const page = parsePositiveInt(params.get('page')) ?? 1

  const sortRaw = params.get('sort') as ProductSort | null
  const query: ProductQuery = {
    q,
    categoryId: params.get('categoryId') ?? undefined,
    minPriceVnd: parsePositiveInt(params.get('minPriceVnd')),
    maxPriceVnd: parsePositiveInt(params.get('maxPriceVnd')),
    minSoldCount: parsePositiveInt(params.get('minSoldCount')),
    minRating: parsePositiveNumber(params.get('minRating')),
    sort: sortRaw && VALID_SORTS.has(sortRaw) ? sortRaw : undefined,
    page,
    size: 15,
  }

  const categories = useQuery({
    queryKey: ['catalog', 'categories'],
    queryFn: catalogApi.listCategories,
    staleTime: 5 * 60_000,
    enabled: tab === 'products',
  })

  const products = useQuery({
    queryKey: ['catalog', 'products', query],
    queryFn: () => catalogApi.listProducts(query),
    enabled: tab === 'products',
  })

  const relatedSellers = useQuery({
    queryKey: ['identity', 'sellers', { q, page: 1, size: 1 }],
    queryFn: () => identityApi.listPublicSellers({ q, page: 1, size: 1 }),
    enabled: tab === 'products' && Boolean(q),
  })

  const sellerSearch = useQuery({
    queryKey: ['identity', 'sellers', { q, page, size: 12 }],
    queryFn: () => identityApi.listPublicSellers({ q, page, size: 12 }),
    enabled: tab === 'sellers',
  })

  if (tab === 'sellers') {
    return (
      <SellerSearchScreen
        q={q}
        sellers={sellerSearch.data?.data ?? []}
        meta={sellerSearch.data?.meta}
        page={page}
        onPageChange={(nextPage) => {
          const next = new URLSearchParams(params)
          if (nextPage <= 1) next.delete('page')
          else next.set('page', String(nextPage))
          setParams(next)
          window.scrollTo({ top: 0, behavior: 'smooth' })
        }}
        loading={sellerSearch.isPending}
        error={sellerSearch.isError ? 'Không tải được danh sách người bán.' : undefined}
        onRetry={() => void sellerSearch.refetch()}
      />
    )
  }

  return (
    <ProductSearchScreen
      query={query}
      onQueryChange={(nextQuery) => {
        const next = new URLSearchParams()
        if (nextQuery.q) next.set('q', nextQuery.q)
        if (nextQuery.categoryId) next.set('categoryId', nextQuery.categoryId)
        if (nextQuery.minPriceVnd !== undefined) next.set('minPriceVnd', String(nextQuery.minPriceVnd))
        if (nextQuery.maxPriceVnd !== undefined) next.set('maxPriceVnd', String(nextQuery.maxPriceVnd))
        if (nextQuery.minSoldCount !== undefined) next.set('minSoldCount', String(nextQuery.minSoldCount))
        if (nextQuery.minRating !== undefined) next.set('minRating', String(nextQuery.minRating))
        if (nextQuery.sort) next.set('sort', nextQuery.sort)
        if (nextQuery.page && nextQuery.page > 1) next.set('page', String(nextQuery.page))
        setParams(next)
        window.scrollTo({ top: 0, behavior: 'smooth' })
      }}
      products={products.data?.data ?? []}
      meta={products.data?.meta}
      categories={categories.data ?? []}
      relatedSeller={relatedSellers.data?.data?.[0]}
      loading={products.isPending}
      error={products.isError ? 'Không tải được kết quả tìm kiếm.' : undefined}
      onRetry={() => void products.refetch()}
    />
  )
}

/** II.4 Chi tiết sản phẩm · UC-B01, B03, B10, C01 */
export function ProductDetailPage() {
  const { productId = '' } = useParams()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const current = useSession()
  const profile = current?.profile
  const accountType = current?.accountType ?? profile?.accountType
  const nonCustomerRole: 'seller' | 'admin' | undefined = !profile
    ? undefined
    : accountType === 'ADMIN' || profile.roles.includes('ADMIN')
      ? 'admin'
      : accountType === 'SELLER' || profile.roles.includes('SELLER') || profile.sellerProfile
        ? 'seller'
        : undefined
  const signedIn = Boolean(profile?.customerProfile && !nonCustomerRole)
  const paymentBlocked = signedIn && isCustomerPaymentBlocked(profile)

  const [reviewFilter, setReviewFilter] = useState<ReviewFilter>(undefined)
  const [reviewPage, setReviewPage] = useState(1)

  const detail = useQuery({
    queryKey: ['catalog', 'product', productId],
    queryFn: () => catalogApi.getProductDetail(productId),
    enabled: Boolean(productId),
    staleTime: 30_000,
    refetchOnWindowFocus: false,
    retry: (count, error) => !(error instanceof ApiError && error.status === 404) && count < 2,
    retryDelay: (attempt) => 800 * (attempt + 1),
  })

  useEffect(() => {
    if (detail.data) {
      recordRecentlyViewed(detail.data)
    }
  }, [detail.data])

  const ratingFilter = typeof reviewFilter === 'number' ? reviewFilter : undefined
  const reviews = useQuery({
    queryKey: ['catalog', 'reviews', productId, { rating: ratingFilter, page: reviewPage }],
    queryFn: () => catalogApi.listProductReviews(productId, { rating: ratingFilter, page: reviewPage, size: 10 }),
    enabled: Boolean(productId) && detail.isSuccess,
    staleTime: 30_000,
    refetchOnWindowFocus: false,
  })

  const related = useQuery({
    queryKey: ['catalog', 'related', productId],
    queryFn: () => catalogApi.listRelatedProducts(productId, 5),
    enabled: Boolean(productId) && detail.isSuccess,
    staleTime: 30_000,
    refetchOnWindowFocus: false,
  })

  const isOutOfStock = Boolean(
    detail.data && (detail.data.stockStatus === 'OUT_OF_STOCK' || detail.data.availableQuantity <= 0),
  )
  const alternatives = useQuery({
    queryKey: ['catalog', 'alternatives', productId],
    queryFn: () => catalogApi.listAlternativeProducts(productId, 5),
    enabled: Boolean(productId) && isOutOfStock,
    staleTime: 30_000,
    refetchOnWindowFocus: false,
  })

  const notFound = !detail.data && detail.error instanceof ApiError && detail.error.status === 404

  if (detail.isPending) {
    return (
      <PageContainer className="py-10" aria-busy>
        <div className="grid grid-cols-1 gap-8 md:grid-cols-2">
          <div className="aspect-square animate-pulse rounded-media bg-soft" />
          <div className="flex flex-col gap-4">
            <div className="h-8 w-3/4 animate-pulse rounded bg-soft" />
            <div className="h-10 w-1/3 animate-pulse rounded bg-soft" />
            <div className="h-32 animate-pulse rounded-card bg-soft" />
          </div>
        </div>
      </PageContainer>
    )
  }

  if (!detail.data && detail.isError && !notFound) {
    return (
      <PageContainer className="py-10">
        <ListError message="Không tải được thông tin sản phẩm." onRetry={() => void detail.refetch()} />
      </PageContainer>
    )
  }

  const filteredReviews =
    reviewFilter === 'media'
      ? (reviews.data?.data ?? []).filter((r) => r.media.length > 0)
      : (reviews.data?.data ?? [])

  return (
    <ProductDetailScreen
      key={productId}
      product={notFound ? null : (detail.data ?? null)}
      seller={detail.data?.seller}
      signedIn={signedIn}
      nonCustomerRole={nonCustomerRole}
      paymentBlocked={paymentBlocked}
      onAddToCart={async (qty) => {
        try {
          const updated = await cartApi.addCartItem(productId, qty)
          queryClient.setQueryData(['cart', 'full'], updated)
          queryClient.setQueryData(['cart', 'summary'], updated.summary)
        } catch (error) {
          if (error instanceof ApiError) {
            if (error.code === 'INSUFFICIENT_STOCK') return 'Số lượng vượt quá tồn kho khả dụng.'
            if (error.code === 'CART_LINE_LIMIT_EXCEEDED') return 'Giỏ hàng đã đạt giới hạn 50 sản phẩm.'
            if (error.code === 'QUANTITY_LIMIT_EXCEEDED') return 'Vượt quá giới hạn số lượng tối đa cho sản phẩm này.'
            return error.message || 'Không thêm được vào giỏ hàng.'
          }
          return 'Không thêm được vào giỏ hàng.'
        }
      }}
      onBuyNow={(qty) => {
        navigate(`/checkout?mode=buy-now&productId=${encodeURIComponent(productId)}&qty=${qty}`)
      }}
      reviews={filteredReviews}
      reviewSummary={reviews.data?.summary}
      reviewsMeta={reviews.data?.meta}
      reviewFilter={reviewFilter}
      onReviewFilterChange={(next) => {
        setReviewFilter(next)
        setReviewPage(1)
      }}
      onReviewsPageChange={setReviewPage}
      reviewsLoading={reviews.isPending}
      related={related.data ?? []}
      alternatives={alternatives.data ?? []}
    />
  )
}

/** II.5 Trang người bán · UC-B02 */
export function SellerStorePage() {
  const { sellerId = '' } = useParams()
  const [params, setParams] = useSearchParams()
  const page = parsePositiveInt(params.get('page')) ?? 1
  const sortRaw = params.get('sort') as ProductSort | null
  const sort = sortRaw && VALID_SORTS.has(sortRaw) ? sortRaw : undefined

  const seller = useQuery({
    queryKey: ['identity', 'seller', sellerId],
    queryFn: () => identityApi.getPublicSeller(sellerId),
    enabled: Boolean(sellerId),
    staleTime: 30_000,
    refetchOnWindowFocus: false,
    retry: (count, error) => !(error instanceof ApiError && error.status === 404) && count < 1,
  })

  const products = useQuery({
    queryKey: ['catalog', 'products', { sellerId, sort, page, size: 15 }],
    queryFn: () => catalogApi.listProducts({ sellerId, sort, page, size: 15 }),
    enabled: Boolean(sellerId) && seller.isSuccess,
  })

  const notFound = !seller.data && seller.error instanceof ApiError && seller.error.status === 404

  return (
    <SellerScreen
      seller={notFound ? null : (seller.data ?? null)}
      products={products.data?.data ?? []}
      meta={products.data?.meta}
      sort={sort}
      onSortChange={(nextSort) => {
        const next = new URLSearchParams(params)
        if (nextSort) next.set('sort', nextSort)
        else next.delete('sort')
        next.delete('page')
        setParams(next)
      }}
      page={page}
      onPageChange={(nextPage) => {
        const next = new URLSearchParams(params)
        if (nextPage <= 1) next.delete('page')
        else next.set('page', String(nextPage))
        setParams(next)
        window.scrollTo({ top: 0, behavior: 'smooth' })
      }}
      loading={(Boolean(sellerId) && seller.isPending) || (seller.isSuccess && products.isPending)}
      error={
        (seller.isError && !notFound) || products.isError
          ? 'Không tải được thông tin gian hàng. Vui lòng thử lại.'
          : undefined
      }
      onRetry={() => {
        void seller.refetch()
        void products.refetch()
      }}
    />
  )
}
