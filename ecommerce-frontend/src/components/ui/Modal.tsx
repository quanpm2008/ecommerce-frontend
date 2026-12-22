import { useEffect, useRef, type ReactNode } from 'react'
import { cn } from '../../utils/cn'

/** Centered popup built on the native <dialog> element (focus trap + Esc for free). */
export default function Modal({
  open,
  onClose,
  title,
  children,
  className,
  maxWidth = 'max-w-[440px]',
}: {
  /** Width class; `cn` does not merge Tailwind conflicts, so pass it here instead of in className. */
  maxWidth?: string
  open: boolean
  onClose: () => void
  title: string
  children: ReactNode
  className?: string
}) {
  const ref = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    if (open && !dialog.open) dialog.showModal()
    if (!open && dialog.open) dialog.close()
  }, [open])

  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
      className={cn(
        'm-auto w-[calc(100%-32px)] rounded-card border border-line bg-surface p-7 text-text drop-shadow-card',
        maxWidth,
        'backdrop:bg-black/45 backdrop:backdrop-blur-[2px] dark:backdrop:bg-black/65',
        className,
      )}
    >
      {open && children}
    </dialog>
  )
}
