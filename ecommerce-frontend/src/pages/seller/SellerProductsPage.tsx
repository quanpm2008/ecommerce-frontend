import {
  IconBox,
  IconInfoCircle,
  IconPlayerPlay,
  IconPlus,
  IconSearch,
  IconUpload,
  IconX,
} from '@tabler/icons-react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useRef, useState } from 'react'
import { useSearchParams } from 'react-router'
import Alert from '../../components/ui/Alert'
import Button from '../../components/ui/Button'
import EmptyState from '../../components/ui/EmptyState'
import Modal from '../../components/ui/Modal'
import Pagination from '../../components/ui/Pagination'
import Radio from '../../components/ui/Radio'
import SelectField from '../../components/ui/SelectField'
import Tag from '../../components/ui/Tag'
import TextareaField from '../../components/ui/TextareaField'
import TextField from '../../components/ui/TextField'
import Toggle from '../../components/ui/Toggle'
import { ListError } from '../../features/catalog/components/ProductGrid'
import ProductImage from '../../features/catalog/components/ProductImage'
import * as catalogApi from '../../services/api/catalog'
import { ApiError } from '../../services/api/client'
import * as ordersApi from '../../services/api/orders'
import type { Category, MediaItemInput, ProductStatus, SellerProduct, StockStatus } from '../../types'
import { cn } from '../../utils/cn'
import { formatDate, formatDateTime, formatVnd } from '../../utils/format'

type ProductTabKey = 'all' | 'selling' | 'hidden' | 'out-of-stock' | 'removed'

const PRODUCT_TABS: ReadonlyArray<{
  key: ProductTabKey
  label: string
  status?: ProductStatus
  stock?: StockStatus
}> = [
  { key: 'all', label: 'Tất cả' },
  { key: 'selling', label: 'Đang bán', status: 'SELLING' },
  { key: 'hidden', label: 'Tạm ẩn', status: 'HIDDEN' },
  { key: 'out-of-stock', label: 'Hết hàng', stock: 'OUT_OF_STOCK' },
  { key: 'removed', label: 'Đã gỡ', status: 'REMOVED' },
]

type DraftMedia = {
  objectKey: string
  previewUrl: string
  mediaType: 'IMAGE' | 'VIDEO'
}

/**
 * III.4 Quản lý sản phẩm (gộp D01 + D03) + III.4a + III.4b + III.4c (Figma 10:610).
 */
