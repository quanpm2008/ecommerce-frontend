import { IconCheck, IconUserCheck, IconX } from '@tabler/icons-react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import Alert from '../../components/ui/Alert'
import Avatar from '../../components/ui/Avatar'
import { toneFor } from '../../components/ui/avatar-tone'
import Button from '../../components/ui/Button'
import EmptyState from '../../components/ui/EmptyState'
import Modal from '../../components/ui/Modal'
import Radio from '../../components/ui/Radio'
import Tag from '../../components/ui/Tag'
import TextareaField from '../../components/ui/TextareaField'
import { ApiError } from '../../services/api/client'
import * as identityApi from '../../services/api/identity'
import { SELLER_REJECT_REASONS } from '../../types'
import { cn } from '../../utils/cn'
import { formatDateTime, formatPhone, shopInitials } from '../../utils/format'

function getErrorMessage(err: unknown, fallback: string) {
  if (err instanceof ApiError) return err.message
  if (err instanceof Error) return err.message
  return fallback
}

/**
 * IV.4 Duyệt người bán + IV.P3 Popup từ chối hồ sơ.
 */
export function AdminSellerApprovalPage() {
  const queryClient = useQueryClient()
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [rejectOpen, setRejectOpen] = useState(false)
  const [selectedReason, setSelectedReason] = useState<string>(SELLER_REJECT_REASONS[0])
  const [reasonDetail, setReasonDetail] = useState('')
  const [modalError, setModalError] = useState<string | null>(null)
  const [feedback, setFeedback] = useState<{ tone: 'success' | 'danger'; message: string } | null>(null)

  const pendingQuery = useQuery({
    queryKey: ['admin', 'sellers', 'pending-approvals'],
    queryFn: () =>
      identityApi.listAdminSellers({
        approvalStatus: 'PENDING',
        sort: 'registeredAt,asc',
        page: 1,
        size: 50,
      }),
  })

  const sellers = pendingQuery.data?.data ?? []
  const selectedSeller =
    sellers.find((s) => s.sellerProfile.sellerId === selectedId) ?? sellers[0] ?? null
  const activeSellerId = selectedSeller?.sellerProfile.sellerId ?? null

  const applicationsQuery = useQuery({
    queryKey: ['admin', 'seller', activeSellerId, 'applications'],
    queryFn: () => identityApi.getAdminSellerApplications(activeSellerId!),
    enabled: Boolean(activeSellerId),
    retry: false,
  })

  const refreshAll = async () => {
    await queryClient.invalidateQueries({ queryKey: ['admin', 'sellers'] })
  }

  const approveMutation = useMutation({
    mutationFn: (sellerId: string) => identityApi.approveAdminSeller(sellerId),
    onSuccess: async (updated) => {
      setFeedback({
        tone: 'success',
        message: `Đã duyệt hồ sơ người bán "${updated.user.fullName}".`,
      })
      setSelectedId(null)
      await refreshAll()
    },
    onError: (err) => {
      setFeedback({ tone: 'danger', message: getErrorMessage(err, 'Không thể duyệt hồ sơ người bán.') })
    },
  })

  const rejectMutation = useMutation({
    mutationFn: ({ sellerId, reason }: { sellerId: string; reason: string }) =>
      identityApi.rejectAdminSeller(sellerId, reason),
    onSuccess: async (updated) => {
      setRejectOpen(false)
      setReasonDetail('')
      setModalError(null)
      setSelectedId(null)
      setFeedback({
        tone: 'success',
        message: `Đã từ chối hồ sơ người bán "${updated.user.fullName}".`,
      })
      await refreshAll()
    },
    onError: (err) => {
      setModalError(getErrorMessage(err, 'Không thể từ chối hồ sơ người bán.'))
    },
  })

  const openRejectModal = () => {
    setSelectedReason(SELLER_REJECT_REASONS[0])
    setReasonDetail('')
    setModalError(null)
    setRejectOpen(true)
  }

  const handleConfirmReject = (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedSeller) return
    if (!selectedReason) {
      setModalError('Vui lòng chọn lý do từ chối.')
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
    rejectMutation.mutate({ sellerId: selectedSeller.sellerProfile.sellerId, reason: formatted })
  }

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-h1 text-text">Duyệt người bán</h1>
        <p className="mt-1 text-body text-text-2">
          Xem xét các hồ sơ đăng ký mở gian hàng theo thứ tự gửi trước xử lý trước.
        </p>
      </div>

      {feedback && <Alert tone={feedback.tone}>{feedback.message}</Alert>}
      {pendingQuery.error && (
        <Alert tone="danger">{getErrorMessage(pendingQuery.error, 'Không tải được danh sách hồ sơ chờ duyệt.')}</Alert>
      )}

      {pendingQuery.isLoading ? (
        <div className="rounded-card border border-line bg-surface p-10 text-center text-body text-text-3">
          Đang tải hồ sơ chờ duyệt...
        </div>
      ) : sellers.length === 0 ? (
        <div className="rounded-card border border-line bg-surface">
          <EmptyState
            icon={<IconUserCheck size={28} />}
            title="Không còn hồ sơ chờ duyệt"
            description="Tất cả hồ sơ đăng ký người bán đã được xét duyệt."
          />
        </div>
      ) : (
        <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[340px_1fr]">
          {/* Left card: Pending list */}
          <section className="overflow-hidden rounded-card border border-line bg-surface">
            <div className="flex items-center justify-between border-b border-line px-5 py-4">
              <h2 className="text-h3 text-text">Hồ sơ chờ duyệt</h2>
              <Tag tone="warn">{sellers.length}</Tag>
            </div>
            <ul className="max-h-[600px] divide-y divide-line overflow-y-auto">
              {sellers.map((item) => {
                const isSelected = item.sellerProfile.sellerId === activeSellerId
                return (
                  <li key={item.sellerProfile.sellerId}>
                    <button
                      type="button"
                      onClick={() => setSelectedId(item.sellerProfile.sellerId)}
                      className={cn(
                        'flex w-full items-center gap-3 px-4 py-3.5 text-left transition-colors',
                        isSelected ? 'bg-accent-soft/70' : 'hover:bg-soft/60',
                      )}
                    >
                      <Avatar
                        initials={shopInitials(item.user.fullName)}
                        imageUrl={item.sellerProfile.logoUrl}
                        size="m"
                        tone={toneFor(item.sellerProfile.sellerId)}
                      />
                      <div className="min-w-0 flex-1">
                        <p className={cn('truncate text-body', isSelected ? 'font-semibold text-accent-dark' : 'font-medium text-text')}>
                          {item.user.fullName}
                        </p>
                        <p className="truncate text-caption text-text-3">
                          Gửi lúc {formatDateTime(item.sellerProfile.registeredAt)}
                        </p>
                      </div>
                    </button>
                  </li>
                )
              })}
            </ul>
          </section>

          {/* Right card: Selected seller detail */}
          {selectedSeller && (
            <section className="flex flex-col gap-6 rounded-card border border-line bg-surface p-6">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-line pb-5">
                <div className="flex items-center gap-4">
                  <Avatar
                    initials={shopInitials(selectedSeller.user.fullName)}
                    imageUrl={selectedSeller.sellerProfile.logoUrl}
                    size="l"
                    tone={toneFor(selectedSeller.sellerProfile.sellerId)}
                  />
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-h2 text-text">{selectedSeller.user.fullName}</h2>
                      <Tag tone="warn">Chờ duyệt</Tag>
                    </div>
                    <p className="mt-1 text-small text-text-3">
                      Mã người bán: <code className="text-text-2">{selectedSeller.sellerProfile.sellerId}</code>
                    </p>
                  </div>
                </div>
              </div>

              <dl className="grid grid-cols-1 gap-4 text-small sm:grid-cols-2">
                <div className="rounded-field border border-line bg-soft/40 p-3.5">
                  <dt className="text-caption text-text-3">Tên người bán</dt>
                  <dd className="mt-1 font-medium text-text">{selectedSeller.user.fullName}</dd>
                </div>
                <div className="rounded-field border border-line bg-soft/40 p-3.5">
                  <dt className="text-caption text-text-3">Email</dt>
                  <dd className="mt-1 font-medium text-text">{selectedSeller.user.email}</dd>
                </div>
                <div className="rounded-field border border-line bg-soft/40 p-3.5">
                  <dt className="text-caption text-text-3">Số điện thoại liên hệ</dt>
                  <dd className="mt-1 font-medium text-text">
                    {selectedSeller.user.phoneNumber ? formatPhone(selectedSeller.user.phoneNumber) : '—'}
                  </dd>
                </div>
                <div className="rounded-field border border-line bg-soft/40 p-3.5">
                  <dt className="text-caption text-text-3">Ngày đăng ký</dt>
                  <dd className="mt-1 font-medium text-text">
                    {formatDateTime(selectedSeller.sellerProfile.registeredAt)}
                  </dd>
                </div>
              </dl>

              {selectedSeller.sellerProfile.description && (
                <div className="rounded-field border border-line bg-soft/40 p-4">
                  <p className="text-caption text-text-3">Mô tả gian hàng</p>
                  <p className="mt-1 whitespace-pre-line text-small text-text">
                    {selectedSeller.sellerProfile.description}
                  </p>
                </div>
              )}

              {(applicationsQuery.data?.length ?? 0) > 1 && (
                <div className="border-t border-line pt-4">
                  <p className="text-small font-medium text-text-2">
                    Lịch sử nộp hồ sơ ({applicationsQuery.data!.length} lần)
                  </p>
                  <ul className="mt-2.5 flex flex-col gap-2">
                    {applicationsQuery.data!.map((app) => (
                      <li
                        key={app.applicationId}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-field border border-line px-3.5 py-2.5 text-caption"
                      >
                        <div>
                          <span className="font-medium text-text">Lần #{app.submissionNo}</span> · Gửi lúc{' '}
                          {formatDateTime(app.submittedAt)}
                          {app.rejectionReason && (
                            <span className="block text-danger">Từ chối trước đó: {app.rejectionReason}</span>
                          )}
                        </div>
                        <Tag tone={app.status === 'PENDING' ? 'warn' : app.status === 'APPROVED' ? 'green' : 'danger'}>
                          {app.status === 'PENDING' ? 'Chờ duyệt' : app.status === 'APPROVED' ? 'Đã duyệt' : 'Từ chối'}
                        </Tag>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-end gap-3 border-t border-line pt-5">
                <Button
                  variant="secondary"
                  icon={<IconX size={16} />}
                  onClick={openRejectModal}
                  disabled={approveMutation.isPending || rejectMutation.isPending}
                >
                  Từ chối
                </Button>
                <Button
                  variant="primary"
                  icon={<IconCheck size={16} />}
                  loading={approveMutation.isPending}
                  disabled={rejectMutation.isPending}
                  onClick={() => approveMutation.mutate(selectedSeller.sellerProfile.sellerId)}
                >
                  Duyệt hồ sơ
                </Button>
              </div>
            </section>
          )}
        </div>
      )}

      {/* IV.P3 Reject Seller Modal */}
      <Modal open={rejectOpen} onClose={() => setRejectOpen(false)} title="Từ chối hồ sơ người bán" maxWidth="max-w-[480px]">
        <form onSubmit={handleConfirmReject} className="flex flex-col gap-5">
          <div>
            <h2 className="text-h2 text-text">Từ chối hồ sơ</h2>
            {selectedSeller && (
              <p className="mt-1 text-small text-text-2">
                Gian hàng: <strong className="text-text">{selectedSeller.user.fullName}</strong> (
                {selectedSeller.user.email})
              </p>
            )}
          </div>

          <fieldset className="flex flex-col gap-2.5">
            <legend className="mb-1 text-small font-medium text-text-2">Chọn lý do từ chối</legend>
            {SELLER_REJECT_REASONS.map((reason) => (
              <Radio
                key={reason}
                name="reject-reason"
                value={reason}
                checked={selectedReason === reason}
                onChange={() => setSelectedReason(reason)}
                label={reason}
              />
            ))}
          </fieldset>

          <TextareaField
            label={selectedReason === 'Khác' ? 'Chi tiết lý do (bắt buộc)' : 'Ghi chú bổ sung (không bắt buộc)'}
            placeholder="Nhập hướng dẫn để người bán chỉnh sửa và nộp lại hồ sơ..."
            value={reasonDetail}
            onChange={(e) => setReasonDetail(e.target.value)}
            required={selectedReason === 'Khác'}
          />

          {modalError && <Alert tone="danger">{modalError}</Alert>}

          <div className="flex items-center justify-end gap-2.5 pt-1">
            <Button variant="secondary" onClick={() => setRejectOpen(false)} disabled={rejectMutation.isPending}>
              Hủy
            </Button>
            <Button type="submit" variant="danger" loading={rejectMutation.isPending}>
              Xác nhận từ chối
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}

export default AdminSellerApprovalPage
