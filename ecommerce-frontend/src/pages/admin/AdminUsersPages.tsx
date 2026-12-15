import {
  IconArrowLeft,
  IconBan,
  IconBox,
  IconExternalLink,
  IconLockOpen,
  IconSearch,
  IconUsers,
} from '@tabler/icons-react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router'
import Alert from '../../components/ui/Alert'
import Avatar from '../../components/ui/Avatar'
import { toneFor } from '../../components/ui/avatar-tone'
import Button from '../../components/ui/Button'
import { buttonClasses } from '../../components/ui/button-styles'
import EmptyState from '../../components/ui/EmptyState'
import Modal from '../../components/ui/Modal'
import Pagination from '../../components/ui/Pagination'
import Radio from '../../components/ui/Radio'
import SelectField from '../../components/ui/SelectField'
import Tag, { type TagTone } from '../../components/ui/Tag'
import TextareaField from '../../components/ui/TextareaField'
import * as identityApi from '../../services/api/identity'
import { ApiError } from '../../services/api/client'
import {
  CUSTOMER_BAN_REASONS,
  SELLER_BAN_REASONS,
  type AccessMode,
  type AccountObligations,
  type ProfileStatus,
  type SellerApprovalStatus,
} from '../../types'
import { cn } from '../../utils/cn'
import { formatDate, formatDateTime, formatPhone, formatVnd, initials, shopInitials } from '../../utils/format'

const APPROVAL_META: Record<SellerApprovalStatus, { label: string; tone: TagTone }> = {
  PENDING: { label: 'Chờ duyệt', tone: 'warn' },
  APPROVED: { label: 'Đã duyệt', tone: 'green' },
  REJECTED: { label: 'Bị từ chối', tone: 'danger' },
}

const PROFILE_STATUS_META: Record<ProfileStatus, { label: string; tone: TagTone }> = {
  ACTIVE: { label: 'Hoạt động', tone: 'green' },
  BANNED: { label: 'Bị cấm', tone: 'danger' },
}

const ACCESS_MODE_LABELS: Record<AccessMode, string> = {
  FULL: 'Toàn quyền sử dụng',
  OPEN_ORDERS_ONLY: 'Chỉ xử lý đơn đang mở (chặn đặt/thanh toán mới)',
  ORDERS_AND_WITHDRAWAL: 'Xử lý đơn đang mở & rút số dư khả dụng',
  WITHDRAWAL_ONLY: 'Chỉ được rút số dư khả dụng',
  OBLIGATIONS_READ_ONLY: 'Chỉ xem nghĩa vụ còn tồn đọng',
  LOGIN_BLOCKED: 'Đã khóa đăng nhập',
  PAYMENT_BLOCKED: 'Chặn thanh toán mới',
  BLOCKED: 'Đã khóa tài khoản',
}

function getErrorMessage(err: unknown, fallback: string) {
  if (err instanceof ApiError) return err.message
  if (err instanceof Error) return err.message
  return fallback
}

/* ========================================================================== */
/* IV.2 Người dùng — AdminUsersPage                                           */
/* ========================================================================== */

