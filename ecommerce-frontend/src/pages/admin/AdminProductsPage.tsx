import {
  IconBox,
  IconExternalLink,
  IconEye,
  IconPhoto,
  IconRotateClockwise,
  IconSearch,
  IconTrash,
  IconX,
} from '@tabler/icons-react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import Alert from '../../components/ui/Alert'
import Button from '../../components/ui/Button'
import { buttonClasses } from '../../components/ui/button-styles'
import EmptyState from '../../components/ui/EmptyState'
import Modal from '../../components/ui/Modal'
import Pagination from '../../components/ui/Pagination'
import SelectField from '../../components/ui/SelectField'
import Tag, { type TagTone } from '../../components/ui/Tag'
import TextareaField from '../../components/ui/TextareaField'
import * as catalogApi from '../../services/api/catalog'
import { ApiError } from '../../services/api/client'
import type { AdminProduct, ProductStatus } from '../../types'
import { formatDateTime, formatVnd } from '../../utils/format'

const PRODUCT_STATUS_META: Record<ProductStatus, { label: string; tone: TagTone }> = {
  SELLING: { label: 'Đang bán', tone: 'green' },
  HIDDEN: { label: 'Tạm ẩn', tone: 'neutral' },
  REMOVED: { label: 'Đã gỡ', tone: 'danger' },
}

function getErrorMessage(err: unknown, fallback: string) {
  if (err instanceof ApiError) return err.message
  if (err instanceof Error) return err.message
  return fallback
}

/**
 * IV.5 Quản lý sản phẩm + IV.P2 Popup gỡ sản phẩm.
 */
