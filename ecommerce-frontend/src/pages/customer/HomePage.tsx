import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { HomeScreen } from '../../features/catalog'
import * as catalogApi from '../../services/api/catalog'
import { ApiError } from '../../services/api/client'
import * as identityApi from '../../services/api/identity'
import type { ProductCard } from '../../types'
import { clearRecentlyViewed, loadRecentlyViewed } from '../../utils/recentlyViewed'

const retryTransient503 = (count: number, error: unknown) => error instanceof ApiError && error.status === 503 && count < 2

/** II.1 Trang chủ · UC-B01 */
export default function HomePage() {
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const page = Math.max(1, Number(params.get('page') ?? '1') || 1)
  const [recentlyViewed, setRecentlyViewed] = useState<ProductCard[]>(() => loadRecentlyViewed())

  const categories = useQuery({
    queryKey: ['catalog', 'categories'],
    queryFn: catalogApi.listCategories,
    staleTime: 5 * 60_000,
  })

  const products = useQuery({
    queryKey: ['catalog', 'products', { page, size: 15, sort: 'createdAt,desc' }],
    queryFn: () => catalogApi.listProducts({ page, size: 15, sort: 'createdAt,desc' }),
  })

  const bestSelling = useQuery({
    queryKey: ['catalog', 'products', 'home-best-selling', { size: 10, minSoldCount: 1 }],
    queryFn: () => catalogApi.listProducts({ page: 1, size: 10, sort: 'soldCount,desc', minSoldCount: 1 }),
    staleTime: 60_000,
    retry: retryTransient503,
    retryDelay: (attempt) => 800 * (attempt + 1),
  })

  const topRated = useQuery({
    queryKey: ['catalog', 'products', 'home-top-rated', { size: 10, minRating: 4 }],
    queryFn: () => catalogApi.listProducts({ page: 1, size: 10, sort: 'ratingAverage,desc', minRating: 4 }),
    staleTime: 60_000,
    retry: retryTransient503,
    retryDelay: (attempt) => 800 * (attempt + 1),
  })

  const sellers = useQuery({
    queryKey: ['identity', 'sellers', { page: 1, size: 6 }],
    queryFn: () => identityApi.listPublicSellers({ page: 1, size: 6 }),
    staleTime: 5 * 60_000,
  })

  return (
    <HomeScreen
      categories={categories.data ?? []}
      products={products.data?.data ?? []}
      bestSellingProducts={bestSelling.data?.data ?? []}
      bestSellingLoading={bestSelling.isPending}
      topRatedProducts={topRated.data?.data ?? []}
      topRatedLoading={topRated.isPending}
      recentlyViewed={recentlyViewed}
      onClearRecentlyViewed={() => {
        clearRecentlyViewed()
        setRecentlyViewed([])
      }}
      page={page}
      totalPages={products.data?.meta?.totalPages ?? 1}
      onPageChange={(nextPage) => {
        const next = new URLSearchParams(params)
        if (nextPage <= 1) next.delete('page')
        else next.set('page', String(nextPage))
        setParams(next)
        window.scrollTo({ top: 0, behavior: 'smooth' })
      }}
      sellers={sellers.data?.data ?? []}
      fetchSuggestions={catalogApi.searchProductSuggestions}
      onSearch={(q) => navigate(q ? `/search?q=${encodeURIComponent(q)}` : '/search')}
      loading={products.isPending}
      error={products.isError ? 'Không tải được danh sách sản phẩm. Vui lòng thử lại.' : undefined}
      onRetry={() => {
        void products.refetch()
        void bestSelling.refetch()
        void topRated.refetch()
        void categories.refetch()
        void sellers.refetch()
      }}
    />
  )
}
