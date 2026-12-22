import { IconMoon, IconSun } from '@tabler/icons-react'
import { useTheme } from '../../services/theme'
import { cn } from '../../utils/cn'

export default function ThemeToggle({ className }: { className?: string }) {
  const { isDark, toggleTheme } = useTheme()
  const label = isDark ? 'Chuyển sang giao diện sáng' : 'Chuyển sang giao diện tối'

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={label}
      title={label}
      className={cn(
        'flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-full text-text-2 transition-colors hover:bg-soft hover:text-text',
        className,
      )}
    >
      {isDark ? <IconSun aria-hidden size={18} stroke={1.9} /> : <IconMoon aria-hidden size={18} stroke={1.9} />}
    </button>
  )
}
