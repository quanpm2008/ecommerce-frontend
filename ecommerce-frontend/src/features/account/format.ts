import type { Address } from '../../types'

/** "12 Nguyễn Trãi, Phường Thanh Xuân Trung, TP Hà Nội" (names may be null if the region source is down). */
export function formatAddress(address: Pick<Address, 'addressDetail' | 'wardName' | 'provinceName'>) {
  return [address.addressDetail, address.wardName, address.provinceName].filter(Boolean).join(', ')
}
