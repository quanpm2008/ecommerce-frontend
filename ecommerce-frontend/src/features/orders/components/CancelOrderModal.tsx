import { IconArrowBackUp } from '@tabler/icons-react'
import { useState } from 'react'
import Alert from '../../../components/ui/Alert'
import Button from '../../../components/ui/Button'
import Modal from '../../../components/ui/Modal'
import Radio from '../../../components/ui/Radio'
import TextareaField from '../../../components/ui/TextareaField'
import type { CustomerCancelReason } from '../../../types'
import { formatVnd } from '../../../utils/format'
import { CUSTOMER_CANCEL_REASONS } from '../orderStatus'

/**
 * II.P2 Popup hủy đơn · UC-B08.
 */
export default function CancelOrderModal({
  open,
  orderCode,
  sellerName,
  itemCount,
  totalAmountVnd,
  paid,
  onClose,
  onSubmit,
}: {
  open: boolean
  orderCode: string
  sellerName: string
  itemCount: number
  totalAmountVnd: number
  paid: boolean
  onClose: () => void
  onSubmit: (reasonCode: CustomerCancelReason, reasonNote?: string) => Promise<string | void>
}) {
  const [reasonCode, setReasonCode] = useState<CustomerCancelReason>('CHANGED_MIND')
  const [note, setNote] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string>()

  const handleSubmit = async () => {
    setError(undefined)
    if (reasonCode === 'OTHER' && !note.trim()) {
      setError('Vui lòng nhập mô tả khi chọn lý do "Khác".')
      return
    }
    setSubmitting(true)
    const err = await onSubmit(reasonCode, note.trim() || undefined)
    setSubmitting(false)
    if (err) {
      setError(err)
    } else {
      setNote('')
      setReasonCode('CHANGED_MIND')
      onClose()
    }
  }

  return (
    <Modal open={open} onClose={onClose} title={`Hủy đơn ${orderCode}`} maxWidth="max-w-[520px]">
      <div className="flex flex-col gap-5">
        <div className="flex flex-col gap-1 pr-8">
          <h2 className="text-h2 text-text">Hủy đơn {orderCode}</h2>
          <p className="text-small text-text-2">
            {sellerName} · {itemCount} sản phẩm · {formatVnd(totalAmountVnd)}
          </p>
        </div>

        {error && <Alert>{error}</Alert>}

        <fieldset className="flex flex-col gap-2.5">
          <legend className="mb-1 text-small font-medium text-text-2">Lý do hủy *</legend>
          {CUSTOMER_CANCEL_REASONS.map((option) => (
            <Radio
              key={option.code}
              name="cancel-reason"
              label={option.label}
              checked={reasonCode === option.code}
              onChange={() => setReasonCode(option.code)}
            />
          ))}
        </fieldset>

        <TextareaField
          label={reasonCode === 'OTHER' ? 'Mô tả thêm *' : 'Mô tả thêm (tùy chọn)'}
          placeholder="Nhập mô tả..."
          value={note}
          maxLength={500}
          onChange={(e) => setNote(e.target.value)}
        />

        {paid && (
          <div className="flex items-start gap-2.5 rounded-xl bg-warn-soft px-4 py-3 text-small text-warn">
            <IconArrowBackUp aria-hidden size={18} className="mt-0.5 shrink-0" />
            <span>
              Số tiền dự kiến hoàn: <strong>{formatVnd(totalAmountVnd)}</strong> (giả lập). Phần hàng của các người bán
              khác không bị ảnh hưởng.
            </span>
          </div>
        )}

        <div className="flex justify-end gap-2.5 pt-1">
          <Button variant="secondary" onClick={onClose} disabled={submitting}>
            Quay lại
          </Button>
          <Button variant="danger" loading={submitting} onClick={() => void handleSubmit()}>
            Xác nhận hủy
          </Button>
        </div>
      </div>
    </Modal>
  )
}
