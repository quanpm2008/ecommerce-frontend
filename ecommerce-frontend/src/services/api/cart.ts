import type { Cart, CartSummary } from '../../types'
import { apiRequest } from './client'

/** Cart Service (/api/v1/cart/**) — requires ACTIVE customer. */
const BASE = '/v1/cart'

export function getCart() {
  return apiRequest<Cart>(BASE)
}

export function getCartSummary() {
  return apiRequest<CartSummary>(`${BASE}/summary`)
}

export function addCartItem(productId: string, quantity: number) {
  return apiRequest<Cart>(`${BASE}/items`, {
    method: 'POST',
    body: { productId, quantity },
  })
}

export function updateCartItem(cartItemId: string, quantity: number) {
  return apiRequest<Cart>(`${BASE}/items/${cartItemId}`, {
    method: 'PATCH',
    body: { quantity },
  })
}

export function removeCartItem(cartItemId: string) {
  return apiRequest<Cart>(`${BASE}/items/${cartItemId}`, {
    method: 'DELETE',
  })
}
