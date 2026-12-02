import type { NotificationItem, PageMeta, UnreadCountResponse } from '../../types'
import { apiRequest, apiRequestWithMeta, buildQuery } from './client'

/** Notification Service (/api/v1/notifications/**) — HTTP polling, no SSE/WS. */
const BASE = '/v1/notifications'

export function listNotifications(params: { unreadOnly?: boolean; page?: number; size?: number } = {}) {
  return apiRequestWithMeta<NotificationItem[], PageMeta>(
    `${BASE}/me${buildQuery({
      unreadOnly: params.unreadOnly ?? false,
      page: params.page ?? 1,
      size: params.size ?? 20,
    })}`,
  )
}

export function getUnreadNotificationCount() {
  return apiRequest<UnreadCountResponse>(`${BASE}/me/unread-count`)
}

export function markNotificationRead(notificationId: string) {
  return apiRequest<void>(`${BASE}/me/${notificationId}/read`, { method: 'POST' })
}

export function markAllNotificationsRead() {
  return apiRequest<void>(`${BASE}/me/read-all`, { method: 'POST' })
}

export function deleteNotification(notificationId: string) {
  return apiRequest<void>(`${BASE}/me/${notificationId}`, { method: 'DELETE' })
}
