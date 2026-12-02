import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'

/**
 * Dev server on :5173 — matches backend defaults for:
 * - gateway.cors.allowed-origins (http://localhost:5173)
 * - identity.session-cookie.allowed-origins (http://localhost:5173)
 * - identity.password-reset.link-base (http://localhost:5173/reset-password)
 * - identity.seller-reapplication.link-base (http://localhost:5173/seller/reapply)
 * - payment-simulator return URL (http://localhost:5173/checkout/{sessionId})
 *
 * All `/api/**` calls proxy to gateway-service (:8081) on the same origin so
 * HttpOnly refresh cookies work without cross-origin friction.
 */
const GATEWAY_URL = process.env.GATEWAY_URL ?? 'http://localhost:8081'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    strictPort: true,
    proxy: {
      '/api': { target: GATEWAY_URL, changeOrigin: true },
    },
  },
})
