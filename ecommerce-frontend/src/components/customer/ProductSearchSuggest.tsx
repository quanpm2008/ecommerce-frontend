/* eslint-disable react-refresh/only-export-components -- hook and dropdown component live together */
import { IconArrowRight, IconLoader2, IconPhoto, IconStarFilled } from '@tabler/icons-react'
import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent, type ReactNode } from 'react'
import { useNavigate } from 'react-router'
import { resolveMediaUrl } from '../../services/api/catalog'
import type { ProductCard } from '../../types'
import { cn } from '../../utils/cn'
import { formatRating, formatVnd } from '../../utils/format'
import { useCustomerLinks } from './links'

export type SearchSuggestionFetcher = (
  q: string,
  signal?: AbortSignal,
) => Promise<{ items: ProductCard[]; total: number }>

type SuggestionResult = {
  query: string
  items: ProductCard[]
  total: number
  error: boolean
}

export function useProductSuggestions(
  query: string,
  fetchSuggestions?: SearchSuggestionFetcher,
  active = true,
) {
  const trimmed = query.trim()
  const enabled = Boolean(fetchSuggestions) && active && trimmed.length >= 2
  const [result, setResult] = useState<SuggestionResult | null>(null)

  useEffect(() => {
    if (!enabled || !fetchSuggestions) return

    let controller: AbortController | null = null
    const timer = window.setTimeout(() => {
      controller = new AbortController()
      const currentController = controller
      fetchSuggestions(trimmed, currentController.signal)
        .then((res) => {
          if (currentController.signal.aborted) return
          setResult({
            query: trimmed,
            items: res.items,
            total: res.total,
            error: false,
          })
        })
        .catch((err: unknown) => {
          if (currentController.signal.aborted) return
          if (err instanceof DOMException && err.name === 'AbortError') return
          setResult({
            query: trimmed,
            items: [],
            total: 0,
            error: true,
          })
        })
    }, 250)

    return () => {
      window.clearTimeout(timer)
      controller?.abort()
    }
  }, [enabled, fetchSuggestions, trimmed])

  const isCurrent = result?.query === trimmed
  const loading = enabled && !isCurrent
  const items = isCurrent ? result.items : []
  const total = isCurrent ? result.total : 0
  const error = isCurrent ? result.error : false

  return { items, total, loading, error, trimmed }
}

export type ProductSearchBoxProps = {
  initialQuery?: string
  fetchSuggestions?: SearchSuggestionFetcher
  onSubmitSearch: (q: string) => void
  className?: string
  renderForm: (props: {
    inputProps: {
      name: string
      type: 'search'
      value: string
      onChange: (event: React.ChangeEvent<HTMLInputElement>) => void
      onFocus: () => void
      onKeyDown: (event: KeyboardEvent<HTMLInputElement>) => void
      autoComplete: 'off'
      maxLength: number
      'aria-label': string
      'aria-autocomplete': 'list'
      'aria-expanded': boolean
    }
    onSubmit: (event: FormEvent<HTMLFormElement>) => void
  }) => ReactNode
}

export function ProductSearchBox({
  initialQuery = '',
  fetchSuggestions,
  onSubmitSearch,
  className,
  renderForm,
}: ProductSearchBoxProps) {
  const links = useCustomerLinks()
  const navigate = useNavigate()
  const [value, setValue] = useState(initialQuery)
  const [open, setOpen] = useState(false)
  const [activeIndex, setActiveIndex] = useState(-1)
  const containerRef = useRef<HTMLDivElement>(null)
  const suggestions = useProductSuggestions(value, fetchSuggestions, open)

  useEffect(() => {
    if (!open) return
    const handlePointerDown = (event: MouseEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) {
        setOpen(false)
        setActiveIndex(-1)
      }
    }
    document.addEventListener('mousedown', handlePointerDown)
    return () => document.removeEventListener('mousedown', handlePointerDown)
  }, [open])

  const close = () => {
    setOpen(false)
    setActiveIndex(-1)
  }

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    const trimmed = value.trim()
    if (event.key === 'Escape') {
      if (open) {
        event.preventDefault()
        close()
      }
      return
    }
    if (!fetchSuggestions || trimmed.length < 2) return

    if (event.key === 'ArrowDown') {
      event.preventDefault()
      if (!open) {
        setOpen(true)
        setActiveIndex(suggestions.items.length > 0 ? 0 : -1)
        return
      }
      if (suggestions.items.length > 0) {
        setActiveIndex((prev) => (prev < suggestions.items.length ? prev + 1 : suggestions.items.length))
      }
      return
    }

    if (event.key === 'ArrowUp') {
      if (!open || suggestions.items.length === 0) return
      event.preventDefault()
      setActiveIndex((prev) => (prev > -1 ? prev - 1 : -1))
      return
    }

    if (event.key === 'Enter' && open && activeIndex >= 0 && activeIndex < suggestions.items.length) {
      event.preventDefault()
      const picked = suggestions.items[activeIndex]
      close()
      navigate(links.product(picked.productId))
    }
  }

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    close()
    onSubmitSearch(value.trim())
  }

  return (
    <div ref={containerRef} className={cn('relative', className)}>
      {renderForm({
        inputProps: {
          name: 'q',
          type: 'search',
          value,
          onChange: (event) => {
            setValue(event.target.value)
            setOpen(Boolean(fetchSuggestions))
            setActiveIndex(-1)
          },
          onFocus: () => {
            if (fetchSuggestions && value.trim().length >= 2) {
              setOpen(true)
            }
          },
          onKeyDown: handleKeyDown,
          autoComplete: 'off',
          maxLength: 100,
          'aria-label': 'Tìm sản phẩm hoặc người bán',
          'aria-autocomplete': 'list',
          'aria-expanded': Boolean(fetchSuggestions) && open && value.trim().length >= 2,
        },
        onSubmit: handleSubmit,
      })}

      {fetchSuggestions && (
        <ProductSuggestDropdown
          open={open}
          query={value}
          items={suggestions.items}
          total={suggestions.total}
          loading={suggestions.loading}
          error={suggestions.error}
          activeIndex={activeIndex}
          onHoverIndex={setActiveIndex}
          onSelectProduct={(product) => {
            close()
            navigate(links.product(product.productId))
          }}
          onViewAll={() => {
            close()
            onSubmitSearch(value.trim())
          }}
          onSearchSellers={() => {
            const trimmed = value.trim()
            close()
            navigate(links.search({ q: trimmed, tab: 'sellers' }))
          }}
        />
      )}
    </div>
  )
}

