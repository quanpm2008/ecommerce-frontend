/**
 * Notification Service DTOs (/api/v1/notifications/**).
 */
import type { IsoDateTime, Uuid } from './common'

export type NotificationAudience = 'CUSTOMER' | 'SELLER' | 'ACCOUNT'

export type NotificationReferenceType =
  | 'CHECKOUT_SESSION'
  | 'ORDER'
  | 'REFUND'
  | 'WITHDRAWAL'
  | 'PRODUCT'
  | 'SELLER'
  | 'USER'

export type NotificationReference = {
  type: NotificationReferenceType
  id: Uuid
  code: string | null
}

export type NotificationItem = {
  notificationId: Uuid
  audienceContext: NotificationAudience
  type: string
  title: string
  content: string
  reference: NotificationReference | null
  isRead: boolean
  createdAt: IsoDateTime
}

export type UnreadCountResponse = {
  unreadCount: number
}
