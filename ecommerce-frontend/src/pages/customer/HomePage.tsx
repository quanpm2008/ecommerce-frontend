import { useQuery } from '@tanstack/react-query'
import { useNavigate, useSearchParams } from 'react-router'
import { HomeScreen } from '../../features/catalog'
import * as catalogApi from '../../services/api/catalog'
import * as identityApi from '../../services/api/identity'

/** II.1 Trang chủ · UC-B01 */
export default function HomePage() {
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const page = Math.max(1, Number(params.get('page') ?? '1') || 1)

  const categories = useQuery({
    queryKey: ['catalog', 'categories'],
    queryFn: catalogApi.listCategories,
    staleTime: 5 * 60_000,
  })

  const products = useQuery({
    queryKey: ['catalog', 'products', { page, size: 15, sort: 'createdAt,desc' }],
    queryFn: () => catalogApi.listProducts({ page, size: 15, sort: 'createdAt,desc' }),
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
        void categories.refetch()
        void sellers.refetch()
      }}
    />
  )
}
