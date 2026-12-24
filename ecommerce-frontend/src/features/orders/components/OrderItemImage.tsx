import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { getProductDetail, resolveMediaUrl } from '../../../services/api/catalog'
import type { OrderItem } from '../../../types'
import ProductImage from '../../catalog/components/ProductImage'

export default function OrderItemImage({ item, className }: { item: OrderItem; className: string }) {
  const { productId, coverImageUrl } = item
  const snapshot = resolveMediaUrl(coverImageUrl)
  const [failedSnapshot, setFailedSnapshot] = useState<string>()
  // Orders can outlive the signed URL saved at checkout.
  const needsCover = !snapshot || snapshot === failedSnapshot
  const { data } = useQuery({
    enabled: needsCover,
    queryKey: ['catalog', 'product', productId],
    queryFn: () => getProductDetail(productId),
    staleTime: 30_000,
    refetchOnWindowFocus: false,
    retry: false,
  })

  return (
    <ProductImage
      src={needsCover ? resolveMediaUrl(data?.coverImageUrl) : snapshot}
      onError={needsCover ? undefined : () => setFailedSnapshot(snapshot)}
      className={className}
      iconSize={18}
    />
  )
}
