import type { PolicyCitation, ProductCard } from '../../types'

export type ChatMessageItem = {
  id: string
  role: 'USER' | 'ASSISTANT'
  content: string
  tier?: string | null
  fallback?: boolean
  fallbackReason?: string | null
  products?: ProductCard[]
  citations?: PolicyCitation[]
  suggestedPrompts?: string[]
  createdAt: string
}

export type CachedTurnRichMeta = {
  contentPrefix: string
  fallbackReason?: string | null
  products: ProductCard[]
  citations: PolicyCitation[]
}
