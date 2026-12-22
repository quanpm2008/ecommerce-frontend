import { cn } from '../../utils/cn'

/**
 * Figma: 0. Design system › Button.
 * Primary = main action (max 1 per screen), Secondary = secondary action,
 * Dark = buy now, Danger = irreversible action, Ghost = link-like button.
 */
export type ButtonVariant = 'primary' | 'secondary' | 'dark' | 'hero' | 'danger' | 'ghost'
export type ButtonSize = 's' | 'm' | 'l'

const variantClasses: Record<ButtonVariant, string> = {
  primary: 'bg-accent text-white hover:bg-accent-dark dark:bg-[#0d9488] dark:text-white dark:hover:bg-[#0f766e] active:opacity-90',
  secondary: 'border border-line-strong bg-surface text-text hover:border-line-strong hover:bg-soft active:bg-soft-2',
  dark: 'bg-[#1d1d1f] text-white hover:bg-[#323236] dark:bg-[#f4f4f6] dark:text-[#18181b] dark:hover:bg-[#e4e4e8] active:opacity-90',
  hero: 'bg-[var(--color-hero)] text-[#18181b] font-semibold hover:bg-[#d6eb73] active:opacity-90',
  danger: 'bg-danger text-white hover:bg-danger/90 active:opacity-90',
  ghost: 'text-text-2 hover:bg-soft hover:text-text',
}

const sizeClasses: Record<ButtonSize, string> = {
  s: 'h-8 px-3.5 text-small',
  m: 'h-10 px-4 text-body',
  l: 'h-12 px-5 text-body',
}

export function buttonClasses({
  variant = 'primary',
  size = 'm',
  block = false,
  className,
}: {
  variant?: ButtonVariant
  size?: ButtonSize
  block?: boolean
  className?: string
} = {}) {
  return cn(
    'inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-lg font-medium transition-colors duration-200',
    'disabled:cursor-not-allowed disabled:opacity-60',
    variantClasses[variant],
    sizeClasses[size],
    block && 'w-full',
    className,
  )
}
