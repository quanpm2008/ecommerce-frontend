/**
 * Real handlers for the account screens (II.10, II.10b, II.10c, II.P5):
 * call identity-service and turn API errors into what the forms display.
 */
import { ApiError } from '../../services/api/client'
import * as identity from '../../services/api/identity'
import { session } from '../../services/session'
import { toFormResult } from '../auth/integration'
import type { Address, AddressRequest, UserSelfProfile } from '../../types'
import type { AddressFormValues, ChangePasswordFields, ChangePasswordValues, FormResult, ProfileValues } from './types'

/**
 * II.10 — sends only the changed fields; keeps the cached profile in sync.
 * Team rule: an address's recipient is always the account holder, so a new
 * name/phone is copied onto every saved address too.
 */
export async function saveProfile(values: Partial<ProfileValues>): Promise<FormResult<ProfileValues> | void> {
  let profile: UserSelfProfile
  try {
    profile = await identity.updateMe({ fullName: values.fullName, phoneNumber: values.phone })
    session.setProfile(profile)
  } catch (error) {
    return toFormResult(error)
  }
  if (!(await syncAddressRecipients(profile))) {
    return { formError: 'Đã lưu hồ sơ, nhưng chưa cập nhật được tên/SĐT trong sổ địa chỉ. Vui lòng lưu lại.' }
  }
}

/** Rewrite the recipient of every address that differs from the profile. Returns false if any update failed. */
async function syncAddressRecipients(profile: UserSelfProfile): Promise<boolean> {
  const phone = profile.phoneNumber
  if (!phone || !profile.customerProfile) return true
  try {
    const { data: addresses } = await identity.listAddresses()
    const stale = addresses.filter((a) => a.recipientName !== profile.fullName || a.recipientPhone !== phone)
    const results = await Promise.allSettled(
      stale.map((a) => identity.updateAddress(a.addressId, { ...addressFields(a), recipientName: profile.fullName, recipientPhone: phone })),
    )
    return results.every((r) => r.status === 'fulfilled')
  } catch {
    return false
  }
}

function addressFields(a: Address): AddressFormValues {
  return { provinceCode: a.provinceCode, wardCode: a.wardCode, addressDetail: a.addressDetail }
}

/** Recipient of any address = the signed-in account holder; undefined if the profile has no phone yet. */
function recipient(): Pick<AddressRequest, 'recipientName' | 'recipientPhone'> | undefined {
  const profile = session.get()?.profile
  return profile?.phoneNumber ? { recipientName: profile.fullName, recipientPhone: profile.phoneNumber } : undefined
}

const NEED_PHONE = 'Vui lòng bổ sung số điện thoại trong Hồ sơ trước khi lưu địa chỉ.'

/**
 * II.10c — success revokes every session on the server, this one included.
 * The local session is cleared by the page when it leaves for the login screen
 * (clearing it here would redirect before the success message shows).
 */
export async function changePassword(values: ChangePasswordValues): Promise<FormResult<ChangePasswordFields> | void> {
  try {
    await identity.changePassword({ ...values, confirmPassword: values.newPassword })
  } catch (error) {
    if (error instanceof ApiError) {
      if (error.code === 'PASSWORD_INCORRECT') return { fieldErrors: { currentPassword: 'Mật khẩu hiện tại không đúng.' } }
      if (error.code === 'PASSWORD_SAME_AS_OLD') return { fieldErrors: { password: 'Mật khẩu mới phải khác mật khẩu hiện tại.' } }
    }
    return toFormResult(error)
  }
}

const ADDRESS_ERRORS: Record<string, FormResult<AddressFormValues>> = {
  INVALID_REGION: { fieldErrors: { wardCode: 'Phường/xã không thuộc tỉnh/thành đã chọn. Vui lòng chọn lại.' } },
  ADDRESS_LIMIT_EXCEEDED: { formError: 'Sổ địa chỉ đã đầy. Xóa bớt địa chỉ để thêm mới.' },
  REGION_SOURCE_UNAVAILABLE: { formError: 'Danh mục địa giới đang tạm gián đoạn. Vui lòng thử lại sau.' },
  NOT_FOUND: { formError: 'Địa chỉ này không còn tồn tại. Hãy tải lại trang.' },
}

function addressError(error: unknown): FormResult<AddressFormValues> {
  if (error instanceof ApiError && ADDRESS_ERRORS[error.code]) return ADDRESS_ERRORS[error.code]
  const result = toFormResult<AddressFormValues>(error)
  // Recipient fields are not on the form, so any error about them goes to the top.
  if (error instanceof ApiError && error.code === 'VALIDATION_ERROR' && !result.formError) {
    const onForm = Object.keys(result.fieldErrors ?? {}).some((f) => ['provinceCode', 'wardCode', 'addressDetail'].includes(f))
    if (!onForm) return { formError: 'Họ tên hoặc số điện thoại trong Hồ sơ không hợp lệ. Vui lòng cập nhật Hồ sơ.' }
  }
  return result
}

export async function createAddress(values: AddressFormValues): Promise<FormResult<AddressFormValues> | void> {
  const who = recipient()
  if (!who) return { formError: NEED_PHONE }
  const body: AddressRequest = { ...values, ...who }
  try {
    await identity.createAddress(body)
  } catch (error) {
    return addressError(error)
  }
}

export async function updateAddress(address: Address, values: AddressFormValues): Promise<FormResult<AddressFormValues> | void> {
  const who = recipient()
  if (!who) return { formError: NEED_PHONE }
  const body: AddressRequest = { ...values, ...who }
  try {
    await identity.updateAddress(address.addressId, body)
  } catch (error) {
    return addressError(error)
  }
}

/** Returns a message to show, or nothing on success. */
export async function deleteAddress(addressId: string): Promise<string | void> {
  try {
    await identity.deleteAddress(addressId)
  } catch (error) {
    // Already gone counts as deleted.
    if (error instanceof ApiError && error.code === 'NOT_FOUND') return
    return toFormResult(error).formError ?? 'Không xóa được địa chỉ. Vui lòng thử lại.'
  }
}
