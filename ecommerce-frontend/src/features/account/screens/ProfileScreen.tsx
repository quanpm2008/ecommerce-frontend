import { IconAlertTriangle, IconUpload } from '@tabler/icons-react'
import { useState } from 'react'
import Alert from '../../../components/ui/Alert'
import Button from '../../../components/ui/Button'
import TextField from '../../../components/ui/TextField'
import type { UserSelfProfile } from '../../../types'
import { initials } from '../../../utils/format'
import { useAuthForm } from '../../auth/hooks/useAuthForm'
import { normalizePhone, validatePhone, validateRequired } from '../../auth/validation'
import AccountShell, { AccountCard } from '../components/AccountShell'
import type { FormResult, ProfileValues } from '../types'

/**
 * II.10 Tài khoản – Hồ sơ · UC-A06.
 * - Email is read-only. Duplicate phone: return `{ fieldErrors: { phone } }`, old data stays.
 * - The "missing phone" banner only shows for Google accounts without a phone.
 * - Avatar upload is not supported yet (no avatar column in the DB).
 */
export default function ProfileScreen({
  profile,
  onSave,
}: {
  profile: UserSelfProfile
  /** Only changed fields are sent. Resolve with nothing on success. */
  onSave: (values: Partial<ProfileValues>) => Promise<FormResult<ProfileValues> | void>
}) {
  const [saved, setSaved] = useState(false)
  const [avatarNotice, setAvatarNotice] = useState(false)
  const initial = { fullName: profile.fullName, phone: profile.phoneNumber ?? '' }
  const form = useAuthForm<ProfileValues>({
    initialValues: initial,
    validate: (values) => ({
      fullName: validateRequired(values.fullName, 'Vui lòng nhập họ và tên.'),
      // Phone may stay empty only if it was never set (Google sign-up).
      phone: values.phone.trim() || initial.phone ? validatePhone(values.phone) : undefined,
    }),
    submit: (values) => {
      setSaved(false)
      const changes: Partial<ProfileValues> = {}
      if (values.fullName.trim() !== initial.fullName) changes.fullName = values.fullName.trim()
      if (normalizePhone(values.phone) !== initial.phone) changes.phone = normalizePhone(values.phone)
      return Object.keys(changes).length ? onSave(changes) : Promise.resolve()
    },
  })
  const missingPhone = profile.authMethod === 'GOOGLE' && !profile.phoneNumber

  return (
    <AccountShell fullName={profile.fullName} canChangePassword={profile.authMethod === 'LOCAL'} title="Hồ sơ của tôi">
      {missingPhone && (
        <p role="status" className="flex items-start gap-2.5 rounded-xl bg-warn-soft px-4 py-3 text-small text-warn">
          <IconAlertTriangle aria-hidden size={18} className="shrink-0" />
          Tài khoản Google chưa có số điện thoại. Vui lòng bổ sung trước khi đặt hàng.
        </p>
      )}
      <AccountCard>
        <div className="flex flex-col-reverse gap-8 md:flex-row md:gap-10">
          <form
            noValidate
            onSubmit={form.handleSubmit(() => setSaved(true))}
            className="flex min-w-0 flex-1 flex-col gap-4"
          >
            {form.formError && <Alert>{form.formError}</Alert>}
            {saved && <Alert tone="success">Đã lưu thay đổi.</Alert>}
            <TextField label="Email" type="email" value={profile.email} readOnly hint="Email không thể thay đổi." />
            <TextField label="Họ và tên" autoComplete="name" maxLength={150} {...form.field('fullName')} />
            <TextField
              label="Số điện thoại"
              type="tel"
              inputMode="numeric"
              autoComplete="tel-national"
              placeholder="Nhập số điện thoại"
              {...form.field('phone')}
            />
            <div className="pt-1.5">
              <Button type="submit" loading={form.submitting}>
                Lưu thay đổi
              </Button>
            </div>
          </form>

          <div className="flex flex-col items-center gap-3 pt-2 md:w-[200px]">
            <span className="flex size-24 items-center justify-center rounded-full bg-accent-soft text-h1 text-accent-dark">
              {initials(profile.fullName)}
            </span>
            <Button variant="secondary" size="s" icon={<IconUpload size={16} />} onClick={() => setAvatarNotice(true)}>
              Chọn ảnh
            </Button>
            {avatarNotice ? (
              <p role="status" className="text-center text-caption text-warn">
                Chưa hỗ trợ đổi ảnh đại diện, cần xem lại database.
              </p>
            ) : (
              <p className="text-center text-caption text-text-3">JPG, PNG · tối đa theo P-08</p>
            )}
          </div>
        </div>
      </AccountCard>
    </AccountShell>
  )
}