export type ProductSuggestDropdownProps = {
  open: boolean
  query: string
  items: ProductCard[]
  total: number
  loading: boolean
  error: boolean
  activeIndex: number
  onHoverIndex: (idx: number) => void
  onSelectProduct: (product: ProductCard) => void
  onViewAll: () => void
  onSearchSellers: () => void
}

export function ProductSuggestDropdown({
  open,
  query,
  items,
  total,
  loading,
  error,
  activeIndex,
  onHoverIndex,
  onSelectProduct,
  onViewAll,
  onSearchSellers,
}: ProductSuggestDropdownProps) {
  const trimmed = query.trim()
  if (!open || trimmed.length < 2) return null

  return (
    <div
      role="listbox"
      aria-label="Gợi ý sản phẩm"
      className="absolute left-0 right-0 top-[calc(100%+6px)] z-50 overflow-hidden rounded-card border border-line bg-surface shadow-lg"
    >
      {loading ? (
        <div className="flex items-center gap-2.5 px-3.5 py-3 text-small text-text-3">
          <IconLoader2 aria-hidden size={16} className="animate-spin text-text-3" />
          <span>Đang tìm sản phẩm…</span>
        </div>
      ) : error ? (
        <div className="px-3.5 py-3 text-small text-text-3">
          Không tải được gợi ý. Nhấn Enter để tìm kiếm.
        </div>
      ) : items.length === 0 ? (
        <div className="flex flex-col gap-1.5 px-3.5 py-3 text-small">
          <p className="text-text-3">Không tìm thấy sản phẩm cho “{trimmed}”</p>
          <button
            type="button"
            onMouseDown={(event) => event.preventDefault()}
            onClick={onSearchSellers}
            className="inline-flex w-fit items-center gap-1 font-medium text-accent transition-colors hover:underline"
          >
            <span>Tìm trong danh sách người bán</span>
            <IconArrowRight aria-hidden size={14} />
          </button>
        </div>
      ) : (
        <>
          <div className="divide-y divide-line/60">
            {items.map((item, idx) => {
              const imageUrl = item.coverImageUrl ? resolveMediaUrl(item.coverImageUrl) : ''
              const isActive = activeIndex === idx
              const hasRating = item.ratingCount > 0 && item.ratingAverage != null

              return (
                <button
                  key={item.productId}
                  type="button"
                  role="option"
                  aria-selected={isActive}
                  onMouseEnter={() => onHoverIndex(idx)}
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => onSelectProduct(item)}
                  className={cn(
                    'flex w-full items-center gap-3 px-3.5 py-2.5 text-left transition-colors',
                    isActive ? 'bg-soft' : 'hover:bg-soft',
                  )}
                >
                  <div className="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-md bg-soft">
                    {imageUrl ? (
                      <img src={imageUrl} alt="" className="size-full object-cover" />
                    ) : (
                      <IconPhoto aria-hidden size={18} className="text-placeholder" />
                    )}
                  </div>

                  <div className="min-w-0 flex-1 text-left">
                    <div className="flex items-center gap-1.5">
                      <span className="truncate text-small font-medium text-text">{item.productName}</span>
                      {item.stockStatus === 'OUT_OF_STOCK' && (
                        <span className="shrink-0 rounded bg-soft px-1.5 py-0.5 text-[11px] text-text-3">
                          Hết hàng
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-1 text-caption text-text-3">
                      <span className="truncate">{item.sellerName}</span>
                      {hasRating && (
                        <span className="inline-flex shrink-0 items-center gap-0.5 text-text-2">
                          <span aria-hidden>·</span>
                          <IconStarFilled aria-hidden size={11} className="text-warn" />
                          <span>{formatRating(item.ratingAverage)}</span>
                        </span>
                      )}
                    </div>
                  </div>

                  <span className="shrink-0 text-small font-semibold tabular-nums text-text">
                    {formatVnd(item.priceVnd)}
                  </span>
                </button>
              )
            })}
          </div>

          <button
            type="button"
            role="option"
            aria-selected={activeIndex === items.length}
            onMouseEnter={() => onHoverIndex(items.length)}
            onMouseDown={(event) => event.preventDefault()}
            onClick={onViewAll}
            className={cn(
              'flex w-full items-center justify-between border-t border-line px-3.5 py-2.5 text-small font-medium text-accent transition-colors',
              activeIndex === items.length ? 'bg-soft' : 'hover:bg-soft',
            )}
          >
            <span className="truncate">
              Xem tất cả {total} kết quả cho “{trimmed}”
            </span>
            <IconArrowRight aria-hidden size={15} className="shrink-0" />
          </button>
        </>
      )}
    </div>
  )
}
