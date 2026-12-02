import type {
  Address,
  AddressListMeta,
  AddressRequest,
  AuthTokens,
  BanResult,
  ChangePasswordRequest,
  CustomerAdminView,
  GoogleAuthTokens,
  LoginRequest,
  PageMeta,
  ProfileStatus,
  Province,
  RegisterRequest,
  RegisterSellerRequest,
  RegisterSellerResponse,
  ResetPasswordRequest,
  SellerAdminView,
  SellerApplicationView,
  SellerApprovalStatus,
  SellerPublic,
  SellerReapplicationRequest,
  SellerSelfProfile,
  UpdateSellerProfileRequest,
  UpdateUserProfileRequest,
  UploadUrlItem,
  UserSelfProfile,
  Ward,
} from '../../types'
import { session } from '../session'
import { apiRequest, apiRequestWithMeta, buildQuery, uploadToPresignedUrl } from './client'

/** Identity & Seller Service (/api/v1/identity/**) */
const BASE = '/v1/identity'
const AUTH = `${BASE}/auth`

/** POST /auth/login — requires accountType (CUSTOMER | SELLER | ADMIN). Sets HttpOnly refresh cookie. */
export function login(body: LoginRequest) {
  return apiRequest<AuthTokens>(`${AUTH}/login`, { body, auth: false })
}

/** POST /auth/google — customer Google OAuth ID token login. */
export function loginWithGoogle(idToken: string) {
  return apiRequest<GoogleAuthTokens>(`${AUTH}/google`, { body: { idToken }, auth: false })
}

/** POST /auth/register → 201 UserSelfProfile */
export function register(body: RegisterRequest) {
  return apiRequest<UserSelfProfile>(`${AUTH}/register`, { body, auth: false })
}

/** POST /auth/register-seller → 201 (approvalStatus = PENDING) */
export function registerSeller(body: RegisterSellerRequest) {
  return apiRequest<RegisterSellerResponse>(`${AUTH}/register-seller`, { body, auth: false })
}

/** POST /auth/seller-reapplication/challenge → 202 */
export function requestSellerReapplicationChallenge(email: string) {
  return apiRequest<{ message: string }>(`${AUTH}/seller-reapplication/challenge`, { body: { email }, auth: false })
}

/** POST /auth/seller-reapplication → 201 */
export function submitSellerReapplication(body: SellerReapplicationRequest) {
  return apiRequest<{ sellerId: string; applicationId: string; approvalStatus: SellerApprovalStatus }>(
    `${AUTH}/seller-reapplication`,
    { body, auth: false },
  )
}

/** POST /auth/password/forgot → 202 */
export function forgotPassword(email: string) {
  return apiRequest<{ message: string }>(`${AUTH}/password/forgot`, { body: { email }, auth: false })
}

/** POST /auth/password/reset → 204 */
export function resetPassword(body: ResetPasswordRequest) {
  return apiRequest<void>(`${AUTH}/password/reset`, { body, auth: false })
}

/** POST /auth/logout — revokes refresh cookie on server, then clears local session. */
export async function logout() {
  try {
    if (session.accessToken()) {
      await apiRequest<void>(`${AUTH}/logout`, { method: 'POST', auth: true })
    }
  } finally {
    session.clear()
  }
}

/** GET /users/me */
export function getMe() {
  return apiRequest<UserSelfProfile>(`${BASE}/users/me`)
}

/** PATCH /users/me — strict keys: only sends defined fields. */
export function updateMe(body: UpdateUserProfileRequest) {
  const payload: Record<string, unknown> = {}
  if (body.fullName !== undefined) payload.fullName = body.fullName
  if (body.phoneNumber !== undefined) payload.phoneNumber = body.phoneNumber
  if (body.avatarObjectKey !== undefined) payload.avatarObjectKey = body.avatarObjectKey
  return apiRequest<UserSelfProfile>(`${BASE}/users/me`, { method: 'PATCH', body: payload })
}

/** PUT /users/me/password → 204 */
export function changePassword(body: ChangePasswordRequest) {
  return apiRequest<void>(`${BASE}/users/me/password`, { method: 'PUT', body })
}

/**
 * Upload an avatar/logo image via identity-service presigned URL (object wrapper `{ files: [...] }`),
 * then return the `objectKey` to pass to `PATCH /users/me`.
 */
