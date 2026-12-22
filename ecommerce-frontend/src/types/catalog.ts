/**
 * Product (Catalog) Service DTOs synced with product-service source code.
 */
import type { IsoDateTime, Uuid, Vnd } from './common'
import type { SellerPublic } from './identity'

export type StockStatus = 'IN_STOCK' | 'OUT_OF_STOCK'
export type MediaType = 'IMAGE' | 'VIDEO'
export type CategoryStatus = 'VISIBLE' | 'HIDDEN'
export type ProductStatus = 'SELLING' | 'HIDDEN' | 'REMOVED'

/** GET /v1/categories (visible only). */
export type Category = {
  categoryId: Uuid
  categoryName: string
  status?: CategoryStatus
}

export type CategoryAdmin = {
  categoryId: Uuid
  categoryName: string
  status: CategoryStatus
  productCount: number
}

export type MediaItem = {
  mediaType: MediaType
  /** Normalized display URL (populated from backend objectKey or coverImageUrl). */
  url: string
  /** Raw S3 key stored in product-service. */
  objectKey?: string
  sortOrder: number
  isCover: boolean
}

export type MediaItemInput = {
  objectKey: string
  mediaType: MediaType
  sortOrder: number
  isCover: boolean
}

/** Item of GET /v1/products, /v1/products/{id}/related, /v1/products/{id}/alternatives. */
export type ProductCard = {
  productId: Uuid
  productName: string
  priceVnd: Vnd
  coverImageUrl: string | null
  /** One decimal place. */
  ratingAverage: number | null
  ratingCount: number
  soldCount?: number
  stockStatus: StockStatus
  sellerId: Uuid
  sellerName: string
}

/** GET /v1/products/{productId}. Not sellable → 404. */
export type ProductDetail = ProductCard & {
  description: string
  category: Category
  media: MediaItem[]
  /** "Còn X sản phẩm"; caps the quantity input. */
  availableQuantity: number
  /** P-10: max quantity per cart line / buy-now. */
  maxPerOrder: number
  seller: SellerPublic
}

/** Allowed `sort` values for GET /v1/products. */
export type ProductSort = 'createdAt,desc' | 'priceVnd,asc' | 'priceVnd,desc' | 'ratingAverage,desc' | 'soldCount,desc'

/** Query of GET /v1/products (home, search results, seller page). */
export type ProductQuery = {
  q?: string
  categoryId?: Uuid
  sellerId?: Uuid
  minPriceVnd?: Vnd
  maxPriceVnd?: Vnd
  minSoldCount?: number
  minRating?: number
  sort?: ProductSort
  page?: number
  size?: number
}

/** Item of GET /v1/products/{productId}/reviews. */
export type Review = {
  reviewId: Uuid
  productId: Uuid
  orderItemId: Uuid
  /** Integer 1–5. */
  rating: number
  content: string | null
  media: MediaItem[]
  /** Partially masked, e.g. "Nguyễn T***". */
  reviewerDisplayName: string
  isMine: boolean
  createdAt: IsoDateTime
  updatedAt: IsoDateTime
}

/** `summary` returned next to the review list. */
export type ReviewSummary = {
  ratingAverage: number | null
  ratingCount: number
  countByStar: Record<'1' | '2' | '3' | '4' | '5', number>
}

export type CreateReviewRequest = {
  orderItemId: Uuid
  rating: number
  content?: string
  mediaObjectKeys?: string[]
}

/* ---------- Seller Product Management (III.4, III.4a, III.4b, III.4c) ---------- */

export type SellerProduct = {
  productId: Uuid
  productName: string
  category: Category
  priceVnd: Vnd
  status: ProductStatus
  coverImageUrl: string | null
  media: MediaItem[]
  description: string | null
  onHandQuantity: number
  reservedQuantity: number
  availableQuantity: number
  inventoryVersion: number
  removalReason: string | null
  removedAt: IsoDateTime | null
  createdAt: IsoDateTime
  updatedAt: IsoDateTime
}

export type CreateSellerProductRequest = {
  productName: string
  categoryId: Uuid
  priceVnd: Vnd
  initialStock: number
  description?: string
  media: MediaItemInput[]
  status: 'SELLING' | 'HIDDEN'
}

export type UpdateSellerProductRequest = {
  productName: string
  categoryId: Uuid
  priceVnd: Vnd
  description?: string
  media: MediaItemInput[]
}

/* ---------- Admin Product Management (IV.5, IV.P2) ---------- */

export type AdminProduct = {
  productId: Uuid
  productName: string
  priceVnd: Vnd
  coverImageUrl: string | null
  ratingAverage: number | null
  ratingCount: number
  stockStatus: StockStatus
  sellerId: Uuid
  sellerName: string
  status: ProductStatus
  categoryName: string | null
  removalReason?: string | null
  removedAt?: IsoDateTime | null
  restoreDeadline?: IsoDateTime | null
  restoreDaysLeft?: number | null
  media?: MediaItem[]
  description?: string | null
}
