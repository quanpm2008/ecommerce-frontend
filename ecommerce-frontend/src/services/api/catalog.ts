import type {
  AdminProduct,
  Category,
  CategoryAdmin,
  CategoryStatus,
  CreateReviewRequest,
  CreateSellerProductRequest,
  MediaItem,
  PageMeta,
  ProductCard,
  ProductDetail,
  ProductQuery,
  ProductStatus,
  Review,
  ReviewSummary,
  SellerProduct,
  StockStatus,
  UpdateSellerProductRequest,
  UploadUrlItem,
} from '../../types'
import { MEDIA_PUBLIC_BASE_URL } from '../runtimeConfig'
import { apiRequest, apiRequestFull, apiRequestWithMeta, buildQuery, newIdempotencyKey, uploadToPresignedUrl } from './client'

/**
 * Product (Catalog) Service via gateway (/api/v1/categories, /products, /seller/products, /admin/*, /media/upload-urls).
 * Gateway strips `/api/v1` before forwarding to product-service.
 */

const S3_PUBLIC_BASE = MEDIA_PUBLIC_BASE_URL

type RawMediaItem = {
  objectKey?: string
  url?: string
  mediaType: 'IMAGE' | 'VIDEO'
  sortOrder?: number
  isCover?: boolean
}

export function resolveMediaUrl(keyOrUrl?: string | null): string {
  if (!keyOrUrl) return ''
  if (/^https?:\/\//i.test(keyOrUrl) || keyOrUrl.startsWith('/') || keyOrUrl.startsWith('data:')) {
    return keyOrUrl
  }
  return `${S3_PUBLIC_BASE}/${keyOrUrl.replace(/^\/+/, '')}`
}

function normalizeMedia(items: RawMediaItem[] | undefined, coverImageUrl?: string | null): MediaItem[] {
  if (!items || items.length === 0) return []
  return items.map((item, idx) => {
    const url =
      item.url ||
      (item.isCover && coverImageUrl ? coverImageUrl : resolveMediaUrl(item.objectKey)) ||
      coverImageUrl ||
      ''
    return {
      mediaType: item.mediaType ?? 'IMAGE',
      url,
      objectKey: item.objectKey,
      sortOrder: item.sortOrder ?? idx + 1,
      isCover: Boolean(item.isCover),
    }
  })
}

/* ---------- Public Storefront (II.1 – II.5) ---------- */

export function listCategories() {
  return apiRequest<Category[]>('/v1/categories', { auth: false })
}

export function listProducts(query: ProductQuery = {}, options?: { signal?: AbortSignal }) {
  return apiRequestWithMeta<ProductCard[], PageMeta>(
    `/v1/products${buildQuery({
      q: query.q,
      categoryId: query.categoryId,
      sellerId: query.sellerId,
      minPriceVnd: query.minPriceVnd,
      maxPriceVnd: query.maxPriceVnd,
      minSoldCount: query.minSoldCount,
      minRating: query.minRating,
      sort: query.sort,
      page: query.page ?? 1,
      size: query.size ?? 20,
    })}`,
    { auth: false, signal: options?.signal },
  )
}

export type ProductSearchSuggestions = {
  items: ProductCard[]
  total: number
}

export async function searchProductSuggestions(
  q: string,
  signal?: AbortSignal,
): Promise<ProductSearchSuggestions> {
  const res = await listProducts({ q, page: 1, size: 6 }, { signal })
  return {
    items: res.data ?? [],
    total: res.meta?.totalItems ?? (res.data?.length ?? 0),
  }
}

export async function getProductDetail(productId: string): Promise<ProductDetail> {
  const raw = await apiRequest<Omit<ProductDetail, 'media'> & { media?: RawMediaItem[] }>(`/v1/products/${productId}`, {
    auth: false,
  })
  return {
    ...raw,
    media: normalizeMedia(raw.media, raw.coverImageUrl),
  }
}

export function listRelatedProducts(productId: string, limit = 8) {
  return apiRequest<ProductCard[]>(`/v1/products/${productId}/related${buildQuery({ limit })}`, { auth: false })
}

