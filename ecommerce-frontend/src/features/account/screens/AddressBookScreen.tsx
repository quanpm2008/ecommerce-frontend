import { IconMapPin, IconPlus } from '@tabler/icons-react'
import { useState } from 'react'
import Alert from '../../../components/ui/Alert'
import Button from '../../../components/ui/Button'
import EmptyState from '../../../components/ui/EmptyState'
import Modal from '../../../components/ui/Modal'
import Tag from '../../../components/ui/Tag'
import type { Address } from '../../../types'
import { ListError } from '../../catalog/components/ProductGrid'
import AccountShell, { AccountCard } from '../components/AccountShell'
import AddressFormModal, { type RegionLoaders } from '../components/AddressFormModal'
import { formatPhone } from '../../../utils/format'
import { formatAddress } from '../format'
import type { AddressFormValues, FormResult } from '../types'

type SubmitAddress = (values: AddressFormValues) => Promise<FormResult<AddressFormValues> | void>

/**
 * II.10b Tài khoản – Địa chỉ · UC-A06.
 * - "Thêm" / "Sửa" open II.P5. No "set as default": the default is the
 *   address used most recently (`isDefault`), shown as "Dùng gần nhất".
 * - Deleting the default lets the system pick another; deleting all is allowed.
 * - Editing never changes addresses already on orders (snapshots).
 */
export default function AddressBookScreen({
  fullName,
  canChangePassword,
  addresses,
  maxAddresses,
  loading,
  error,
  onRetry,
  onCreate,
  onUpdate,
  onDelete,
  loadProvinces,
  loadWards,
}: RegionLoaders & {
  fullName: string
  canChangePassword?: boolean
  addresses: Address[]
  /** `meta.maxAddresses` (P-09). */
  maxAddresses?: number
  loading?: boolean
  error?: string
  onRetry?: () => void
  onCreate: SubmitAddress
  onUpdate: (address: Address, values: AddressFormValues) => ReturnType<SubmitAddress>
  /** Resolve with an error message to show, or nothing on success. */
  onDelete: (addressId: string) => Promise<string | void>
}) {
  const [editing, setEditing] = useState<Address | 'new' | null>(null)
  const [deleting, setDeleting] = useState<Address | null>(null)
  const [deleteBusy, setDeleteBusy] = useState(false)
  const [deleteError, setDeleteError] = useState<string>()
  const full = maxAddresses != null && addresses.length >= maxAddresses

  return (
    <AccountShell
      fullName={fullName}
      canChangePassword={canChangePassword}
      title="Địa chỉ của tôi"
      action={
        <Button icon={<IconPlus size={18} />} disabled={loading || full} onClick={() => setEditing('new')}>
          Thêm địa chỉ
        </Button>
      }
    >
      {error ? (
        <AccountCard>
          <ListError message={error} onRetry={onRetry} />
        </AccountCard>
      ) : loading ? (
        <AccountCard className="flex flex-col gap-5">
          {[0, 1].map((i) => (
            <div key={i} aria-hidden className="flex animate-pulse flex-col gap-2">
              <span className="h-4 w-56 rounded bg-soft" />
              <span className="h-3 w-80 max-w-full rounded bg-soft" />
            </div>
          ))}
        </AccountCard>
      ) : addresses.length === 0 ? (
        <AccountCard>
          <EmptyState
            icon={<IconMapPin size={26} />}
            title="Chưa có địa chỉ nào"
            description="Thêm địa chỉ nhận hàng trước khi đặt hàng."
          />
        </AccountCard>
      ) : (
        <ul className="rounded-card border border-line bg-surface px-5">
          {addresses.map((address) => (
            <li key={address.addressId} className="flex items-start gap-3 border-b border-line py-5 last:border-b-0">
              <IconMapPin aria-hidden size={18} className="mt-0.5 shrink-0 text-text-3" />
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <p className="flex flex-wrap items-center gap-x-1.5 gap-y-1">
                  <span className="text-body font-medium text-text">{address.recipientName}</span>
                  <span className="text-small text-text-3">· {formatPhone(address.recipientPhone)}</span>
                  {address.isDefault && <Tag tone="green">Dùng gần nhất</Tag>}
                </p>
                <p className="text-small text-text-2">{formatAddress(address)}</p>
              </div>
              <div className="flex shrink-0 gap-1">
                <Button variant="ghost" size="s" onClick={() => setEditing(address)}>
                  Sửa
                </Button>
                <Button
                  variant="ghost"
                  size="s"
                  onClick={() => {
                    setDeleteError(undefined)
                    setDeleting(address)
                  }}
                >
                  Xóa
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {maxAddresses != null && !error && (
        <p className="text-small text-text-3">
          {full ? `Đã đạt tối đa ${maxAddresses} địa chỉ. Xóa bớt để thêm mới.` : `Tối đa ${maxAddresses} địa chỉ.`} Địa chỉ mặc
          định khi thanh toán là địa chỉ dùng gần nhất.
        </p>
      )}

      <AddressFormModal
        open={editing !== null}
        address={editing === 'new' ? undefined : (editing ?? undefined)}
        onClose={() => setEditing(null)}
        onSubmit={(values) => (editing && editing !== 'new' ? onUpdate(editing, values) : onCreate(values))}
        loadProvinces={loadProvinces}
        loadWards={loadWards}
      />

      <Modal open={deleting !== null} onClose={() => !deleteBusy && setDeleting(null)} title="Xóa địa chỉ">
        {deleting && (
          <div className="flex flex-col gap-4">
            <h2 className="text-h2 text-text">Xóa địa chỉ này?</h2>
            <p className="text-body text-text-2">
              {deleting.recipientName} · {formatAddress(deleting)}
            </p>
            <p className="text-small text-text-3">Các đơn đã đặt vẫn giữ nguyên địa chỉ giao hàng.</p>
            {deleteError && <Alert>{deleteError}</Alert>}
            <div className="flex justify-end gap-2.5">
              <Button variant="secondary" disabled={deleteBusy} onClick={() => setDeleting(null)}>
                Hủy
              </Button>
              <Button
                variant="danger"
                loading={deleteBusy}
                onClick={async () => {
                  setDeleteBusy(true)
                  const message = await onDelete(deleting.addressId)
                  setDeleteBusy(false)
                  if (message) setDeleteError(message)
                  else setDeleting(null)
                }}
              >
                Xóa địa chỉ
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </AccountShell>
  )
}
