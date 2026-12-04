import { IconChevronDown, IconFilter } from '@tabler/icons-react'
import { useState } from 'react'
import Button from '../../../components/ui/Button'
import type { Category, ProductQuery } from '../../../types'
import { cn } from '../../../utils/cn'

export type FilterValues = Pick<ProductQuery, 'categoryId' | 'minPriceVnd' | 'maxPriceVnd'>

/**
 * II.2 Horizontal Filter Bar. Edits a draft and commits on "Áp dụng".
 * Category: GET /products takes a single categoryId.
 */
export default function ProductFilters({
  categories,
  value,
  onApply,
  className,
}: {
  categories: Category[]
  value: FilterValues
  onApply: (next: FilterValues) => void
  className?: string
}) {
  const [categoryId, setCategoryId] = useState(value.categoryId)
  const [min, setMin] = useState(value.minPriceVnd?.toString() ?? '')
  const [max, setMax] = useState(value.maxPriceVnd?.toString() ?? '')
  const [error, setError] = useState<string>()

  const toNumber = (text: string) => (text.trim() === '' ? undefined : Number(text.replace(/\D/g, '')))

  const apply = () => {
    const minPriceVnd = toNumber(min)
    const maxPriceVnd = toNumber(max)
    if (minPriceVnd != null && maxPriceVnd != null && minPriceVnd > maxPriceVnd) {
      setError('Giá "Từ" phải nhỏ hơn hoặc bằng giá "Đến".')
      return
    }
    setError(undefined)
    onApply({ categoryId, minPriceVnd, maxPriceVnd })
  }

  const clear = () => {
    setCategoryId(undefined)
    setMin('')
    setMax('')
    setError(undefined)
    onApply({})
  }

  const priceInput =
    'h-9 w-[112px] min-w-0 rounded-field border border-line-strong bg-surface px-2.5 text-small tabular-nums text-text outline-none placeholder:text-text-3 focus:border-accent focus:ring-2 focus:ring-accent-soft sm:w-[126px]'

  return (
    <form
      aria-label="Bộ lọc"
      className={cn('flex flex-col gap-2 rounded-xl border border-line bg-surface px-3.5 py-2.5', className)}
      onSubmit={(event) => {
        event.preventDefault()
        apply()
      }}
    >
      <div className="flex flex-wrap items-center gap-2.5">
        <span className="flex shrink-0 items-center gap-1.5 text-small font-semibold text-text">
          <IconFilter aria-hidden size={15} />
          Bộ lọc
        </span>

        <div className="relative min-w-[168px] flex-1 sm:flex-initial">
          <select
            aria-label="Danh mục"
            value={categoryId ?? ''}
            onChange={(event) => setCategoryId(event.target.value || undefined)}
            className="h-9 w-full appearance-none rounded-field border border-line-strong bg-surface pl-3 pr-8 text-small text-text outline-none transition-colors focus:border-accent focus:ring-2 focus:ring-accent-soft sm:w-[190px]"
          >
            <option value="">Tất cả danh mục</option>
            {categories.map((category) => (
              <option key={category.categoryId} value={category.categoryId}>
                {category.categoryName}
              </option>
            ))}
          </select>
          <IconChevronDown
            aria-hidden
            size={15}
            className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-text-3"
          />
        </div>

        <div className="flex items-center gap-1.5">
          <input
            inputMode="numeric"
            aria-label="Giá từ"
            placeholder="Giá từ (đ)"
            value={min}
            onChange={(event) => setMin(event.target.value)}
            className={priceInput}
          />
          <span aria-hidden className="text-small text-text-3">
            –
          </span>
          <input
            inputMode="numeric"
            aria-label="Giá đến"
            placeholder="Giá đến (đ)"
            value={max}
            onChange={(event) => setMax(event.target.value)}
            className={priceInput}
          />
        </div>

        <div className="flex items-center gap-2 sm:ml-auto">
          <Button type="submit" variant="secondary" size="s">
            Áp dụng
          </Button>
          <button
            type="button"
            onClick={clear}
            className="cursor-pointer whitespace-nowrap px-2 py-1 text-small font-medium text-text-3 transition-colors hover:text-text"
          >
            Xóa bộ lọc
          </button>
        </div>
      </div>

      {error && (
        <p role="alert" className="text-caption text-danger">
          {error}
        </p>
      )}
    </form>
  )
}
