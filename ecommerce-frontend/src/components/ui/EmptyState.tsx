import type { ReactNode } from 'react'
import { cn } from '../../utils/cn'

/** Centered message for empty lists, errors and "not found" pages with layered brand graphic. */
export default function EmptyState({
  icon,
  title,
  description,
  action,
  className,
}: {
  /** Tabler icon at ~26px. */
  icon?: ReactNode
  title: string
  description?: ReactNode
  action?: ReactNode
  className?: string
}) {
  return (
    <div className={cn('flex flex-col items-center gap-3.5 px-6 py-14 text-center', className)}>
      {icon && (
        <div aria-hidden="true" className="relative flex size-20 items-center justify-center">
          <span className="absolute inset-0 rounded-full border border-dashed border-[var(--color-hero-border)] bg-[var(--color-hero-soft)]" />
          <span className="absolute -right-0.5 top-1 size-3.5 rounded-full bg-[var(--color-hero)] ring-2 ring-surface" />
          <span className="absolute bottom-1.5 left-0.5 size-2.5 rounded-full bg-accent/25" />
          <span className="relative flex size-12 items-center justify-center rounded-2xl bg-surface text-accent shadow-[0_4px_12px_rgba(24,24,27,0.06)] ring-1 ring-line">
            {icon}
          </span>
        </div>
      )}
      <div className="flex flex-col items-center gap-1.5">
        <p className="text-h3 text-text">{title}</p>
        {description && <div className="max-w-[420px] text-body text-text-2">{description}</div>}
      </div>
      {action && <div className="pt-1">{action}</div>}
    </div>
  )
}
