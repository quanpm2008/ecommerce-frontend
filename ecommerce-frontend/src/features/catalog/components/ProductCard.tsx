import { IconStarFilled } from '@tabler/icons-react'
import type { ReactNode } from 'react'
import AppLink from '../../../components/ui/AppLink'
import { useCustomerLinks } from '../../../components/customer'
import type { ProductCard as ProductCardData } from '../../../types'
import { cn } from '../../../utils/cn'
import { formatRating, formatVnd } from '../../../utils/format'
import ProductImage from './ProductImage'

/**
 * Compact high-density product card (5 products/row on desktop).
 * Out-of-stock products remain visible with a clear "Hết hàng" badge (II.1 note).
 */
export default function ProductCard({
  product,
  placeholder,
  className,
}: {
  product: ProductCardData
  /** Icon shown while there is no cover image. */
  placeholder?: ReactNode
  className?: string
}) {
  const links = useCustomerLinks()
  const outOfStock = product.stockStatus === 'OUT_OF_STOCK'

  return (
    <AppLink
      href={links.product(product.productId)}
      className={cn(
        'group flex min-w-0 flex-col rounded-xl border border-line bg-surface p-2 transition duration-200 hover:-translate-y-0.5 hover:border-line-strong hover:shadow-[0_4px_14px_rgba(24,24,27,0.06)]',
        className,
      )}
    >
      <ProductImage
        src={product.coverImageUrl}
        alt={product.productName}
        placeholder={placeholder}
        iconSize={40}
        dimmed={outOfStock}
        className="aspect-[4/3] w-full rounded-lg bg-soft"
      >
        {outOfStock && (
          <span className="absolute left-2 top-2 rounded bg-[#1d1d1f]/85 px-1.5 py-0.5 text-[10px] font-medium leading-tight text-white">
            Hết hàng
          </span>
        )}
      </ProductImage>
      <div className="space-y-0.5 pt-2">
        <p className="line-clamp-2 min-h-[33px] text-[12.5px] font-semibold leading-[1.32] text-text transition-colors duration-200 group-hover:text-accent">
          {product.productName}
        </p>
        <p className="flex min-w-0 items-center gap-1 text-[11px] leading-[1.35] text-text-3">
          {product.ratingCount > 0 && (
            <>
              <IconStarFilled aria-hidden size={11} className="shrink-0 text-star" />
              <span className="shrink-0 font-medium tabular-nums text-text-2">
                <span className="sr-only">Đánh giá </span>
                {formatRating(product.ratingAverage)}
              </span>
              <span aria-hidden className="shrink-0">
                ·
              </span>
            </>
          )}
          {(product.soldCount ?? 0) > 0 && (
            <>
              <span className="shrink-0 tabular-nums text-text-2">Đã bán {product.soldCount}</span>
              <span aria-hidden className="shrink-0">
                ·
              </span>
            </>
          )}
          <span className="truncate">{product.sellerName}</span>
        </p>
        <div className="flex items-baseline justify-between gap-1.5 pt-0.5">
          <p className="text-[13.5px] font-bold leading-snug tabular-nums text-text">{formatVnd(product.priceVnd)}</p>
          <span className="shrink-0 whitespace-nowrap text-[10px] font-medium text-accent">Freeship</span>
        </div>
      </div>
    </AppLink>
  )
}