export async function uploadAvatar(file: File): Promise<string> {
  const items = await apiRequest<UploadUrlItem[]>(`${BASE}/media/upload-urls`, {
    body: {
      files: [
        {
          fileName: file.name,
          mimeType: file.type,
          sizeBytes: file.size,
          purpose: 'AVATAR',
        },
      ],
    },
  })
  const first = items[0]
  if (!first) throw new Error('Không nhận được đường dẫn tải ảnh lên.')
  await uploadToPresignedUrl(first.uploadUrl, file)
  return first.objectKey
}

/** PATCH /sellers/me — strict key: `{ description }`. */
export function updateSellerMe(body: UpdateSellerProfileRequest) {
  return apiRequest<SellerSelfProfile>(`${BASE}/sellers/me`, {
    method: 'PATCH',
    body: { description: body.description },
  })
}

/* ---------- Public Sellers (II.1, II.3, II.5) ---------- */

export function listPublicSellers(params: { q?: string; page?: number; size?: number } = {}) {
  return apiRequestWithMeta<SellerPublic[], PageMeta>(
    `${BASE}/sellers${buildQuery({ q: params.q, page: params.page ?? 1, size: params.size ?? 20 })}`,
    { auth: false },
  )
}

export function getPublicSeller(sellerId: string) {
  return apiRequest<SellerPublic>(`${BASE}/sellers/${sellerId}`, { auth: false })
}

/* ---------- Customer Address Book (II.10b) ---------- */

const ADDRESSES = `${BASE}/customers/me/addresses`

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

/* ---------- Regions ---------- */

export function getProvinces() {
  return apiRequest<Province[]>(`${BASE}/regions/provinces`, { auth: false })
}

export function getWards(provinceCode: string) {
  return apiRequest<Ward[]>(`${BASE}/regions/provinces/${provinceCode}/wards`, { auth: false })
}

/* ---------- Admin Identity Endpoints (IV.2, IV.3, IV.4) ---------- */

export function listAdminCustomers(
  params: { q?: string; status?: ProfileStatus; page?: number; size?: number; sort?: string } = {},
) {
  return apiRequestWithMeta<CustomerAdminView[], PageMeta>(
    `${BASE}/admin/customers${buildQuery({
      q: params.q,
      status: params.status,
      page: params.page ?? 1,
      size: params.size ?? 20,
      sort: params.sort,
    })}`,
  )
}

export function getAdminCustomer(customerId: string) {
  return apiRequest<CustomerAdminView>(`${BASE}/admin/customers/${customerId}`)
}

export function listAdminSellers(
  params: {
    q?: string
    approvalStatus?: SellerApprovalStatus
    status?: ProfileStatus
    page?: number
    size?: number
    sort?: string
  } = {},
) {
  return apiRequestWithMeta<SellerAdminView[], PageMeta>(
    `${BASE}/admin/sellers${buildQuery({
      q: params.q,
      approvalStatus: params.approvalStatus,
      status: params.status,
      page: params.page ?? 1,
      size: params.size ?? 20,
      sort: params.sort,
    })}`,
  )
}

export function getAdminSeller(sellerId: string) {
  return apiRequest<SellerAdminView>(`${BASE}/admin/sellers/${sellerId}`)
}

export function getAdminSellerApplications(sellerId: string) {
  return apiRequest<SellerApplicationView[]>(`${BASE}/admin/sellers/${sellerId}/applications`)
}

export function approveAdminSeller(sellerId: string) {
  return apiRequest<SellerAdminView>(`${BASE}/admin/sellers/${sellerId}/approve`, { method: 'POST' })
}

export function rejectAdminSeller(sellerId: string, reason: string) {
  return apiRequest<SellerAdminView>(`${BASE}/admin/sellers/${sellerId}/reject`, {
    method: 'POST',
    body: { reason },
  })
}

export function banUser(userId: string, reason: string) {
  return apiRequest<BanResult>(`${BASE}/admin/ban/${userId}`, {
    method: 'POST',
    body: { reason },
  })
}

export function unbanUser(userId: string, reason?: string) {
  return apiRequest<BanResult>(`${BASE}/admin/unban/${userId}`, {
    method: 'POST',
    body: reason ? { reason } : {},
  })
}
