import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useNavigate } from 'react-router'
import Alert from '../../components/ui/Alert'
import Button from '../../components/ui/Button'
import TextField from '../../components/ui/TextField'
import NotificationsList from '../../features/notifications/NotificationsList'
import { ApiError } from '../../services/api/client'
import * as identityApi from '../../services/api/identity'
import * as notificationsApi from '../../services/api/notifications'
import { session, useSession } from '../../services/session'
import type { NotificationItem } from '../../types'

function getErrorMessage(err: unknown, fallback: string) {
  if (err instanceof ApiError) return err.message
  if (err instanceof Error) return err.message
  return fallback
}

/**
 * IV.10 Tài khoản admin.
 */
export function AdminAccountPage() {
  const current = useSession()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const profile = current?.profile

  // Left card: Thông tin
  const [fullNameDraft, setFullNameDraft] = useState<string | null>(null)
  const fullName = fullNameDraft ?? profile?.fullName ?? ''
  const [profileFeedback, setProfileFeedback] = useState<{ tone: 'success' | 'danger'; message: string } | null>(null)

  const updateProfileMutation = useMutation({
    mutationFn: (name: string) => identityApi.updateMe({ fullName: name }),
    onSuccess: (updated) => {
      session.setProfile(updated)
      setFullNameDraft(null)
      setProfileFeedback({ tone: 'success', message: 'Đã cập nhật thông tin tài khoản.' })
    },
    onError: (err) => {
      setProfileFeedback({ tone: 'danger', message: getErrorMessage(err, 'Không thể cập nhật thông tin.') })
    },
  })

  // Right card: Đổi mật khẩu
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [passwordError, setPasswordError] = useState<string | null>(null)

  const changePasswordMutation = useMutation({
    mutationFn: () =>
      identityApi.changePassword({
        currentPassword,
        newPassword,
        confirmPassword,
      }),
    onSuccess: () => {
      session.clear()
      queryClient.clear()
      navigate('/admin/login', { replace: true })
    },
    onError: (err) => {
      setPasswordError(getErrorMessage(err, 'Không thể đổi mật khẩu. Vui lòng kiểm tra lại mật khẩu hiện tại.'))
    },
  })

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault()
    const trimmed = fullName.trim()
    if (!trimmed) {
      setProfileFeedback({ tone: 'danger', message: 'Vui lòng nhập họ tên.' })
      return
    }
    setProfileFeedback(null)
    updateProfileMutation.mutate(trimmed)
  }

  const handleChangePassword = (e: React.FormEvent) => {
    e.preventDefault()
    if (!currentPassword || !newPassword || !confirmPassword) {
      setPasswordError('Vui lòng điền đầy đủ các trường mật khẩu.')
      return
    }
    if (newPassword.length < 8) {
      setPasswordError('Mật khẩu mới cần có ít nhất 8 ký tự.')
      return
    }
    if (newPassword !== confirmPassword) {
      setPasswordError('Xác nhận mật khẩu mới không khớp.')
      return
    }
    setPasswordError(null)
    changePasswordMutation.mutate()
  }

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-h1 text-text">Tài khoản quản trị</h1>
        <p className="mt-1 text-body text-text-2">Cập nhật họ tên hiển thị và bảo mật mật khẩu đăng nhập.</p>
      </div>

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-2">
        {/* Left card: Thông tin */}
        <section className="rounded-card border border-line bg-surface p-6">
          <h2 className="text-h3 text-text">Thông tin</h2>
          <form onSubmit={handleSaveProfile} className="mt-5 flex flex-col gap-4">
            <TextField
              label="Email"
              value={profile?.email ?? ''}
              readOnly
              disabled
              hint="Email không thể thay đổi."
            />

            <TextField
              label="Họ tên"
              value={fullName}
              onChange={(e) => setFullNameDraft(e.target.value)}
              placeholder="Nhập họ tên quản trị viên"
              required
            />

            {profileFeedback && <Alert tone={profileFeedback.tone}>{profileFeedback.message}</Alert>}

            <div className="pt-2">
              <Button type="submit" variant="primary" loading={updateProfileMutation.isPending}>
                Lưu
              </Button>
            </div>
          </form>
        </section>

        {/* Right card: Đổi mật khẩu */}
        <section className="rounded-card border border-line bg-surface p-6">
          <h2 className="text-h3 text-text">Đổi mật khẩu</h2>
          <p className="mt-1 text-small text-text-2">
            Sau khi đổi mật khẩu thành công, hệ thống sẽ đăng xuất để bạn đăng nhập lại bằng mật khẩu mới.
          </p>

          <form onSubmit={handleChangePassword} className="mt-5 flex flex-col gap-4">
            <TextField
              label="Mật khẩu hiện tại"
              type="password"
              autoComplete="current-password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              required
            />

            <TextField
              label="Mật khẩu mới"
              type="password"
              autoComplete="new-password"
              hint="Tối thiểu 8 ký tự."
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              required
            />

            <TextField
              label="Xác nhận mật khẩu mới"
              type="password"
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              required
            />

            {passwordError && <Alert tone="danger">{passwordError}</Alert>}

            <div className="pt-2">
              <Button type="submit" variant="primary" loading={changePasswordMutation.isPending}>
                Đổi mật khẩu
              </Button>
            </div>
          </form>
        </section>
      </div>
    </div>
  )
}

export function AdminNotificationsPage() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [page, setPage] = useState(1)
  const [markingAll, setMarkingAll] = useState(false)

  const list = useQuery({
    queryKey: ['notifications', 'me', { page }],
    queryFn: () => notificationsApi.listNotifications({ page, size: 20 }),
  })

  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: ['notifications'] })
  }

  const handleSelect = async (item: NotificationItem) => {
    if (!item.isRead) {
      await notificationsApi.markNotificationRead(item.notificationId).catch(() => undefined)
      refresh()
    }
    if (item.reference?.type === 'ORDER') navigate(`/admin/orders/${item.reference.id}`)
    else if (item.reference?.type === 'PRODUCT') navigate('/admin/products')
    else if (item.reference?.type === 'SELLER') navigate(`/admin/users/sellers/${item.reference.id}`)
    else if (item.reference?.type === 'CHECKOUT_SESSION' || item.reference?.type === 'REFUND') {
      navigate('/admin/orders?tab=issues')
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h1 className="text-h1 text-text">Thông báo quản trị</h1>
        <p className="mt-1 text-body text-text-2">Theo dõi cảnh báo vận hành và sự cố dành cho tài khoản quản trị.</p>
      </div>

      <NotificationsList
        items={list.data?.data ?? []}
        meta={list.data?.meta}
        page={page}
        onPageChange={setPage}
        loading={list.isPending}
        error={list.isError ? 'Không tải được danh sách thông báo.' : undefined}
        onRetry={() => void list.refetch()}
        onSelect={(item) => void handleSelect(item)}
        markingAll={markingAll}
        onMarkAllRead={async () => {
          setMarkingAll(true)
          await notificationsApi.markAllNotificationsRead().catch(() => undefined)
          setMarkingAll(false)
          refresh()
        }}
        onDelete={async (id) => {
          await notificationsApi.deleteNotification(id).catch(() => undefined)
          refresh()
        }}
      />
    </div>
  )
}

export default AdminAccountPage
