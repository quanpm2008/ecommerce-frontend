import type { ButtonHTMLAttributes } from 'react'
import { cn } from '../../utils/cn'

/** Figma: 0. Design system › Chip. Filter/sort pill; dark when active. */
export default function Chip({
  active = false,
  className,
  type = 'button',
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { active?: boolean }) {
  return (
    <button
      type={type}
      aria-pressed={active}
      className={cn(
        'inline-flex h-8 shrink-0 cursor-pointer items-center whitespace-nowrap rounded-full px-3.5 text-small transition-colors duration-200',
        active
          ? 'bg-[#1d1d1f] font-medium text-white dark:bg-[#f4f4f6] dark:text-[#18181b]'
          : 'border border-line bg-surface text-text-2 hover:border-line-strong hover:bg-soft hover:text-text',
        className,
      )}
      {...rest}
    />
  )
}
