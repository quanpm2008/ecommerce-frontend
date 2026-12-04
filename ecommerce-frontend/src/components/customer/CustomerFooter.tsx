import { IconInfoCircle } from '@tabler/icons-react'
import AppLink from '../ui/AppLink'
import { useCustomerLinks } from './links'

/** Figma: Footer (4:386). The simulated-payment notice is required by G-15. */
export default function CustomerFooter() {
  const links = useCustomerLinks()
  const linkClass = 'whitespace-nowrap transition-colors hover:text-text'

  return (
    <footer className="border-t border-line bg-[#f7f7f9] py-5">
      <div className="mx-auto flex w-full max-w-[1280px] flex-col gap-2.5 px-4 text-small text-text-3 sm:px-6 md:flex-row md:items-center md:gap-6">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5">
          <span className="whitespace-nowrap">
            © 2026 <span className="font-bold text-text">sàn.</span>
          </span>
          <AppLink href={links.about} className={linkClass}>
            Giới thiệu
          </AppLink>
          <AppLink href={links.contact} className={linkClass}>
            Liên hệ
          </AppLink>
          <AppLink href={links.policy} className={linkClass}>
            Chính sách
          </AppLink>
        </div>
        <p className="flex items-center gap-1.5 md:ml-auto">
          <IconInfoCircle aria-hidden size={15} className="shrink-0" />
          Mọi giao dịch trên sàn là giả lập, không thu tiền thật.
        </p>
      </div>
    </footer>
  )
}
