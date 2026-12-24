import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import Alert from '../../../components/ui/Alert'
import Button from '../../../components/ui/Button'
import TextField from '../../../components/ui/TextField'
import { useAuthForm } from '../hooks/useAuthForm'
import type { GoogleCredentialHandler, LoginValues, SubmitHandler } from '../types'
import { validateEmail, validateRequired } from '../validation'
import { AuthCard } from './AuthShell'
import { ForgotPasswordLink, GoogleButton, OrDivider } from './FormBits'
import GoogleSignInButton from './GoogleSignInButton'

export type LoginFormProps = {
  /**
   * Resolve with nothing on success. Return `{ formError }` for wrong
   * credentials (one generic message — never reveal whether the account
   * exists), banned accounts, seller applications pending/rejected, etc.
   */
  onSubmit: SubmitHandler<LoginValues>
  /** Called after a successful login; the integrator decides where to go. */
  onSuccess?: () => void
  forgotPasswordHref: string
}

/** Shared email + password card for I.3, I.4 and I.5. */
export default function LoginForm({
  title,
  subtitle,
  emailPlaceholder,
  submitVariant = 'primary',
  google,
  googleAuth,
  footer,
  onSubmit,
  onSuccess,
  forgotPasswordHref,
}: LoginFormProps & {
  title: string
  subtitle?: string
  emailPlaceholder: string
  submitVariant?: 'primary' | 'dark'
  google?: { label: string; onClick: () => void }
  googleAuth?: { clientId: string; text?: 'signin_with' | 'continue_with'; onCredential: GoogleCredentialHandler }
  footer?: ReactNode
}) {
  const [googleSubmitting, setGoogleSubmitting] = useState(false)
  const [googleError, setGoogleError] = useState<string>()
  const onSuccessRef = useRef(onSuccess)
  useEffect(() => {
    onSuccessRef.current = onSuccess
  })

  const form = useAuthForm({
    initialValues: { email: '', password: '' },
    validate: (values) => ({
      email: validateEmail(values.email),
      password: validateRequired(values.password, 'Vui lòng nhập mật khẩu.'),
    }),
    submit: (values) => onSubmit({ email: values.email.trim(), password: values.password }),
  })

  const submitForm = form.handleSubmit(onSuccess)
  function handleFormSubmit(event: FormEvent<HTMLFormElement>) {
    setGoogleError(undefined)
    void submitForm(event)
  }

  async function handleGoogleCredential(idToken: string) {
    if (!googleAuth || googleSubmitting || form.submitting) return
    setGoogleSubmitting(true)
    setGoogleError(undefined)
    try {
      const result = await googleAuth.onCredential(idToken)
      if (result?.formError) {
        setGoogleError(result.formError)
        return
      }
      onSuccessRef.current?.()
    } catch {
      setGoogleError('Đã có lỗi xảy ra. Vui lòng thử lại.')
    } finally {
      setGoogleSubmitting(false)
    }
  }

  const activeError = form.formError ?? googleError

  return (
    <AuthCard title={title} subtitle={subtitle}>
      <form noValidate onSubmit={handleFormSubmit} className="flex w-full flex-col gap-4">
        {activeError && <Alert>{activeError}</Alert>}
        <TextField label="Email" type="email" autoComplete="email" placeholder={emailPlaceholder} {...form.field('email')} />
        <TextField
          label="Mật khẩu"
          type="password"
          autoComplete="current-password"
          placeholder="••••••••"
          {...form.field('password')}
        />
        <ForgotPasswordLink href={forgotPasswordHref} />
        <Button type="submit" variant={submitVariant} size="l" block loading={form.submitting} disabled={googleSubmitting}>
          Đăng nhập
        </Button>
      </form>
      {googleAuth ? (
        <>
          <OrDivider />
          <GoogleSignInButton
            clientId={googleAuth.clientId}
            text={googleAuth.text ?? 'signin_with'}
            disabled={form.submitting}
            loading={googleSubmitting}
            onCredential={handleGoogleCredential}
            onError={setGoogleError}
          />
        </>
      ) : (
        google && (
          <>
            <OrDivider />
            <GoogleButton label={google.label} onClick={google.onClick} disabled={form.submitting} />
          </>
        )
      )}
      {footer}
    </AuthCard>
  )
}
