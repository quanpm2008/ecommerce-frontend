import type { ProductCard } from '../../types'

type ProductKeywordSpec = {
  match: string
  label: string
}

/**
 * Curated keywords aligned with Tier2RuleParser's Vietnamese normalization & category hints.
 * Checked against live in-stock products so every shopping suggestion is guaranteed to return hits.
 */
const PRODUCT_KEYWORDS: ProductKeywordSpec[] = [
  { match: 'ao thun', label: 'áo thun' },
  { match: 'chuot', label: 'chuột' },
  { match: 'ban phim', label: 'bàn phím' },
  { match: 'noi chien', label: 'nồi chiên' },
  { match: 'sach', label: 'sách' },
  { match: 'kem chong nang', label: 'kem chống nắng' },
  { match: 'quan jeans', label: 'quần jeans' },
  { match: 'tai nghe', label: 'tai nghe' },
  { match: 'iphone', label: 'iPhone' },
  { match: 'samsung', label: 'Samsung' },
  { match: 'macbook', label: 'MacBook' },
  { match: 'laptop', label: 'laptop' },
  { match: 'robot', label: 'robot hút bụi' },
]

function normalizeVi(input: string): string {
  return input
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'd')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim()
}

function priceCeilingLabel(priceVnd: number): string | null {
  if (priceVnd <= 500_000) return '500k'
  if (priceVnd <= 1_000_000) return '1 triệu'
  if (priceVnd <= 3_000_000) return '3 triệu'
  if (priceVnd <= 5_000_000) return '5 triệu'
  if (priceVnd <= 10_000_000) return '10 triệu'
  if (priceVnd <= 20_000_000) return '20 triệu'
  if (priceVnd <= 40_000_000) return '40 triệu'
  return null
}

function buildShoppingPrompts(products: ProductCard[]): string[] {
  const inStock = products.filter((p) => p.stockStatus !== 'OUT_OF_STOCK')
  if (inStock.length === 0) return []

  const results: string[] = []
  const usedLabels = new Set<string>()

  for (const item of inStock) {
    if (results.length >= 2) break
    const normName = normalizeVi(item.productName)
    const spec = PRODUCT_KEYWORDS.find((k) => normName.includes(k.match) && !usedLabels.has(k.label))
    if (!spec) continue

    usedLabels.add(spec.label)
    const ceil = priceCeilingLabel(item.priceVnd)
    results.push(ceil ? `Tìm ${spec.label} dưới ${ceil}` : `Tìm ${spec.label}`)
  }

  if (results.length === 0) {
    const minPrice = Math.min(...inStock.map((p) => p.priceVnd))
    const ceil = priceCeilingLabel(minPrice)
    if (ceil) results.push(`Tìm sản phẩm dưới ${ceil}`)
    results.push('Tìm sản phẩm mới nhất')
  } else if (results.length === 1) {
    results.push('Tìm sản phẩm mới nhất')
  }

  return results
}

export function getSuggestedPrompts({
  role,
  pathname,
  products = [],
}: {
  role: 'CUSTOMER' | 'SELLER'
  pathname: string
  products?: ProductCard[]
}): string[] {
  if (role === 'SELLER') {
    if (pathname.startsWith('/seller/orders')) {
      return [
        'Hạn 7 ngày giao hàng tính thế nào?',
        'Hủy đơn sau khi thanh toán thế nào?',
        'Sàn thu hoa hồng bao nhiêu?',
        'Khi nào được rút tiền và mức tối thiểu?',
      ]
    }
    return [
      'Sàn thu hoa hồng bao nhiêu?',
      'Khi nào được rút tiền và mức tối thiểu?',
      'Hạn 7 ngày giao hàng tính thế nào?',
      'Hủy đơn sau khi thanh toán thế nào?',
    ]
  }

  if (pathname.startsWith('/cart') || pathname.startsWith('/checkout')) {
    return [
      'Chờ thanh toán bao lâu?',
      'Mua ngay có mất giỏ hàng không?',
      'Khi nào được hủy đơn hàng?',
      'Bao lâu nhận được tiền hoàn?',
    ]
  }

  if (pathname.startsWith('/account/orders')) {
    return [
      'Khi nào được hủy đơn hàng?',
      'Người bán giao trong bao lâu?',
      'Bao lâu nhận được tiền hoàn?',
      'Nhận hàng rồi có đổi trả được không?',
    ]
  }

  if (pathname.startsWith('/account/addresses')) {
    return [
      'Lưu tối đa mấy địa chỉ giao hàng?',
      'Chờ thanh toán bao lâu?',
      'Khi nào được hủy đơn hàng?',
      'Mua ngay có mất giỏ hàng không?',
    ]
  }

  const shopping = buildShoppingPrompts(products)
  const policyDefaults = [
    'Chờ thanh toán bao lâu?',
    'Khi nào được hủy đơn hàng?',
    'Nhận hàng rồi có đổi trả được không?',
  ]

  if (shopping.length > 0) {
    return [...shopping, ...policyDefaults]
  }

  return [
    'Tìm sản phẩm mới nhất',
    'Chờ thanh toán bao lâu?',
    'Khi nào được hủy đơn hàng?',
    'Mua ngay có mất giỏ hàng không?',
    'Nhận hàng rồi có đổi trả được không?',
  ]
}
