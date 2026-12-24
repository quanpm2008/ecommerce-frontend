import { useEffect, useRef, useState } from 'react'
import { loadGoogleIdentityScript } from '../../../services/googleAuth'
import { useTheme } from '../../../services/theme'
import { cn } from '../../../utils/cn'

type GoogleSignInButtonProps = {
  clientId: string
  text?: 'signin_with' | 'signup_with' | 'continue_with'
  disabled?: boolean
  loading?: boolean
  onCredential: (idToken: string) => void | Promise<void>
  onError?: (message: string) => void
}

function clampGoogleButtonWidth(width: number): number {
  return Math.min(400, Math.max(200, Math.floor(width)))
}

export default function GoogleSignInButton({
  clientId,
  text = 'signin_with',
  disabled = false,
  loading = false,
  onCredential,
  onError,
}: GoogleSignInButtonProps) {
  const { isDark } = useTheme()
  const wrapperRef = useRef<HTMLDivElement>(null)
  const buttonHostRef = useRef<HTMLDivElement>(null)
  const onCredentialRef = useRef(onCredential)
  const onErrorRef = useRef(onError)
  const [buttonWidth, setButtonWidth] = useState(376)

  useEffect(() => {
    onCredentialRef.current = onCredential
    onErrorRef.current = onError
  })

  useEffect(() => {
    const element = wrapperRef.current
    if (!element) return

    const updateWidth = (rawWidth: number) => {
      if (rawWidth <= 0) return
      const next = clampGoogleButtonWidth(rawWidth)
      setButtonWidth((current) => (current === next ? current : next))
    }

    const observer = new ResizeObserver((entries) => {
      const entry = entries[0]
      if (entry) updateWidth(entry.contentRect.width)
    })
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    let cancelled = false

    loadGoogleIdentityScript()
      .then((googleId) => {
        if (cancelled || !buttonHostRef.current) return
        googleId.initialize({
          client_id: clientId,
          callback: (res) => {
            if (res.credential) {
              void onCredentialRef.current(res.credential)
            } else {
              onErrorRef.current?.('Không nhận được mã xác thực từ Google. Vui lòng thử lại.')
            }
          },
          cancel_on_tap_outside: true,
        })
        buttonHostRef.current.innerHTML = ''
        googleId.renderButton(buttonHostRef.current, {
          type: 'standard',
          theme: isDark ? 'filled_black' : 'outline',
          size: 'large',
          text,
          shape: 'rectangular',
          logo_alignment: 'left',
          locale: 'vi',
          width: String(buttonWidth),
        })
      })
      .catch(() => {
        if (!cancelled) {
          onErrorRef.current?.('Không tải được dịch vụ đăng nhập Google. Vui lòng thử lại.')
        }
      })

    return () => {
      cancelled = true
    }
  }, [clientId, isDark, text, buttonWidth])

  return (
    <div
      ref={wrapperRef}
      className={cn('flex w-full flex-col items-center gap-2', (disabled || loading) && 'pointer-events-none opacity-60')}
    >
      {/* Google's GIS iframe uses a light document color-scheme; matching it avoids an opaque white frame in dark mode. */}
      <div
        ref={buttonHostRef}
        style={{ colorScheme: 'light' }}
        className="flex min-h-[44px] w-full justify-center"
      />
      {loading && <p className="text-small text-text-2">Đang xác thực với Google…</p>}
    </div>
  )
}
