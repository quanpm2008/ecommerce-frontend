import { useSyncExternalStore } from 'react'
import type { AccessMode, AuthTokens, RoleCode, UserSelfProfile } from '../types'
import { apiRequest } from './api/client'

/**
 * Signed-in session: short-lived access token + user profile.
 * Refresh tokens live in an HttpOnly SameSite=Strict cookie managed by
 * identity-service (`/api/v1/identity/auth/refresh`), never in JS storage.
 */
export type Session = {
  accessToken: string
  /** Epoch ms when the access token expires. */
  expiresAt: number
  accountType?: RoleCode
  accessMode?: AccessMode
  profile: UserSelfProfile
}

const STORAGE_KEY = 'san.session'
/** Refresh this long before the real expiry to absorb clock skew. */
const EXPIRY_MARGIN_MS = 30_000

let current: Session | null = load()
const listeners = new Set<() => void>()
let refreshing: Promise<boolean> | null = null

function load(): Session | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    return raw ? (JSON.parse(raw) as Session) : null
  } catch {
    return null
  }
}

function save(next: Session | null) {
  current = next
  try {
    if (next) localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
    else localStorage.removeItem(STORAGE_KEY)
  } catch {
    // Storage blocked (private mode): the session still lives in memory.
  }
  listeners.forEach((listener) => listener())
}

export const session = {
  get: () => current,

  accessToken: () => current?.accessToken ?? null,

  isExpired: () => !!current && Date.now() >= current.expiresAt - EXPIRY_MARGIN_MS,

  /** Store the result of login / google login / refresh. */
  start(tokens: AuthTokens) {
    save({
      accessToken: tokens.accessToken,
      expiresAt: Date.now() + tokens.accessTokenExpiresIn * 1000,
      accountType: tokens.accountType ?? tokens.profile.accountType,
      accessMode: tokens.accessMode ?? tokens.profile.accessMode,
      profile: tokens.profile,
    })
  },

  /** Replace the cached profile (e.g. after PATCH /users/me or PATCH /sellers/me). */
  setProfile(profile: UserSelfProfile) {
    if (current) save({ ...current, profile, accessMode: profile.accessMode ?? current.accessMode })
  },

  clear: () => save(null),

  /**
   * POST /v1/identity/auth/refresh using the HttpOnly `refresh_token` cookie.
   * Concurrent callers share one request. On failure the local session is cleared.
   */
  refresh(): Promise<boolean> {
    refreshing ??= apiRequest<AuthTokens>('/v1/identity/auth/refresh', { method: 'POST', auth: false })
      .then((tokens) => {
        session.start(tokens)
        return true
      })
      .catch(() => {
        save(null)
        return false
      })
      .finally(() => {
        refreshing = null
      })
    return refreshing
  },

  subscribe(listener: () => void) {
    listeners.add(listener)
    return () => listeners.delete(listener)
  },
}

// Another tab signed in or out → follow it.
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (event) => {
    if (event.key === STORAGE_KEY) {
      current = load()
      listeners.forEach((listener) => listener())
    }
  })
}

/** React hook: the current session (null when signed out). */
export function useSession() {
  return useSyncExternalStore(session.subscribe, session.get, () => null)
}