export function AdminProductsPage() {
  const queryClient = useQueryClient()
  const [searchParams, setSearchParams] = useSearchParams()

  const qParam = searchParams.get('q') ?? ''
  const categoryIdParam = searchParams.get('categoryId') ?? 'ALL'
  const statusParam = (searchParams.get('status') as ProductStatus | 'ALL' | null) ?? 'ALL'
  const sellerIdParam = searchParams.get('sellerId') ?? ''
  const pageParam = Math.max(1, Number(searchParams.get('page') ?? '1') || 1)

  const [searchDraft, setSearchDraft] = useState<{ base: string; value: string } | null>(null)
  const searchInput = searchDraft && searchDraft.base === qParam ? searchDraft.value : qParam

  const [removingProduct, setRemovingProduct] = useState<AdminProduct | null>(null)
  const [removeReason, setRemoveReason] = useState('')
  const [removeError, setRemoveError] = useState<string | null>(null)
  const [detailProductId, setDetailProductId] = useState<string | null>(null)
  const [restoringId, setRestoringId] = useState<string | null>(null)
  const [feedback, setFeedback] = useState<{ tone: 'success' | 'danger'; message: string } | null>(null)

  const updateParams = (patch: Record<string, string | null>) => {
    const next = new URLSearchParams(searchParams)
    for (const [k, v] of Object.entries(patch)) {
      if (!v || v === 'ALL') next.delete(k)
      else next.set(k, v)
    }
    setSearchParams(next, { replace: true })
  }

  const categoriesQuery = useQuery({
    queryKey: ['admin', 'categories'],
    queryFn: catalogApi.listAdminCategories,
  })

  const productsQuery = useQuery({
    queryKey: ['admin', 'products', qParam, categoryIdParam, statusParam, sellerIdParam, pageParam],
    queryFn: () =>
      catalogApi.listAdminProducts({
        q: qParam || undefined,
        categoryId: categoryIdParam === 'ALL' ? undefined : categoryIdParam,
        status: statusParam === 'ALL' ? undefined : statusParam,
        sellerId: sellerIdParam || undefined,
        page: pageParam,
        size: 20,
      }),
  })

  const detailQuery = useQuery({
    queryKey: ['admin', 'product', detailProductId],
    queryFn: () => catalogApi.getAdminProduct(detailProductId!),
    enabled: Boolean(detailProductId),
  })

  const removeMutation = useMutation({
    mutationFn: ({ productId, reason }: { productId: string; reason: string }) =>
      catalogApi.removeAdminProduct(productId, reason),
    onSuccess: async (updated) => {
      setRemovingProduct(null)
      setRemoveReason('')
      setRemoveError(null)
      setFeedback({ tone: 'success', message: `Đã gỡ sản phẩm "${updated.productName}".` })
      await queryClient.invalidateQueries({ queryKey: ['admin', 'products'] })
      if (detailProductId === updated.productId) {
        await queryClient.invalidateQueries({ queryKey: ['admin', 'product', updated.productId] })
      }
    },
    onError: (err) => setRemoveError(getErrorMessage(err, 'Không thể gỡ sản phẩm.')),
  })

  const restoreMutation = useMutation({
    mutationFn: (productId: string) => catalogApi.restoreAdminProduct(productId),
    onMutate: (productId) => setRestoringId(productId),
    onSuccess: async (updated) => {
      setFeedback({ tone: 'success', message: `Đã khôi phục sản phẩm "${updated.productName}".` })
      await queryClient.invalidateQueries({ queryKey: ['admin', 'products'] })
      if (detailProductId === updated.productId) {
        await queryClient.invalidateQueries({ queryKey: ['admin', 'product', updated.productId] })
      }
    },
    onError: (err) => setFeedback({ tone: 'danger', message: getErrorMessage(err, 'Không thể khôi phục sản phẩm.') }),
    onSettled: () => setRestoringId(null),
  })

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    updateParams({ q: searchInput.trim() || null, page: null })
  }

  const openRemoveModal = (product: AdminProduct) => {
    setRemovingProduct(product)
    setRemoveReason('')
    setRemoveError(null)
  }

  const handleConfirmRemove = (e: React.FormEvent) => {
    e.preventDefault()
    if (!removingProduct) return
    if (!removeReason.trim()) {
      setRemoveError('Vui lòng nhập lý do gỡ sản phẩm.')
      return
    }
    setRemoveError(null)
    removeMutation.mutate({ productId: removingProduct.productId, reason: removeReason.trim() })
  }

  const products = productsQuery.data?.data ?? []
  const meta = productsQuery.data?.meta

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-h1 text-text">Sản phẩm</h1>
        <p className="mt-1 text-body text-text-2">
          Kiểm duyệt sản phẩm trên sàn, gỡ sản phẩm vi phạm hoặc khôi phục trong vòng 30 ngày.
        </p>
      </div>

      {feedback && <Alert tone={feedback.tone}>{feedback.message}</Alert>}

      {/* Filters */}
      <div className="flex flex-col gap-3 rounded-card border border-line bg-surface p-4">
        <div className="flex flex-wrap items-end gap-3">
          <form onSubmit={handleSearchSubmit} className="flex min-w-[240px] flex-1 items-end gap-2">
            <div className="flex flex-1 flex-col gap-1.5">
              <label htmlFor="admin-product-search" className="text-small font-medium text-text-2">
                Tìm kiếm
              </label>
              <div className="relative">
                <IconSearch
                  size={16}
                  aria-hidden
                  className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-text-3"
                />
                <input
                  id="admin-product-search"
                  type="search"
                  value={searchInput}
                  onChange={(e) => setSearchDraft({ base: qParam, value: e.target.value })}
                  placeholder="Tên sản phẩm..."
                  className="h-11 w-full rounded-field border border-line-strong bg-surface pl-10 pr-3.5 text-body text-text outline-none transition-colors placeholder:text-text-3 focus:border-accent focus:ring-2 focus:ring-accent-soft"
                />
              </div>
            </div>
            <Button type="submit" variant="secondary" size="m">
              Tìm
            </Button>
          </form>

          <SelectField
            label="Danh mục"
            className="w-full sm:w-[200px]"
            value={categoryIdParam}
            onChange={(e) => updateParams({ categoryId: e.target.value, page: null })}
            options={[
              { value: 'ALL', label: 'Tất cả danh mục' },
              ...(categoriesQuery.data ?? []).map((cat) => ({
                value: cat.categoryId,
                label: cat.status === 'HIDDEN' ? `${cat.categoryName} (ẩn)` : cat.categoryName,
              })),
            ]}
          />

          <SelectField
            label="Trạng thái"
            className="w-full sm:w-[170px]"
            value={statusParam}
            onChange={(e) => updateParams({ status: e.target.value, page: null })}
            options={[
              { value: 'ALL', label: 'Tất cả' },
              { value: 'SELLING', label: 'Đang bán' },
              { value: 'HIDDEN', label: 'Tạm ẩn' },
              { value: 'REMOVED', label: 'Đã gỡ' },
            ]}
          />
        </div>

        {sellerIdParam && (
          <div className="flex items-center gap-2">
            <Tag tone="info" className="gap-1.5">
              <span>Đang lọc theo người bán: {sellerIdParam.slice(0, 8)}…</span>
              <button
                type="button"
                aria-label="Xóa lọc người bán"
                onClick={() => updateParams({ sellerId: null, page: null })}
                className="ml-0.5 rounded-full p-0.5 hover:bg-info/15"
              >
                <IconX size={12} />
              </button>
            </Tag>
          </div>
        )}
      </div>

      {productsQuery.error && (
        <Alert tone="danger">{getErrorMessage(productsQuery.error, 'Không tải được danh sách sản phẩm.')}</Alert>
      )}

      {/* Table */}
      <div className="overflow-hidden rounded-card border border-line bg-surface">
        {productsQuery.isLoading ? (
          <div className="p-10 text-center text-body text-text-3">Đang tải danh sách sản phẩm...</div>
        ) : products.length === 0 ? (
          <EmptyState
            icon={<IconBox size={26} />}
            title="Không có sản phẩm nào"
            description="Thử thay đổi bộ lọc danh mục, trạng thái hoặc từ khóa tìm kiếm."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[840px] border-collapse text-left">
              <thead>
                <tr className="border-b border-line bg-soft/60 text-caption font-medium text-text-2">
                  <th className="px-5 py-3.5">Sản phẩm</th>
                  <th className="px-4 py-3.5">Người bán</th>
                  <th className="px-4 py-3.5">Danh mục</th>
                  <th className="px-4 py-3.5 text-right">Giá bán</th>
                  <th className="px-4 py-3.5">Trạng thái</th>
                  <th className="px-5 py-3.5 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line text-body">
                {products.map((product) => {
                  const st = PRODUCT_STATUS_META[product.status]
                  const coverUrl = product.coverImageUrl ? catalogApi.resolveMediaUrl(product.coverImageUrl) : ''
                  const canRestore = product.status === 'REMOVED' && (product.restoreDaysLeft ?? 0) > 0
                  return (
                    <tr key={product.productId} className="transition-colors hover:bg-soft/40">
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-3">
                          <div className="flex size-11 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-line bg-soft">
                            {coverUrl ? (
                              <img src={coverUrl} alt="" className="size-full object-cover" />
                            ) : (
                              <IconPhoto size={18} className="text-text-3" />
                            )}
                          </div>
                          <div className="min-w-0 max-w-[260px]">
                            <p className="truncate font-medium text-text" title={product.productName}>
                              {product.productName}
                            </p>
                            <p className="text-caption text-text-3">
                              {product.stockStatus === 'IN_STOCK' ? 'Còn hàng' : 'Hết hàng'}
                              {product.ratingCount > 0 && product.ratingAverage != null
                                ? ` · ${product.ratingAverage.toFixed(1)}★ (${product.ratingCount})`
                                : ''}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-small">
                        <Link
                          to={`/admin/users/sellers/${product.sellerId}`}
                          className="text-text-2 hover:text-accent hover:underline"
                        >
                          {product.sellerName}
                        </Link>
                      </td>
                      <td className="px-4 py-3.5 text-small text-text-2">{product.categoryName ?? '—'}</td>
                      <td className="px-4 py-3.5 text-right text-price text-text">{formatVnd(product.priceVnd)}</td>
                      <td className="px-4 py-3.5">
                        <div className="flex flex-col items-start gap-1">
                          <Tag tone={st.tone}>{st.label}</Tag>
                          {product.status === 'REMOVED' && (
                            <span className="text-caption text-text-3">
                              {(product.restoreDaysLeft ?? 0) > 0
                                ? `còn ${product.restoreDaysLeft} ngày để khôi phục`
                                : 'đã quá 30 ngày'}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="flex items-center justify-end gap-2">
                          {product.status === 'SELLING' ? (
                            <Link
                              to={`/products/${product.productId}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className={buttonClasses({ variant: 'secondary', size: 's' })}
                            >
                              <IconExternalLink size={14} />
                              Xem
                            </Link>
                          ) : (
                            <Button
                              variant="secondary"
                              size="s"
                              icon={<IconEye size={14} />}
                              onClick={() => setDetailProductId(product.productId)}
                            >
                              Xem
                            </Button>
                          )}

                          {product.status !== 'REMOVED' ? (
                            <Button
                              variant="danger"
                              size="s"
                              icon={<IconTrash size={14} />}
                              onClick={() => openRemoveModal(product)}
                            >
                              Gỡ
                            </Button>
                          ) : canRestore ? (
                            <Button
                              variant="primary"
                              size="s"
                              icon={<IconRotateClockwise size={14} />}
                              loading={restoringId === product.productId}
                              onClick={() => restoreMutation.mutate(product.productId)}
                            >
                              Khôi phục
                            </Button>
                          ) : null}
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

      {meta && meta.totalPages > 1 && (
        <Pagination
          page={meta.page}
          totalPages={meta.totalPages}
          onPageChange={(nextPage) => updateParams({ page: String(nextPage) })}
        />
      )}

      {/* Product Detail Modal (for HIDDEN / REMOVED products) */}
      <Modal
        open={Boolean(detailProductId)}
        onClose={() => setDetailProductId(null)}
        title="Chi tiết sản phẩm"
        maxWidth="max-w-[560px]"
      >
        {detailQuery.isLoading ? (
          <div className="py-8 text-center text-body text-text-3">Đang tải thông tin sản phẩm...</div>
        ) : detailQuery.error || !detailQuery.data ? (
          <div className="flex flex-col gap-4">
            <Alert tone="danger">{getErrorMessage(detailQuery.error, 'Không tải được chi tiết sản phẩm.')}</Alert>
            <div className="flex justify-end">
              <Button variant="secondary" onClick={() => setDetailProductId(null)}>
                Đóng
              </Button>
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-h2 text-text">{detailQuery.data.productName}</h2>
                <p className="mt-1 text-small text-text-2">
                  Người bán: {detailQuery.data.sellerName} · Danh mục: {detailQuery.data.categoryName ?? '—'}
                </p>
              </div>
              <Tag tone={PRODUCT_STATUS_META[detailQuery.data.status].tone}>
                {PRODUCT_STATUS_META[detailQuery.data.status].label}
              </Tag>
            </div>

            {detailQuery.data.media && detailQuery.data.media.length > 0 && (
              <div className="flex gap-2 overflow-x-auto pb-1">
                {detailQuery.data.media.map((m, idx) => (
                  <img
                    key={`${m.url}-${idx}`}
                    src={m.url}
                    alt=""
                    className="size-20 shrink-0 rounded-lg border border-line object-cover"
                  />
                ))}
              </div>
            )}

            <div className="grid grid-cols-2 gap-3 rounded-field border border-line bg-soft/40 p-3.5 text-small">
              <div>
                <p className="text-caption text-text-3">Giá bán</p>
                <p className="mt-0.5 text-price text-text">{formatVnd(detailQuery.data.priceVnd)}</p>
              </div>
              <div>
                <p className="text-caption text-text-3">Kho hàng</p>
                <p className="mt-0.5 font-medium text-text">
                  {detailQuery.data.stockStatus === 'IN_STOCK' ? 'Còn hàng' : 'Hết hàng'}
                </p>
              </div>
            </div>

            {detailQuery.data.description && (
              <div>
                <p className="text-caption font-medium text-text-3">Mô tả</p>
                <p className="mt-1 max-h-40 overflow-y-auto whitespace-pre-line text-small text-text-2">
                  {detailQuery.data.description}
                </p>
              </div>
            )}

            {detailQuery.data.status === 'REMOVED' && (
              <Alert tone="danger">
                <p className="font-medium">
                  Sản phẩm đã bị gỡ{detailQuery.data.removedAt ? ` lúc ${formatDateTime(detailQuery.data.removedAt)}` : ''}.
                </p>
                {detailQuery.data.removalReason && (
                  <p className="mt-1">Lý do: {detailQuery.data.removalReason}</p>
                )}
                <p className="mt-1 text-caption">
                  {(detailQuery.data.restoreDaysLeft ?? 0) > 0
                    ? `Còn ${detailQuery.data.restoreDaysLeft} ngày để khôi phục.`
                    : 'Đã quá thời hạn 30 ngày khôi phục.'}
                </p>
              </Alert>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <Button variant="secondary" onClick={() => setDetailProductId(null)}>
                Đóng
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* IV.P2 Remove Product Modal */}
      <Modal
        open={Boolean(removingProduct)}
        onClose={() => setRemovingProduct(null)}
        title="Gỡ sản phẩm"
        maxWidth="max-w-[480px]"
      >
        <form onSubmit={handleConfirmRemove} className="flex flex-col gap-5">
          <div>
            <h2 className="text-h2 text-text">Gỡ sản phẩm</h2>
            {removingProduct && (
              <p className="mt-1 text-small text-text-2">
                Sản phẩm: <strong className="text-text">{removingProduct.productName}</strong> ({removingProduct.sellerName})
              </p>
            )}
          </div>

          <Alert tone="danger">
            Sản phẩm bị gỡ sẽ biến mất ngay khỏi trang mua sắm và không thể mua mới. Quản trị viên có thể khôi phục
            trong vòng 30 ngày nếu cần.
          </Alert>

          <TextareaField
            label="Lý do gỡ sản phẩm"
            placeholder="Ví dụ: Sản phẩm vi phạm chính sách hàng cấm, thông tin sai lệch..."
            value={removeReason}
            onChange={(e) => setRemoveReason(e.target.value)}
            required
          />

          {removeError && <Alert tone="danger">{removeError}</Alert>}

          <div className="flex items-center justify-end gap-2.5 pt-1">
            <Button variant="secondary" onClick={() => setRemovingProduct(null)} disabled={removeMutation.isPending}>
              Hủy
            </Button>
            <Button type="submit" variant="danger" loading={removeMutation.isPending}>
              Xác nhận gỡ
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}

export default AdminProductsPage
