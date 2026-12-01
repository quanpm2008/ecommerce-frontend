import { IconExternalLink, IconX } from '@tabler/icons-react'
import { useState } from 'react'
import { useCustomerLinks } from '../../../components/customer'
import Button from '../../../components/ui/Button'
import Modal from '../../../components/ui/Modal'
import type { Address } from '../../../types'
import { cn } from '../../../utils/cn'
import { formatPhone } from '../../../utils/format'
import { formatAddress } from '../../account/format'

/**
 * II.P4 Popup chọn địa chỉ · UC-B04. Pick from the address book only —
 * adding / editing happens in II.10b ("Quản lý sổ địa chỉ", new tab).
 */
export default function AddressPickerModal({
  open,
  addresses,
  value,
  onClose,
  onConfirm,
}: {
  open: boolean
  addresses: Address[]
  value?: string
  onClose: () => void
  onConfirm: (addressId: string) => void
}) {
  return (
    <Modal open={open} onClose={onClose} title="Chọn địa chỉ nhận hàng" maxWidth="max-w-[520px]">
      <Picker key={value} addresses={addresses} value={value} onClose={onClose} onConfirm={onConfirm} />
    </Modal>
  )
}

function Picker({
  addresses,
  value,
  onClose,
  onConfirm,
}: {
  addresses: Address[]
  value?: string
  onClose: () => void
  onConfirm: (addressId: string) => void
}) {
  const links = useCustomerLinks()
  const [chosen, setChosen] = useState(value ?? addresses[0]?.addressId)

  return (
    <form
      className="flex flex-col gap-5"
      onSubmit={(event) => {
        event.preventDefault()
        if (chosen) onConfirm(chosen)
      }}
    >
      <div className="flex items-start gap-3">
        <h2 className="flex-1 text-h2 text-text">Chọn địa chỉ nhận hàng</h2>
        <button type="button" aria-label="Đóng" onClick={onClose} className="rounded-full p-0.5 text-text-3 hover:text-text">
          <IconX size={20} />
        </button>
      </div>

      <fieldset className="flex max-h-[50vh] flex-col gap-3 overflow-y-auto">
        <legend className="sr-only">Địa chỉ</legend>
        {addresses.map((address) => {
          const active = address.addressId === chosen
          return (
            <label
              key={address.addressId}
              className={cn(
                'flex cursor-pointer items-start gap-3.5 rounded-xl p-4',
                active ? 'border-[1.5px] border-text' : 'border border-line hover:border-line-strong',
              )}
            >
              <input
                type="radio"
                name="address"
                value={address.addressId}
                checked={active}
                onChange={() => setChosen(address.addressId)}
                className="mt-0.5 size-[18px] shrink-0 appearance-none rounded-full border-[1.5px] border-line-strong bg-surface checked:border-[5px] checked:border-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
              />
              <span className="flex min-w-0 flex-col gap-0.5">
                <span className="text-body font-medium text-text">
                  {address.recipientName} · {formatPhone(address.recipientPhone)}
                </span>
                <span className="text-small text-text-2">{formatAddress(address)}</span>
              </span>
            </label>
          )
        })}
      </fieldset>

      <a
        href={links.addresses}
        target="_blank"
        rel="noreferrer"
        className="flex w-fit items-center gap-1 text-small font-medium text-accent hover:text-accent-dark"
      >
        Quản lý sổ địa chỉ
        <IconExternalLink aria-hidden size={16} />
      </a>

      <div className="flex justify-end gap-2.5 pt-1">
        <Button variant="secondary" onClick={onClose}>
          Hủy
        </Button>
        <Button type="submit" disabled={!chosen}>
          Xác nhận
        </Button>
      </div>
    </form>
  )
}
