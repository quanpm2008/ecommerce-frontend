import type {
  Address,
  AddressListMeta,
  AddressRequest,
  AuthTokens,
  ChangePasswordRequest,
  Province,
  UpdateUserProfileRequest,
  Ward,
  LoginRequest,
  RegisterRequest,
  RegisterSellerRequest,
  ResetPasswordRequest,
  UserSelfProfile,
} from '../../types'
import { session } from '../session'
import { apiRequest, apiRequestWithMeta } from './client'

/** Identity & Seller Service (api.docx §6.1) — auth endpoints. */
const AUTH = '/v1/identity/auth'

/** POST /auth/login — any role; the caller decides who may enter which app. */
export function login(body: LoginRequest) {
  return apiRequest<AuthTokens>(`${AUTH}/login`, { body, auth: false })
}

/** POST /auth/register → 201 UserSelfProfile (no tokens: user signs in afterwards). */
export function register(body: RegisterRequest) {
  return apiRequest<UserSelfProfile>(`${AUTH}/register`, { body, auth: false })
}

/** POST /auth/register-seller → 201, sellerProfile.approvalStatus = PENDING. */
export function registerSeller(body: RegisterSellerRequest) {
  return apiRequest<UserSelfProfile>(`${AUTH}/register-seller`, { body, auth: false })
}

/** POST /auth/password/forgot → 202, same answer whether the email exists or not. */
export function forgotPassword(email: string) {
  return apiRequest<{ message: string }>(`${AUTH}/password/forgot`, { body: { email }, auth: false })
}

/** POST /auth/password/reset → 204; revokes every session of the user. */
export function resetPassword(body: ResetPasswordRequest) {
  return apiRequest<void>(`${AUTH}/password/reset`, { body, auth: false })
}

/** POST /auth/logout for one refresh token, without touching the stored session. */
export function revoke(refreshToken: string) {
  return apiRequest<void>(`${AUTH}/logout`, { body: { refreshToken }, auth: false })
}

/** Sign out this device: revoke its refresh token, then forget the session locally. */
export async function logout() {
  const refreshToken = session.get()?.refreshToken
  try {
    if (refreshToken) await revoke(refreshToken)
  } finally {
    session.clear()
  }
}

/** GET /users/me */
export function getMe() {
  return apiRequest<UserSelfProfile>('/v1/identity/users/me')
}

/** PATCH /users/me — only fullName / phoneNumber (allowlist). */
export function updateMe(body: UpdateUserProfileRequest) {
  return apiRequest<UserSelfProfile>('/v1/identity/users/me', { method: 'PATCH', body })
}

/** PUT /users/me/password → 204. Revokes every session, including this one. */
export function changePassword(body: ChangePasswordRequest) {
  return apiRequest<void>('/v1/identity/users/me/password', { method: 'PUT', body })
}

const ADDRESSES = '/v1/identity/customers/me/addresses'

/** GET /customers/me/addresses — default first; `meta.maxAddresses` is the limit. */
export function listAddresses() {
  return apiRequestWithMeta<Address[], AddressListMeta>(ADDRESSES)
}

export function createAddress(body: AddressRequest) {
  return apiRequest<Address>(ADDRESSES, { body })
}

export function updateAddress(addressId: string, body: AddressRequest) {
  return apiRequest<Address>(`${ADDRESSES}/${addressId}`, { method: 'PUT', body })
}

export function deleteAddress(addressId: string) {
  return apiRequest<void>(`${ADDRESSES}/${addressId}`, { method: 'DELETE' })
}

/** GET /regions/provinces (proxied from an external source; may be 503). */
export function getProvinces() {
  return apiRequest<Province[]>('/v1/identity/regions/provinces', { auth: false })
}

export function getWards(provinceCode: string) {
  return apiRequest<Ward[]>(`/v1/identity/regions/provinces/${provinceCode}/wards`, { auth: false })
}
