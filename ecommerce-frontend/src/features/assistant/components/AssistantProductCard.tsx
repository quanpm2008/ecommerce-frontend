import { IconStarFilled } from '@tabler/icons-react'
import AppLink from '../../../components/ui/AppLink'
import type { ProductCard } from '../../../types'
import { formatRating, formatVnd } from '../../../utils/format'
import ProductImage from '../../catalog/components/ProductImage'

/**
 * Compact horizontal product suggestion card inside assistant chat replies.
 * Follows Fresh Minimal ProductCard aesthetics with a 1-based index badge
 * so users can naturally refer to items ("so sánh sản phẩm số 1 và 2").
 */
export default function AssistantProductCard({
  product,
  index,
  onNavigate,
}: {
  product: ProductCard
  index: number
  onNavigate?: () => void
}) {
  const outOfStock = product.stockStatus === 'OUT_OF_STOCK'

  return (
    <AppLink
      href={`/products/${product.productId}`}
      onClick={onNavigate}
      className="group flex items-center gap-3 rounded-xl border border-line bg-bg/60 p-2 transition-colors duration-150 hover:border-line-strong hover:bg-surface"
    >
      <div className="relative shrink-0">
        <ProductImage
          src={product.coverImageUrl}
          alt={product.productName}
          iconSize={22}
          dimmed={outOfStock}
          className="size-14 rounded-lg bg-soft"
        />
        <span
          aria-hidden="true"
          className="absolute -left-1 -top-1 flex size-5 items-center justify-center rounded-full border border-surface bg-[#18181b] text-[10px] font-bold tabular-nums text-[var(--color-hero)]"
        >
          {index}
        </span>
      </div>

      <div className="min-w-0 flex-1">
        <p className="line-clamp-2 text-[12.5px] font-semibold leading-[1.35] text-text transition-colors group-hover:text-accent">
          {product.productName}
        </p>

        <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-text-3">
          {(product.ratingCount ?? 0) > 0 && (
            <span className="inline-flex shrink-0 items-center gap-0.5 font-medium tabular-nums text-text-2">
              <IconStarFilled aria-hidden size={11} className="text-star" />
              {formatRating(product.ratingAverage)}
            </span>
          )}
          {(product.soldCount ?? 0) > 0 && (
            <>
              {(product.ratingCount ?? 0) > 0 && <span aria-hidden>·</span>}
              <span className="shrink-0 tabular-nums">Đã bán {product.soldCount}</span>
            </>
          )}
          {((product.ratingCount ?? 0) > 0 || (product.soldCount ?? 0) > 0) && product.sellerName && (
            <span aria-hidden>·</span>
          )}
          {product.sellerName && <span className="truncate">{product.sellerName}</span>}
        </div>

        <div className="mt-1 flex items-center justify-between gap-2">
          <span className="text-[13px] font-bold tabular-nums text-text">{formatVnd(product.priceVnd)}</span>
          {outOfStock ? (
            <span className="rounded bg-[#1d1d1f]/85 px-1.5 py-0.5 text-[10px] font-medium text-white">Hết hàng</span>
          ) : (
            <span className="shrink-0 text-[10.5px] font-medium text-accent">Freeship</span>
          )}
        </div>
      </div>
    </AppLink>
  )
}
