/**
 * Real `onSubmit` handlers for the auth screens (I.1–I.7): map form values to
 * identity-service (/api/v1/identity/auth/*), and turn API errors into FormResult.
 */
import { ApiError } from '../../services/api/client'
import * as identity from '../../services/api/identity'
import { session } from '../../services/session'
import type { AccountType, UserSelfProfile } from '../../types'
import type {
  AuthRole,
  CustomerRegisterFields,
  CustomerRegisterValues,
  FieldErrors,
  ForgotPasswordValues,
  FormResult,
  GoogleAuthResult,
  LoginValues,
  ResetPasswordResult,
  ResetPasswordValues,
  SellerRegisterFields,
  SellerRegisterValues,
} from './types'

const ROLE_TO_ACCOUNT_TYPE: Record<AuthRole, AccountType> = {
  customer: 'CUSTOMER',
  seller: 'SELLER',
  admin: 'ADMIN',
}

const MESSAGES: Record<string, string> = {
  INVALID_CREDENTIALS: 'Email hoặc mật khẩu không đúng.',
  ACCOUNT_DISABLED: 'Tài khoản đã bị vô hiệu hóa. Vui lòng liên hệ hỗ trợ.',
  ACCOUNT_BANNED: 'Tài khoản đã bị khóa. Vui lòng liên hệ hỗ trợ.',
  SELLER_PENDING_APPROVAL: 'Hồ sơ của bạn đang chờ duyệt. Kết quả sẽ được gửi qua email.',
  SELLER_REJECTED: 'Hồ sơ người bán đã bị từ chối. Vui lòng kiểm tra email để nộp lại hồ sơ.',
  WRONG_AUTH_METHOD: 'Email này đã đăng ký bằng Google. Vui lòng chọn "Tiếp tục với Google".',
  GOOGLE_AUTH_FAILED: 'Xác thực Google thất bại hoặc email chưa được Google xác minh. Vui lòng thử lại.',
  RATE_LIMITED: 'Bạn thao tác quá nhanh. Vui lòng thử lại sau ít phút.',
  NETWORK_ERROR: 'Không kết nối được máy chủ. Kiểm tra mạng rồi thử lại.',
  SERVICE_UNAVAILABLE: 'Hệ thống đang bận. Vui lòng thử lại sau.',
}
const FALLBACK = 'Đã có lỗi xảy ra. Vui lòng thử lại.'

/** Codes that belong to one form field: code → [field, message]. */
const FIELD_CODES: Record<string, [string, string]> = {
  EMAIL_ALREADY_USED: ['email', 'Email đã được sử dụng.'],
  PHONE_ALREADY_USED: ['phone', 'Số điện thoại đã được sử dụng.'],
  SELLER_NAME_ALREADY_USED: ['sellerName', 'Tên người bán đã được sử dụng.'],
  PASSWORD_POLICY_VIOLATION: ['password', 'Mật khẩu chưa đạt yêu cầu: tối thiểu 8 ký tự, có chữ hoa, chữ thường, chữ số.'],
}

/** API field name → form field name. */
const API_FIELDS: Record<string, string> = {
  phoneNumber: 'phone',
  contactPhone: 'phone',
  newPassword: 'password',
  fullName: 'fullName',
}

/** Any thrown error → what the form shows. */
export function toFormResult<F>(error: unknown): FormResult<F> {
  if (!(error instanceof ApiError)) return { formError: FALLBACK }

  const fieldCode = FIELD_CODES[error.code]
  if (fieldCode) return { fieldErrors: { [fieldCode[0]]: fieldCode[1] } as FieldErrors<F> }

  if (error.code === 'VALIDATION_ERROR') {
    const fieldErrors: Record<string, string> = {}
    for (const issue of error.fieldIssues()) {
      const field = API_FIELDS[issue.field] ?? issue.field
      fieldErrors[field] ??= 'Giá trị không hợp lệ.'
    }
    if (Object.keys(fieldErrors).length > 0) return { fieldErrors: fieldErrors as FieldErrors<F> }
  }

  if (error.code === 'WRONG_AUTH_METHOD') {
    const authMethod = error.details.find((d) => typeof d.authMethod === 'string')?.authMethod
    if (authMethod === 'LOCAL') {
      return { formError: 'Email này đã đăng ký bằng mật khẩu. Vui lòng đăng nhập bằng email và mật khẩu.' }
    }
    if (authMethod === 'GOOGLE') {
      return { formError: 'Email này đã đăng ký bằng Google. Vui lòng chọn "Tiếp tục với Google".' }
    }
    return { formError: 'Email này đã đăng ký bằng phương thức đăng nhập khác. Vui lòng dùng đúng phương thức đã tạo.' }
  }

  if (error.code === 'SERVICE_UNAVAILABLE' && error.message.toLowerCase().includes('google')) {
    return { formError: 'Đăng nhập bằng Google hiện chưa được cấu hình trên máy chủ.' }
  }

  return { formError: MESSAGES[error.code] ?? (error.message || FALLBACK) }
}

