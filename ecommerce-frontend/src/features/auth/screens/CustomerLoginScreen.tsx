import AppLink from '../../../components/ui/AppLink'
import { buttonClasses } from '../../../components/ui/button-styles'
import AuthShell, { HeaderPrompt } from '../components/AuthShell'
import FloatingProducts from '../components/FloatingProducts'
import { CardFooterLink } from '../components/FormBits'
import LoginForm, { type LoginFormProps } from '../components/LoginForm'
import type { GoogleCredentialHandler } from '../types'

/**
 * I.3 Đăng nhập khách hàng · UC-A03 (customer domain).
 * Success: go back to the previous page or Home (II.1) — handled in `onSuccess`.
 * Banned customer without paid orders: return `{ formError }`.
 */
export default function CustomerLoginScreen({
  registerHref,
  subtitle = 'Đăng nhập để tiếp tục mua sắm.',
  onGoogleSignIn,
  googleClientId,
  onGoogleCredential,
  ...formProps
}: LoginFormProps & {
  registerHref: string
  subtitle?: string
  /** Omit to hide the Google button. */
  onGoogleSignIn?: () => void
  /** Google OAuth Web Client ID for Google Identity Services. */
  googleClientId?: string
  onGoogleCredential?: GoogleCredentialHandler
}) {
  const googleAuth =
    googleClientId && onGoogleCredential
      ? { clientId: googleClientId, text: 'signin_with' as const, onCredential: onGoogleCredential }
      : undefined
  const google = !googleAuth && onGoogleSignIn ? { label: 'Đăng nhập với Google', onClick: onGoogleSignIn } : undefined

  return (
    <AuthShell
      headerRight={
        <HeaderPrompt text="Chưa có tài khoản?">
          <AppLink href={registerHref} className={buttonClasses({ variant: 'secondary', size: 's' })}>
            Đăng ký
          </AppLink>
        </HeaderPrompt>
      }
      background={<FloatingProducts />}
    >
      <LoginForm
        {...formProps}
        title="Chào mừng trở lại"
        subtitle={subtitle}
        emailPlaceholder="vidu@gmail.com"
        googleAuth={googleAuth}
        google={google}
        footer={<CardFooterLink text="Chưa có tài khoản?" linkText="Đăng ký" href={registerHref} />}
      />
    </AuthShell>
  )
}
