import { IconAlertTriangle, IconRefresh } from '@tabler/icons-react'
import type { ReactNode } from 'react'
import Button from '../../../components/ui/Button'
import EmptyState from '../../../components/ui/EmptyState'
import type { ProductCard as ProductCardData } from '../../../types'
import { cn } from '../../../utils/cn'
import type { ListStatus } from '../types'
import ProductCard from './ProductCard'

/**
 * High-density product grid (defaults to 5 columns on desktop).
 * Handles loading skeletons, request errors and the empty state.
 */
export default function ProductGrid({
  products,
  columns = 5,
  loading,
  error,
  onRetry,
  empty,
  placeholderFor,
  skeletonCount = 10,
}: ListStatus & {
  products: ProductCardData[]
  columns?: 3 | 4 | 5
  /** Shown when the list is empty (and not loading / failed). */
  empty?: ReactNode
  /** Mock/preview only: icon shown instead of a missing cover image. */
  placeholderFor?: (productId: string) => ReactNode
  skeletonCount?: number
}) {
  if (error) return <ListError message={error} onRetry={onRetry} />
  if (!loading && products.length === 0) return <>{empty}</>

  const gridClass =
    columns === 5
      ? 'grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5'
      : columns === 4
        ? 'grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4'
        : 'grid grid-cols-2 gap-3 sm:grid-cols-3'

  return (
    <div aria-busy={loading || undefined} className={cn(gridClass)}>
      {loading
        ? Array.from({ length: skeletonCount }, (_, i) => <ProductCardSkeleton key={i} />)
        : products.map((product) => (
            <ProductCard key={product.productId} product={product} placeholder={placeholderFor?.(product.productId)} />
          ))}
    </div>
  )
}

export function ProductCardSkeleton() {
  return (
    <div aria-hidden className="flex animate-pulse flex-col rounded-xl border border-line bg-surface p-2">
      <div className="aspect-[4/3] w-full rounded-lg bg-soft" />
      <div className="space-y-1.5 pt-2">
        <div className="h-3.5 w-11/12 rounded bg-soft" />
        <div className="h-3.5 w-2/3 rounded bg-soft" />
        <div className="h-2.5 w-1/2 rounded bg-soft" />
        <div className="flex items-center justify-between pt-0.5">
          <div className="h-4 w-2/5 rounded bg-soft-2" />
          <div className="h-2.5 w-10 rounded bg-soft" />
        </div>
      </div>
    </div>
  )
}

/** Request failed: message + retry. */
export function ListError({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <EmptyState
      icon={<IconAlertTriangle size={26} />}
      title="Không tải được dữ liệu"
      description={message}
      action={
        onRetry && (
          <Button variant="secondary" size="s" icon={<IconRefresh size={16} />} onClick={onRetry}>
            Thử lại
          </Button>
        )
      }
    />
  )
}
