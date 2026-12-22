/**
 * Assistant Chatbot DTOs synced with assistant-service (AssistantDtos.java).
 */
import type { ProductCard } from './catalog'
import type { IsoDateTime, Uuid } from './common'

export type AssistantTier = 'TIER_0_BLOCKED' | 'TIER_1_GREETING' | 'TIER_1_POLICY' | 'TIER_2_RULE' | 'TIER_3_LLM'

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
  /** Optional UUID of the product currently open on the product detail page. */
  currentProductId?: Uuid | null
  /** Up to 10 recently viewed product UUIDs from local storefront browsing for personalized recommendations. */
  recentlyViewedProductIds?: Uuid[]
}

export type ChatResponse = {
  sessionId: Uuid
  tier: AssistantTier | string
  fallback: boolean
  fallbackReason: AssistantFallbackReason | string | null
  answer: string
  products: ProductCard[]
  citations: PolicyCitation[]
  suggestedPrompts?: string[]
}

export type ChatTurnRole = 'USER' | 'ASSISTANT'

export type TurnView = {
  role: ChatTurnRole | string
  content: string
  tier: AssistantTier | string | null
  fallback: boolean
  fallbackReason?: AssistantFallbackReason | string | null
  products?: ProductCard[]
  citations?: PolicyCitation[]
  createdAt: IsoDateTime
}

export type SessionSummaryResponse = {
  sessionId: Uuid
  title: string | null
  accountType: 'CUSTOMER' | 'SELLER' | string
  lastMessagePreview: string | null
  turnCount: number
  createdAt: IsoDateTime
  updatedAt: IsoDateTime
  expiresAt: IsoDateTime | null
}

export type SessionDetailResponse = {
  sessionId: Uuid
  title: string | null
  accountType: 'CUSTOMER' | 'SELLER' | string
  shownProductIds: Uuid[]
  createdAt: IsoDateTime
  updatedAt: IsoDateTime
  expiresAt: IsoDateTime | null
  turns: TurnView[]
}
