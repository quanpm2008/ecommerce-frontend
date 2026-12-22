import { IconAdjustmentsHorizontal, IconArrowRight, IconChevronLeft, IconChevronRight, IconSearch, IconTruck, IconX } from '@tabler/icons-react'
import { useState, type ReactNode } from 'react'
import { PageContainer, useCustomerLinks } from '../../../components/customer'
import AppLink from '../../../components/ui/AppLink'
import Button from '../../../components/ui/Button'
import EmptyState from '../../../components/ui/EmptyState'
import { BannerPattern } from '../../../components/ui/GeometricArt'
import Pagination from '../../../components/ui/Pagination'
import type { Category, PageMeta, ProductCard, ProductQuery } from '../../../types'
import { cn } from '../../../utils/cn'
import ProductFilters from '../components/ProductFilters'
import ProductGrid from '../components/ProductGrid'
import { SellerInline } from '../components/SellerCards'
import SortChips from '../components/SortChips'
import type { ListStatus, SellerSummary } from '../types'

export type ProductSearchScreenProps = ListStatus & {
  /** Current GET /products query (usually mirrored in the URL). */
  query: ProductQuery
  /** Any change (filter, sort, page). Filter/sort changes reset page to 1. */
  onQueryChange: (next: ProductQuery) => void
  products: ProductCard[]
  /** `meta` of the list response; undefined while the first page loads. */
  meta?: PageMeta
  categories: Category[]
  /** Top match of GET /identity/sellers?q= — "Người bán liên quan" (hidden when null). */
  relatedSeller?: SellerSummary | null
  /** Mock/preview only. */
  placeholderFor?: (productId: string) => ReactNode
}

