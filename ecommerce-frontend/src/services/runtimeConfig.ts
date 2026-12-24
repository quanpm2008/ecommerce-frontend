/**
 * Settings read when the page loads, not when the bundle is built, so one image serves every environment.
 * In the nginx image, docker/40-runtime-config.sh writes `/runtime-config.js` from the container's environment
 * (API_BASE_URL, MEDIA_PUBLIC_BASE_URL, GOOGLE_CLIENT_ID). In dev, `public/runtime-config.js` is empty and the VITE_* values apply.
 */
type RuntimeConfig = {
  apiBaseUrl?: string
  mediaPublicBaseUrl?: string
  googleClientId?: string
}

declare global {
  interface Window {
    __RUNTIME_CONFIG__?: RuntimeConfig
  }
}

const runtime: RuntimeConfig = (typeof window !== 'undefined' && window.__RUNTIME_CONFIG__) || {}

const pick = (...values: (string | undefined)[]) => values.find((value) => value && value.trim() !== '')

export const API_BASE_URL = (pick(runtime.apiBaseUrl, import.meta.env.VITE_API_BASE_URL) ?? '/api').replace(/\/$/, '')

export const MEDIA_PUBLIC_BASE_URL = (
  pick(runtime.mediaPublicBaseUrl, import.meta.env.VITE_MEDIA_PUBLIC_BASE_URL) ?? 'http://localhost:8333/ecommerce-media'
).replace(/\/$/, '')

export const GOOGLE_CLIENT_ID = (pick(runtime.googleClientId, import.meta.env.VITE_GOOGLE_CLIENT_ID) ?? '').trim()
