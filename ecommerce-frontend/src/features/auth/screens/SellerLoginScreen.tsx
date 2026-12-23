import { IconArrowRight, IconBox, IconReceipt, IconWallet } from '@tabler/icons-react'
import AppLink from '../../../components/ui/AppLink'
import { AuthPanelArt } from '../../../components/ui/GeometricArt'
import Tag from '../../../components/ui/Tag'
import AuthShell from '../components/AuthShell'
import FloatingNotices from '../components/FloatingNotices'
import { CardFooterLink } from '../components/FormBits'
import LoginForm, { type LoginFormProps } from '../components/LoginForm'

const FEATURES = [
  { icon: IconBox, text: 'Tự quản lý sản phẩm, ảnh/video và tồn kho' },
  { icon: IconReceipt, text: 'Nhận đơn riêng của shop từ mỗi lần checkout của khách' },
  { icon: IconWallet, text: 'Theo dõi doanh thu, hoa hồng, ví và rút tiền nhanh chóng' },
]

/**
 * I.4 Đăng nhập người bán (landing) · UC-A03 (seller domain).
 * Email + password only (no Google). Pending / rejected / banned seller:
 * return `{ formError }` with the matching reason. Success: III.1 Tổng quan.
 */
export default function SellerLoginScreen({
  registerHref,
  shopHref,
  ...formProps
}: LoginFormProps & {
  registerHref: string
  /** Customer domain URL for "Về trang mua sắm". */
  shopHref: string
}) {
  return (
    <AuthShell
      tag="Kênh Người Bán"
      headerRight={
        <AppLink href={shopHref} className="inline-flex items-center gap-1 text-small font-medium text-text-2 hover:text-text">
          Về trang mua sắm
          <IconArrowRight aria-hidden size={16} />
        </AppLink>
      }
      background={<FloatingNotices layout="login" />}
    >
      <div className="flex w-full max-w-[1080px] flex-col items-center gap-8 lg:flex-row lg:items-stretch lg:gap-10">
        <div className="relative flex w-full flex-1 flex-col items-start justify-between gap-6 overflow-hidden rounded-2xl border border-[var(--color-hero-border)] bg-[var(--color-hero)] p-7 dark:bg-[#191f12] sm:p-9">
          <AuthPanelArt variant="lime" className="absolute inset-0" />
          <div className="relative flex flex-col items-start gap-4">
            <Tag tone="outline" className="border-text/15 bg-surface/85 text-text">
              Kênh Người Bán
            </Tag>
            <p className="text-[30px] font-bold leading-[1.15] tracking-[-0.025em] text-text lg:text-display">
              Bán hàng cùng sàn,
              <br />
              đơn giản và minh bạch.
            </p>
            <p className="max-w-md text-body text-text-2">
              Mở gian hàng miễn phí, tiếp cận khách hàng trên toàn nền tảng.
            </p>
          </div>
          <ul className="relative flex w-full flex-col gap-3">
            {FEATURES.map((feature) => {
              const Icon = feature.icon
              return (
                <li
                  key={feature.text}
                  className="flex items-center gap-3.5 rounded-xl bg-surface/90 px-4 py-3 shadow-[0_4px_14px_rgba(24,24,27,0.06)] dark:border dark:border-line"
                >
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-[var(--color-hero)] text-[#18181b]">
                    <Icon aria-hidden size={18} stroke={1.8} />
                  </span>
                  <span className="text-small font-medium text-text">{feature.text}</span>
                </li>
              )
            })}
          </ul>
        </div>
        <LoginForm
          {...formProps}
          title="Đăng nhập Kênh Người Bán"
          emailPlaceholder="shop@gmail.com"
          footer={<CardFooterLink text="Chưa có tài khoản?" linkText="Đăng ký bán hàng" href={registerHref} />}
        />
      </div>
    </AuthShell>
  )
}
