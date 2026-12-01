import { IconInfoCircle, IconX } from '@tabler/icons-react'
import { useEffect, useState } from 'react'
import Alert from '../../../components/ui/Alert'
import Button from '../../../components/ui/Button'
import Modal from '../../../components/ui/Modal'
import SelectField from '../../../components/ui/SelectField'
import TextField from '../../../components/ui/TextField'
import type { Address, Province, Ward } from '../../../types'
import { useAuthForm } from '../../auth/hooks/useAuthForm'
import { validateRequired } from '../../auth/validation'
import type { AddressFormValues, FormResult } from '../types'

export type RegionLoaders = {
  /** GET /regions/provinces */
  loadProvinces: () => Promise<Province[]>
  /** GET /regions/provinces/{code}/wards */
  loadWards: (provinceCode: string) => Promise<Ward[]>
}

/**
 * II.P5 Popup thêm / sửa địa chỉ · UC-A06. Two-level regions (no district):
 * changing the province clears the ward. No recipient name/phone fields: the
 * team decided they come from the account profile.
 */
export default function AddressFormModal({
  open,
  address,
  onClose,
  onSubmit,
  loadProvinces,
  loadWards,
}: RegionLoaders & {
  open: boolean
  /** Editing this address; undefined = add a new one. */
  address?: Address
  onClose: () => void
  /** Resolve with nothing on success (the modal then closes via onClose). */
  onSubmit: (values: AddressFormValues) => Promise<FormResult<AddressFormValues> | void>
}) {
  return (
    <Modal open={open} onClose={onClose} title={address ? 'Sửa địa chỉ' : 'Thêm địa chỉ mới'} maxWidth="max-w-[520px]">
      {/* Remount per opening so the form starts from the right values. */}
      <AddressForm
        key={address?.addressId ?? 'new'}
        address={address}
        onClose={onClose}
        onSubmit={onSubmit}
        loadProvinces={loadProvinces}
        loadWards={loadWards}
      />
    </Modal>
  )
}

type LoadState<T> = { items: T[]; loading: boolean; error?: string }

function AddressForm({
  address,
  onClose,
  onSubmit,
  loadProvinces,
  loadWards,
}: RegionLoaders & {
  address?: Address
  onClose: () => void
  onSubmit: (values: AddressFormValues) => Promise<FormResult<AddressFormValues> | void>
}) {
  const form = useAuthForm<AddressFormValues>({
    initialValues: {
      provinceCode: address?.provinceCode ?? '',
      wardCode: address?.wardCode ?? '',
      addressDetail: address?.addressDetail ?? '',
    },
    validate: (values) => ({
      provinceCode: validateRequired(values.provinceCode, 'Vui lòng chọn tỉnh/thành.'),
      wardCode: validateRequired(values.wardCode, 'Vui lòng chọn phường/xã.'),
      addressDetail: validateRequired(values.addressDetail, 'Vui lòng nhập địa chỉ chi tiết.'),
    }),
    submit: (values) =>
      onSubmit({
        provinceCode: values.provinceCode,
        wardCode: values.wardCode,
        addressDetail: values.addressDetail.trim(),
      }),
  })

  const provinceCode = form.values.provinceCode
  const [provinces, setProvinces] = useState<LoadState<Province>>({ items: [], loading: true })
  const [wards, setWards] = useState<LoadState<Ward> & { province?: string }>({ items: [], loading: false })
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let cancelled = false
    loadProvinces().then(
      (items) => !cancelled && setProvinces({ items, loading: false }),
      () => !cancelled && setProvinces({ items: [], loading: false, error: 'Không tải được danh sách tỉnh/thành.' }),
    )
    return () => {
      cancelled = true
    }
  }, [loadProvinces, attempt])

  useEffect(() => {
    if (!provinceCode) return
    let cancelled = false
    loadWards(provinceCode).then(
      (items) => !cancelled && setWards({ items, loading: false, province: provinceCode }),
      () =>
        !cancelled &&
        setWards({ items: [], loading: false, province: provinceCode, error: 'Không tải được danh sách phường/xã.' }),
    )
    return () => {
      cancelled = true
    }
  }, [loadWards, provinceCode, attempt])

  const wardsReady = wards.province === provinceCode
  const regionError = provinces.error ?? (wardsReady ? wards.error : undefined)

  return (
    <form
      noValidate
      onSubmit={form.handleSubmit(onClose)}
      className="flex flex-col gap-5"
    >
      <div className="flex items-start gap-3">
        <h2 className="flex-1 text-h2 text-text">{address ? 'Sửa địa chỉ' : 'Thêm địa chỉ mới'}</h2>
        <button type="button" aria-label="Đóng" onClick={onClose} className="rounded-full p-0.5 text-text-3 hover:text-text">
          <IconX size={20} />
        </button>
      </div>

      {form.formError && <Alert>{form.formError}</Alert>}

      <SelectField
        label="Tỉnh / Thành phố *"
        name="provinceCode"
        placeholder={provinces.loading ? 'Đang tải…' : 'Chọn tỉnh/thành'}
        disabled={provinces.loading || !!provinces.error}
        value={provinceCode}
        error={form.field('provinceCode').error}
        options={provinces.items.map((p) => ({ value: p.code, label: p.name }))}
        onChange={(event) => {
          form.setValue('provinceCode', event.target.value)
          form.setValue('wardCode', '')
        }}
      />
      <SelectField
        label="Phường / Xã / Đặc khu *"
        name="wardCode"
        placeholder={!provinceCode ? 'Chọn sau khi chọn tỉnh/thành' : wardsReady ? 'Chọn phường/xã' : 'Đang tải…'}
        disabled={!provinceCode || !wardsReady || !!wards.error}
        value={form.values.wardCode}
        error={form.field('wardCode').error}
        options={wardsReady ? wards.items.map((w) => ({ value: w.code, label: w.name })) : []}
        onChange={(event) => form.setValue('wardCode', event.target.value)}
      />
      <TextField
        label="Địa chỉ chi tiết *"
        autoComplete="street-address"
        placeholder="Số nhà, tên đường, thôn/xóm…"
        maxLength={300}
        {...form.field('addressDetail')}
      />

      {regionError ? (
        <Alert tone="warn" className="flex items-center justify-between gap-3">
          {regionError}
          <button
            type="button"
            className="shrink-0 font-medium underline"
            onClick={() => {
              setProvinces((current) => ({ ...current, loading: true, error: undefined }))
              setWards({ items: [], loading: false })
              setAttempt((n) => n + 1)
            }}
          >
            Thử lại
          </button>
        </Alert>
      ) : (
        <p className="flex items-start gap-2.5 rounded-xl bg-soft px-4 py-3 text-small text-text-2">
          <IconInfoCircle aria-hidden size={18} className="shrink-0" />
          Địa giới 2 cấp (không có quận/huyện). Đổi tỉnh/thành thì phải chọn lại phường/xã.
        </p>
      )}

      <div className="flex justify-end gap-2.5 pt-1">
        <Button variant="secondary" onClick={onClose} disabled={form.submitting}>
          Hủy
        </Button>
        <Button type="submit" loading={form.submitting}>
          Lưu địa chỉ
        </Button>
      </div>
    </form>
  )
}
