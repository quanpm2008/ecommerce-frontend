export type AuthAppRole = 'customer' | 'seller' | 'admin'

export type PendingProductAction = {
  type: 'add-to-cart' | 'buy-now'
  productId: string
  quantity: number
  createdAt: number
}

const HOME_PATH: Record<AuthAppRole, string> = {
  customer: '/',
  seller: '/seller',
  admin: '/admin',
}

const AUTH_PATHS = new Set([
  '/login',
  '/register',
  '/forgot-password',
  '/reset-password',
  '/seller/login',
  '/seller/register',
  '/seller/forgot-password',
  '/seller/reset-password',
  '/admin/login',
  '/admin/forgot-password',
  '/admin/reset-password',
])

const PENDING_ACTION_KEY = 'san.pendingProductAction'
const PENDING_ACTION_TTL_MS = 15 * 60_000

/**
 * Validates an in-app return path for a given role to prevent open redirects,
 * auth-page redirect loops, and cross-role path jumps.
 */
export function sanitizeReturnTo(candidate: string | null | undefined, role: AuthAppRole): string {
  const home = HOME_PATH[role]
  if (!candidate || !candidate.startsWith('/') || candidate.startsWith('//')) {
    return home
  }

  const pathname = candidate.split(/[?#]/, 1)[0] || '/'
  if (AUTH_PATHS.has(pathname)) {
    return home
  }

  if (role === 'seller') {
    return pathname === '/seller' || pathname.startsWith('/seller/') ? candidate : home
  }
  if (role === 'admin') {
    return pathname === '/admin' || pathname.startsWith('/admin/') ? candidate : home
  }

  if (
    pathname === '/seller' ||
    pathname.startsWith('/seller/') ||
    pathname === '/admin' ||
    pathname.startsWith('/admin/')
  ) {
    return home
  }
  return candidate
}

/** Appends `?redirect=...` to an auth URL when `returnTo` points beyond the role home page. */
export function buildAuthHref(
  authPath: string,
  returnTo?: string | null,
  role: AuthAppRole = 'customer',
): string {
  const safe = sanitizeReturnTo(returnTo, role)
  if (safe === HOME_PATH[role]) {
    return authPath
  }
  const sep = authPath.includes('?') ? '&' : '?'
  return `${authPath}${sep}redirect=${encodeURIComponent(safe)}`
}

export function savePendingProductAction(action: Omit<PendingProductAction, 'createdAt'>): void {
  try {
    const payload: PendingProductAction = {
      ...action,
      createdAt: Date.now(),
    }
    window.sessionStorage.setItem(PENDING_ACTION_KEY, JSON.stringify(payload))
  } catch {
    // Storage blocked (private mode)
  }
}

export function peekPendingProductAction(): PendingProductAction | null {
  try {
    const raw = window.sessionStorage.getItem(PENDING_ACTION_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<PendingProductAction>
    if (
      (parsed.type !== 'add-to-cart' && parsed.type !== 'buy-now') ||
      typeof parsed.productId !== 'string' ||
      typeof parsed.quantity !== 'number' ||
      typeof parsed.createdAt !== 'number' ||
      Date.now() - parsed.createdAt > PENDING_ACTION_TTL_MS
    ) {
      window.sessionStorage.removeItem(PENDING_ACTION_KEY)
      return null
    }
    return parsed as PendingProductAction
  } catch {
    try {
      window.sessionStorage.removeItem(PENDING_ACTION_KEY)
    } catch {
      // Ignore storage failures
    }
    return null
  }
}

export function consumePendingProductAction(productId: string): PendingProductAction | null {
  const pending = peekPendingProductAction()
  if (!pending || pending.productId !== productId) return null
  try {
    window.sessionStorage.removeItem(PENDING_ACTION_KEY)
  } catch {
    // Ignore storage failures
  }
  return pending
}

export function clearPendingProductAction(productId?: string): void {
  try {
    if (!productId) {
      window.sessionStorage.removeItem(PENDING_ACTION_KEY)
      return
    }
    const raw = window.sessionStorage.getItem(PENDING_ACTION_KEY)
    if (!raw) return
    const parsed = JSON.parse(raw) as Partial<PendingProductAction>
    if (parsed.productId === productId) {
      window.sessionStorage.removeItem(PENDING_ACTION_KEY)
    }
  } catch {
    // Ignore storage failures
  }
}
