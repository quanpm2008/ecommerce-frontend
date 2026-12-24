import { useLocation, useNavigate, useSearchParams } from 'react-router'
import {
  AdminLoginScreen,
  CustomerLoginScreen,
  CustomerRegisterScreen,
  ForgotPasswordScreen,
  ResetPasswordScreen,
  SellerLoginScreen,
  SellerRegisterScreen,
  type AuthRole,
} from '../../features/auth'
import {
  submitCustomerRegister,
  submitForgotPassword,
  submitGoogleLogin,
  submitLogin,
  submitResetPassword,
  submitSellerRegister,
} from '../../features/auth/integration'
import { GOOGLE_CLIENT_ID } from '../../services/runtimeConfig'
import { session } from '../../services/session'
import { buildAuthHref, peekPendingProductAction, sanitizeReturnTo } from '../../utils/authRedirect'

/**
 * Route pages for section I. The three apps share one bundle in dev and are
 * split by path prefix: customer "/", seller "/seller", admin "/admin".
 */
const AUTH_BASE: Record<AuthRole, string> = { customer: '', seller: '/seller', admin: '/admin' }

/** Where a guarded page or guest action sent the user from (query `?redirect=` or location.state). */
function useReturnTo(role: AuthRole) {
  const location = useLocation()
  const [params] = useSearchParams()
  const from = params.get('redirect') ?? (location.state as { from?: string } | null)?.from
  return sanitizeReturnTo(from, role)
}

export function CustomerLoginPage() {
  const navigate = useNavigate()
  const returnTo = useReturnTo('customer')
  const pendingAction = peekPendingProductAction()
  const subtitle =
    pendingAction?.type === 'add-to-cart'
      ? 'Đăng nhập để thêm sản phẩm vào giỏ hàng.'
      : pendingAction?.type === 'buy-now'
        ? 'Đăng nhập để tiếp tục thanh toán đơn hàng.'
        : undefined

  return (
    <CustomerLoginScreen
      registerHref={buildAuthHref('/register', returnTo, 'customer')}
      forgotPasswordHref={buildAuthHref('/forgot-password', returnTo, 'customer')}
      subtitle={subtitle}
      googleClientId={GOOGLE_CLIENT_ID || undefined}
      onGoogleCredential={GOOGLE_CLIENT_ID ? submitGoogleLogin : undefined}
      onSubmit={(values) => submitLogin('customer', values)}
      onSuccess={() => navigate(returnTo, { replace: true })}
    />
  )
}

export function CustomerRegisterPage() {
  const navigate = useNavigate()
  const returnTo = useReturnTo('customer')
  return (
    <CustomerRegisterScreen
      loginHref={buildAuthHref('/login', returnTo, 'customer')}
      googleClientId={GOOGLE_CLIENT_ID || undefined}
      onGoogleCredential={GOOGLE_CLIENT_ID ? submitGoogleLogin : undefined}
      onSubmit={submitCustomerRegister}
      // Signed in right after registering → returnTo; if auto sign-in failed → login page preserving returnTo.
      onSuccess={() => navigate(session.get() ? returnTo : buildAuthHref('/login', returnTo, 'customer'), { replace: true })}
    />
  )
}

export function SellerLoginPage() {
  const navigate = useNavigate()
  const returnTo = useReturnTo('seller')
  return (
    <SellerLoginScreen
      registerHref={buildAuthHref('/seller/register', returnTo, 'seller')}
      forgotPasswordHref={buildAuthHref('/seller/forgot-password', returnTo, 'seller')}
      shopHref="/"
      onSubmit={(values) => submitLogin('seller', values)}
      onSuccess={() => navigate(returnTo, { replace: true })}
    />
  )
}

export function SellerRegisterPage() {
  const returnTo = useReturnTo('seller')
  return <SellerRegisterScreen loginHref={buildAuthHref('/seller/login', returnTo, 'seller')} shopHref="/" onSubmit={submitSellerRegister} />
}

export function AdminLoginPage() {
  const navigate = useNavigate()
  const returnTo = useReturnTo('admin')
  return (
    <AdminLoginScreen
      forgotPasswordHref={buildAuthHref('/admin/forgot-password', returnTo, 'admin')}
      onSubmit={(values) => submitLogin('admin', values)}
      onSuccess={() => navigate(returnTo, { replace: true })}
    />
  )
}

export function ForgotPasswordPage({ role }: { role: AuthRole }) {
  const returnTo = useReturnTo(role)
  return (
    <ForgotPasswordScreen
      role={role}
      loginHref={buildAuthHref(`${AUTH_BASE[role]}/login`, returnTo, role)}
      onSubmit={submitForgotPassword}
    />
  )
}

/** Opened from the email: /reset-password?token=… */
export function ResetPasswordPage({ role }: { role: AuthRole }) {
  const [params] = useSearchParams()
  const returnTo = useReturnTo(role)
  const token = params.get('token') ?? ''
  return (
    <ResetPasswordScreen
      key={token}
      role={role}
      linkValid={token !== ''}
      loginHref={buildAuthHref(`${AUTH_BASE[role]}/login`, returnTo, role)}
      forgotPasswordHref={buildAuthHref(`${AUTH_BASE[role]}/forgot-password`, returnTo, role)}
      onSubmit={(values) => submitResetPassword(token, values)}
    />
  )
}
