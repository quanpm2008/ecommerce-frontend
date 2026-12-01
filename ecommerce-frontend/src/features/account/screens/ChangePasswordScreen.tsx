import { IconCircleCheck } from '@tabler/icons-react'
import { useEffect, useRef, useState } from 'react'
import Alert from '../../../components/ui/Alert'
import Button from '../../../components/ui/Button'
import Modal from '../../../components/ui/Modal'
import TextField from '../../../components/ui/TextField'
import { useAuthForm } from '../../auth/hooks/useAuthForm'
import { PASSWORD_HINT, validateConfirmPassword, validateNewPassword, validateRequired } from '../../auth/validation'
import AccountShell, { AccountCard } from '../components/AccountShell'
import type { ChangePasswordFields, ChangePasswordValues, FormResult } from '../types'

const REDIRECT_MS = 2000

/**
 * II.10c Tài khoản – Đổi mật khẩu · UC-A04 (LOCAL accounts only; hidden for Google).
 * - Wrong current password / weak new password: errors on the form.
 * - Success: the backend signs out every device, including this one, so the
 *   screen says so and calls `onSuccess` (→ login page) after ~2 s.
 */
export default function ChangePasswordScreen({
  fullName,
  onSubmit,
  onSuccess,
}: {
  fullName: string
  onSubmit: (values: ChangePasswordValues) => Promise<FormResult<ChangePasswordFields> | void>
  onSuccess: () => void
}) {
  const [done, setDone] = useState(false)
  const form = useAuthForm<ChangePasswordFields>({
    initialValues: { currentPassword: '', password: '', confirmPassword: '' },
    validate: (values) => ({
      currentPassword: validateRequired(values.currentPassword, 'Vui lòng nhập mật khẩu hiện tại.'),
      password:
        validateNewPassword(values.password) ??
        (values.password === values.currentPassword ? 'Mật khẩu mới phải khác mật khẩu hiện tại.' : undefined),
      confirmPassword: validateConfirmPassword(values.password, values.confirmPassword),
    }),
    submit: (values) => onSubmit({ currentPassword: values.currentPassword, newPassword: values.password }),
  })

  const onSuccessRef = useRef(onSuccess)
  useEffect(() => {
    onSuccessRef.current = onSuccess
  })
  useEffect(() => {
    if (!done) return
    const timer = window.setTimeout(() => onSuccessRef.current(), REDIRECT_MS)
    return () => window.clearTimeout(timer)
  }, [done])

  return (
    <AccountShell fullName={fullName} title="Đổi mật khẩu">
      <AccountCard>
        <form noValidate onSubmit={form.handleSubmit(() => setDone(true))} className="flex max-w-[344px] flex-col gap-4">
          {form.formError && <Alert>{form.formError}</Alert>}
          <TextField
            label="Mật khẩu hiện tại"
            type="password"
            autoComplete="current-password"
            {...form.field('currentPassword')}
          />
          <TextField
            label="Mật khẩu mới"
            type="password"
            autoComplete="new-password"
            placeholder={PASSWORD_HINT}
            {...form.field('password')}
          />
          <TextField
            label="Xác nhận mật khẩu mới"
            type="password"
            autoComplete="new-password"
            placeholder="Nhập lại mật khẩu mới"
            {...form.field('confirmPassword')}
          />
          <div className="pt-1.5">
            <Button type="submit" loading={form.submitting}>
              Đổi mật khẩu
            </Button>
          </div>
        </form>
      </AccountCard>

      <Modal open={done} onClose={() => onSuccess()} title="Đổi mật khẩu thành công">
        <div role="status" className="flex flex-col items-center gap-3 text-center">
          <IconCircleCheck aria-hidden size={40} className="text-accent" />
          <h2 className="text-h2 text-text">Đổi mật khẩu thành công</h2>
          <p className="text-body text-text-2">Vui lòng đăng nhập lại. Đang chuyển đến trang đăng nhập…</p>
          <Button className="mt-1" onClick={() => onSuccess()}>
            Đăng nhập ngay
          </Button>
        </div>
      </Modal>
    </AccountShell>
  )
}
