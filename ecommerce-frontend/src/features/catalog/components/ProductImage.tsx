import { IconPhoto } from '@tabler/icons-react'
import type { ReactNode } from 'react'
import { cn } from '../../../utils/cn'

/**
 * Product image on the soft background. Without `src` (no cover image yet)
 * it shows `placeholder` — Figma draws a category icon there.
 */
export default function ProductImage({
  src,
  alt = '',
  placeholder,
  iconSize = 56,
  dimmed = false,
  className,
  children,
}: {
  src?: string | null
  alt?: string
  placeholder?: ReactNode
  /** Placeholder icon size: 40 on compact cards, 24 on thumbnails. */
  iconSize?: number
  /** Gently dim media (e.g. out-of-stock) while keeping overlay badges crisp. */
  dimmed?: boolean
  className?: string
  /** Overlays such as the "Hết hàng" badge. */
  children?: ReactNode
}) {
  return (
    <div className={cn('relative flex items-center justify-center overflow-hidden bg-soft text-placeholder', className)}>
      {src ? (
        <img
          src={src}
          alt={alt}
          loading="lazy"
          className={cn('size-full object-cover transition-opacity duration-200', dimmed && 'opacity-55')}
        />
      ) : (
        <span className={cn('flex items-center justify-center', dimmed && 'opacity-55')}>
          {placeholder ?? <IconPhoto aria-hidden size={iconSize} />}
        </span>
      )}
      {children}
    </div>
  )
}