export function listAlternativeProducts(productId: string, limit = 6) {
  return apiRequest<ProductCard[]>(`/v1/products/${productId}/alternatives${buildQuery({ limit })}`, { auth: false })
}

export async function listProductReviews(
  productId: string,
  params: { rating?: number; page?: number; size?: number } = {},
): Promise<{ data: Review[]; meta: PageMeta; summary?: ReviewSummary }> {
  const res = await apiRequestFull<Array<Omit<Review, 'media'> & { media?: RawMediaItem[] }>, PageMeta, ReviewSummary>(
    `/v1/products/${productId}/reviews${buildQuery({
      rating: params.rating,
      page: params.page ?? 1,
      size: params.size ?? 10,
    })}`,
    { auth: false },
  )
  return {
    data: (res.data ?? []).map((r) => ({ ...r, media: normalizeMedia(r.media) })),
    meta: res.meta,
    summary: res.summary,
  }
}

export async function createProductReview(productId: string, body: CreateReviewRequest): Promise<Review> {
  const raw = await apiRequest<Omit<Review, 'media'> & { media?: RawMediaItem[] }>(`/v1/products/${productId}/reviews`, {
    method: 'POST',
    body,
  })
  return { ...raw, media: normalizeMedia(raw.media) }
}

/* ---------- Presigned Media Upload (PRODUCT_MEDIA / REVIEW_MEDIA) ---------- */

export type ProductMediaUploadFile = {
  file: File
  durationSec?: number
}

/**
 * NOTE: product-service `/v1/media/upload-urls` expects a RAW JSON ARRAY (NOT `{ files: [...] }`).
 * Uploads each file straight to S3/SeaweedFS via PUT and returns the uploaded objectKeys.
 */
export async function uploadProductServiceMedia(
  files: ProductMediaUploadFile[],
  purpose: 'PRODUCT_MEDIA' | 'REVIEW_MEDIA',
): Promise<Array<{ objectKey: string; mediaType: 'IMAGE' | 'VIDEO'; previewUrl: string }>> {
  if (files.length === 0) return []
  const requestBody = files.map(({ file, durationSec }) => ({
    fileName: file.name,
    mimeType: file.type,
    sizeBytes: file.size,
    ...(durationSec !== undefined ? { durationSec } : {}),
    purpose,
  }))
  const urls = await apiRequest<UploadUrlItem[]>('/v1/media/upload-urls', {
    method: 'POST',
    body: requestBody,
  })
  if (urls.length !== files.length) {
    throw new Error('Số lượng đường dẫn tải tệp không khớp.')
  }
  await Promise.all(urls.map((item, idx) => uploadToPresignedUrl(item.uploadUrl, files[idx].file)))
  return urls.map((item, idx) => ({
    objectKey: item.objectKey,
    mediaType: files[idx].file.type.startsWith('video/') ? 'VIDEO' : 'IMAGE',
    previewUrl: resolveMediaUrl(item.objectKey),
  }))
}

/* ---------- Seller Products (III.4, III.4a, III.4b, III.4c) ---------- */

export async function listSellerProducts(
  params: {
    status?: ProductStatus
    stock?: StockStatus
    q?: string
    categoryId?: string
    page?: number
    size?: number
    sort?: string
  } = {},
) {
  const res = await apiRequestWithMeta<Array<Omit<SellerProduct, 'media'> & { media?: RawMediaItem[] }>, PageMeta>(
    `/v1/seller/products${buildQuery({
      status: params.status,
      stock: params.stock,
      q: params.q,
      categoryId: params.categoryId,
      page: params.page ?? 1,
      size: params.size ?? 10,
      sort: params.sort ?? 'updatedAt,desc',
    })}`,
  )
  return {
    data: (res.data ?? []).map((p) => ({ ...p, media: normalizeMedia(p.media, p.coverImageUrl) })),
    meta: res.meta,
  }
}

