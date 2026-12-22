import type { ReactNode } from 'react'
import AppLink from '../../../components/ui/AppLink'
import Tag from '../../../components/ui/Tag'
import ThemeToggle from '../../../components/ui/ThemeToggle'
import { cn } from '../../../utils/cn'

/**
 * Page frame shared by I.1–I.7: compact 56px white header with the "sàn." logo,
 * optional role tag and right-side slot, then a soft fresh-tinted body holding
 * the animated floating cards (`background`) and centered content.
 */
export default function AuthShell({
  tag,
  homeHref = '/',
  headerRight,
  background,
  children,
}: {
  /** e.g. "Kênh Người Bán", "Quản trị" */
  tag?: string
  /** Where the "sàn." logo leads (default: shop home "/"). */
  homeHref?: string
  headerRight?: ReactNode
  background?: ReactNode
  children: ReactNode
}) {
  return (
    <div className="flex min-h-screen flex-col bg-[#f7f9f2] dark:bg-bg">
      <header className="flex h-[56px] shrink-0 items-center gap-4 border-b border-line bg-surface px-4 sm:px-8 lg:px-16">
        <AppLink
          href={homeHref}
          title="Về trang chủ"
          className="flex shrink-0 items-center gap-2 text-[19px] font-bold leading-none tracking-tight text-text"
        >
          <span
            aria-hidden
            className="flex size-6 items-center justify-center rounded-[6px] bg-[#18181b] text-[13px] font-bold leading-none text-[var(--color-hero)]"
          >
            s
          </span>
          <span>sàn.</span>
        </AppLink>
        {tag && <Tag tone={tag === 'Kênh Người Bán' ? 'green' : tag === 'Quản trị' ? 'info' : 'neutral'}>{tag}</Tag>}
        <div className="flex-1" />
        <ThemeToggle />
        {headerRight}
      </header>
      <main className="relative flex flex-1 flex-col items-center overflow-clip bg-[#f7f9f2] dark:bg-bg px-4 pb-18 pt-12">
        {background}
        <div className="relative flex w-full flex-col items-center">{children}</div>
      </main>
    </div>
  )
}

/** Header right side: "Đã có tài khoản? [Đăng nhập]". */
export function HeaderPrompt({ text, children }: { text: string; children: ReactNode }) {
  return (
    <div className="flex items-center gap-3.5">
      <span className="hidden text-small text-text-2 sm:inline">{text}</span>
      {children}
    </div>
  )
}

/** White card holding a form (Figma "Card": 440px, 36px padding, 16px gap). */
export function AuthCard({
  title,
  subtitle,
  children,
  className,
}: {
  title: string
  subtitle?: ReactNode
  children: ReactNode
  className?: string
}) {
  return (
    <section
      className={cn(
        'flex w-full max-w-[440px] flex-col gap-4 rounded-2xl border border-line bg-surface p-6 shadow-[0_12px_32px_rgba(24,24,27,0.07)] sm:p-8',
        className,
      )}
    >
      <div className="flex flex-col gap-1.5 pb-1">
        <h1 className="text-h1 text-text">{title}</h1>
        {subtitle && <p className="text-body text-text-2">{subtitle}</p>}
      </div>
      {children}
    </section>
  )
}
