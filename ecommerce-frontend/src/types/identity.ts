/**
 * Identity & Seller Service DTOs (/api/v1/identity/**) synced with identity-service source code.
 */
import type { IsoDateTime, Uuid, Vnd } from './common'

export type AuthMethod = 'LOCAL' | 'GOOGLE'
export type RoleCode = 'CUSTOMER' | 'SELLER' | 'ADMIN'
export type AccountType = RoleCode
export type AccountStatus = 'ACTIVE' | 'BANNED' | 'DISABLED'
export type UserStatus = 'ACTIVE' | 'DISABLED'
export type ProfileStatus = 'ACTIVE' | 'BANNED'
export type SellerApprovalStatus = 'PENDING' | 'APPROVED' | 'REJECTED'

export type AccessMode =
  | 'FULL'
  | 'OPEN_ORDERS_ONLY'
  | 'ORDERS_AND_WITHDRAWAL'
  | 'WITHDRAWAL_ONLY'
  | 'OBLIGATIONS_READ_ONLY'
  | 'LOGIN_BLOCKED'
  // Legacy mock values kept for preview compatibility
  | 'PAYMENT_BLOCKED'
  | 'BLOCKED'

export type CustomerAccessMode = AccessMode

export type CustomerProfile = {
  customerId: Uuid
  status: ProfileStatus
  banReason: string | null
  /** Legacy field in mocks; real backend expresses this via accessMode !== 'FULL'. */
  paymentBlocked?: boolean
  accessMode: AccessMode
  /** false when the phone number is missing (e.g. Google sign-up). */
  profileComplete: boolean
  createdAt: IsoDateTime
}

/** The signed-in user's own seller profile (embedded in UserSelfProfile). */
export type SellerSelfProfile = {
  sellerId: Uuid
  /** Legacy/mock field; real backend stores shop name in UserSelfProfile.fullName. */
  sellerName?: string
  description: string | null
  logoUrl: string | null
  avatarUrl?: string | null
  /** Legacy/mock field; real backend stores contact phone in UserSelfProfile.phoneNumber. */
  contactPhone?: string
  approvalStatus: SellerApprovalStatus
  status: ProfileStatus
  rejectionReason: string | null
  banReason: string | null
  registeredAt: IsoDateTime
  reviewedAt: IsoDateTime | null
  latestApplicationId?: Uuid | null
}

/** GET /v1/identity/users/me */
export type UserSelfProfile = {
  userId: Uuid
  accountType?: AccountType
  email: string
  authMethod: AuthMethod
  fullName: string
  phoneNumber: string | null
  avatarObjectKey?: string | null
  avatarUrl?: string | null
  accountStatus?: AccountStatus
  userStatus: UserStatus
  bannedAt?: IsoDateTime | null
  disabledAt?: IsoDateTime | null
  restoreUntil?: IsoDateTime | null
  roles: RoleCode[]
  permissions: string[]
  authzVersion: number
  accessMode?: AccessMode
  customerProfile: CustomerProfile | null
  sellerProfile: SellerSelfProfile | null
  createdAt: IsoDateTime
}

/** Helper: whether customer cannot place new orders / pay. */
export function isCustomerPaymentBlocked(profile?: UserSelfProfile | null): boolean {
  const cp = profile?.customerProfile
  if (!cp) return false
  if (cp.paymentBlocked) return true
  const mode = profile?.accessMode ?? cp.accessMode
  return mode === 'OPEN_ORDERS_ONLY' || mode === 'OBLIGATIONS_READ_ONLY' || mode === 'PAYMENT_BLOCKED'
}

/** POST /v1/identity/auth/login, /refresh (refresh_token lives in HttpOnly cookie). */
export type AuthTokens = {
  accessToken: string
  /** Seconds. */
  accessTokenExpiresIn: number
  /** Legacy/mock field; real backend sets HttpOnly cookie instead. */
  refreshToken?: string
  tokenType: 'Bearer'
  accountType?: AccountType
  accessMode?: AccessMode
  profile: UserSelfProfile
}

export type GoogleAuthTokens = AuthTokens & {
  isNewAccount: boolean
}

export type LoginRequest = {
  email: string
  password: string
  accountType: AccountType
}

/** POST /v1/identity/auth/register (customer). */
export type RegisterRequest = {
  email: string
  fullName: string
  phoneNumber: string
  password: string
  confirmPassword: string
}

/** POST /v1/identity/auth/register-seller — backend takes fullName (shop name) + phoneNumber. */
export type RegisterSellerRequest = {
  email: string
  fullName: string
  phoneNumber: string
  password: string
  confirmPassword: string
}

export type RegisterSellerResponse = {
  userId: Uuid
  accountType: 'SELLER'
  sellerProfile: {
    sellerId: Uuid
    approvalStatus: SellerApprovalStatus
    latestApplicationId: Uuid | null
  }
  applicationId: Uuid
}