/**
 * Whether a signed-in profile may enter a given role app (customer/seller/admin).
 * Returns the reason to refuse, or undefined if allowed.
 */
export function accessDenied(role: AuthRole, profile: UserSelfProfile): string | undefined {
  const mode = profile.accessMode
  if (mode === 'LOGIN_BLOCKED' || mode === 'BLOCKED') {
    const reason = profile.customerProfile?.banReason ?? profile.sellerProfile?.banReason
    return `Tài khoản của bạn đã bị khóa${reason ? `: ${reason}` : ''}. Vui lòng liên hệ hỗ trợ.`
  }

  if (role === 'admin') {
    return profile.roles.includes('ADMIN') || profile.accountType === 'ADMIN'
      ? undefined
      : 'Tài khoản không có quyền quản trị.'
  }

  if (role === 'seller') {
    const seller = profile.sellerProfile
    if (!seller) return 'Email này chưa đăng ký bán hàng. Vui lòng gửi hồ sơ đăng ký.'
    if (seller.approvalStatus === 'PENDING') return 'Hồ sơ của bạn đang chờ duyệt. Kết quả sẽ được gửi qua email.'
    if (seller.approvalStatus === 'REJECTED') {
      return `Hồ sơ đã bị từ chối${seller.rejectionReason ? `: ${seller.rejectionReason}` : ''}. Vui lòng gửi hồ sơ mới.`
    }
    // Banned sellers with remaining obligations (ORDERS_AND_WITHDRAWAL / WITHDRAWAL_ONLY / OBLIGATIONS_READ_ONLY)
    // are allowed into the seller portal to fulfill open orders or withdraw available funds.
    return profile.roles.includes('SELLER') || profile.accountType === 'SELLER'
      ? undefined
      : 'Tài khoản người bán chưa được kích hoạt.'
  }

  const customer = profile.customerProfile
  if (!customer) return 'Tài khoản này chưa có hồ sơ mua hàng.'
  if (customer.accessMode === 'LOGIN_BLOCKED' || customer.accessMode === 'BLOCKED') {
    return `Tài khoản của bạn đã bị khóa${customer.banReason ? `: ${customer.banReason}` : ''}. Vui lòng liên hệ hỗ trợ.`
  }
  return undefined
}

/** I.3 / I.4 / I.5 */
export async function submitLogin(role: AuthRole, values: LoginValues): Promise<FormResult<LoginValues> | void> {
  try {
    const tokens = await identity.login({
      email: values.email,
      password: values.password,
      accountType: ROLE_TO_ACCOUNT_TYPE[role],
    })
    const denied = accessDenied(role, tokens.profile)
    if (denied) {
      session.start(tokens)
      await identity.logout().catch(() => undefined)
      return { formError: denied }
    }
    session.start(tokens)
  } catch (error) {
    return toFormResult(error)
  }
}

/** I.1 / I.3 — Customer Google Identity Services sign-in / sign-up. */
export async function submitGoogleLogin(idToken: string): Promise<GoogleAuthResult> {
  try {
    const tokens = await identity.loginWithGoogle(idToken)
    const denied = accessDenied('customer', tokens.profile)
    if (denied) {
      session.start(tokens)
      await identity.logout().catch(() => undefined)
      return { formError: denied }
    }
    session.start(tokens)
    return { isNewAccount: tokens.isNewAccount }
  } catch (error) {
    return toFormResult(error)
  }
}

/** I.1 — Register customer, then auto-login with the same credentials. */
export async function submitCustomerRegister(
  values: CustomerRegisterValues,
): Promise<FormResult<CustomerRegisterFields> | void> {
  try {
    await identity.register({
      email: values.email,
      fullName: values.fullName,
      phoneNumber: values.phone,
      password: values.password,
      confirmPassword: values.password,
    })
  } catch (error) {
    return toFormResult(error)
  }
  await submitLogin('customer', { email: values.email, password: values.password })
}

/** I.2 — Backend expects `{ email, fullName, phoneNumber, password, confirmPassword }` where `fullName` = shop name. */
export async function submitSellerRegister(
  values: SellerRegisterValues,
): Promise<FormResult<SellerRegisterFields> | void> {
  try {
    await identity.registerSeller({
      email: values.email,
      fullName: values.sellerName,
      phoneNumber: values.phone,
      password: values.password,
      confirmPassword: values.password,
    })
  } catch (error) {
    return toFormResult(error)
  }
}

/** I.6 */
export async function submitForgotPassword(values: ForgotPasswordValues): Promise<FormResult<ForgotPasswordValues> | void> {
  try {
    await identity.forgotPassword(values.email)
  } catch (error) {
    return toFormResult(error)
  }
}

/** I.7 — `token` comes from the email link (?token=…). */
export async function submitResetPassword(token: string, values: ResetPasswordValues): Promise<ResetPasswordResult | void> {
  try {
    await identity.resetPassword({ token, newPassword: values.password, confirmPassword: values.password })
  } catch (error) {
    if (error instanceof ApiError && error.code === 'RESET_TOKEN_INVALID') return { linkInvalid: true }
    return toFormResult(error)
  }
}