/** II.2 Kết quả tìm kiếm sản phẩm · UC-B01, B02. Full-width 5-column grid with horizontal filter bar. */
export default function ProductSearchScreen({
  query,
  onQueryChange,
  products,
  meta,
  categories,
  relatedSeller,
  loading,
  error,
  onRetry,
  placeholderFor,
}: ProductSearchScreenProps) {
  const links = useCustomerLinks()
  const [filtersOpen, setFiltersOpen] = useState(false)
  const page = query.page ?? 1
  const totalPages = meta?.totalPages ?? 1
  const category = categories.find((c) => c.categoryId === query.categoryId)
  const hasFilters =
    query.categoryId != null ||
    query.minPriceVnd != null ||
    query.maxPriceVnd != null ||
    (query.minSoldCount ?? 0) > 0 ||
    (query.minRating ?? 0) > 0
  const title = query.q
    ? `Kết quả cho “${query.q}”`
    : (category?.categoryName ??
        ((query.minSoldCount ?? 0) > 0
          ? 'Sản phẩm bán chạy'
          : (query.minRating ?? 0) > 0
            ? 'Sản phẩm được đánh giá cao'
            : 'Tất cả sản phẩm'))
  const goTo = (next: number) => onQueryChange({ ...query, page: next })

  return (
    <div className="flex flex-col">
      <div className="relative overflow-hidden border-b border-[var(--color-hero-border)] bg-[var(--color-hero-soft)] py-4">
        <BannerPattern variant="soft" className="absolute inset-y-0 right-0 h-full w-[380px]" />
        <PageContainer className="relative flex flex-wrap items-center gap-x-3 gap-y-1.5">
          <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
            <h1 className="text-h1 text-text">{title}</h1>
            {meta && <p className="text-small tabular-nums text-text-2">{meta.totalItems} sản phẩm</p>}
          </div>
          <div className="ml-auto hidden items-center gap-2 rounded-full border border-[var(--color-hero-border)] bg-surface/90 px-3 py-1 text-caption font-medium text-text-2 sm:flex">
            <IconTruck aria-hidden size={14} className="shrink-0 text-accent" />
            <span>Giá niêm yết · Miễn phí vận chuyển</span>
          </div>
          <button
            type="button"
            aria-expanded={filtersOpen}
            onClick={() => setFiltersOpen(!filtersOpen)}
            className="ml-auto flex items-center gap-1.5 self-center rounded-lg border border-[var(--color-hero-border)] bg-surface px-2.5 py-1 text-small font-medium text-text-2 sm:hidden"
          >
            <IconAdjustmentsHorizontal aria-hidden size={16} />
            Bộ lọc{hasFilters && ' •'}
          </button>
        </PageContainer>
      </div>

      <PageContainer className="flex flex-col gap-5 pb-14 pt-5">

      {relatedSeller && (
        <section
          aria-label="Người bán liên quan"
          className="flex flex-col gap-2.5 rounded-xl border border-[var(--color-hero-border)] bg-[var(--color-hero-soft)] px-4 py-3"
        >
          <div className="flex items-center gap-3">
            <h2 className="text-caption font-semibold uppercase tracking-wide text-text-2">Người bán liên quan</h2>
            <AppLink
              href={links.search({ q: query.q, tab: 'sellers' })}
              className="ml-auto flex items-center gap-1 whitespace-nowrap text-small font-medium text-accent hover:text-accent-dark"
            >
              Xem thêm người bán
              <IconArrowRight aria-hidden size={15} />
            </AppLink>
          </div>
          <SellerInline seller={relatedSeller} />
        </section>
      )}

      <div className="flex flex-col gap-3">
        <ProductFilters
          key={`${query.categoryId}|${query.minPriceVnd}|${query.maxPriceVnd}`}
          categories={categories}
          value={query}
          onApply={(filters) => {
            // Set all three explicitly so clearing ({}) removes previous values.
            onQueryChange({
              ...query,
              categoryId: filters.categoryId,
              minPriceVnd: filters.minPriceVnd,
              maxPriceVnd: filters.maxPriceVnd,
              page: 1,
            })
            setFiltersOpen(false)
          }}
          className={cn(!filtersOpen && 'max-sm:hidden')}
        />

        <div className="flex flex-wrap items-center gap-2">
          <SortChips value={query.sort} onChange={(sort) => onQueryChange({ ...query, sort, page: 1 })} />
          {(query.minSoldCount ?? 0) > 0 && (
            <button
              type="button"
              onClick={() => onQueryChange({ ...query, minSoldCount: undefined, page: 1 })}
              className="inline-flex items-center gap-1 rounded-full border border-[var(--color-hero-border)] bg-[var(--color-hero-soft)] px-2.5 py-1 text-caption font-medium text-accent-dark transition-colors hover:border-accent"
            >
              <span>Bán chạy (≥{query.minSoldCount} lượt mua)</span>
              <IconX aria-hidden size={13} />
            </button>
          )}
          {(query.minRating ?? 0) > 0 && (
            <button
              type="button"
              onClick={() => onQueryChange({ ...query, minRating: undefined, page: 1 })}
              className="inline-flex items-center gap-1 rounded-full border border-[var(--color-hero-border)] bg-[var(--color-hero-soft)] px-2.5 py-1 text-caption font-medium text-accent-dark transition-colors hover:border-accent"
            >
              <span>Đánh giá từ {query.minRating}★</span>
              <IconX aria-hidden size={13} />
            </button>
          )}
          {totalPages > 1 && (
            <div className="ml-auto flex items-center gap-1.5">
              <span className="text-small tabular-nums text-text-2">
                {page}/{totalPages}
              </span>
              <MiniPageButton label="Trang trước" disabled={page <= 1} onClick={() => goTo(page - 1)}>
                <IconChevronLeft size={16} />
              </MiniPageButton>
              <MiniPageButton label="Trang sau" disabled={page >= totalPages} onClick={() => goTo(page + 1)}>
                <IconChevronRight size={16} />
              </MiniPageButton>
            </div>
          )}
        </div>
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
            icon={<IconSearch size={26} />}
            title="Không tìm thấy sản phẩm phù hợp"
            description="Thử từ khóa khác ngắn gọn hơn, kiểm tra chính tả hoặc bỏ bớt bộ lọc."
            action={
              hasFilters && (
                <Button variant="secondary" size="s" onClick={() => onQueryChange({ q: query.q, sort: query.sort, page: 1 })}>
                  Xóa bộ lọc
                </Button>
              )
            }
          />
        }
      />
      {!error && <Pagination page={page} totalPages={totalPages} onPageChange={goTo} className="pt-2" />}
      </PageContainer>
    </div>
  )
}

function MiniPageButton({
  label,
  disabled,
  onClick,
  children,
}: {
  label: string
  disabled: boolean
  onClick: () => void
  children: ReactNode
}) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className="flex size-8 items-center justify-center rounded-lg border border-line bg-surface text-text transition-colors hover:border-line-strong hover:bg-soft disabled:cursor-not-allowed disabled:text-placeholder disabled:hover:border-line disabled:hover:bg-surface"
    >
      {children}
    </button>
  )
}