export function AdminUsersPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const tab = searchParams.get('tab') === 'sellers' ? 'sellers' : 'customers'
  const qParam = searchParams.get('q') ?? ''
  const statusParam = (searchParams.get('status') as ProfileStatus | 'ALL' | null) ?? 'ALL'
  const approvalParam = (searchParams.get('approvalStatus') as SellerApprovalStatus | 'ALL' | null) ?? 'ALL'
  const pageParam = Math.max(1, Number(searchParams.get('page') ?? '1') || 1)

  const [searchDraft, setSearchDraft] = useState<{ base: string; value: string } | null>(null)
  const searchInput = searchDraft && searchDraft.base === qParam ? searchDraft.value : qParam

  const updateParams = (patch: Record<string, string | null>) => {
    const next = new URLSearchParams(searchParams)
    for (const [k, v] of Object.entries(patch)) {
      if (!v || v === 'ALL') next.delete(k)
      else next.set(k, v)
    }
    setSearchParams(next, { replace: true })
  }

  const switchTab = (nextTab: 'customers' | 'sellers') => {
    const next = new URLSearchParams()
    next.set('tab', nextTab)
    setSearchParams(next, { replace: true })
    setSearchDraft(null)
  }

  const customersQuery = useQuery({
    queryKey: ['admin', 'customers', qParam, statusParam, pageParam],
    queryFn: () =>
      identityApi.listAdminCustomers({
        q: qParam || undefined,
        status: statusParam === 'ALL' ? undefined : statusParam,
        page: pageParam,
        size: 20,
      }),
    enabled: tab === 'customers',
  })

  const sellersQuery = useQuery({
    queryKey: ['admin', 'sellers', qParam, approvalParam, statusParam, pageParam],
    queryFn: () =>
      identityApi.listAdminSellers({
        q: qParam || undefined,
        approvalStatus: approvalParam === 'ALL' ? undefined : approvalParam,
        status: statusParam === 'ALL' ? undefined : statusParam,
        page: pageParam,
        size: 20,
      }),
    enabled: tab === 'sellers',
  })

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    updateParams({ q: searchInput.trim() || null, page: null })
  }

  const isLoading = tab === 'customers' ? customersQuery.isLoading : sellersQuery.isLoading
  const error = tab === 'customers' ? customersQuery.error : sellersQuery.error
  const meta = tab === 'customers' ? customersQuery.data?.meta : sellersQuery.data?.meta

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-h1 text-text">Người dùng</h1>
        <p className="mt-1 text-body text-text-2">Quản lý tài khoản khách hàng và người bán trên sàn.</p>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-1 border-b border-line" role="tablist" aria-label="Loại tài khoản">
        {[
          { key: 'customers' as const, label: 'Khách hàng' },
          { key: 'sellers' as const, label: 'Người bán' },
        ].map((item) => {
          const active = tab === item.key
          return (
            <button
              key={item.key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => switchTab(item.key)}
              className={cn(
                '-mb-px border-b-2 px-4 py-2.5 text-body transition-colors',
                active
                  ? 'border-accent font-medium text-accent'
                  : 'border-transparent text-text-2 hover:text-text',
              )}
            >
              {item.label}
            </button>
          )
        })}
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-end gap-3 rounded-card border border-line bg-surface p-4">
        <form onSubmit={handleSearchSubmit} className="flex min-w-[240px] flex-1 items-end gap-2">
          <div className="flex flex-1 flex-col gap-1.5">
            <label htmlFor="admin-user-search" className="text-small font-medium text-text-2">
              Tìm kiếm
            </label>
            <div className="relative">
              <IconSearch
                size={16}
                aria-hidden
                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-text-3"
              />
              <input
                id="admin-user-search"
                type="search"
                value={searchInput}
                onChange={(e) => setSearchDraft({ base: qParam, value: e.target.value })}
                placeholder={tab === 'customers' ? 'Tên, email hoặc số điện thoại...' : 'Tên gian hàng, email, SĐT...'}
                className="h-11 w-full rounded-field border border-line-strong bg-surface pl-10 pr-3.5 text-body text-text outline-none transition-colors placeholder:text-text-3 focus:border-accent focus:ring-2 focus:ring-accent-soft"
              />
            </div>
          </div>
          <Button type="submit" variant="secondary" size="m">
            Tìm
          </Button>
        </form>

        {tab === 'sellers' && (
          <SelectField
            label="Trạng thái duyệt"
            className="w-full sm:w-[190px]"
            value={approvalParam}
            onChange={(e) => updateParams({ approvalStatus: e.target.value, page: null })}
            options={[
              { value: 'ALL', label: 'Tất cả' },
              { value: 'PENDING', label: 'Chờ duyệt' },
              { value: 'APPROVED', label: 'Đã duyệt' },
              { value: 'REJECTED', label: 'Bị từ chối' },
            ]}
          />
        )}

        <SelectField
          label="Hoạt động"
          className="w-full sm:w-[170px]"
          value={statusParam}
          onChange={(e) => updateParams({ status: e.target.value, page: null })}
          options={[
            { value: 'ALL', label: 'Tất cả' },
            { value: 'ACTIVE', label: 'Hoạt động' },
            { value: 'BANNED', label: 'Bị cấm' },
          ]}
        />
      </div>

      {error && <Alert tone="danger">{getErrorMessage(error, 'Không tải được danh sách người dùng.')}</Alert>}

      {/* Table */}
      <div className="overflow-hidden rounded-card border border-line bg-surface">
        {isLoading ? (
          <div className="p-10 text-center text-body text-text-3">Đang tải danh sách...</div>
        ) : tab === 'customers' ? (
          (customersQuery.data?.data?.length ?? 0) === 0 ? (
            <EmptyState
              icon={<IconUsers size={26} />}
              title="Không có khách hàng nào"
              description="Thử thay đổi từ khóa tìm kiếm hoặc bộ lọc trạng thái."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[680px] border-collapse text-left">
                <thead>
                  <tr className="border-b border-line bg-soft/60 text-caption font-medium text-text-2">
                    <th className="px-5 py-3.5">Khách hàng</th>
                    <th className="px-4 py-3.5">Số điện thoại</th>
                    <th className="px-4 py-3.5">Hoạt động</th>
                    <th className="px-4 py-3.5">Ngày tạo</th>
                    <th className="px-5 py-3.5 text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line text-body">
                  {customersQuery.data!.data.map((row) => {
                    const st = PROFILE_STATUS_META[row.customerProfile.status]
                    return (
                      <tr key={row.customerProfile.customerId} className="transition-colors hover:bg-soft/40">
                        <td className="px-5 py-3.5">
                          <div className="flex items-center gap-3">
                            <Avatar
                              initials={initials(row.user.fullName)}
                              size="m"
                              tone={toneFor(row.user.userId)}
                            />
                            <div className="min-w-0">
                              <p className="truncate font-medium text-text">{row.user.fullName}</p>
                              <p className="truncate text-caption text-text-3">{row.user.email}</p>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3.5 text-small text-text-2">
                          {row.user.phoneNumber ? formatPhone(row.user.phoneNumber) : '—'}
                        </td>
                        <td className="px-4 py-3.5">
                          <Tag tone={st.tone}>{st.label}</Tag>
                        </td>
                        <td className="px-4 py-3.5 text-small text-text-2">
                          {formatDate(row.customerProfile.createdAt)}
                        </td>
                        <td className="px-5 py-3.5 text-right">
                          <Link
                            to={`/admin/users/customers/${row.customerProfile.customerId}`}
                            className={buttonClasses({ variant: 'secondary', size: 's' })}
                          >
                            Xem
                          </Link>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )
        ) : (sellersQuery.data?.data?.length ?? 0) === 0 ? (
          <EmptyState
            icon={<IconUsers size={26} />}
            title="Không có người bán nào"
            description="Thử thay đổi từ khóa tìm kiếm hoặc bộ lọc."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] border-collapse text-left">
              <thead>
                <tr className="border-b border-line bg-soft/60 text-caption font-medium text-text-2">
                  <th className="px-5 py-3.5">Người bán</th>
                  <th className="px-4 py-3.5">Số điện thoại</th>
                  <th className="px-4 py-3.5">Trạng thái duyệt</th>
                  <th className="px-4 py-3.5">Hoạt động</th>
                  <th className="px-4 py-3.5">Ngày đăng ký</th>
                  <th className="px-5 py-3.5 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line text-body">
                {sellersQuery.data!.data.map((row) => {
                  const ap = APPROVAL_META[row.sellerProfile.approvalStatus]
                  const st = PROFILE_STATUS_META[row.sellerProfile.status]
                  const isApproved = row.sellerProfile.approvalStatus === 'APPROVED'
                  return (
                    <tr key={row.sellerProfile.sellerId} className="transition-colors hover:bg-soft/40">
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-3">
                          <Avatar
                            initials={shopInitials(row.user.fullName)}
                            imageUrl={row.sellerProfile.logoUrl}
                            size="m"
                            tone={toneFor(row.sellerProfile.sellerId)}
                          />
                          <div className="min-w-0">
                            <p className="truncate font-medium text-text">{row.user.fullName}</p>
                            <p className="truncate text-caption text-text-3">{row.user.email}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-small text-text-2">
                        {row.user.phoneNumber ? formatPhone(row.user.phoneNumber) : '—'}
                      </td>
                      <td className="px-4 py-3.5">
                        <Tag tone={ap.tone}>{ap.label}</Tag>
                      </td>
                      <td className="px-4 py-3.5">
                        {isApproved ? <Tag tone={st.tone}>{st.label}</Tag> : <Tag tone="neutral">Chưa hoạt động</Tag>}
                      </td>
                      <td className="px-4 py-3.5 text-small text-text-2">
                        {formatDate(row.sellerProfile.registeredAt)}
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <Link
                          to={`/admin/users/sellers/${row.sellerProfile.sellerId}`}
                          className={buttonClasses({ variant: 'secondary', size: 's' })}
                        >
                          Xem
                        </Link>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {meta && meta.totalPages > 1 && (
        <Pagination
          page={meta.page}
          totalPages={meta.totalPages}
          onPageChange={(nextPage) => updateParams({ page: String(nextPage) })}
        />
      )}
    </div>
  )
}

/* ========================================================================== */
/* IV.3 Chi tiết người dùng + IV.P1 Popup cấm tài khoản                       */
/* ========================================================================== */

export function AdminUserDetailPage() {
  const { kind, id } = useParams<{ kind: string; id: string }>()
  const isSeller = kind === 'sellers'
  const queryClient = useQueryClient()

  const [banOpen, setBanOpen] = useState(false)
  const [unbanOpen, setUnbanOpen] = useState(false)
  const [selectedReason, setSelectedReason] = useState<string>('')
  const [reasonDetail, setReasonDetail] = useState('')
  const [unbanNote, setUnbanNote] = useState('')
  const [modalError, setModalError] = useState<string | null>(null)
  const [feedback, setFeedback] = useState<string | null>(null)

  const customerQuery = useQuery({
    queryKey: ['admin', 'customer', id],
    queryFn: () => identityApi.getAdminCustomer(id!),
    enabled: Boolean(id && !isSeller),
  })

  const sellerQuery = useQuery({
    queryKey: ['admin', 'seller', id],
    queryFn: () => identityApi.getAdminSeller(id!),
    enabled: Boolean(id && isSeller),
  })

  const applicationsQuery = useQuery({
    queryKey: ['admin', 'seller', id, 'applications'],
    queryFn: () => identityApi.getAdminSellerApplications(id!),
    enabled: Boolean(id && isSeller),
    retry: false,
  })

  const data = isSeller ? sellerQuery.data : customerQuery.data
  const isLoading = isSeller ? sellerQuery.isLoading : customerQuery.isLoading
  const error = isSeller ? sellerQuery.error : customerQuery.error

  const banReasons = isSeller ? SELLER_BAN_REASONS : CUSTOMER_BAN_REASONS

  const invalidateDetail = async () => {
    await queryClient.invalidateQueries({ queryKey: ['admin', isSeller ? 'seller' : 'customer', id] })
    await queryClient.invalidateQueries({ queryKey: ['admin', isSeller ? 'sellers' : 'customers'] })
  }

  const banMutation = useMutation({
    mutationFn: ({ userId, reason }: { userId: string; reason: string }) => identityApi.banUser(userId, reason),
    onSuccess: async () => {
      setBanOpen(false)
      setReasonDetail('')
      setModalError(null)
      setFeedback('Đã cấm tài khoản thành công.')
      await invalidateDetail()
    },
    onError: (err) => setModalError(getErrorMessage(err, 'Không thể cấm tài khoản.')),
  })

  const unbanMutation = useMutation({
    mutationFn: ({ userId, reason }: { userId: string; reason?: string }) => identityApi.unbanUser(userId, reason),
    onSuccess: async () => {
      setUnbanOpen(false)
      setUnbanNote('')
      setModalError(null)
      setFeedback('Đã gỡ cấm tài khoản thành công.')
      await invalidateDetail()
    },
    onError: (err) => setModalError(getErrorMessage(err, 'Không thể gỡ cấm tài khoản.')),
  })

  const openBanModal = () => {
    setSelectedReason(banReasons[0])
    setReasonDetail('')
    setModalError(null)
    setBanOpen(true)
  }

  const openUnbanModal = () => {
    setUnbanNote('')
    setModalError(null)
    setUnbanOpen(true)
  }

  const handleConfirmBan = (e: React.FormEvent) => {
    e.preventDefault()
    if (!data) return
    if (!selectedReason) {
      setModalError('Vui lòng chọn lý do cấm tài khoản.')
      return
    }
    if (selectedReason === 'Khác' && !reasonDetail.trim()) {
      setModalError('Vui lòng nhập chi tiết lý do khi chọn "Khác".')
      return
    }
    const formatted =
      selectedReason === 'Khác'
        ? `Khác: ${reasonDetail.trim()}`
        : reasonDetail.trim()
          ? `${selectedReason}: ${reasonDetail.trim()}`
          : selectedReason
    setModalError(null)
    banMutation.mutate({ userId: data.user.userId, reason: formatted })
  }

  if (isLoading) {
    return (
      <div className="flex flex-col gap-4">
        <Link
          to={`/admin/users?tab=${isSeller ? 'sellers' : 'customers'}`}
          className="inline-flex w-fit items-center gap-1.5 text-small text-text-2 hover:text-text"
        >
          <IconArrowLeft size={16} />
          Người dùng
        </Link>
        <div className="rounded-card border border-line bg-surface p-10 text-center text-body text-text-3">
          Đang tải thông tin người dùng...
        </div>
      </div>
    )
  }

  if (error || !data) {
    return (
      <div className="flex flex-col gap-4">
        <Link
          to={`/admin/users?tab=${isSeller ? 'sellers' : 'customers'}`}
          className="inline-flex w-fit items-center gap-1.5 text-small text-text-2 hover:text-text"
        >
          <IconArrowLeft size={16} />
          Người dùng
        </Link>
        <Alert tone="danger">{getErrorMessage(error, 'Không tìm thấy thông tin người dùng.')}</Alert>
      </div>
    )
  }

  const { user, banImpact } = data
  const sellerProfile = isSeller && 'sellerProfile' in data ? data.sellerProfile : null
  const customerProfile = !isSeller && 'customerProfile' in data ? data.customerProfile : null

  const profileStatus: ProfileStatus = sellerProfile ? sellerProfile.status : (customerProfile?.status ?? 'ACTIVE')
  const isSellerApproved = !sellerProfile || sellerProfile.approvalStatus === 'APPROVED'
  const isBanned = profileStatus === 'BANNED' || user.accountStatus === 'BANNED' || user.accountStatus === 'DISABLED'
  const banReason = sellerProfile ? sellerProfile.banReason : ('banReason' in data ? data.banReason : customerProfile?.banReason ?? null)
  const registeredAt = sellerProfile ? sellerProfile.registeredAt : (customerProfile?.createdAt ?? '')
  const obligations: AccountObligations | null = banImpact?.obligations ?? null

  return (
    <div className="flex flex-col gap-6">
      <Link
        to={`/admin/users?tab=${isSeller ? 'sellers' : 'customers'}`}
        className="inline-flex w-fit items-center gap-1.5 text-small font-medium text-text-2 hover:text-text"
      >
        <IconArrowLeft size={16} />
        Người dùng
      </Link>

      {feedback && <Alert tone="success">{feedback}</Alert>}

      {/* Top header card */}
      <section className="flex flex-wrap items-center justify-between gap-4 rounded-card border border-line bg-surface p-6">
        <div className="flex items-center gap-4">
          <Avatar
            initials={isSeller ? shopInitials(user.fullName) : initials(user.fullName)}
            imageUrl={sellerProfile?.logoUrl}
            size="l"
            tone={toneFor(user.userId)}
          />
          <div className="flex flex-col gap-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-h2 text-text">{user.fullName}</h1>
              {sellerProfile && (
                <Tag tone={APPROVAL_META[sellerProfile.approvalStatus].tone}>
                  {APPROVAL_META[sellerProfile.approvalStatus].label}
                </Tag>
              )}
              {isSellerApproved ? (
                <Tag tone={PROFILE_STATUS_META[profileStatus].tone}>{PROFILE_STATUS_META[profileStatus].label}</Tag>
              ) : (
                <Tag tone="neutral">Chưa hoạt động</Tag>
              )}
              {user.accountStatus === 'DISABLED' && <Tag tone="neutral">Đã khóa đăng nhập</Tag>}
            </div>
            <p className="text-small text-text-2">
              {user.email}
              {user.phoneNumber ? ` · ${formatPhone(user.phoneNumber)}` : ''}
              {' · '}
              {isSeller ? 'Người bán' : 'Khách hàng'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          {isSellerApproved ? (
            isBanned ? (
              <Button variant="secondary" icon={<IconLockOpen size={16} />} onClick={openUnbanModal}>
                Gỡ cấm
              </Button>
            ) : (
              <Button variant="danger" icon={<IconBan size={16} />} onClick={openBanModal}>
                Cấm tài khoản
              </Button>
            )
          ) : (
            sellerProfile?.approvalStatus === 'PENDING' && (
              <Link to="/admin/seller-approvals" className={buttonClasses({ variant: 'primary', size: 'm' })}>
                Duyệt hồ sơ
              </Link>
            )
          )}
        </div>
      </section>

      {/* 2-column detail grid */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* Left card: Thông tin */}
        <section className="flex flex-col gap-5 rounded-card border border-line bg-surface p-6">
          <h2 className="text-h3 text-text">Thông tin</h2>

          <dl className="grid grid-cols-1 gap-3.5 text-small sm:grid-cols-2">
            <div>
              <dt className="text-text-3">{isSeller ? 'Ngày đăng ký' : 'Ngày tạo tài khoản'}</dt>
              <dd className="mt-0.5 font-medium text-text">{registeredAt ? formatDateTime(registeredAt) : '—'}</dd>
            </div>
            <div>
              <dt className="text-text-3">Chế độ truy cập</dt>
              <dd className="mt-0.5 font-medium text-text">
                {isSellerApproved
                  ? (ACCESS_MODE_LABELS[user.accessMode] ?? user.accessMode)
                  : 'Chưa kích hoạt (chỉ mở sau khi duyệt)'}
              </dd>
            </div>
            <div>
              <dt className="text-text-3">Trạng thái tài khoản</dt>
              <dd className="mt-0.5 font-medium text-text">
                {isSellerApproved ? user.accountStatus : APPROVAL_META[sellerProfile!.approvalStatus].label}
              </dd>
            </div>
            {user.bannedAt && (
              <div>
                <dt className="text-text-3">Thời điểm cấm</dt>
                <dd className="mt-0.5 font-medium text-text">{formatDateTime(user.bannedAt)}</dd>
              </div>
            )}
            {sellerProfile?.reviewedAt && (
              <div>
                <dt className="text-text-3">Ngày xét duyệt</dt>
                <dd className="mt-0.5 font-medium text-text">{formatDateTime(sellerProfile.reviewedAt)}</dd>
              </div>
            )}
            {customerProfile && (
              <div>
                <dt className="text-text-3">Hồ sơ hoàn thiện</dt>
                <dd className="mt-0.5 font-medium text-text">
                  {customerProfile.profileComplete ? 'Đã đủ thông tin' : 'Thiếu số điện thoại'}
                </dd>
              </div>
            )}
          </dl>

          {sellerProfile?.description && (
            <div className="border-t border-line pt-4">
              <p className="text-caption font-medium text-text-3">Mô tả gian hàng</p>
              <p className="mt-1 whitespace-pre-line text-small text-text">{sellerProfile.description}</p>
            </div>
          )}

          {sellerProfile?.rejectionReason && (
            <Alert tone="warn">
              <strong>Lý do từ chối gần nhất:</strong> {sellerProfile.rejectionReason}
            </Alert>
          )}

          {banReason && (
            <Alert tone="danger">
              <strong>Lý do cấm tài khoản:</strong> {banReason}
            </Alert>
          )}

          {sellerProfile && isSellerApproved && (
            <div className="flex flex-wrap items-center gap-2.5 border-t border-line pt-4">
              <Link
                to={`/sellers/${sellerProfile.sellerId}`}
                target="_blank"
                rel="noopener noreferrer"
                className={buttonClasses({ variant: 'secondary', size: 's' })}
              >
                <IconExternalLink size={15} />
                Xem trang người bán
              </Link>
              <Link
                to={`/admin/products?sellerId=${sellerProfile.sellerId}`}
                className={buttonClasses({ variant: 'secondary', size: 's' })}
              >
                <IconBox size={15} />
                Xem sản phẩm
              </Link>
            </div>
          )}
        </section>

        {/* Right column: Obligations & Seller Applications */}
        <div className="flex flex-col gap-5">
          {isSellerApproved && (
            <section className="flex flex-col gap-4 rounded-card border border-line bg-surface p-6">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-h3 text-text">Trạng thái &amp; nghĩa vụ tài khoản</h2>
                {banImpact?.evaluatedAt && (
                  <span className="text-caption text-text-3">
                    Đánh giá lúc {formatDateTime(banImpact.evaluatedAt)}
                  </span>
                )}
              </div>

              {obligations ? (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <ObligationItem label="Đơn hàng đang mở" active={obligations.hasOpenOrders} />
                  <ObligationItem label="Thanh toán đang chờ" active={obligations.hasPendingPayment} />
                  <ObligationItem label="Hoàn tiền chưa xong" active={obligations.hasUnresolvedRefund} />
                  <ObligationItem label="Nghĩa vụ tài chính đang chờ" active={obligations.hasPendingFinance} />
                  <div className="rounded-field border border-line bg-soft/50 px-3.5 py-2.5">
                    <p className="text-caption text-text-3">Số dư chờ quyết toán</p>
                    <p className="mt-0.5 text-price text-text">{formatVnd(obligations.pendingBalanceVnd)}</p>
                  </div>
                  <div className="rounded-field border border-line bg-soft/50 px-3.5 py-2.5">
                    <p className="text-caption text-text-3">Số dư khả dụng</p>
                    <p className="mt-0.5 text-price text-text">{formatVnd(obligations.availableBalanceVnd)}</p>
                  </div>
                </div>
              ) : (
                <p className="text-small text-text-2">
                  Chưa có bản ghi đánh giá nghĩa vụ khi cấm. Hệ thống sẽ tự động kiểm tra đơn đang mở, hoàn tiền và số dư
                  ví khi thực hiện cấm tài khoản.
                </p>
              )}
            </section>
          )}

          {isSeller && (
            <section className="flex flex-col gap-4 rounded-card border border-line bg-surface p-6">
              <h2 className="text-h3 text-text">Lịch sử hồ sơ đăng ký</h2>
              {applicationsQuery.isLoading ? (
                <p className="text-small text-text-3">Đang tải lịch sử hồ sơ...</p>
              ) : (applicationsQuery.data?.length ?? 0) === 0 ? (
                <p className="text-small text-text-3">Chưa có lịch sử nộp hồ sơ.</p>
              ) : (
                <ul className="divide-y divide-line">
                  {applicationsQuery.data!.map((app) => {
                    const ap = APPROVAL_META[app.status]
                    return (
                      <li key={app.applicationId} className="flex flex-col gap-1.5 py-3 first:pt-0 last:pb-0">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-small font-medium text-text">
                            Lần nộp #{app.submissionNo} · {app.fullName}
                          </span>
                          <Tag tone={ap.tone}>{ap.label}</Tag>
                        </div>
                        <p className="text-caption text-text-2">
                          SĐT: {formatPhone(app.phoneNumber)} · Gửi lúc {formatDateTime(app.submittedAt)}
                          {app.reviewedAt ? ` · Duyệt lúc ${formatDateTime(app.reviewedAt)}` : ''}
                        </p>
                        {app.description && <p className="text-caption text-text-2">{app.description}</p>}
                        {app.rejectionReason && (
                          <p className="text-caption text-danger">Lý do từ chối: {app.rejectionReason}</p>
                        )}
                      </li>
                    )
                  })}
                </ul>
              )}
            </section>
          )}
        </div>
      </div>

      {/* IV.P1 Ban Modal */}
      <Modal open={banOpen} onClose={() => setBanOpen(false)} title="Cấm tài khoản" maxWidth="max-w-[500px]">
        <form onSubmit={handleConfirmBan} className="flex flex-col gap-5">
          <div>
            <h2 className="text-h2 text-text">Cấm tài khoản</h2>
            <p className="mt-1 text-small text-text-2">
              {isSeller ? 'Người bán' : 'Khách hàng'}: <strong className="text-text">{user.fullName}</strong> (
              {user.email})
            </p>
          </div>

          <Alert tone="danger">
            {isSeller
              ? 'Toàn bộ sản phẩm của người bán sẽ bị ẩn khỏi sàn và không thể nhận đơn hàng mới. Ví sẽ bị đóng băng nếu vi phạm; các đơn đang mở vẫn cần hoàn tất nghĩa vụ giao hàng.'
              : 'Khách hàng sẽ không thể đặt đơn hoặc thanh toán mới. Nếu còn đơn hàng đang mở hoặc khoản hoàn tiền chưa hoàn tất, tài khoản chỉ được phép theo dõi các nghĩa vụ đó cho tới khi xong.'}
          </Alert>

          <fieldset className="flex flex-col gap-2.5">
            <legend className="mb-1 text-small font-medium text-text-2">Chọn lý do cấm</legend>
            {banReasons.map((reason) => (
              <Radio
                key={reason}
                name="ban-reason"
                value={reason}
                checked={selectedReason === reason}
                onChange={() => setSelectedReason(reason)}
                label={reason}
              />
            ))}
          </fieldset>

          <TextareaField
            label={selectedReason === 'Khác' ? 'Chi tiết lý do (bắt buộc)' : 'Ghi chú bổ sung (không bắt buộc)'}
            placeholder="Nhập mô tả chi tiết hành vi vi phạm hoặc bằng chứng..."
            value={reasonDetail}
            onChange={(e) => setReasonDetail(e.target.value)}
            required={selectedReason === 'Khác'}
          />

          {modalError && <Alert tone="danger">{modalError}</Alert>}

          <div className="flex items-center justify-end gap-2.5 pt-1">
            <Button variant="secondary" onClick={() => setBanOpen(false)} disabled={banMutation.isPending}>
              Hủy
            </Button>
            <Button type="submit" variant="danger" loading={banMutation.isPending}>
              Xác nhận cấm
            </Button>
          </div>
        </form>
      </Modal>

      {/* Unban Modal */}
      <Modal open={unbanOpen} onClose={() => setUnbanOpen(false)} title="Gỡ cấm tài khoản" maxWidth="max-w-[460px]">
        <form
          onSubmit={(e) => {
            e.preventDefault()
            setModalError(null)
            unbanMutation.mutate({ userId: user.userId, reason: unbanNote.trim() || undefined })
          }}
          className="flex flex-col gap-5"
        >
          <div>
            <h2 className="text-h2 text-text">Gỡ cấm tài khoản</h2>
            <p className="mt-1 text-small text-text-2">
              Khôi phục quyền hoạt động cho <strong className="text-text">{user.fullName}</strong>.
            </p>
          </div>

          <TextareaField
            label="Ghi chú gỡ cấm (không bắt buộc)"
            placeholder="Ví dụ: Đã xác minh và xử lý xong khiếu nại..."
            value={unbanNote}
            onChange={(e) => setUnbanNote(e.target.value)}
          />

          {modalError && <Alert tone="danger">{modalError}</Alert>}

          <div className="flex items-center justify-end gap-2.5 pt-1">
            <Button variant="secondary" onClick={() => setUnbanOpen(false)} disabled={unbanMutation.isPending}>
              Hủy
            </Button>
            <Button type="submit" variant="primary" loading={unbanMutation.isPending}>
              Xác nhận gỡ cấm
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}

function ObligationItem({ label, active }: { label: string; active: boolean }) {
  return (
    <div className="flex items-center justify-between gap-2 rounded-field border border-line bg-soft/50 px-3.5 py-2.5">
      <span className="text-small text-text-2">{label}</span>
      <Tag tone={active ? 'warn' : 'neutral'}>{active ? 'Đang có' : 'Không'}</Tag>
    </div>
  )
}
