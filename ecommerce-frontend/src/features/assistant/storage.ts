import type { CachedTurnRichMeta, ChatMessageItem } from './types'

const SESSION_PREFIX = 'san.assistant.session.'
const META_PREFIX = 'san.assistant.meta.'

export function loadStoredSessionId(userId: string): string | null {
  try {
    return localStorage.getItem(`${SESSION_PREFIX}${userId}`)
  } catch {
    return null
  }
}

export function saveStoredSessionId(userId: string, sessionId: string | null) {
  try {
    if (sessionId) localStorage.setItem(`${SESSION_PREFIX}${userId}`, sessionId)
    else localStorage.removeItem(`${SESSION_PREFIX}${userId}`)
  } catch {
    // Ignore private mode storage errors.
  }
}

export function loadTurnRichMeta(sessionId: string): CachedTurnRichMeta[] {
  try {
    const raw = sessionStorage.getItem(`${META_PREFIX}${sessionId}`)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? (parsed as CachedTurnRichMeta[]) : []
  } catch {
    return []
  }
}

export function saveTurnRichMeta(sessionId: string, messages: ChatMessageItem[]) {
  try {
    const meta: CachedTurnRichMeta[] = messages
      .filter((m) => m.role === 'ASSISTANT')
      .slice(-12)
      .map((m) => ({
        contentPrefix: m.content.slice(0, 120),
        fallbackReason: m.fallbackReason ?? null,
        products: m.products ?? [],
        citations: m.citations ?? [],
      }))
    sessionStorage.setItem(`${META_PREFIX}${sessionId}`, JSON.stringify(meta))
  } catch {
    // Ignore storage quota / private mode errors.
  }
}

export function clearTurnRichMeta(sessionId: string) {
  try {
    sessionStorage.removeItem(`${META_PREFIX}${sessionId}`)
  } catch {
    // Ignore storage errors.
  }
}
