/**
 * Assistant Chatbot DTOs synced with assistant-service (AssistantDtos.java).
 */
import type { ProductCard } from './catalog'
import type { IsoDateTime, Uuid } from './common'

export type AssistantTier = 'TIER_0_BLOCKED' | 'TIER_1_POLICY' | 'TIER_2_RULE' | 'TIER_3_LLM'

export type AssistantFallbackReason =
  | 'LLM_DISABLED'
  | 'BUSY_503'
  | 'TIMEOUT'
  | 'LLM_ERROR'
  | 'CATALOG_ERROR'
  | 'POSTCHECK_REJECTED'
  | 'QUOTA_EXCEEDED'

export type PolicyCitation = {
  policyId: string
  title: string
  /** In-app route such as `/chinh-sach/04-thanh-toan-giao-nhan-huy-don#muc-2`. */
  url: string
}

export type ChatRequest = {
  sessionId?: Uuid | null
  message: string
  /** Up to 10 product IDs currently visible in the chat for pronoun resolution. */
  shownProductIds?: Uuid[]
}

export type ChatResponse = {
  sessionId: Uuid
  tier: AssistantTier | string
  fallback: boolean
  fallbackReason: AssistantFallbackReason | string | null
  answer: string
  products: ProductCard[]
  citations: PolicyCitation[]
}

export type ChatTurnRole = 'USER' | 'ASSISTANT'

export type TurnView = {
  role: ChatTurnRole | string
  content: string
  tier: AssistantTier | string | null
  fallback: boolean
  createdAt: IsoDateTime
}

export type SessionDetailResponse = {
  sessionId: Uuid
  accountType: 'CUSTOMER' | 'SELLER' | string
  shownProductIds: Uuid[]
  expiresAt: IsoDateTime
  turns: TurnView[]
}
