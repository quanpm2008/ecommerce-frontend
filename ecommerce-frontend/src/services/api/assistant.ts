import type {
  ChatRequest,
  ChatResponse,
  PageMeta,
  SessionDetailResponse,
  SessionSummaryResponse,
} from '../../types'
import { apiRequest, apiRequestWithMeta, buildQuery } from './client'

/**
 * Assistant Chatbot Service (/api/v1/assistant/**).
 * Requires authenticated CUSTOMER or SELLER session (401 for Guest, 403 for ADMIN/DISABLED).
 */
const BASE = '/v1/assistant'

/** GET /v1/assistant/sessions — list the signed-in user's chat sessions ordered by updatedAt DESC. */
export function listChatSessions(params?: { page?: number; size?: number }, signal?: AbortSignal) {
  return apiRequestWithMeta<SessionSummaryResponse[], PageMeta>(
    `${BASE}/sessions${buildQuery({ page: params?.page ?? 1, size: params?.size ?? 50 })}`,
    { signal },
  )
}

/** POST /v1/assistant/chat — start or continue an assistant conversation. */
export function sendChatMessage(body: ChatRequest, signal?: AbortSignal) {
  return apiRequest<ChatResponse>(`${BASE}/chat`, {
    method: 'POST',
    body: {
      ...(body.sessionId ? { sessionId: body.sessionId } : {}),
      message: body.message,
      ...(body.shownProductIds && body.shownProductIds.length > 0
        ? { shownProductIds: body.shownProductIds.slice(0, 10) }
        : {}),
      ...(body.currentProductId ? { currentProductId: body.currentProductId } : {}),
      ...(body.recentlyViewedProductIds && body.recentlyViewedProductIds.length > 0
        ? { recentlyViewedProductIds: body.recentlyViewedProductIds.slice(0, 10) }
        : {}),
    },
    signal,
  })
}

/** GET /v1/assistant/sessions/{sessionId} — restore recent turns of an owned active session. */
export function getChatSession(sessionId: string, signal?: AbortSignal) {
  return apiRequest<SessionDetailResponse>(`${BASE}/sessions/${sessionId}`, { signal })
}

/** DELETE /v1/assistant/sessions/{sessionId} — close and remove an owned session. */
export function deleteChatSession(sessionId: string) {
  return apiRequest<void>(`${BASE}/sessions/${sessionId}`, { method: 'DELETE' })
}
