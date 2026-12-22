import { IconArrowRight, IconChevronLeft, IconChevronRight } from '@tabler/icons-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import AppLink from '../../../components/ui/AppLink'
import type { ProductCard as ProductCardData } from '../../../types'
import ProductCard from './ProductCard'

const CARD_SLOT_CLASS = 'w-[180px] shrink-0 snap-start sm:w-[210px] lg:w-[calc((100%-3rem)/5)]'

/**
 * Horizontal product carousel showing up to 10 products plus an 11th "Xem tất cả" slot card.
 */
export default function ProductCarousel({
  products,
  loading = false,
  skeletonCount = 5,
  seeAllHref,
  seeAllTitle = 'Xem tất cả',
  seeAllSubtitle,
  placeholderFor,
  ariaLabel,
}: {
  products: ProductCardData[]
  loading?: boolean
  skeletonCount?: number
  seeAllHref: string
  seeAllTitle?: string
  seeAllSubtitle?: string
  placeholderFor?: (productId: string) => ReactNode
  ariaLabel?: string
}) {
  const trackRef = useRef<HTMLDivElement>(null)
  const [navState, setNavState] = useState({ canPrev: false, canNext: false })

  const syncScrollButtons = () => {
    const el = trackRef.current
    if (!el) return
    const nextCanPrev = el.scrollLeft > 4
    const nextCanNext = el.scrollLeft + el.clientWidth < el.scrollWidth - 4
    setNavState((prev) =>
      prev.canPrev === nextCanPrev && prev.canNext === nextCanNext
        ? prev
        : { canPrev: nextCanPrev, canNext: nextCanNext },
    )
  }

  useEffect(() => {
    const el = trackRef.current
    if (!el) return
    const frame = requestAnimationFrame(syncScrollButtons)
    if (typeof ResizeObserver === 'undefined') {
      return () => cancelAnimationFrame(frame)
    }
    const observer = new ResizeObserver(syncScrollButtons)
    observer.observe(el)
    return () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
    }
  }, [products.length, loading])

  const scrollByStep = (direction: -1 | 1) => {
    const el = trackRef.current
    if (!el) return
    const step = Math.max(Math.round(el.clientWidth * 0.85), 260)
    el.scrollBy({ left: direction * step, behavior: 'smooth' })
  }

  return (
    <div className="group/carousel relative" aria-label={ariaLabel}>
      {navState.canPrev && (
        <button
          type="button"
          onClick={() => scrollByStep(-1)}
          aria-label="Xem các sản phẩm trước"
          className="absolute left-1.5 top-1/2 z-10 hidden size-9 -translate-y-1/2 items-center justify-center rounded-full border border-line bg-surface/95 text-text shadow-md backdrop-blur-sm transition hover:border-text hover:bg-surface sm:flex"
        >
          <IconChevronLeft aria-hidden size={18} />
        </button>
      )}

      {navState.canNext && (
        <button
          type="button"
          onClick={() => scrollByStep(1)}
          aria-label="Xem thêm sản phẩm"
          className="absolute right-1.5 top-1/2 z-10 hidden size-9 -translate-y-1/2 items-center justify-center rounded-full border border-line bg-surface/95 text-text shadow-md backdrop-blur-sm transition hover:border-text hover:bg-surface sm:flex"
        >
          <IconChevronRight aria-hidden size={18} />
        </button>
      )}

      <div
        ref={trackRef}
        onScroll={syncScrollButtons}
        className="-mx-1 -mb-2 -mt-2 flex snap-x snap-mandatory gap-3 overflow-x-auto scroll-smooth px-1 pb-3 pt-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {loading ? (
          Array.from({ length: skeletonCount }, (_, i) => (
            <div
              key={i}
              aria-hidden
              className={`${CARD_SLOT_CLASS} animate-pulse rounded-xl border border-line bg-surface p-2`}
            >
              <div className="aspect-[4/3] rounded-lg bg-soft" />
              <div className="space-y-1.5 pt-2">
                <div className="h-3.5 w-4/5 rounded bg-soft" />
                <div className="h-3 w-3/5 rounded bg-soft" />
                <div className="h-4 w-2/5 rounded bg-soft" />
              </div>
            </div>
          ))
        ) : (
          <>
            {products.map((product) => (
              <ProductCard
                key={product.productId}
                product={product}
                placeholder={placeholderFor?.(product.productId)}
                className={CARD_SLOT_CLASS}
              />
            ))}

            {products.length > 0 && (
              <AppLink
                href={seeAllHref}
                className={`${CARD_SLOT_CLASS} group flex flex-col items-center justify-center gap-2.5 rounded-xl border border-dashed border-line bg-surface p-4 text-center transition duration-200 hover:-translate-y-0.5 hover:border-accent hover:bg-[var(--color-hero-soft)] hover:shadow-[0_4px_14px_rgba(24,24,27,0.06)]`}
              >
                <span className="flex size-10 items-center justify-center rounded-full bg-[var(--color-hero)] text-[#18181b] transition-transform duration-200 group-hover:translate-x-0.5">
                  <IconArrowRight aria-hidden size={18} />
                </span>
                <span className="text-small font-semibold text-text group-hover:text-accent-dark">{seeAllTitle}</span>
                {seeAllSubtitle && <span className="text-[11.5px] leading-snug text-text-3">{seeAllSubtitle}</span>}
              </AppLink>
            )}
          </>
        )}
      </div>
    </div>
  )
}
