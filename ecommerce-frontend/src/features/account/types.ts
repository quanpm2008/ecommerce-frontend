import type { FormResult } from '../auth/types'

export type { FormResult }

/** II.10 — PATCH /users/me. */
export type ProfileValues = {
  fullName: string
  phone: string
}

/**
 * II.P5 — what the form asks for. The recipient (name + phone) is not on the
 * form: it is taken from the account profile, see ./integration.ts.
 */
export type AddressFormValues = {
  provinceCode: string
  wardCode: string
  addressDetail: string
}

/** II.10c — PUT /users/me/password. */
export type ChangePasswordValues = {
  currentPassword: string
  newPassword: string
}
export type ChangePasswordFields = {
  currentPassword: string
  password: string
  confirmPassword: string
}