export async function getSellerProduct(productId: string): Promise<SellerProduct> {
  const raw = await apiRequest<Omit<SellerProduct, 'media'> & { media?: RawMediaItem[] }>(
    `/v1/seller/products/${productId}`,
  )
  return { ...raw, media: normalizeMedia(raw.media, raw.coverImageUrl) }
}

export async function createSellerProduct(
  body: CreateSellerProductRequest,
  idempotencyKey = newIdempotencyKey(),
): Promise<SellerProduct> {
  const raw = await apiRequest<Omit<SellerProduct, 'media'> & { media?: RawMediaItem[] }>('/v1/seller/products', {
    method: 'POST',
    headers: { 'Idempotency-Key': idempotencyKey },
    body,
  })
  return { ...raw, media: normalizeMedia(raw.media, raw.coverImageUrl) }
}

export async function updateSellerProduct(productId: string, body: UpdateSellerProductRequest): Promise<SellerProduct> {
  const raw = await apiRequest<Omit<SellerProduct, 'media'> & { media?: RawMediaItem[] }>(
    `/v1/seller/products/${productId}`,
    {
      method: 'PUT',
      body,
    },
  )
  return { ...raw, media: normalizeMedia(raw.media, raw.coverImageUrl) }
}

export async function updateSellerProductStatus(
  productId: string,
  status: 'SELLING' | 'HIDDEN',
): Promise<SellerProduct> {
  const raw = await apiRequest<Omit<SellerProduct, 'media'> & { media?: RawMediaItem[] }>(
    `/v1/seller/products/${productId}/status`,
    {
      method: 'PATCH',
      body: { status },
    },
  )
  return { ...raw, media: normalizeMedia(raw.media, raw.coverImageUrl) }
}

/* ---------- Admin Categories & Products (IV.5, IV.6) ---------- */

export function listAdminCategories() {
  return apiRequest<CategoryAdmin[]>('/v1/admin/categories')
}

export function createAdminCategory(body: { categoryName: string; status?: CategoryStatus }) {
  return apiRequest<CategoryAdmin>('/v1/admin/categories', { method: 'POST', body })
}

export function updateAdminCategory(categoryId: string, body: { categoryName?: string; status?: CategoryStatus }) {
  return apiRequest<CategoryAdmin>(`/v1/admin/categories/${categoryId}`, { method: 'PATCH', body })
}

export function deleteAdminCategory(categoryId: string) {
  return apiRequest<void>(`/v1/admin/categories/${categoryId}`, { method: 'DELETE' })
}

export async function listAdminProducts(
  params: {
    q?: string
    sellerId?: string
    categoryId?: string
    status?: ProductStatus
    page?: number
    size?: number
    sort?: string
  } = {},
) {
  const res = await apiRequestWithMeta<Array<Omit<AdminProduct, 'media'> & { media?: RawMediaItem[] }>, PageMeta>(
    `/v1/admin/products${buildQuery({
      q: params.q,
      sellerId: params.sellerId,
      categoryId: params.categoryId,
      status: params.status,
      page: params.page ?? 1,
      size: params.size ?? 20,
      sort: params.sort ?? 'createdAt,desc',
    })}`,
  )
  return {
    data: (res.data ?? []).map((p) => ({ ...p, media: normalizeMedia(p.media, p.coverImageUrl) })),
    meta: res.meta,
  }
}

export async function getAdminProduct(productId: string): Promise<AdminProduct> {
  const raw = await apiRequest<Omit<AdminProduct, 'media'> & { media?: RawMediaItem[] }>(
    `/v1/admin/products/${productId}`,
  )
  return { ...raw, media: normalizeMedia(raw.media, raw.coverImageUrl) }
}

export function removeAdminProduct(productId: string, reason: string) {
  return apiRequest<AdminProduct>(`/v1/admin/products/${productId}/remove`, {
    method: 'POST',
    body: { reason },
  })
}

export function restoreAdminProduct(productId: string) {
  return apiRequest<AdminProduct>(`/v1/admin/products/${productId}/restore`, { method: 'POST' })
}