export type SellerReapplicationRequest = {
  verificationToken: string
  fullName: string
  phoneNumber: string
  description?: string
}

/** POST /v1/identity/auth/password/reset */
export type ResetPasswordRequest = {
  token: string
  newPassword: string
  confirmPassword: string
}

/** PATCH /v1/identity/users/me (strict allowlist). */
export type UpdateUserProfileRequest = {
  fullName?: string
  phoneNumber?: string
  avatarObjectKey?: string | null
}

/** PATCH /v1/identity/sellers/me (strict allowlist). */
export type UpdateSellerProfileRequest = {
  description: string | null
}

/** PUT /v1/identity/users/me/password (LOCAL accounts only). */
export type ChangePasswordRequest = {
  currentPassword: string
  newPassword: string
  confirmPassword: string
}

export type UploadUrlItem = {
  objectKey: string
  uploadUrl: string
  expiresAt: IsoDateTime
}

/** GET /v1/identity/sellers, GET /v1/identity/sellers/{sellerId}. */
export type SellerPublic = {
  sellerId: Uuid
  sellerName: string
  description: string | null
  logoUrl: string | null
}

/** Minimal seller reference embedded in cart/order DTOs. */
export type SellerRef = {
  sellerId: Uuid
  sellerName: string
}

/** Address book entry (GET /v1/identity/customers/me/addresses). */
export type Address = {
  addressId: Uuid
  recipientName: string
  recipientPhone: string
  provinceCode: string
  provinceName: string
  wardCode: string
  wardName: string
  addressDetail: string
  lastUsedAt: IsoDateTime | null
  isDefault: boolean
  createdAt: IsoDateTime
}

/** POST / PUT address body. */
export type AddressRequest = {
  recipientName: string
  recipientPhone: string
  provinceCode: string
  wardCode: string
  addressDetail: string
}

export type AddressListMeta = {
  maxAddresses: number
}

export type Province = {
  code: string
  name: string
}

export type Ward = {
  code: string
  name: string
  provinceCode: string
}

/* ---------- Admin Identity Views (IV.2, IV.3, IV.4) ---------- */

export type AccountObligations = {
  hasOpenOrders: boolean
  hasPendingPayment: boolean
  hasUnresolvedRefund: boolean
  hasPendingFinance: boolean
  pendingBalanceVnd: Vnd
  availableBalanceVnd: Vnd
}

export type BanImpact = {
  evaluatedAt: IsoDateTime
  resultingAccountStatus: AccountStatus
  obligations: AccountObligations
}

export type UserSummary = {
  userId: Uuid
  email: string
  fullName: string
  phoneNumber: string | null
  accountType: AccountType
  accountStatus: AccountStatus
  userStatus: UserStatus
  accessMode: AccessMode
  bannedAt: IsoDateTime | null
  disabledAt: IsoDateTime | null
  restoreUntil: IsoDateTime | null
  authzVersion: number
}

export type CustomerAdminView = {
  user: UserSummary
  customerProfile: CustomerProfile
  banReason: string | null
  banImpact: BanImpact | null
}

export type SellerAdminView = {
  user: UserSummary
  sellerProfile: SellerSelfProfile
  reviewedByUserId: Uuid | null
  banImpact: BanImpact | null
}

export type SellerApplicationView = {
  applicationId: Uuid
  submissionNo: number
  status: SellerApprovalStatus
  fullName: string
  phoneNumber: string
  description: string | null
  submittedAt: IsoDateTime
  reviewedAt: IsoDateTime | null
  reviewedByUserId: Uuid | null
  rejectionReason: string | null
}

export type BanResult = {
  userId: Uuid
  accountType: AccountType
  accountStatus: AccountStatus
  userStatus: UserStatus
  customerStatus: ProfileStatus | null
  sellerStatus: ProfileStatus | null
  accessMode: AccessMode
  bannedAt: IsoDateTime | null
  disabledAt: IsoDateTime | null
  restoreUntil: IsoDateTime | null
  authzVersion: number
  obligations: AccountObligations | null
}

/** Exact Vietnamese reason labels required by identity-service AdminReasons.java (P-21d). */
export const SELLER_REJECT_REASONS = [
  'Thông tin đăng ký không chính xác/không nhất quán',
  'Thông tin gian hàng không phù hợp',
  'Khác',
] as const

export const CUSTOMER_BAN_REASONS = ['Gian lận/lừa đảo', 'Khác'] as const

export const SELLER_BAN_REASONS = [
  'Gian lận/lừa đảo',
  'Kinh doanh hàng cấm',
  'Kinh doanh hàng giả/vi phạm sở hữu trí tuệ',
  'Khác',
] as const
