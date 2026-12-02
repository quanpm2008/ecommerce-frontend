import { IconExternalLink, IconUpload } from '@tabler/icons-react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import Alert from '../../components/ui/Alert'
import Button from '../../components/ui/Button'
import TextareaField from '../../components/ui/TextareaField'
import TextField from '../../components/ui/TextField'
import { normalizePhone, validateNewPassword, validatePhone } from '../../features/auth/validation'
import NotificationsList from '../../features/notifications/NotificationsList'
import { ApiError } from '../../services/api/client'
import * as identityApi from '../../services/api/identity'
import * as notificationsApi from '../../services/api/notifications'
import { session, useSession } from '../../services/session'
import type { NotificationItem } from '../../types'
import { cn } from '../../utils/cn'
import { shopInitials } from '../../utils/format'

/** III.6 Hồ sơ người bán & Đổi mật khẩu · UC-A06, A04 (Figma 12:886) */
export function SellerProfilePage() {
  const current = useSession()
  const navigate = useNavigate()
  const [tab, setTab] = useState<'profile' | 'password'>('profile')

  const profile = current?.profile
  const seller = profile?.sellerProfile

  const [phone, setPhone] = useState(profile?.phoneNumber ?? '')
  const [description, setDescription] = useState(seller?.description ?? '')
  const [saving, setSaving] = useState(false)
  const [logoBusy, setLogoBusy] = useState(false)
  const [profileMsg, setProfileMsg] = useState<{ tone: 'success' | 'danger'; text: string }>()
  const fileRef = useRef<HTMLInputElement>(null)

  // Password tab state
  const [curPw, setCurPw] = useState('')
  const [newPw, setNewPw] = useState('')
  const [confirmPw, setConfirmPw] = useState('')
  const [pwBusy, setPwBusy] = useState(false)
  const [pwMsg, setPwMsg] = useState<{ tone: 'success' | 'danger'; text: string }>()

  if (!profile) return null
  const shopName = profile.fullName || seller?.sellerName || 'Gian hàng'
  const logoUrl = profile.avatarUrl ?? seller?.logoUrl

  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault()
    setProfileMsg(undefined)
    const phoneErr = validatePhone(phone)
    if (phoneErr) return setProfileMsg({ tone: 'danger', text: phoneErr })

    setSaving(true)
    try {
      const normalized = normalizePhone(phone)
      let latestProfile = profile
      if (normalized !== (profile.phoneNumber ?? '')) {
        latestProfile = await identityApi.updateMe({ phoneNumber: normalized })
      }
      const updatedSeller = await identityApi.updateSellerMe({
        description: description.trim() ? description.trim() : null,
      })
      session.setProfile({ ...latestProfile, sellerProfile: updatedSeller })
      setProfileMsg({ tone: 'success', text: 'Đã lưu thay đổi hồ sơ người bán.' })
    } catch (error) {
      setProfileMsg({
        tone: 'danger',
        text: error instanceof ApiError ? error.message : 'Không lưu được thay đổi.',
      })
    } finally {
      setSaving(false)
    }
  }

  const uploadLogo = async (file: File | undefined) => {
    if (!file) return
    setProfileMsg(undefined)
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      return setProfileMsg({ tone: 'danger', text: 'Chỉ hỗ trợ ảnh JPG, PNG hoặc WebP.' })
    }
    if (file.size > 2 * 1024 * 1024) {
      return setProfileMsg({ tone: 'danger', text: 'Logo tối đa 2 MB.' })
    }
    setLogoBusy(true)
    try {
      const objectKey = await identityApi.uploadAvatar(file)
      const updated = await identityApi.updateMe({ avatarObjectKey: objectKey })
      session.setProfile(updated)
      setProfileMsg({ tone: 'success', text: 'Đã cập nhật logo gian hàng.' })
    } catch (error) {
      setProfileMsg({
        tone: 'danger',
        text: error instanceof ApiError ? error.message : 'Không tải được logo lên.',
      })
    } finally {
      setLogoBusy(false)
    }
  }

  const savePassword = async (e: React.FormEvent) => {
    e.preventDefault()
    setPwMsg(undefined)
    if (!curPw) return setPwMsg({ tone: 'danger', text: 'Vui lòng nhập mật khẩu hiện tại.' })
    const pwErr = validateNewPassword(newPw)
    if (pwErr) return setPwMsg({ tone: 'danger', text: pwErr })
    if (newPw !== confirmPw) return setPwMsg({ tone: 'danger', text: 'Xác nhận mật khẩu không khớp.' })

    setPwBusy(true)
    try {
      await identityApi.changePassword({
        currentPassword: curPw,
        newPassword: newPw,
        confirmPassword: confirmPw,
      })
      session.clear()
      navigate('/seller/login', { replace: true })
    } catch (error) {
      setPwMsg({
        tone: 'danger',
        text: error instanceof ApiError ? error.message : 'Không đổi được mật khẩu.',
      })
    } finally {
      setPwBusy(false)
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-h1 text-text">Hồ sơ người bán</h1>
        {seller?.sellerId && (
          <Link
            to={`/sellers/${seller.sellerId}`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 text-small font-medium text-accent hover:text-accent-dark"
          >
            Xem trang công khai
            <IconExternalLink size={16} />
          </Link>
        )}
      </div>

      <div className="flex items-center gap-6 border-b border-line" role="tablist">
        {[
          { key: 'profile' as const, label: 'Hồ sơ người bán' },
          { key: 'password' as const, label: 'Đổi mật khẩu' },
        ].map((t) => (
          <button
            key={t.key}
            type="button"
            role="tab"
            aria-selected={tab === t.key}
            onClick={() => setTab(t.key)}
            className={cn(
              'border-b-2 pb-3 text-body transition-colors',
              tab === t.key ? 'border-text font-medium text-text' : 'border-transparent text-text-2 hover:text-text',
            )}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'profile' ? (
        <div className="rounded-card border border-line bg-surface p-6 sm:p-7">
          <div className="flex flex-col-reverse gap-8 md:flex-row md:gap-10">
            <form onSubmit={(e) => void saveProfile(e)} className="flex min-w-0 flex-1 flex-col gap-4">
              {profileMsg && <Alert tone={profileMsg.tone}>{profileMsg.text}</Alert>}
              <TextField label="Tên người bán" value={shopName} readOnly hint="Tên người bán không thể thay đổi." />
              <TextField label="Email" type="email" value={profile.email} readOnly />
              <TextField
                label="Số điện thoại liên hệ"
                type="tel"
                inputMode="numeric"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
              />
              <TextareaField
                label="Mô tả"
                maxLength={2000}
                placeholder="Giới thiệu ngắn về gian hàng của bạn..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
              <div className="pt-1">
                <Button type="submit" loading={saving}>
                  Lưu thay đổi
                </Button>
              </div>
            </form>

            <div className="flex flex-col items-center gap-3 pt-2 md:w-[200px]">
              {logoUrl ? (
                <img src={logoUrl} alt={shopName} className="size-24 rounded-full object-cover ring-1 ring-line" />
              ) : (
                <span className="flex size-24 items-center justify-center rounded-full bg-accent-soft text-h1 text-accent-dark">
                  {shopInitials(shopName)}
                </span>
              )}
              <input
                ref={fileRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={(e) => {
                  void uploadLogo(e.target.files?.[0])
                  e.target.value = ''
                }}
              />
              <Button
                variant="secondary"
                size="s"
                loading={logoBusy}
                icon={<IconUpload size={16} />}
                onClick={() => fileRef.current?.click()}
              >
                Đổi logo
              </Button>
              <p className="text-center text-caption text-text-3">JPG, PNG, WebP · tối đa 2 MB</p>
            </div>
          </div>
        </div>
      ) : (
        <form
          onSubmit={(e) => void savePassword(e)}
          className="flex max-w-lg flex-col gap-4 rounded-card border border-line bg-surface p-6 sm:p-7"
        >
          {pwMsg && <Alert tone={pwMsg.tone}>{pwMsg.text}</Alert>}
          <TextField
            label="Mật khẩu hiện tại"
            type="password"
            value={curPw}
            onChange={(e) => setCurPw(e.target.value)}
          />
          <TextField
            label="Mật khẩu mới"
            type="password"
            hint="Tối thiểu 8 ký tự, gồm chữ hoa, chữ thường và chữ số."
            value={newPw}
            onChange={(e) => setNewPw(e.target.value)}
          />
          <TextField
            label="Xác nhận mật khẩu mới"
            type="password"
            value={confirmPw}
            onChange={(e) => setConfirmPw(e.target.value)}
          />
          <div className="pt-1">
            <Button type="submit" loading={pwBusy}>
              Đổi mật khẩu
            </Button>
          </div>
        </form>
      )}
    </div>
  )
}

/** III.7 Thông báo người bán · UC-G01 (Figma 12:1049) */
export function SellerNotificationsPage() {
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
    if (item.reference?.type === 'ORDER') navigate(`/seller/orders/${item.reference.id}`)
    else if (item.reference?.type === 'PRODUCT') navigate('/seller/products')
    else if (item.reference?.type === 'WITHDRAWAL') navigate('/seller/wallet')
  }

  return (
    <div className="flex flex-col gap-5">
      <h1 className="text-h1 text-text">Thông báo</h1>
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

/** Public page opened from email link: `/seller/reapply?token=...` (or request challenge). */
export function SellerReapplyPage() {
  const [params] = useSearchParams()
  const token = params.get('token') ?? ''
  const [email, setEmail] = useState('')
  const [fullName, setFullName] = useState('')
  const [phone, setPhone] = useState('')
  const [description, setDescription] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<{ tone: 'success' | 'danger'; text: string }>()

  const requestChallenge = async (e: React.FormEvent) => {
    e.preventDefault()
    setMsg(undefined)
    if (!email.trim()) return setMsg({ tone: 'danger', text: 'Vui lòng nhập email đã đăng ký.' })
    setBusy(true)
    try {
      await identityApi.requestSellerReapplicationChallenge(email.trim())
      setMsg({ tone: 'success', text: 'Nếu hồ sơ đủ điều kiện, liên kết xác minh đã được gửi tới email của bạn.' })
    } catch (error) {
      setMsg({ tone: 'danger', text: error instanceof ApiError ? error.message : 'Không gửi được yêu cầu.' })
    } finally {
      setBusy(false)
    }
  }

  const submitReapply = async (e: React.FormEvent) => {
    e.preventDefault()
    setMsg(undefined)
    if (!fullName.trim()) return setMsg({ tone: 'danger', text: 'Vui lòng nhập tên người bán.' })
    const phoneErr = validatePhone(phone)
    if (phoneErr) return setMsg({ tone: 'danger', text: phoneErr })
    setBusy(true)
    try {
      await identityApi.submitSellerReapplication({
        verificationToken: token,
        fullName: fullName.trim(),
        phoneNumber: normalizePhone(phone),
        description: description.trim() || undefined,
      })
      setMsg({ tone: 'success', text: 'Đã gửi lại hồ sơ người bán! Vui lòng chờ quản trị viên xét duyệt.' })
    } catch (error) {
      setMsg({ tone: 'danger', text: error instanceof ApiError ? error.message : 'Không nộp lại được hồ sơ.' })
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-bg p-6">
      <div className="flex w-full max-w-md flex-col gap-5 rounded-card border border-line bg-surface p-7">
        <div className="flex items-center justify-between">
          <Link to="/" className="text-h2 font-semibold text-accent">
            sàn.
          </Link>
          <Link to="/seller/login" className="text-small text-text-2 hover:text-text">
            Đăng nhập người bán
          </Link>
        </div>

        <div>
          <h1 className="text-h1 text-text">Gửi lại hồ sơ người bán</h1>
          <p className="mt-1 text-small text-text-2">
            {token
              ? 'Cập nhật thông tin gian hàng và gửi lại để quản trị viên xét duyệt.'
              : 'Nhập email của hồ sơ bị từ chối để nhận liên kết xác minh nộp lại.'}
          </p>
        </div>

        {msg && <Alert tone={msg.tone}>{msg.text}</Alert>}

        {token ? (
          <form onSubmit={(e) => void submitReapply(e)} className="flex flex-col gap-4">
            <TextField
              label="Tên gian hàng *"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
            />
            <TextField
              label="Số điện thoại liên hệ *"
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
            />
            <TextareaField
              label="Mô tả gian hàng (tùy chọn)"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
            <Button type="submit" block loading={busy}>
              Gửi lại hồ sơ
            </Button>
          </form>
        ) : (
          <form onSubmit={(e) => void requestChallenge(e)} className="flex flex-col gap-4">
            <TextField
              label="Email đã đăng ký *"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            <Button type="submit" block loading={busy}>
              Gửi liên kết xác minh
            </Button>
          </form>
        )}
      </div>
    </div>
  )
}
