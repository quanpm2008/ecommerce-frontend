import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useRef } from 'react'
import { Navigate, useNavigate, useSearchParams } from 'react-router'
import { CartScreen } from '../../features/cart'
import { CheckoutScreen, type PlaceOrderResult } from '../../features/checkout'
import * as cartApi from '../../services/api/cart'
import { ApiError, newIdempotencyKey } from '../../services/api/client'
import * as identityApi from '../../services/api/identity'
import * as ordersApi from '../../services/api/orders'
import type { CheckoutIssue, CheckoutPreviewRequest } from '../../types'

/** II.6 Giỏ hàng · UC-B03 */
export function CartPage() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()

  const cart = useQuery({
    queryKey: ['cart', 'full'],
    queryFn: cartApi.getCart,
  })

  const syncCart = (updated: Awaited<ReturnType<typeof cartApi.getCart>>) => {
    queryClient.setQueryData(['cart', 'full'], updated)
    queryClient.setQueryData(['cart', 'summary'], updated.summary)
  }

  return (
    <CartScreen
      cart={cart.data}
      loading={cart.isPending}
      error={cart.isError ? 'Không tải được giỏ hàng. Vui lòng thử lại.' : undefined}
      onRetry={() => void cart.refetch()}
      onQuantityChange={async (cartItemId, quantity) => {
        try {
          const updated = await cartApi.updateCartItem(cartItemId, quantity)
          syncCart(updated)
        } catch (error) {
          void cart.refetch()
          if (error instanceof ApiError) return error.message || 'Không cập nhật được số lượng.'
          return 'Không cập nhật được số lượng.'
        }
      }}
      onRemove={async (cartItemIds) => {
        try {
          let latest = cart.data
          for (const id of cartItemIds) {
            latest = await cartApi.removeCartItem(id)
          }
          if (latest) syncCart(latest)
        } catch (error) {
          void cart.refetch()
          if (error instanceof ApiError) return error.message || 'Không xóa được sản phẩm.'
          return 'Không xóa được sản phẩm.'
        }
      }}
      onCheckout={(cartItemIds) => {
        navigate(`/checkout?mode=cart&items=${encodeURIComponent(cartItemIds.join(','))}`)
      }}
    />
  )
}

/** II.7 Thanh toán (từ giỏ hàng) & II.7b Thanh toán (Mua ngay) · UC-B04, B10 */
export function CheckoutPage() {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const idempotencyKeyRef = useRef<string>(newIdempotencyKey())

  const mode = params.get('mode')
  const productId = params.get('productId') ?? ''
  const qty = Math.max(1, Number(params.get('qty') ?? '1') || 1)
  const itemsRaw = params.get('items') ?? ''
  const cartItemIds = itemsRaw
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)

  let previewReq: CheckoutPreviewRequest | null = null
  if (mode === 'buy-now' && productId) {
    previewReq = { source: 'BUY_NOW', buyNowItem: { productId, quantity: qty } }
  } else if (cartItemIds.length > 0) {
    previewReq = { source: 'CART', cartItemIds }
  }

  const preview = useQuery({
    queryKey: ['orders', 'checkout-preview', previewReq],
    queryFn: () => ordersApi.previewCheckout(previewReq!),
    enabled: Boolean(previewReq),
    staleTime: 0,
    gcTime: 0,
  })

  const addresses = useQuery({
    queryKey: ['identity', 'addresses'],
    queryFn: identityApi.listAddresses,
    enabled: Boolean(previewReq),
  })

  if (!previewReq) {
    return <Navigate to="/cart" replace />
  }

  return (
    <CheckoutScreen
      preview={preview.data}
      loading={preview.isPending || addresses.isPending}
      error={preview.isError ? 'Không tải được thông tin xác nhận đơn hàng. Vui lòng thử lại.' : undefined}
      onRetry={() => {
        void preview.refetch()
        void addresses.refetch()
      }}
      addresses={addresses.data?.data ?? []}
      onPlaceOrder={async (addressId): Promise<PlaceOrderResult | void> => {
        const quoteToken = preview.data?.quoteToken
        if (!quoteToken) {
          await preview.refetch()
          return { formError: 'Phiên báo giá đã hết hạn. Vui lòng thử lại.' }
        }
        try {
          const { data: checkoutSession } = await ordersApi.payCheckout(
            { quoteToken, addressId },
            idempotencyKeyRef.current,
          )
          // Fresh key for any future checkout visit
          idempotencyKeyRef.current = newIdempotencyKey()
          void queryClient.invalidateQueries({ queryKey: ['cart'] })
          void queryClient.invalidateQueries({ queryKey: ['orders'] })
          navigate(`/checkout/${checkoutSession.checkoutSessionId}`, { replace: true })
        } catch (error) {
          if (error instanceof ApiError) {
            if (error.code === 'CHECKOUT_PENDING_EXISTS') {
              const existingId =
                (error.details[0]?.checkoutSessionId as string | undefined) ??
                (await ordersApi.getCurrentCheckoutSession().catch(() => null))?.checkoutSessionId
              if (existingId) return { pendingCheckoutSessionId: existingId }
              return { formError: 'Bạn đang có một phiên thanh toán chưa hoàn tất.' }
            }
            if (error.code === 'CHECKOUT_ITEMS_INVALID') {
              const issues = (error.details as unknown as CheckoutIssue[]) ?? []
              if (issues.length > 0) return { issues }
            }
            if (error.code === 'QUOTE_EXPIRED' || error.code === 'QUOTE_INVALID' || error.code === 'PRICE_CHANGED') {
              idempotencyKeyRef.current = newIdempotencyKey()
              await preview.refetch()
              return { formError: 'Giá hoặc tồn kho vừa thay đổi. Đã cập nhật lại đơn hàng, vui lòng kiểm tra và đặt lại.' }
            }
            return { formError: error.message || 'Không thể đặt hàng. Vui lòng thử lại.' }
          }
          return { formError: 'Không thể đặt hàng. Vui lòng thử lại.' }
        }
      }}
    />
  )
}
