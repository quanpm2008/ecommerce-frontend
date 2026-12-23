import type { ApiError as ApiErrorBody } from '../../types'
import { API_BASE_URL } from '../runtimeConfig'
import { session } from '../session'

/**
 * The one place that talks HTTP through gateway-service (/api/v1/**).
 * Every response uses the envelope:
 *   `{ data, meta?, summary? }` on success
 *   `{ error: { code, message, details, requestId } }` on failure.
 */
const BASE_URL = API_BASE_URL

export class ApiError extends Error {
  readonly status: number
  /** Stable code from api specs, e.g. "EMAIL_ALREADY_USED"; "NETWORK_ERROR" when offline. */
  readonly code: string
  readonly details: NonNullable<ApiErrorBody['details']>
  readonly requestId?: string

  constructor(status: number, body: ApiErrorBody) {
    super(body.message)
    this.name = 'ApiError'
    this.status = status
    this.code = body.code
    this.details = body.details ?? []
    this.requestId = body.requestId
  }

  /** `details[].field` → issue list, for field-level validation errors. */
  fieldIssues() {
    return this.details.filter((detail): detail is typeof detail & { field: string } => typeof detail.field === 'string')
  }
}

export type RequestOptions = {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'
  body?: unknown
  /**
   * Send the access token (default true; public/auth endpoints pass false).
   * IMPORTANT: gateway verifies Authorization even on public endpoints — never
   * send an expired/stale token on `auth: false` calls.
   */
  auth?: boolean
  headers?: Record<string, string>
  signal?: AbortSignal
}

export type FullEnvelope<T, M = unknown, S = unknown> = {
  data: T
  meta: M
  summary?: S
  status: number
}

/** Generate a strict canonical UUID for Idempotency-Key headers. */
export function newIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0
    const v = c === 'x' ? r : (r & 0x3) | 0x8
    return v.toString(16)
  })
}

/** Returns the `data` of the envelope (undefined for 204). */
export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  return (await apiRequestFull<T>(path, options)).data
}

/** Like apiRequest, but also returns `meta` (paging, limits). */
export async function apiRequestWithMeta<T, M>(path: string, options: RequestOptions = {}): Promise<{ data: T; meta: M }> {
  const res = await apiRequestFull<T, M>(path, options)
  return { data: res.data, meta: res.meta }
}

/** Returns `data`, `meta`, `summary` (for reviews & settlements), and HTTP `status` (e.g. 200 vs 202). */
export async function apiRequestFull<T, M = unknown, S = unknown>(
  path: string,
  options: RequestOptions = {},
): Promise<FullEnvelope<T, M, S>> {
  const { auth = true } = options
  let refreshedBeforeSend = false
  if (auth && session.isExpired()) {
    refreshedBeforeSend = true
    await session.refresh(session.accessToken() ?? undefined)
  }
  const usedToken = auth ? session.accessToken() : null
  let response = await send(path, options, usedToken)

  // Access token expired or permissions changed → retry with a newer token if already refreshed, else refresh once.
  if (auth && response.status === 401 && usedToken) {
    const code = await peekCode(response)
    if (code === 'TOKEN_EXPIRED' || code === 'TOKEN_STALE' || code === 'UNAUTHENTICATED') {
      const latestToken = session.accessToken()
      if (latestToken && latestToken !== usedToken) {
        response = await send(path, options, latestToken)
      } else if (!refreshedBeforeSend && (await session.refresh(usedToken))) {
        const nextToken = session.accessToken()
        if (nextToken && nextToken !== usedToken) {
          response = await send(path, options, nextToken)
        }
      }
    }
  }

  return parse<T, M, S>(response)
}

/** Build a query string omitting undefined / empty values; arrays repeat the key. */
export function buildQuery(params: Record<string, string | number | boolean | readonly (string | number)[] | undefined | null>): string {
  const search = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === '') continue
    if (Array.isArray(value)) {
      for (const item of value) {
        if (item !== undefined && item !== null && item !== '') search.append(key, String(item))
      }
    } else {
      search.set(key, String(value))
    }
  }
  const str = search.toString()
  return str ? `?${str}` : ''
}

/** Direct browser PUT to an S3/SeaweedFS presigned upload URL. */
export async function uploadToPresignedUrl(uploadUrl: string, file: File): Promise<void> {
  let response: Response
  try {
    response = await fetch(uploadUrl, {
      method: 'PUT',
      headers: {
        'Content-Type': file.type || 'application/octet-stream',
      },
      body: file,
    })
  } catch {
    throw new ApiError(0, { code: 'NETWORK_ERROR', message: 'Không tải được tệp lên bộ lưu trữ.' })
  }
  if (!response.ok) {
    throw new ApiError(response.status, {
      code: 'UPLOAD_FAILED',
      message: `Tải tệp lên thất bại (${response.status}).`,
    })
  }
}

async function send(path: string, options: RequestOptions, token: string | null) {
  const headers: Record<string, string> = { Accept: 'application/json', ...options.headers }
  if (options.body !== undefined) headers['Content-Type'] = 'application/json'
  if (token) headers.Authorization = `Bearer ${token}`
  try {
    return await fetch(`${BASE_URL}${path}`, {
      method: options.method ?? (options.body === undefined ? 'GET' : 'POST'),
      headers,
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
      credentials: 'include',
      signal: options.signal,
    })
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') throw error
    throw new ApiError(0, { code: 'NETWORK_ERROR', message: 'Không kết nối được máy chủ.' })
  }
}

async function peekCode(response: Response) {
  try {
    return ((await response.clone().json()) as { error?: ApiErrorBody }).error?.code
  } catch {
    return undefined
  }
}

async function parse<T, M, S>(response: Response): Promise<FullEnvelope<T, M, S>> {
  if (response.status === 204) {
    return { data: undefined as T, meta: undefined as M, status: 204 }
  }
  let body: { data?: T; meta?: M; summary?: S; error?: ApiErrorBody } | undefined
  try {
    body = await response.json()
  } catch {
    body = undefined
  }
  if (response.ok) {
    return { data: body?.data as T, meta: body?.meta as M, summary: body?.summary, status: response.status }
  }
  throw new ApiError(
    response.status,
    body?.error ?? { code: response.status >= 500 ? 'INTERNAL_ERROR' : 'UNKNOWN', message: response.statusText },
  )
}