export function SellerProductsPage() {
  const queryClient = useQueryClient()
  const [params, setParams] = useSearchParams()
  const tabRaw = (params.get('tab') ?? 'all') as ProductTabKey
  const activeTab: ProductTabKey = PRODUCT_TABS.some((t) => t.key === tabRaw) ? tabRaw : 'all'
  const page = Math.max(1, Number(params.get('page') ?? '1') || 1)
  const qParam = params.get('q') ?? ''
  const categoryId = params.get('categoryId') ?? ''

  const [searchInput, setSearchInput] = useState(qParam)
  const [createOpen, setCreateOpen] = useState(false)
  const [editTarget, setEditTarget] = useState<SellerProduct | null>(null)
  const [removedTarget, setRemovedTarget] = useState<SellerProduct | null>(null)
  const [togglingId, setTogglingId] = useState<string | null>(null)
  const [bannerError, setBannerError] = useState<string>()

  const tabCfg = PRODUCT_TABS.find((t) => t.key === activeTab)!

  const categories = useQuery({
    queryKey: ['catalog', 'categories'],
    queryFn: catalogApi.listCategories,
    staleTime: 5 * 60_000,
  })

  const products = useQuery({
    queryKey: ['seller', 'products', { activeTab, q: qParam, categoryId, page }],
    queryFn: () =>
      catalogApi.listSellerProducts({
        status: tabCfg.status,
        stock: tabCfg.stock,
        q: qParam.trim() || undefined,
        categoryId: categoryId || undefined,
        page,
        size: 10,
      }),
  })

  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: ['seller', 'products'] })
    void queryClient.invalidateQueries({ queryKey: ['seller', 'kpi'] })
  }

  const handleToggleVisibility = async (product: SellerProduct, checked: boolean) => {
    setBannerError(undefined)
    setTogglingId(product.productId)
    try {
      await catalogApi.updateSellerProductStatus(product.productId, checked ? 'SELLING' : 'HIDDEN')
      refresh()
    } catch (error) {
      setBannerError(error instanceof ApiError ? error.message : 'Không đổi được trạng thái hiển thị.')
    } finally {
      setTogglingId(null)
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-h1 text-text">Sản phẩm của tôi</h1>
        <Button icon={<IconPlus size={18} />} onClick={() => setCreateOpen(true)}>
          Thêm sản phẩm mới
        </Button>
      </div>

      <div className="flex items-center gap-6 overflow-x-auto border-b border-line" role="tablist">
        {PRODUCT_TABS.map((tab) => {
          const active = tab.key === activeTab
          return (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => {
                const next = new URLSearchParams()
                if (tab.key !== 'all') next.set('tab', tab.key)
                if (qParam) next.set('q', qParam)
                if (categoryId) next.set('categoryId', categoryId)
                setParams(next)
              }}
              className={cn(
                'shrink-0 border-b-2 pb-3 text-body transition-colors',
                active ? 'border-text font-medium text-text' : 'border-transparent text-text-2 hover:text-text',
              )}
            >
              {tab.label}
            </button>
          )
        })}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <form
          onSubmit={(e) => {
            e.preventDefault()
            const next = new URLSearchParams(params)
            if (searchInput.trim()) next.set('q', searchInput.trim())
            else next.delete('q')
            next.delete('page')
            setParams(next)
          }}
          className="relative min-w-[240px] flex-1 sm:max-w-sm"
        >
          <IconSearch size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-text-3" />
          <input
            type="search"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Tìm theo tên sản phẩm..."
            className="h-11 w-full rounded-field border border-line-strong bg-surface pl-9 pr-3.5 text-body text-text placeholder:text-placeholder focus:border-accent focus:outline-none"
          />
        </form>

        <select
          aria-label="Lọc theo danh mục"
          value={categoryId}
          onChange={(e) => {
            const next = new URLSearchParams(params)
            if (e.target.value) next.set('categoryId', e.target.value)
            else next.delete('categoryId')
            next.delete('page')
            setParams(next)
          }}
          className="h-11 rounded-field border border-line-strong bg-surface px-3.5 text-body text-text focus:border-accent focus:outline-none"
        >
          <option value="">Danh mục: Tất cả</option>
          {(categories.data ?? []).map((cat) => (
            <option key={cat.categoryId} value={cat.categoryId}>
              {cat.categoryName}
            </option>
          ))}
        </select>
      </div>

      {bannerError && <Alert>{bannerError}</Alert>}

      {products.isError ? (
        <ListError message="Không tải được danh sách sản phẩm." onRetry={() => void products.refetch()} />
      ) : products.isPending ? (
        <div className="h-64 animate-pulse rounded-card bg-soft" aria-busy />
      ) : (products.data?.data.length ?? 0) === 0 ? (
        <div className="rounded-card border border-line bg-surface">
          <EmptyState
            icon={<IconBox size={26} />}
            title="Chưa có sản phẩm nào"
            description="Hãy thêm sản phẩm đầu tiên để bắt đầu bán hàng trên sàn."
            action={
              <Button icon={<IconPlus size={18} />} onClick={() => setCreateOpen(true)}>
                Thêm sản phẩm mới
              </Button>
            }
          />
        </div>
      ) : (
        <>
          <div className="overflow-x-auto rounded-card border border-line bg-surface">
            <table className="w-full min-w-[780px] text-left">
              <thead>
                <tr className="border-b border-line bg-soft text-caption font-medium text-text-2">
                  <th className="px-5 py-3">Sản phẩm</th>
                  <th className="px-4 py-3">Danh mục</th>
                  <th className="px-4 py-3">Giá</th>
                  <th className="px-4 py-3">Tồn / Giữ / Khả dụng</th>
                  <th className="px-4 py-3">Trạng thái</th>
                  <th className="px-4 py-3">Hiển thị</th>
                  <th className="px-5 py-3 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {products.data!.data.map((p) => {
                  const isRemoved = p.status === 'REMOVED'
                  const isOos = p.status === 'SELLING' && p.availableQuantity <= 0
                  const statusTag = isRemoved
                    ? { label: 'Đã gỡ', tone: 'danger' as const }
                    : isOos
                      ? { label: 'Hết hàng', tone: 'neutral' as const }
                      : p.status === 'SELLING'
                        ? { label: 'Đang bán', tone: 'green' as const }
                        : { label: 'Tạm ẩn', tone: 'neutral' as const }

                  return (
                    <tr key={p.productId} className="hover:bg-soft/60">
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-3">
                          <ProductImage src={p.coverImageUrl} className="size-11 shrink-0 rounded-[10px]" iconSize={18} />
                          <span className="max-w-[220px] truncate text-body font-medium text-text">{p.productName}</span>
                        </div>
                      </td>
                      <td className="px-4 py-4 text-small text-text-2">{p.category.categoryName}</td>
                      <td className="px-4 py-4 text-price text-text">{formatVnd(p.priceVnd)}</td>
                      <td className="px-4 py-4 text-body tabular-nums">
                        <span className="text-text">{p.onHandQuantity}</span>
                        <span className="text-text-3"> / </span>
                        <span className={p.reservedQuantity > 0 ? 'font-medium text-warn' : 'text-text-2'}>
                          {p.reservedQuantity}
                        </span>
                        <span className="text-text-3"> / </span>
                        <span className={p.availableQuantity <= 0 ? 'font-medium text-danger' : 'font-medium text-text'}>
                          {p.availableQuantity}
                        </span>
                      </td>
                      <td className="px-4 py-4">
                        <Tag tone={statusTag.tone}>{statusTag.label}</Tag>
                      </td>
                      <td className="px-4 py-4">
                        {isRemoved ? (
                          <span className="text-text-3">—</span>
                        ) : (
                          <Toggle
                            checked={p.status === 'SELLING'}
                            disabled={togglingId === p.productId}
                            onChange={(checked) => void handleToggleVisibility(p, checked)}
                          />
                        )}
                      </td>
                      <td className="px-5 py-4 text-right">
                        {isRemoved ? (
                          <button
                            type="button"
                            onClick={() => setRemovedTarget(p)}
                            className="text-small font-medium text-text hover:text-accent"
                          >
                            Xem lý do
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setEditTarget(p)}
                            className="text-small font-medium text-text hover:text-accent"
                          >
                            Điều chỉnh
                          </button>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>

          <p className="flex items-center gap-2 text-caption text-text-3">
            <IconInfoCircle size={15} className="shrink-0" />
            Tồn = tổng trong kho · Giữ = đang giữ cho đơn chờ thanh toán · Khả dụng = có thể bán
          </p>

          {products.data?.meta && products.data.meta.totalPages > 1 && (
            <Pagination
              page={page}
              totalPages={products.data.meta.totalPages}
              onPageChange={(nextPage) => {
                const next = new URLSearchParams(params)
                if (nextPage <= 1) next.delete('page')
                else next.set('page', String(nextPage))
                setParams(next)
              }}
            />
          )}
        </>
      )}

      {/* III.4a Create Product Modal */}
      <ProductCreateModal
        open={createOpen}
        categories={categories.data ?? []}
        onClose={() => setCreateOpen(false)}
        onCreated={() => {
          setCreateOpen(false)
          refresh()
        }}
      />

      {/* III.4b Edit Product + Inventory Modal */}
      {editTarget && (
        <ProductEditModal
          key={editTarget.productId}
          product={editTarget}
          categories={categories.data ?? []}
          onClose={() => setEditTarget(null)}
          onSaved={refresh}
        />
      )}

      {/* III.4c Removed Reason Modal */}
      <RemovedReasonModal product={removedTarget} onClose={() => setRemovedTarget(null)} />
    </div>
  )
}

/* ---------- III.4a Form thêm sản phẩm ---------- */

function ProductCreateModal({
  open,
  categories,
  onClose,
  onCreated,
}: {
  open: boolean
  categories: Category[]
  onClose: () => void
  onCreated: () => void
}) {
  const [name, setName] = useState('')
  const [categoryId, setCategoryId] = useState('')
  const [price, setPrice] = useState('')
  const [initialStock, setInitialStock] = useState('0')
  const [description, setDescription] = useState('')
  const [status, setStatus] = useState<'SELLING' | 'HIDDEN'>('SELLING')
  const [media, setMedia] = useState<DraftMedia[]>([])
  const [uploading, setUploading] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string>()
  const fileRef = useRef<HTMLInputElement>(null)

  const handleUpload = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return
    const files = Array.from(fileList)
    if (media.length + files.length > 9) {
      setError('Tối đa 9 ảnh/video cho mỗi sản phẩm.')
      return
    }
    setError(undefined)
    setUploading(true)
    try {
      const uploaded = await catalogApi.uploadProductServiceMedia(
        files.map((file) => ({ file, durationSec: file.type.startsWith('video/') ? 15 : undefined })),
        'PRODUCT_MEDIA',
      )
      setMedia((prev) => [...prev, ...uploaded])
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Không tải được ảnh/video lên.')
    } finally {
      setUploading(false)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(undefined)
    const priceNum = Number(price.replace(/\D/g, ''))
    const stockNum = Number(initialStock)
    if (!name.trim()) return setError('Vui lòng nhập tên sản phẩm.')
    if (!categoryId) return setError('Vui lòng chọn danh mục.')
    if (!Number.isFinite(priceNum) || priceNum < 1) return setError('Giá phải lớn hơn 0đ.')
    if (!Number.isFinite(stockNum) || stockNum < 0) return setError('Tồn kho ban đầu phải ≥ 0.')
    if (media.length === 0) return setError('Vui lòng tải lên ít nhất 1 ảnh sản phẩm.')

    const mediaPayload: MediaItemInput[] = media.map((m, idx) => ({
      objectKey: m.objectKey,
      mediaType: m.mediaType,
      sortOrder: idx + 1,
      isCover: idx === 0,
    }))

    setSubmitting(true)
    try {
      await catalogApi.createSellerProduct({
        productName: name.trim(),
        categoryId,
        priceVnd: priceNum,
        initialStock: Math.floor(stockNum),
        description: description.trim() || undefined,
        media: mediaPayload,
        status,
      })
      setName('')
      setCategoryId('')
      setPrice('')
      setInitialStock('0')
      setDescription('')
      setStatus('SELLING')
      setMedia([])
      onCreated()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Không thể tạo sản phẩm.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Modal open={open} onClose={onClose} title="Thêm sản phẩm mới" maxWidth="max-w-[640px]">
      <form onSubmit={(e) => void handleSubmit(e)} className="flex flex-col gap-4">
        <h2 className="pr-8 text-h2 text-text">Thêm sản phẩm mới</h2>
        {error && <Alert>{error}</Alert>}

        <TextField
          label="Tên sản phẩm *"
          placeholder="Nhập tên sản phẩm"
          maxLength={255}
          value={name}
          onChange={(e) => setName(e.target.value)}
        />

        <SelectField
          label="Danh mục *"
          placeholder="Chọn danh mục (chỉ danh mục đang hiển thị)"
          value={categoryId}
          onChange={(e) => setCategoryId(e.target.value)}
          options={categories.map((c) => ({ value: c.categoryId, label: c.categoryName }))}
        />

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <TextField
            label="Giá (VND) *"
            inputMode="numeric"
            placeholder="199000"
            value={price}
            onChange={(e) => setPrice(e.target.value)}
          />
          <TextField
            label="Tồn kho ban đầu *"
            type="number"
            min={0}
            value={initialStock}
            onChange={(e) => setInitialStock(e.target.value)}
          />
        </div>

        <TextareaField
          label="Mô tả"
          placeholder="Mô tả sản phẩm..."
          maxLength={5000}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
        />

        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between text-small">
            <span className="font-medium text-text-2">Ảnh / video *</span>
            <span className="text-caption text-text-3">Ít nhất 1, tối đa 9 tệp (ảnh ≤ 5MB, video ≤ 50MB)</span>
          </div>
          <MediaPickerGrid
            media={media}
            uploading={uploading}
            fileRef={fileRef}
            onUpload={handleUpload}
            onRemove={(idx) => setMedia((prev) => prev.filter((_, i) => i !== idx))}
          />
          <p className="text-caption text-text-3">Ảnh đầu tiên là ảnh bìa.</p>
        </div>

        <div className="flex flex-col gap-2">
          <span className="text-small font-medium text-text-2">Trạng thái khi lưu</span>
          <div className="flex items-center gap-6">
            <Radio
              name="create-status"
              label="Đang bán"
              checked={status === 'SELLING'}
              onChange={() => setStatus('SELLING')}
            />
            <Radio
              name="create-status"
              label="Tạm ẩn"
              checked={status === 'HIDDEN'}
              onChange={() => setStatus('HIDDEN')}
            />
          </div>
        </div>

        <div className="flex justify-end gap-2.5 pt-2">
          <Button type="button" variant="secondary" onClick={onClose} disabled={submitting}>
            Hủy
          </Button>
          <Button type="submit" loading={submitting} disabled={uploading}>
            Lưu sản phẩm
          </Button>
        </div>
      </form>
    </Modal>
  )
}

/* ---------- III.4b Form điều chỉnh sản phẩm & tồn kho ---------- */

function ProductEditModal({
  product,
  categories,
  onClose,
  onSaved,
}: {
  product: SellerProduct
  categories: Category[]
  onClose: () => void
  onSaved: () => void
}) {
  const [name, setName] = useState(product.productName)
  const [categoryId, setCategoryId] = useState(product.category.categoryId)
  const [price, setPrice] = useState(String(product.priceVnd))
  const [description, setDescription] = useState(product.description ?? '')
  const [media, setMedia] = useState<DraftMedia[]>(() =>
    product.media.map((m) => ({
      objectKey: m.objectKey ?? m.url,
      previewUrl: m.url,
      mediaType: m.mediaType,
    })),
  )
  const [uploading, setUploading] = useState(false)
  const [savingInfo, setSavingInfo] = useState(false)
  const [infoMsg, setInfoMsg] = useState<{ tone: 'danger' | 'success'; text: string }>()

  // Inventory section (optimistic lock)
  const [onHand, setOnHand] = useState(String(product.onHandQuantity))
  const [reserved, setReserved] = useState(product.reservedQuantity)
  const [currentOnHand, setCurrentOnHand] = useState(product.onHandQuantity)
  const [version, setVersion] = useState(product.inventoryVersion)
  const [stockNote, setStockNote] = useState('')
  const [savingStock, setSavingStock] = useState(false)
  const [stockMsg, setStockMsg] = useState<{ tone: 'danger' | 'success'; text: string }>()
  const [showMovements, setShowMovements] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)

  const movements = useQuery({
    queryKey: ['seller', 'inventory', 'movements', product.productId],
    queryFn: () => ordersApi.listSellerStockMovements(product.productId, { page: 1, size: 20 }),
    enabled: showMovements,
  })

  const handleUpload = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return
    const files = Array.from(fileList)
    if (media.length + files.length > 9) {
      setInfoMsg({ tone: 'danger', text: 'Tối đa 9 ảnh/video cho mỗi sản phẩm.' })
      return
    }
    setInfoMsg(undefined)
    setUploading(true)
    try {
      const uploaded = await catalogApi.uploadProductServiceMedia(
        files.map((file) => ({ file, durationSec: file.type.startsWith('video/') ? 15 : undefined })),
        'PRODUCT_MEDIA',
      )
      setMedia((prev) => [...prev, ...uploaded])
    } catch (err) {
      setInfoMsg({ tone: 'danger', text: err instanceof ApiError ? err.message : 'Tải ảnh lên thất bại.' })
    } finally {
      setUploading(false)
    }
  }

  const saveInfo = async () => {
    setInfoMsg(undefined)
    const priceNum = Number(price.replace(/\D/g, ''))
    if (!name.trim()) return setInfoMsg({ tone: 'danger', text: 'Vui lòng nhập tên sản phẩm.' })
    if (!categoryId) return setInfoMsg({ tone: 'danger', text: 'Vui lòng chọn danh mục.' })
    if (!Number.isFinite(priceNum) || priceNum < 1) return setInfoMsg({ tone: 'danger', text: 'Giá phải > 0đ.' })
    if (media.length === 0) return setInfoMsg({ tone: 'danger', text: 'Cần ít nhất 1 ảnh sản phẩm.' })

    setSavingInfo(true)
    try {
      await catalogApi.updateSellerProduct(product.productId, {
        productName: name.trim(),
        categoryId,
        priceVnd: priceNum,
        description: description.trim() || undefined,
        media: media.map((m, idx) => ({
          objectKey: m.objectKey,
          mediaType: m.mediaType,
          sortOrder: idx + 1,
          isCover: idx === 0,
        })),
      })
      setInfoMsg({ tone: 'success', text: 'Đã lưu thông tin sản phẩm.' })
      onSaved()
    } catch (err) {
      setInfoMsg({ tone: 'danger', text: err instanceof ApiError ? err.message : 'Không lưu được thông tin.' })
    } finally {
      setSavingInfo(false)
    }
  }

  const saveInventory = async () => {
    setStockMsg(undefined)
    const nextQty = Number(onHand)
    if (!Number.isFinite(nextQty) || nextQty < reserved) {
      setStockMsg({ tone: 'danger', text: `Tồn kho mới không được nhỏ hơn ${reserved} (số đang giữ).` })
      return
    }
    setSavingStock(true)
    try {
      const updated = await ordersApi.updateSellerInventory(product.productId, {
        onHandQuantity: Math.floor(nextQty),
        version,
        note: stockNote.trim() || undefined,
      })
      setCurrentOnHand(updated.onHandQuantity)
      setReserved(updated.reservedQuantity)
      setVersion(updated.version)
      setOnHand(String(updated.onHandQuantity))
      setStockNote('')
      setStockMsg({ tone: 'success', text: 'Đã cập nhật tồn kho.' })
      onSaved()
      if (showMovements) void movements.refetch()
    } catch (err) {
      if (err instanceof ApiError && err.code === 'VERSION_CONFLICT') {
        const cur = err.details[0]?.current as { onHandQuantity?: number; reservedQuantity?: number; version?: number } | undefined
        if (cur?.version !== undefined) {
          setVersion(cur.version)
          if (cur.onHandQuantity !== undefined) {
            setCurrentOnHand(cur.onHandQuantity)
            setOnHand(String(cur.onHandQuantity))
          }
          if (cur.reservedQuantity !== undefined) setReserved(cur.reservedQuantity)
        }
        setStockMsg({ tone: 'danger', text: 'Tồn kho vừa thay đổi từ đơn hàng khác. Đã đồng bộ số mới, vui lòng lưu lại.' })
      } else {
        setStockMsg({ tone: 'danger', text: err instanceof ApiError ? err.message : 'Không cập nhật được tồn kho.' })
      }
    } finally {
      setSavingStock(false)
    }
  }

  const available = Math.max(0, currentOnHand - reserved)

  return (
    <Modal open onClose={onClose} title="Điều chỉnh sản phẩm" maxWidth="max-w-[640px]">
      <div className="flex flex-col gap-5">
        <div className="pr-8">
          <h2 className="text-h2 text-text">Điều chỉnh sản phẩm</h2>
          <p className="text-small text-text-2">{product.productName}</p>
        </div>

        {/* Section 1: Thông tin sản phẩm */}
        <section className="flex flex-col gap-3.5">
          <h3 className="text-h3 text-text">Thông tin sản phẩm</h3>
          {infoMsg && <Alert tone={infoMsg.tone}>{infoMsg.text}</Alert>}
          <TextField label="Tên sản phẩm *" maxLength={255} value={name} onChange={(e) => setName(e.target.value)} />
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <SelectField
              label="Danh mục *"
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              options={categories.map((c) => ({ value: c.categoryId, label: c.categoryName }))}
            />
            <TextField label="Giá (VND) *" inputMode="numeric" value={price} onChange={(e) => setPrice(e.target.value)} />
          </div>
          <p className="flex items-center gap-2 rounded-xl bg-soft px-3.5 py-2.5 text-caption text-text-2">
            <IconInfoCircle size={16} className="shrink-0 text-text-3" />
            Giá mới chỉ áp dụng cho lượt mua mới, không đổi đơn đã đặt.
          </p>
          <TextareaField
            label="Mô tả"
            maxLength={5000}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
          <MediaPickerGrid
            media={media}
            uploading={uploading}
            fileRef={fileRef}
            onUpload={handleUpload}
            onRemove={(idx) => setMedia((prev) => prev.filter((_, i) => i !== idx))}
          />
          <div className="flex justify-end">
            <Button size="s" loading={savingInfo} disabled={uploading} onClick={() => void saveInfo()}>
              Lưu thông tin
            </Button>
          </div>
        </section>

        <hr className="border-line" />

        {/* Section 2: Tồn kho */}
        <section className="flex flex-col gap-3.5">
          <h3 className="text-h3 text-text">Tồn kho</h3>
          {stockMsg && <Alert tone={stockMsg.tone}>{stockMsg.text}</Alert>}
          <div className="grid grid-cols-3 gap-3">
            <div className="rounded-xl border border-line p-3.5">
              <p className="text-h2 text-text">{currentOnHand}</p>
              <p className="text-caption text-text-2">Tồn kho</p>
            </div>
            <div className="rounded-xl bg-warn-soft p-3.5">
              <p className="text-h2 text-warn">{reserved}</p>
              <p className="text-caption text-warn">Đang giữ cho đơn chờ thanh toán</p>
            </div>
            <div className="rounded-xl bg-accent-soft p-3.5">
              <p className="text-h2 text-accent">{available}</p>
              <p className="text-caption text-accent-dark">Khả dụng</p>
            </div>
          </div>

          <div className="flex flex-wrap items-end gap-3">
            <div className="min-w-[160px] flex-1">
              <TextField
                label="Tồn kho mới"
                type="number"
                min={reserved}
                value={onHand}
                onChange={(e) => setOnHand(e.target.value)}
              />
            </div>
            <div className="min-w-[180px] flex-1">
              <TextField
                label="Ghi chú (tùy chọn)"
                placeholder="VD: Nhập thêm hàng"
                value={stockNote}
                onChange={(e) => setStockNote(e.target.value)}
              />
            </div>
            <Button loading={savingStock} onClick={() => void saveInventory()}>
              Lưu tồn kho
            </Button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-caption text-text-3">
            <span>Không được nhỏ hơn {reserved} (số đang giữ).</span>
            <button
              type="button"
              onClick={() => setShowMovements((v) => !v)}
              className="font-medium text-accent hover:text-accent-dark"
            >
              {showMovements ? 'Ẩn lịch sử điều chỉnh' : 'Xem lịch sử điều chỉnh'}
            </button>
          </div>

          {showMovements && (
            <div className="max-h-48 overflow-y-auto rounded-xl border border-line">
              {movements.isPending ? (
                <p className="p-3 text-caption text-text-3">Đang tải lịch sử...</p>
              ) : (movements.data?.data.length ?? 0) === 0 ? (
                <p className="p-3 text-caption text-text-3">Chưa có biến động tồn kho nào.</p>
              ) : (
                <table className="w-full text-left text-caption">
                  <thead className="bg-soft text-text-2">
                    <tr>
                      <th className="px-3 py-2">Thời điểm</th>
                      <th className="px-3 py-2">Loại</th>
                      <th className="px-3 py-2">Thay đổi</th>
                      <th className="px-3 py-2">Ghi chú</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {movements.data!.data.map((m) => (
                      <tr key={m.movementId}>
                        <td className="px-3 py-2 text-text-3">{formatDateTime(m.createdAt)}</td>
                        <td className="px-3 py-2 text-text">{m.movementType}</td>
                        <td className={cn('px-3 py-2 font-medium', m.quantityDelta >= 0 ? 'text-accent' : 'text-danger')}>
                          {m.quantityDelta > 0 ? `+${m.quantityDelta}` : m.quantityDelta}
                        </td>
                        <td className="px-3 py-2 text-text-2">{m.note ?? '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          )}
        </section>

        <div className="flex justify-end pt-1">
          <Button variant="secondary" onClick={onClose}>
            Đóng
          </Button>
        </div>
      </div>
    </Modal>
  )
}

/* ---------- III.4c Xem lý do gỡ sản phẩm ---------- */

function RemovedReasonModal({ product, onClose }: { product: SellerProduct | null; onClose: () => void }) {
  const restoreDeadline = product?.removedAt
    ? new Date(new Date(product.removedAt).getTime() + 30 * 86_400_000).toISOString()
    : null

  return (
    <Modal open={product !== null} onClose={onClose} title="Lý do gỡ sản phẩm" maxWidth="max-w-[600px]">
      {product && (
        <div className="flex flex-col gap-5">
          <div className="pr-8">
            <h2 className="text-h2 text-text">Lý do gỡ: {product.productName}</h2>
            <p className="text-small text-text-2">
              {product.removedAt ? `Gỡ lúc ${formatDateTime(product.removedAt)} bởi Quản trị viên` : 'Đã bị Quản trị viên gỡ'}
              {restoreDeadline ? ` · Hạn khôi phục: ${formatDate(restoreDeadline)}` : ''}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <Tag tone="danger">Đã gỡ</Tag>
            <Tag tone="neutral">Không hiển thị với khách</Tag>
          </div>

          <div className="rounded-xl bg-danger-soft p-4 text-small text-danger">
            <p className="font-medium">Lý do gỡ</p>
            <p className="mt-1">{product.removalReason || 'Vi phạm chính sách nội dung của sàn.'}</p>
          </div>

          <div className="flex flex-col gap-2">
            <h3 className="text-h3 text-text">Thông tin sản phẩm (chỉ xem)</h3>
            <dl className="grid grid-cols-[140px_1fr] gap-y-2 text-small">
              <dt className="text-text-3">Tên sản phẩm</dt>
              <dd className="text-text">{product.productName}</dd>
              <dt className="text-text-3">Danh mục</dt>
              <dd className="text-text">{product.category.categoryName}</dd>
              <dt className="text-text-3">Giá</dt>
              <dd className="text-price text-text">{formatVnd(product.priceVnd)}</dd>
              <dt className="text-text-3">Tồn / Giữ / Khả dụng</dt>
              <dd className="text-text">
                {product.onHandQuantity} / {product.reservedQuantity} / {product.availableQuantity}
              </dd>
            </dl>
          </div>

          <div className="flex items-start gap-2.5 rounded-xl bg-soft p-3.5 text-caption text-text-2">
            <IconInfoCircle size={16} className="mt-0.5 shrink-0 text-text-3" />
            <span>
              Sản phẩm bị quản trị viên gỡ nên không sửa được và không bật bán lại được. Chỉ quản trị viên khôi phục
              được trong 30 ngày; khi đó sản phẩm về &ldquo;Tạm ẩn&rdquo; để bạn tự bật bán lại.
            </span>
          </div>

          <div className="flex justify-end">
            <Button variant="secondary" onClick={onClose}>
              Đóng
            </Button>
          </div>
        </div>
      )}
    </Modal>
  )
}

function MediaPickerGrid({
  media,
  uploading,
  fileRef,
  onUpload,
  onRemove,
}: {
  media: DraftMedia[]
  uploading: boolean
  fileRef: React.RefObject<HTMLInputElement | null>
  onUpload: (files: FileList | null) => Promise<void>
  onRemove: (idx: number) => void
}) {
  return (
    <div className="flex flex-wrap items-center gap-3">
      {media.map((item, idx) => (
        <div key={`${item.objectKey}-${idx}`} className="relative size-20 overflow-hidden rounded-xl bg-soft ring-1 ring-line">
          {item.mediaType === 'IMAGE' ? (
            <img src={item.previewUrl} alt="" className="size-full object-cover" />
          ) : (
            <div className="flex size-full items-center justify-center text-text-2">
              <IconPlayerPlay size={22} />
            </div>
          )}
          {idx === 0 && (
            <span className="absolute left-1.5 top-1.5 rounded-full bg-[#18181b]/85 px-2 py-0.5 text-[10px] font-medium text-white">
              Ảnh bìa
            </span>
          )}
          <button
            type="button"
            aria-label="Xóa tệp"
            onClick={() => onRemove(idx)}
            className="absolute right-1 top-1 flex size-5 items-center justify-center rounded-full bg-[#18181b]/85 text-white"
          >
            <IconX size={12} />
          </button>
        </div>
      ))}
      {media.length < 9 && (
        <>
          <input
            ref={fileRef}
            type="file"
            multiple
            accept="image/jpeg,image/png,image/webp,video/mp4"
            className="hidden"
            onChange={(e) => {
              void onUpload(e.target.files)
              e.target.value = ''
            }}
          />
          <button
            type="button"
            disabled={uploading}
            onClick={() => fileRef.current?.click()}
            className="flex size-20 flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-line-strong text-caption text-text-3 transition-colors hover:border-text hover:text-text disabled:opacity-50"
          >
            <IconUpload size={18} />
            <span>{uploading ? '...' : 'Thêm'}</span>
          </button>
        </>
      )}
    </div>
  )
}
