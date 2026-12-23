import { IconBox, IconBuildingStore, IconShieldCheck } from '@tabler/icons-react'
import type { ReactNode } from 'react'
import { PageContainer, useCustomerLinks } from '../../../components/customer'
import AppLink from '../../../components/ui/AppLink'
import Avatar from '../../../components/ui/Avatar'
import { toneFor } from '../../../components/ui/avatar-tone'
import { buttonClasses } from '../../../components/ui/button-styles'
import EmptyState from '../../../components/ui/EmptyState'
import { SellerCoverArt } from '../../../components/ui/GeometricArt'
import Pagination from '../../../components/ui/Pagination'
import type { PageMeta, ProductCard, ProductSort } from '../../../types'
import { formatMonthYear, formatRating, shopInitials } from '../../../utils/format'
import ProductGrid, { ListError } from '../components/ProductGrid'
import SortChips from '../components/SortChips'
import type { ListStatus, SellerSummary } from '../types'

export type SellerScreenProps = ListStatus & {
  /**
   * GET /identity/sellers/{id}. `null` = 404: not approved, rejected or banned
   * → "không tồn tại" (II.5 note).
   */
  seller: SellerSummary | null
  /** GET /products?sellerId=&sort=&page= */
  products: ProductCard[]
  meta?: PageMeta
  sort?: ProductSort
  onSortChange: (sort: ProductSort) => void
  page: number
  onPageChange: (page: number) => void
  /** Mock/preview only. */
  placeholderFor?: (productId: string) => ReactNode
}

/** II.5 Trang người bán · UC-B02. No follow / chat / shop vouchers. */
export default function SellerScreen({
  seller,
  products,
  meta,
  sort,
  onSortChange,
  page,
  onPageChange,
  loading,
  error,
  onRetry,
  placeholderFor,
}: SellerScreenProps) {
  const links = useCustomerLinks()

  if (!seller) {
    if (loading) {
      return (
        <PageContainer className="flex flex-col gap-6 pb-14 pt-6" aria-busy>
          <section className="overflow-hidden rounded-2xl border border-line bg-surface">
            <div className="h-28 animate-pulse border-b border-line bg-soft sm:h-[144px]" />
            <div className="relative flex flex-col gap-4 px-5 pb-6 sm:flex-row sm:items-end sm:gap-5 sm:px-8 sm:pb-7">
              <div className="-mt-12 flex size-24 shrink-0 items-center justify-center rounded-full bg-surface p-1 shadow-[0_4px_14px_rgba(24,24,27,0.08)]">
                <div className="size-full animate-pulse rounded-full bg-soft" />
              </div>
              <div className="flex min-w-0 flex-1 flex-col gap-2">
                <div className="h-7 w-56 animate-pulse rounded bg-soft" />
                <div className="h-4 w-80 max-w-full animate-pulse rounded bg-soft" />
              </div>
            </div>
          </section>

          <div className="flex flex-wrap items-center gap-x-2 gap-y-3">
            <div className="mr-auto h-6 w-40 animate-pulse rounded bg-soft" />
          </div>

          <ProductGrid columns={5} skeletonCount={15} products={[]} loading />
        </PageContainer>
      )
    }

    if (error) {
      return (
        <PageContainer className="py-16">
          <ListError message={error} onRetry={onRetry} />
        </PageContainer>
      )
    }

    return (
      <PageContainer className="py-16">
        <EmptyState
          icon={<IconBuildingStore size={26} />}
          title="Người bán không tồn tại"
          description="Cửa hàng này không còn hoạt động hoặc đường dẫn không đúng."
          action={
            <AppLink href={links.home} className={buttonClasses({ variant: 'secondary', size: 's' })}>
              Về trang chủ
            </AppLink>
          }
        />
      </PageContainer>
    )
  }

  const stats = [
    seller.productCount != null && { value: String(seller.productCount), label: 'Sản phẩm' },
    seller.ratingAverage !== undefined && { value: formatRating(seller.ratingAverage), label: 'Đánh giá' },
    seller.joinedAt && { value: formatMonthYear(seller.joinedAt), label: 'Tham gia' },
  ].filter((stat): stat is { value: string; label: string } => Boolean(stat))

  return (
    <PageContainer className="flex flex-col gap-6 pb-14 pt-6">
      <section className="overflow-hidden rounded-2xl border border-line bg-surface">
        <div className="relative h-28 overflow-hidden border-b border-[var(--color-hero-border)] bg-[var(--color-hero-soft)] sm:h-[144px]">
          <SellerCoverArt seed={seller.sellerId} />
          <span className="absolute right-4 top-3.5 inline-flex items-center gap-1.5 rounded-full border border-[var(--color-hero-border)] bg-surface/90 px-3 py-1 text-caption font-medium text-text shadow-[0_2px_8px_rgba(24,24,27,0.06)]">
            <IconShieldCheck aria-hidden size={14} className="shrink-0 text-accent" />
            Người bán đã xác minh
          </span>
        </div>
        <div className="relative flex flex-col gap-4 px-5 pb-6 sm:flex-row sm:items-end sm:gap-5 sm:px-8 sm:pb-7">
          <div className="-mt-12 flex size-24 shrink-0 items-center justify-center rounded-full bg-surface p-1 shadow-[0_4px_14px_rgba(24,24,27,0.08)]">
            <Avatar
              size="l"
              initials={shopInitials(seller.sellerName)}
              imageUrl={seller.logoUrl}
              tone={toneFor(seller.sellerId)}
            />
          </div>
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <h1 className="text-h1 text-text">{seller.sellerName}</h1>
            {seller.description && <p className="text-body text-text-2">{seller.description}</p>}
          </div>
          {stats.length > 0 && (
            <dl className="flex shrink-0 gap-6">
              {stats.map((stat) => (
                <div key={stat.label} className="flex flex-col-reverse items-center">
                  <dt className="text-caption text-text-3">{stat.label}</dt>
                  <dd className="text-h2 tabular-nums text-text">{stat.value}</dd>
                </div>
              ))}
            </dl>
          )}
        </div>
      </section>

      <div className="flex flex-wrap items-center gap-x-2 gap-y-3">
        <h2 className="mr-auto text-h2 text-text">Tất cả sản phẩm</h2>
        <SortChips value={sort} onChange={onSortChange} />
      </div>

      <ProductGrid
        columns={5}
        skeletonCount={15}
        products={products}
        loading={loading}
        error={error}
        onRetry={onRetry}
        placeholderFor={placeholderFor}
        empty={
          <EmptyState
            icon={<IconBox size={26} />}
            title="Cửa hàng chưa có sản phẩm"
            description="Người bán chưa đăng sản phẩm nào. Hãy quay lại sau nhé."
          />
        }
      />
      {!error && <Pagination page={page} totalPages={meta?.totalPages ?? 1} onPageChange={onPageChange} />}
    </PageContainer>
  )
}
