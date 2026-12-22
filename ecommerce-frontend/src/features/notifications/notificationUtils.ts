import {
  IconAlertTriangle,
  IconArrowBackUp,
  IconCash,
  IconCircleCheck,
  IconHourglass,
  IconPackage,
  IconTruck,
} from '@tabler/icons-react'
import type { NotificationItem } from '../../types'
import { formatDate } from '../../utils/format'

export function notificationVisual(type: string) {
  if (type.includes('DELIVERED')) return { Icon: IconTruck, bg: 'bg-accent-soft text-accent' }
  if (
    type.includes('REJECTED') ||
    type.includes('CANCELLED') ||
    type.includes('FAILED') ||
    type.includes('REMOVED') ||
    type.includes('BANNED')
  ) {
    return { Icon: IconArrowBackUp, bg: 'bg-warn-soft text-warn' }
  }
  if (type.includes('PAID') || type.includes('APPROVED') || type.includes('CONFIRMED') || type.includes('FUNDS')) {
    return { Icon: IconCircleCheck, bg: 'bg-info-soft text-info' }
  }
  if (type.includes('REFUND') || type.includes('WITHDRAWAL')) {
    return { Icon: IconCash, bg: 'bg-soft text-text-2' }
  }
  if (type.includes('AUTO_') || type.includes('EXPIRED')) {
    return { Icon: IconHourglass, bg: 'bg-soft text-text-2' }
  }
  if (type.includes('ORDER')) return { Icon: IconPackage, bg: 'bg-accent-soft text-accent' }
  return { Icon: IconAlertTriangle, bg: 'bg-soft text-text-2' }
}

export function relativeOrDate(iso: string): string {
  const diffSec = Math.floor((Date.now() - new Date(iso).getTime()) / 1000)
  if (diffSec < 60) return 'Vừa xong'
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)} phút trước`
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)} giờ trước`
  return formatDate(iso)
}

export function notificationDestination(
  audience: 'customer' | 'seller' | 'admin',
  item: NotificationItem,
): string | null {
  const ref = item.reference
  if (!ref) return null

  if (audience === 'customer') {
    if (ref.type === 'CHECKOUT_SESSION') return `/account/orders/${ref.id}`
    if (ref.type === 'ORDER' || ref.type === 'REFUND') return '/account/orders'
    if (ref.type === 'PRODUCT') return `/products/${ref.id}`
    return null
  }

  if (audience === 'seller') {
    if (ref.type === 'ORDER') return `/seller/orders/${ref.id}`
    if (ref.type === 'PRODUCT') return '/seller/products'
    if (ref.type === 'WITHDRAWAL') return '/seller/wallet'
    return null
  }

  if (ref.type === 'ORDER') return `/admin/orders/${ref.id}`
  if (ref.type === 'PRODUCT') return '/admin/products'
  if (ref.type === 'SELLER') return `/admin/users/sellers/${ref.id}`
  if (ref.type === 'CHECKOUT_SESSION' || ref.type === 'REFUND') return '/admin/orders?tab=issues'
  return null
}

export function notificationActionLabel(
  audience: 'customer' | 'seller' | 'admin',
  item: NotificationItem,
): string {
  const ref = item.reference
  if (!ref) return 'Đi tới chi tiết'
  if (ref.type === 'ORDER' || ref.type === 'CHECKOUT_SESSION') return 'Xem đơn hàng'
  if (ref.type === 'PRODUCT') return audience === 'customer' ? 'Xem sản phẩm' : 'Xem quản lý sản phẩm'
  if (ref.type === 'WITHDRAWAL') return 'Xem ví & rút tiền'
  if (ref.type === 'SELLER') return 'Xem hồ sơ người bán'
  if (ref.type === 'REFUND') return audience === 'customer' ? 'Xem đơn hàng' : 'Xem xử lý hoàn tiền'
  return 'Đi tới chi tiết'
}
