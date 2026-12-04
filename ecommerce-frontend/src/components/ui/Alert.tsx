import type { ReactNode } from 'react'
import { cn } from '../../utils/cn'

type AlertTone = 'danger' | 'warn' | 'info' | 'success'

const toneClasses: Record<AlertTone, string> = {
  danger: 'border border-danger/20 bg-danger-soft text-danger',
  warn: 'border border-warn/20 bg-warn-soft text-warn',
  info: 'border border-info/20 bg-info-soft text-info',
  success: 'border border-success/20 bg-success-soft text-success',
}

/** Inline message block for form-level feedback. */
export default function Alert({
  tone = 'danger',
  className,
  children,
}: {
  tone?: AlertTone
  className?: string
  children: ReactNode
}) {
  return (
    <div
      role={tone === 'danger' || tone === 'warn' ? 'alert' : 'status'}
      className={cn('w-full rounded-field px-3.5 py-2.5 text-small', toneClasses[tone], className)}
    >
      {children}
    </div>
  )
}
