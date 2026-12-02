import { IconCategory, IconEdit, IconInfoCircle, IconPlus, IconTrash } from '@tabler/icons-react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import Alert from '../../components/ui/Alert'
import Button from '../../components/ui/Button'
import EmptyState from '../../components/ui/EmptyState'
import Modal from '../../components/ui/Modal'
import TextField from '../../components/ui/TextField'
import Toggle from '../../components/ui/Toggle'
import * as catalogApi from '../../services/api/catalog'
import { ApiError } from '../../services/api/client'
import type { CategoryAdmin, CategoryStatus } from '../../types'

function getErrorMessage(err: unknown, fallback: string) {
  if (err instanceof ApiError) return err.message
  if (err instanceof Error) return err.message
  return fallback
}

/**
 * IV.6 Danh mục sản phẩm.
 */
export function AdminCategoriesPage() {
  const queryClient = useQueryClient()

  const [formMode, setFormMode] = useState<'create' | 'rename' | null>(null)
  const [editingCategory, setEditingCategory] = useState<CategoryAdmin | null>(null)
  const [categoryName, setCategoryName] = useState('')
  const [visibleOnCreate, setVisibleOnCreate] = useState(true)
  const [formError, setFormError] = useState<string | null>(null)

  const [deletingCategory, setDeletingCategory] = useState<CategoryAdmin | null>(null)
  const [deleteError, setDeleteError] = useState<string | null>(null)
  const [togglingId, setTogglingId] = useState<string | null>(null)
  const [feedback, setFeedback] = useState<{ tone: 'success' | 'danger'; message: string } | null>(null)

  const categoriesQuery = useQuery({
    queryKey: ['admin', 'categories'],
    queryFn: catalogApi.listAdminCategories,
  })

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['admin', 'categories'] })

  const createMutation = useMutation({
    mutationFn: (body: { categoryName: string; status: CategoryStatus }) => catalogApi.createAdminCategory(body),
    onSuccess: async (created) => {
      setFormMode(null)
      setCategoryName('')
      setFormError(null)
      setFeedback({ tone: 'success', message: `Đã thêm danh mục "${created.categoryName}".` })
      await invalidate()
    },
    onError: (err) => setFormError(getErrorMessage(err, 'Không thể tạo danh mục.')),
  })

  const renameMutation = useMutation({
    mutationFn: ({ categoryId, name }: { categoryId: string; name: string }) =>
      catalogApi.updateAdminCategory(categoryId, { categoryName: name }),
    onSuccess: async (updated) => {
      setFormMode(null)
      setEditingCategory(null)
      setCategoryName('')
      setFormError(null)
      setFeedback({ tone: 'success', message: `Đã đổi tên danh mục thành "${updated.categoryName}".` })
      await invalidate()
    },
    onError: (err) => setFormError(getErrorMessage(err, 'Không thể đổi tên danh mục.')),
  })

  const toggleMutation = useMutation({
    mutationFn: ({ categoryId, status }: { categoryId: string; status: CategoryStatus }) =>
      catalogApi.updateAdminCategory(categoryId, { status }),
    onMutate: ({ categoryId }) => setTogglingId(categoryId),
    onSuccess: async () => {
      await invalidate()
    },
    onError: (err) => {
      setFeedback({ tone: 'danger', message: getErrorMessage(err, 'Không thể cập nhật hiển thị danh mục.') })
    },
    onSettled: () => setTogglingId(null),
  })

  const deleteMutation = useMutation({
    mutationFn: (categoryId: string) => catalogApi.deleteAdminCategory(categoryId),
    onSuccess: async () => {
      const deletedName = deletingCategory?.categoryName
      setDeletingCategory(null)
      setDeleteError(null)
      setFeedback({ tone: 'success', message: `Đã xóa danh mục "${deletedName ?? ''}".` })
      await invalidate()
    },
    onError: (err) => setDeleteError(getErrorMessage(err, 'Không thể xóa danh mục.')),
  })

  const openCreateModal = () => {
    setFormMode('create')
    setEditingCategory(null)
    setCategoryName('')
    setVisibleOnCreate(true)
    setFormError(null)
  }

  const openRenameModal = (cat: CategoryAdmin) => {
    setFormMode('rename')
    setEditingCategory(cat)
    setCategoryName(cat.categoryName)
    setFormError(null)
  }

  const handleSubmitForm = (e: React.FormEvent) => {
    e.preventDefault()
    const trimmed = categoryName.trim()
    if (!trimmed) {
      setFormError('Vui lòng nhập tên danh mục.')
      return
    }
    setFormError(null)
    if (formMode === 'create') {
      createMutation.mutate({ categoryName: trimmed, status: visibleOnCreate ? 'VISIBLE' : 'HIDDEN' })
    } else if (formMode === 'rename' && editingCategory) {
      renameMutation.mutate({ categoryId: editingCategory.categoryId, name: trimmed })
    }
  }

  const categories = categoriesQuery.data ?? []

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-h1 text-text">Danh mục sản phẩm</h1>
          <p className="mt-1 text-body text-text-2">Quản lý danh mục hiển thị trên trang mua sắm và khi đăng bán.</p>
        </div>
        <Button variant="primary" icon={<IconPlus size={16} />} onClick={openCreateModal}>
          Thêm danh mục
        </Button>
      </div>

      {feedback && <Alert tone={feedback.tone}>{feedback.message}</Alert>}
      {categoriesQuery.error && (
        <Alert tone="danger">{getErrorMessage(categoriesQuery.error, 'Không tải được danh sách danh mục.')}</Alert>
      )}

      <div className="overflow-hidden rounded-card border border-line bg-surface">
        {categoriesQuery.isLoading ? (
          <div className="p-10 text-center text-body text-text-3">Đang tải danh mục...</div>
        ) : categories.length === 0 ? (
          <EmptyState
            icon={<IconCategory size={26} />}
            title="Chưa có danh mục nào"
            description="Tạo danh mục đầu tiên để người bán có thể phân loại sản phẩm."
            action={
              <Button variant="primary" icon={<IconPlus size={16} />} onClick={openCreateModal}>
                Thêm danh mục
              </Button>
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[620px] border-collapse text-left">
              <thead>
                <tr className="border-b border-line bg-soft/60 text-caption font-medium text-text-2">
                  <th className="px-5 py-3.5">Tên danh mục</th>
                  <th className="px-4 py-3.5 text-right">Số sản phẩm</th>
                  <th className="px-4 py-3.5">Hiển thị</th>
                  <th className="px-5 py-3.5 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line text-body">
                {categories.map((cat) => {
                  const isVisible = cat.status === 'VISIBLE'
                  return (
                    <tr key={cat.categoryId} className="transition-colors hover:bg-soft/40">
                      <td className="px-5 py-3.5 font-medium text-text">{cat.categoryName}</td>
                      <td className="px-4 py-3.5 text-right text-small text-text-2">
                        {cat.productCount.toLocaleString('vi-VN')}
                      </td>
                      <td className="px-4 py-3.5">
                        <Toggle
                          checked={isVisible}
                          disabled={togglingId === cat.categoryId}
                          onChange={(next) =>
                            toggleMutation.mutate({
                              categoryId: cat.categoryId,
                              status: next ? 'VISIBLE' : 'HIDDEN',
                            })
                          }
                          label={
                            <span className="text-small text-text-2">{isVisible ? 'Đang hiển thị' : 'Đang ẩn'}</span>
                          }
                        />
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="flex items-center justify-end gap-2">
                          <Button
                            variant="secondary"
                            size="s"
                            icon={<IconEdit size={14} />}
                            onClick={() => openRenameModal(cat)}
                          >
                            Đổi tên
                          </Button>
                          {cat.productCount === 0 && (
                            <Button
                              variant="ghost"
                              size="s"
                              icon={<IconTrash size={14} />}
                              className="text-danger hover:bg-danger-soft hover:text-danger"
                              onClick={() => {
                                setDeletingCategory(cat)
                                setDeleteError(null)
                              }}
                            >
                              Xóa
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <p className="flex items-start gap-2 text-small text-text-3">
        <IconInfoCircle size={17} className="mt-0.5 shrink-0" aria-hidden />
        <span>
          Chỉ xóa được danh mục chưa có sản phẩm. Danh mục bị ẩn không chọn được khi tạo / sửa sản phẩm.
        </span>
      </p>

      {/* Create / Rename Modal */}
      <Modal
        open={formMode !== null}
        onClose={() => setFormMode(null)}
        title={formMode === 'create' ? 'Thêm danh mục' : 'Đổi tên danh mục'}
        maxWidth="max-w-[440px]"
      >
        <form onSubmit={handleSubmitForm} className="flex flex-col gap-5">
          <h2 className="text-h2 text-text">
            {formMode === 'create' ? 'Thêm danh mục mới' : 'Đổi tên danh mục'}
          </h2>

          <TextField
            label="Tên danh mục"
            placeholder="Ví dụ: Đồ gia dụng, Sách & Văn phòng phẩm..."
            value={categoryName}
            onChange={(e) => setCategoryName(e.target.value)}
            required
            autoFocus
          />

          {formMode === 'create' && (
            <Toggle
              checked={visibleOnCreate}
              onChange={setVisibleOnCreate}
              label={<span className="text-small text-text-2">Hiển thị ngay sau khi tạo</span>}
            />
          )}

          {formError && <Alert tone="danger">{formError}</Alert>}

          <div className="flex items-center justify-end gap-2.5 pt-1">
            <Button
              variant="secondary"
              onClick={() => setFormMode(null)}
              disabled={createMutation.isPending || renameMutation.isPending}
            >
              Hủy
            </Button>
            <Button
              type="submit"
              variant="primary"
              loading={createMutation.isPending || renameMutation.isPending}
            >
              {formMode === 'create' ? 'Tạo danh mục' : 'Lưu thay đổi'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal
        open={Boolean(deletingCategory)}
        onClose={() => setDeletingCategory(null)}
        title="Xóa danh mục"
        maxWidth="max-w-[440px]"
      >
        <div className="flex flex-col gap-5">
          <div>
            <h2 className="text-h2 text-text">Xóa danh mục</h2>
            <p className="mt-1.5 text-body text-text-2">
              Bạn chắc chắn muốn xóa danh mục{' '}
              <strong className="text-text">{deletingCategory?.categoryName}</strong>? Thao tác này không thể hoàn tác.
            </p>
          </div>

          {deleteError && <Alert tone="danger">{deleteError}</Alert>}

          <div className="flex items-center justify-end gap-2.5 pt-1">
            <Button
              variant="secondary"
              onClick={() => setDeletingCategory(null)}
              disabled={deleteMutation.isPending}
            >
              Hủy
            </Button>
            <Button
              variant="danger"
              loading={deleteMutation.isPending}
              onClick={() => deletingCategory && deleteMutation.mutate(deletingCategory.categoryId)}
            >
              Xóa danh mục
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  )
}

export default AdminCategoriesPage
