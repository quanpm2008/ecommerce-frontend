import type { ProductCard, ProductDetail } from '../types'

const STORAGE_KEY = 'san:recently-viewed-products:v1'
const MAX_STORED = 10

function isValidCard(value: unknown): value is ProductCard {
  if (!value || typeof value !== 'object') return false
  const item = value as Record<string, unknown>
  return (
    typeof item.productId === 'string' &&
    item.productId.length > 0 &&
    typeof item.productName === 'string' &&
    typeof item.priceVnd === 'number' &&
    typeof item.sellerId === 'string' &&
    typeof item.sellerName === 'string'
  )
}

export function loadRecentlyViewed(): ProductCard[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return []
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed.filter(isValidCard).slice(0, MAX_STORED)
  } catch {
    return []
  }
}

export function recordRecentlyViewed(product: ProductDetail | ProductCard): void {
  try {
    const mediaList = 'media' in product ? product.media : undefined
    const firstImage = mediaList?.find((m) => m.mediaType === 'IMAGE')?.url ?? null
    const snapshot: ProductCard = {
      productId: product.productId,
      productName: product.productName,
      priceVnd: product.priceVnd,
      coverImageUrl: product.coverImageUrl ?? firstImage,
      ratingAverage: product.ratingAverage ?? null,
      ratingCount: product.ratingCount ?? 0,
      stockStatus: product.stockStatus,
      sellerId: product.sellerId,
      sellerName: product.sellerName,
    }
    const existing = loadRecentlyViewed().filter((item) => item.productId !== snapshot.productId)
    const next = [snapshot, ...existing].slice(0, MAX_STORED)
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
  } catch {
    // Ignore storage quota or private browsing errors.
  }
}

export function clearRecentlyViewed(): void {
  try {
    window.localStorage.removeItem(STORAGE_KEY)
  } catch {
    // Ignore storage errors.
  }
}
