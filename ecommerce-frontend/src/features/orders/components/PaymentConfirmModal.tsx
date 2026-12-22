import { IconCreditCard, IconExternalLink, IconRefresh } from '@tabler/icons-react'
import Button from '../../../components/ui/Button'
import Modal from '../../../components/ui/Modal'
import Tag from '../../../components/ui/Tag'
import { useTheme, type Theme } from '../../../services/theme'
import { formatVnd } from '../../../utils/format'

function withThemeParam(rawUrl: string, theme: Theme): string {
  try {
    const url = new URL(rawUrl, window.location.origin)
    url.searchParams.set('theme', theme)
    return url.toString()
  } catch {
    const sep = rawUrl.includes('?') ? '&' : '?'
    return `${rawUrl}${sep}theme=${theme}`
  }
}

/**
 * II.P1 Popup xác nhận thanh toán · UC-B05.
 * Shows the checkout total and opens the simulated payment gateway (`paymentUrl`).
 */
export default function PaymentConfirmModal({
  open,
  checkoutCode,
  orderCount,
  itemCount,
  totalAmountVnd,
  paymentUrl,
  onClose,
}: {
  open: boolean
  checkoutCode: string
  orderCount: number
  itemCount: number
  totalAmountVnd: number
  paymentUrl?: string | null
  onClose: () => void
}) {
  const { theme } = useTheme()

  return (
    <Modal open={open} onClose={onClose} title="Xác nhận thanh toán" maxWidth="max-w-[520px]">
      <div className="flex flex-col gap-5">
        <div className="flex flex-col gap-1 pr-8">
          <h2 className="text-h2 text-text">Xác nhận thanh toán</h2>
          <p className="text-small text-text-2">
            Thanh toán {checkoutCode} · {orderCount} đơn · {itemCount} sản phẩm
          </p>
        </div>

        <div className="flex items-baseline justify-between rounded-card bg-soft px-5 py-4">
          <span className="text-body text-text-2">Tổng thanh toán</span>
          <span className="text-number text-text">{formatVnd(totalAmountVnd)}</span>
        </div>

        <div className="flex items-start gap-3">
          <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-soft text-text">
            <IconCreditCard aria-hidden size={20} />
          </div>
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-body font-medium text-text">Bộ giả lập thanh toán nội bộ</span>
              <Tag tone="sim" icon={<IconRefresh aria-hidden size={13} />}>
                Giả lập
              </Tag>
            </div>
            <p className="text-small text-text-2">
              Hệ thống chuyển bạn tới trang bộ giả lập để xác nhận thanh toán chung. Không cần nhập thẻ, không phát sinh
              tiền thật.
            </p>
          </div>
        </div>

        <div className="flex justify-end gap-2.5 pt-1">
          <Button variant="secondary" onClick={onClose}>
            Hủy
          </Button>
          {paymentUrl ? (
            <Button
              icon={<IconExternalLink size={17} />}
              onClick={() => {
                window.location.href = withThemeParam(paymentUrl, theme)
              }}
            >
              Xác nhận thanh toán
            </Button>
          ) : (
            <Button loading disabled>
              Đang tạo liên kết...
            </Button>
          )}
        </div>
      </div>
    </Modal>
  )
}
