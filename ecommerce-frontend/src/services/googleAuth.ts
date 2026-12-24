/**
 * Loader for Google Identity Services (`https://accounts.google.com/gsi/client`).
 * Used for customer Google sign-in via ID tokens verified by `POST /api/v1/identity/auth/google`.
 */

const GIS_SCRIPT_SRC = 'https://accounts.google.com/gsi/client'

export interface GoogleCredentialResponse {
  credential: string
  select_by?: string
}

export interface GoogleIdConfiguration {
  client_id: string
  callback: (response: GoogleCredentialResponse) => void
  cancel_on_tap_outside?: boolean
}

export interface GsiButtonConfiguration {
  type?: 'standard' | 'icon'
  theme?: 'outline' | 'filled_blue' | 'filled_black'
  size?: 'large' | 'medium' | 'small'
  text?: 'signin_with' | 'signup_with' | 'continue_with' | 'signin'
  shape?: 'rectangular' | 'pill' | 'circle' | 'square'
  logo_alignment?: 'left' | 'center'
  width?: string
  locale?: string
}

export interface GoogleAccountsId {
  initialize: (config: GoogleIdConfiguration) => void
  renderButton: (parent: HTMLElement, options: GsiButtonConfiguration) => void
}

declare global {
  interface Window {
    google?: {
      accounts?: {
        id?: GoogleAccountsId
      }
    }
  }
}

let loadingPromise: Promise<GoogleAccountsId> | null = null

export function loadGoogleIdentityScript(): Promise<GoogleAccountsId> {
  const existingApi = typeof window !== 'undefined' ? window.google?.accounts?.id : undefined
  if (existingApi) {
    return Promise.resolve(existingApi)
  }

  if (loadingPromise) {
    return loadingPromise
  }

  loadingPromise = new Promise<GoogleAccountsId>((resolve, reject) => {
    const existingScript = document.querySelector<HTMLScriptElement>(`script[src="${GIS_SCRIPT_SRC}"]`)
    const script = existingScript ?? document.createElement('script')

    const handleLoad = () => {
      const api = window.google?.accounts?.id
      if (api) {
        resolve(api)
      } else {
        loadingPromise = null
        reject(new Error('Google Identity Services did not initialize.'))
      }
    }

    const handleError = () => {
      loadingPromise = null
      reject(new Error('Failed to load Google Identity Services script.'))
    }

    script.addEventListener('load', handleLoad, { once: true })
    script.addEventListener('error', handleError, { once: true })

    if (!existingScript) {
      script.src = GIS_SCRIPT_SRC
      script.async = true
      script.defer = true
      document.head.appendChild(script)
    }
  })

  return loadingPromise
}
