import { useSyncExternalStore } from 'react'
import type { AccessMode, AuthTokens, RoleCode, UserSelfProfile } from '../types'
import { ApiError, apiRequest } from './api/client'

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
const REFRESH_LOCK_NAME = 'san.session.refresh'
/** Refresh this long before the real expiry to absorb clock skew. */
const EXPIRY_MARGIN_MS = 30_000

type StoredResult = { available: true; value: Session | null } | { available: false; value: null }

function readStored(): StoredResult {
  let raw: string | null
  try {
    raw = localStorage.getItem(STORAGE_KEY)
  } catch {
    return { available: false, value: null }
  }
  try {
    return { available: true, value: raw ? (JSON.parse(raw) as Session) : null }
  } catch {
    return { available: true, value: null }
  }
}

function isSessionExpired(value: Session | null): boolean {
  return !!value && Date.now() >= value.expiresAt - EXPIRY_MARGIN_MS
}

function isAuthRejection(error: unknown): boolean {
  return error instanceof ApiError && (error.status === 401 || error.status === 403)
}

function withRefreshLock<T>(task: () => Promise<T>): Promise<T> {
  if (typeof navigator !== 'undefined' && typeof navigator.locks?.request === 'function') {
    return navigator.locks.request(REFRESH_LOCK_NAME, task)
  }
  return task()
}

const initial = readStored()
let storageUsable = initial.available
let current: Session | null = initial.value
let generation = 0
const listeners = new Set<() => void>()
let refreshing: Promise<boolean> | null = null

function syncFromStorageIfAvailable() {
  if (!storageUsable) return
  const stored = readStored()
  if (!stored.available) {
    storageUsable = false
    return
  }
  const next = stored.value
  if (next?.accessToken !== current?.accessToken || next?.expiresAt !== current?.expiresAt) {
    current = next
    generation += 1
    listeners.forEach((listener) => listener())
  }
}

function save(next: Session | null) {
  current = next
  generation += 1
  try {
    if (next) localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
    else localStorage.removeItem(STORAGE_KEY)
    storageUsable = true
  } catch {
    // Storage blocked (private mode): the session still lives in memory.
    storageUsable = false
  }
  listeners.forEach((listener) => listener())
}

export const session = {
  get: () => current,

  accessToken: () => current?.accessToken ?? null,

  isExpired: () => isSessionExpired(current),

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
   * Coordinates across tabs via Web Locks and re-reads storage inside the lock so
   * rotated refresh tokens are not sent twice. Clears the local session only on
   * auth rejection (401/403), preserving it across transient network/5xx errors.
   */
  refresh(expectedToken?: string): Promise<boolean> {
    if (expectedToken && current && current.accessToken !== expectedToken && !isSessionExpired(current)) {
      return Promise.resolve(true)
    }
    if (refreshing) return refreshing
    const targetToken = expectedToken ?? current?.accessToken ?? null
    refreshing = withRefreshLock(async () => {
      syncFromStorageIfAvailable()
      if (targetToken !== null) {
        if (current && current.accessToken !== targetToken && !isSessionExpired(current)) {
          return true
        }
        if (current === null) {
          return false
        }
      }
      const startGen = generation
      try {
        const tokens = await apiRequest<AuthTokens>('/v1/identity/auth/refresh', { method: 'POST', auth: false })
        if (generation !== startGen) return false
        session.start(tokens)
        return true
      } catch (error) {
        if (generation !== startGen) return false
        if (isAuthRejection(error)) save(null)
        return false
      }
    }).finally(() => {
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
      const stored = readStored()
      storageUsable = stored.available
      if (!stored.available) return
      current = stored.value
      generation += 1
      listeners.forEach((listener) => listener())
    }
  })
}

/** React hook: the current session (null when signed out). */
export function useSession() {
  return useSyncExternalStore(session.subscribe, session.get, () => null)
}
