import {
  IconArrowsDiagonal,
  IconBook,
  IconHistory,
  IconLogin,
  IconMessageChatbot,
  IconMessagePlus,
  IconMinimize,
  IconSearch,
  IconSend2,
  IconShieldCheck,
  IconSparkles,
  IconX,
} from '@tabler/icons-react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useId, useRef, useState } from 'react'
import { useLocation } from 'react-router'
import Alert from '../../../components/ui/Alert'
import AppLink from '../../../components/ui/AppLink'
import Button from '../../../components/ui/Button'
import { buttonClasses } from '../../../components/ui/button-styles'
import Tag, { type TagTone } from '../../../components/ui/Tag'
import * as assistantApi from '../../../services/api/assistant'
import * as catalogApi from '../../../services/api/catalog'
import { ApiError } from '../../../services/api/client'
import { useSession } from '../../../services/session'
import type { ChatResponse } from '../../../types'
import { cn } from '../../../utils/cn'
import { loadRecentlyViewed } from '../../../utils/recentlyViewed'
import { getSuggestedPrompts } from '../prompts'
import {
  clearTurnRichMeta,
  loadStoredSessionId,
  loadTurnRichMeta,
  saveStoredSessionId,
  saveTurnRichMeta,
} from '../storage'
import type { ChatMessageItem } from '../types'
import AssistantHistoryPanel from './AssistantHistoryPanel'
import AssistantMarkdown from './AssistantMarkdown'
import AssistantProductCard from './AssistantProductCard'

const MAX_MESSAGE_CHARS = 500
const PRODUCT_DETAIL_PATH_RE = /^\/products\/([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12})(?:\/|$)/

function extractCurrentProductId(pathname: string): string | null {
  const match = PRODUCT_DETAIL_PATH_RE.exec(pathname)
  return match ? match[1] : null
}

type AssistantErrorState = {
  message: string
  retryText?: string
  needLogin?: boolean
}

export default function AssistantWidget({ portal = 'storefront' }: { portal?: 'storefront' | 'seller' }) {
  const current = useSession()
  const profile = current?.profile
  const accountType = current?.accountType ?? profile?.accountType

  // BE ADR 0005: only CUSTOMER and SELLER may use the assistant; ADMIN receives 403.
  if (accountType === 'ADMIN') {
    return null
  }

  const userId = profile?.userId ?? null
  const role: 'GUEST' | 'CUSTOMER' | 'SELLER' = !profile
    ? 'GUEST'
    : accountType === 'SELLER'
      ? 'SELLER'
      : 'CUSTOMER'

  return <AssistantWidgetSession key={userId ?? 'guest'} userId={userId} role={role} portal={portal} />
}

function AssistantWidgetSession({
  userId,
  role,
  portal,
}: {
  userId: string | null
  role: 'GUEST' | 'CUSTOMER' | 'SELLER'
  portal: 'storefront' | 'seller'
}) {
  const location = useLocation()
  const dialogId = useId()
  const queryClient = useQueryClient()
  const [open, setOpen] = useState(false)
  const [expanded, setExpanded] = useState(false)
  const [view, setView] = useState<'chat' | 'history'>('chat')
  const [sessionId, setSessionId] = useState<string | null>(() => (userId ? loadStoredSessionId(userId) : null))
  const [messages, setMessages] = useState<ChatMessageItem[]>([])
  const [draft, setDraft] = useState('')
  const [sending, setSending] = useState(false)
  const [hydratedSessionId, setHydratedSessionId] = useState<string | null>(null)
  const [error, setError] = useState<AssistantErrorState | null>(null)
  const [deletingSessionId, setDeletingSessionId] = useState<string | null>(null)
  const [deleteError, setDeleteError] = useState<string | null>(null)
  const hydratedAttemptRef = useRef<string | null>(null)
  const listEndRef = useRef<HTMLDivElement>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const abortRef = useRef<AbortController | null>(null)

  const hydrating = Boolean(
    open && view === 'chat' && userId && sessionId && hydratedSessionId !== sessionId && messages.length === 0,
  )

  const sessionsQuery = useQuery({
    queryKey: ['assistant', 'sessions', userId, role],
    queryFn: ({ signal }) => assistantApi.listChatSessions({ page: 1, size: 50 }, signal),
    enabled: open && role !== 'GUEST' && Boolean(userId) && view === 'history',
    staleTime: 10_000,
    retry: false,
  })

  const catalogSample = useQuery({
    queryKey: ['catalog', 'products', { page: 1, size: 12, sort: 'createdAt,desc' }],
    queryFn: () => catalogApi.listProducts({ page: 1, size: 12, sort: 'createdAt,desc' }),
    enabled: open && role === 'CUSTOMER' && messages.length === 0,
    staleTime: 5 * 60_000,
    retry: false,
  })

  const loginHref = role === 'SELLER' || portal === 'seller' ? '/seller/login' : '/login'
  const quickPrompts =
    role === 'GUEST'
      ? []
      : getSuggestedPrompts({
          role,
          pathname: location.pathname,
          products: catalogSample.data?.data ?? [],
        })

  // Hydrate existing session turns from BE the first time the drawer opens with a stored sessionId.
  useEffect(() => {
    if (!open || !userId || !sessionId || hydratedAttemptRef.current === sessionId) return
    let active = true
    const controller = new AbortController()
    hydratedAttemptRef.current = sessionId

    assistantApi
      .getChatSession(sessionId, controller.signal)
      .then((detail) => {
        if (!active) return
        const cachedMeta = loadTurnRichMeta(sessionId)
        let assistantCursor = 0
        const restored: ChatMessageItem[] = detail.turns.map((t, idx) => {
          const isAssistant = t.role === 'ASSISTANT'
          let matchedMeta = undefined
          if (isAssistant && assistantCursor < cachedMeta.length) {
            const candidate = cachedMeta[assistantCursor]
            if (t.content.startsWith(candidate.contentPrefix) || candidate.contentPrefix.startsWith(t.content.slice(0, 60))) {
              matchedMeta = candidate
              assistantCursor++
            }
          }
          return {
            id: `${sessionId}-${idx}-${t.createdAt}`,
            role: isAssistant ? 'ASSISTANT' : 'USER',
            content: t.content,
            tier: t.tier,
            fallback: t.fallback,
            fallbackReason: t.fallbackReason ?? matchedMeta?.fallbackReason ?? null,
            products: t.products && t.products.length > 0 ? t.products : matchedMeta?.products,
            citations: t.citations && t.citations.length > 0 ? t.citations : matchedMeta?.citations,
            createdAt: t.createdAt,
          }
        })
        setMessages((prev) => (prev.length === 0 ? restored : prev))
      })
      .catch((err) => {
        if (!active) return
        if (err instanceof ApiError && err.status === 404) {
          saveStoredSessionId(userId, null)
          clearTurnRichMeta(sessionId)
          setSessionId(null)
          hydratedAttemptRef.current = null
        } else if (!(err instanceof DOMException && err.name === 'AbortError')) {
          setError({ message: 'Không thể tải lại nội dung đoạn chat này. Vui lòng thử lại.' })
        }
      })
      .finally(() => {
        if (active) setHydratedSessionId(sessionId)
      })

    return () => {
      active = false
      controller.abort()
    }
  }, [open, userId, sessionId])

  // Auto-scroll to latest message when drawer opens in chat view or messages update.
  useEffect(() => {
    if (!open || view !== 'chat') return
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    listEndRef.current?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'end' })
  }, [open, view, messages, sending])

  // Focus composer when opening and close on Escape.
  useEffect(() => {
    if (!open) return
    const timer = window.setTimeout(() => textareaRef.current?.focus(), 60)
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !e.isComposing) setOpen(false)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [open])

  // Abort any in-flight request when unmounting.
  useEffect(() => () => abortRef.current?.abort(), [])

  const collectShownProductIds = (items: ChatMessageItem[]): string[] => {
    const ids: string[] = []
    const seen = new Set<string>()
    for (let i = items.length - 1; i >= 0 && ids.length < 10; i--) {
      const prods = items[i].products
      if (!prods) continue
      for (const p of prods) {
        if (!seen.has(p.productId)) {
          seen.add(p.productId)
          ids.push(p.productId)
          if (ids.length >= 10) break
        }
      }
    }
    return ids
  }

  const applyChatResponse = (res: ChatResponse, nextUserMessages: ChatMessageItem[]) => {
    if (userId) {
      saveStoredSessionId(userId, res.sessionId)
    }
    hydratedAttemptRef.current = res.sessionId
    setHydratedSessionId(res.sessionId)
    setSessionId(res.sessionId)
    const assistantMsg: ChatMessageItem = {
      id: `ast-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      role: 'ASSISTANT',
      content: res.answer,
      tier: res.tier,
      fallback: res.fallback,
      fallbackReason: res.fallbackReason,
      products: res.products,
      citations: res.citations,
      suggestedPrompts: res.suggestedPrompts && res.suggestedPrompts.length > 0 ? res.suggestedPrompts : undefined,
      createdAt: new Date().toISOString(),
    }
    const updated = [...nextUserMessages, assistantMsg]
    setMessages(updated)
    saveTurnRichMeta(res.sessionId, updated)
    if (userId) {
      void queryClient.invalidateQueries({ queryKey: ['assistant', 'sessions', userId, role] })
    }
  }

  const sendMessage = async (rawText: string, options?: { skipAppendUser?: boolean }) => {
    if (role === 'GUEST' || !userId || sending) return
    const text = rawText.trim()
    if (!text) return
    if (text.length > MAX_MESSAGE_CHARS) {
      setError({ message: `Tin nhắn tối đa ${MAX_MESSAGE_CHARS} ký tự.` })
      return
    }

    setError(null)
    let nextMessages = messages
    if (!options?.skipAppendUser) {
      const userMsg: ChatMessageItem = {
        id: `usr-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        role: 'USER',
        content: text,
        createdAt: new Date().toISOString(),
      }
      nextMessages = [...messages, userMsg]
      setMessages(nextMessages)
      setDraft('')
    }

    const shownProductIds = collectShownProductIds(messages)
    const currentProductId = extractCurrentProductId(location.pathname)
    const recentlyViewedProductIds =
      role === 'CUSTOMER'
        ? loadRecentlyViewed()
            .map((item) => item.productId)
            .slice(0, 5)
        : []
    abortRef.current?.abort()
    const controller = new AbortController()
    abortRef.current = controller
    setSending(true)

    try {
      const response = await assistantApi.sendChatMessage(
        {
          sessionId,
          message: text,
          shownProductIds,
          currentProductId,
          recentlyViewedProductIds,
        },
        controller.signal,
      )
      applyChatResponse(response, nextMessages)
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return

      // Stale/expired session (6h TTL or deleted) -> transparently clear sessionId and retry once as a new session.
      if (err instanceof ApiError && err.status === 404 && sessionId) {
        saveStoredSessionId(userId, null)
        clearTurnRichMeta(sessionId)
        setSessionId(null)
        hydratedAttemptRef.current = null
        setHydratedSessionId(null)
        try {
          const retried = await assistantApi.sendChatMessage(
            { sessionId: null, message: text, shownProductIds: [], currentProductId, recentlyViewedProductIds },
            controller.signal,
          )
          applyChatResponse(retried, nextMessages)
          return
        } catch (retryErr) {
          setError(mapAssistantError(retryErr, text))
          return
        }
      }

      setError(mapAssistantError(err, text))
    } finally {
      setSending(false)
    }
  }

  const handleStartNewChat = () => {
    abortRef.current?.abort()
    setSending(false)
    setError(null)
    setDraft('')
    setSessionId(null)
    hydratedAttemptRef.current = null
    setHydratedSessionId(null)
    setMessages([])
    setView('chat')
    if (userId) saveStoredSessionId(userId, null)
    window.setTimeout(() => textareaRef.current?.focus(), 40)
  }

  const handleSelectHistorySession = (targetSessionId: string) => {
    if (targetSessionId === sessionId) {
      setView('chat')
      return
    }
    abortRef.current?.abort()
    setSending(false)
    setError(null)
    setDraft('')
    setMessages([])
    hydratedAttemptRef.current = null
    setHydratedSessionId(null)
    setSessionId(targetSessionId)
    setView('chat')
    if (userId) saveStoredSessionId(userId, targetSessionId)
  }

  const handleDeleteHistorySession = async (targetSessionId: string) => {
    if (!userId || deletingSessionId) return
    setDeleteError(null)
    setDeletingSessionId(targetSessionId)
    try {
      await assistantApi.deleteChatSession(targetSessionId)
      clearTurnRichMeta(targetSessionId)
      if (targetSessionId === sessionId) {
        abortRef.current?.abort()
        setSending(false)
        setError(null)
        setSessionId(null)
        hydratedAttemptRef.current = null
        setHydratedSessionId(null)
        setMessages([])
        saveStoredSessionId(userId, null)
      }
      await queryClient.invalidateQueries({ queryKey: ['assistant', 'sessions', userId, role] })
    } catch {
      setDeleteError('Không thể xóa đoạn chat lúc này. Vui lòng thử lại.')
    } finally {
      setDeletingSessionId(null)
    }
  }

  const closeOnMobileNavigate = () => {
    if (typeof window !== 'undefined' && window.innerWidth < 640) {
      setOpen(false)
    }
  }

  return (
    <>
      {!open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-expanded={false}
          aria-controls={dialogId}
          aria-label="Mở Trợ lý sàn."
          className="fixed bottom-5 right-5 z-40 flex h-12 cursor-pointer items-center gap-2.5 rounded-full border border-white/10 bg-[#18181b] pl-2.5 pr-4 text-small font-semibold text-white drop-shadow-card transition duration-200 hover:-translate-y-0.5 hover:bg-[#27272a] dark:border-line-strong dark:bg-[#26262e] dark:hover:bg-[#32323c]"
        >
          <span className="flex size-7 items-center justify-center rounded-full bg-[var(--color-hero)] text-[#18181b]">
            <IconMessageChatbot aria-hidden size={17} stroke={2} />
          </span>
          <span>Trợ lý sàn.</span>
        </button>
      )}

      {open && (
        <section
          id={dialogId}
          role="dialog"
          aria-label="Trợ lý mua sắm & chính sách sàn."
          className={cn(
            'fixed bottom-3 right-3 z-50 flex flex-col overflow-hidden rounded-2xl border border-line bg-surface drop-shadow-card sm:bottom-5 sm:right-5',
            'h-[min(640px,calc(100vh-24px))] w-[calc(100vw-24px)]',
            expanded ? 'sm:h-[min(720px,calc(100vh-40px))] sm:w-[520px]' : 'sm:h-[min(620px,calc(100vh-88px))] sm:w-[408px]',
          )}
        >
          {/* Header */}
          <header className="flex shrink-0 items-center justify-between gap-2 border-b border-line bg-surface px-4 py-3">
            <div className="flex min-w-0 items-center gap-2.5">
              <span
                aria-hidden
                className="flex size-8 shrink-0 items-center justify-center rounded-[8px] bg-[#18181b] text-[var(--color-hero)]"
              >
                <IconMessageChatbot size={18} stroke={2} />
              </span>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <h2 className="truncate text-[14.5px] font-bold leading-tight text-text">Trợ lý sàn.</h2>
                  {role === 'SELLER' ? (
                    <Tag tone="green">Người bán</Tag>
                  ) : role === 'CUSTOMER' ? (
                    <Tag tone="hero">Khách hàng</Tag>
                  ) : null}
                </div>
                <p className="mt-0.5 flex items-center gap-1.5 truncate text-[11.5px] text-text-3">
                  <span aria-hidden className="size-1.5 rounded-full bg-accent" />
                  Tìm sản phẩm &amp; tra cứu chính sách
                </p>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-1">
              {role !== 'GUEST' && (
                <button
                  type="button"
                  onClick={() => setView((v) => (v === 'history' ? 'chat' : 'history'))}
                  title="Lịch sử đoạn chat"
                  aria-label="Lịch sử đoạn chat"
                  aria-pressed={view === 'history'}
                  className={cn(
                    'flex size-8 cursor-pointer items-center justify-center rounded-lg transition-colors',
                    view === 'history'
                      ? 'bg-[var(--color-hero-soft)] text-accent-dark ring-1 ring-[var(--color-hero-border)]'
                      : 'text-text-3 hover:bg-soft hover:text-text',
                  )}
                >
                  <IconHistory size={17} />
                </button>
              )}
              {role !== 'GUEST' && (messages.length > 0 || sessionId || view === 'history') && (
                <button
                  type="button"
                  onClick={handleStartNewChat}
                  title="Đoạn chat mới"
                  aria-label="Đoạn chat mới"
                  className="flex size-8 cursor-pointer items-center justify-center rounded-lg text-text-3 transition-colors hover:bg-soft hover:text-text"
                >
                  <IconMessagePlus size={17} />
                </button>
              )}
              <button
                type="button"
                onClick={() => setExpanded((v) => !v)}
                title={expanded ? 'Thu gọn khung' : 'Mở rộng khung'}
                aria-label={expanded ? 'Thu gọn khung chat' : 'Mở rộng khung chat'}
                className="hidden size-8 cursor-pointer items-center justify-center rounded-lg text-text-3 transition-colors hover:bg-soft hover:text-text sm:flex"
              >
                {expanded ? <IconMinimize size={17} /> : <IconArrowsDiagonal size={17} />}
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                title="Đóng"
                aria-label="Đóng trợ lý"
                className="flex size-8 cursor-pointer items-center justify-center rounded-lg text-text-3 transition-colors hover:bg-soft hover:text-text"
              >
                <IconX size={18} />
              </button>
            </div>
          </header>

          {/* Body */}
          {role === 'GUEST' ? (
            <GuestSignInBody
              loginHref={loginHref}
              returnTo={location.pathname + location.search}
              onClose={() => setOpen(false)}
            />
          ) : view === 'history' ? (
            <AssistantHistoryPanel
              sessions={sessionsQuery.data?.data ?? []}
              totalItems={sessionsQuery.data?.meta?.totalItems ?? 0}
              activeSessionId={sessionId}
              loading={sessionsQuery.isLoading}
              error={sessionsQuery.isError ? 'Không tải được danh sách đoạn chat.' : null}
              deletingId={deletingSessionId}
              deleteError={deleteError}
              onBackToChat={() => setView('chat')}
              onNewChat={handleStartNewChat}
              onRetry={() => void sessionsQuery.refetch()}
              onSelectSession={handleSelectHistorySession}
              onDeleteSession={(id) => void handleDeleteHistorySession(id)}
              onDismissDeleteError={() => setDeleteError(null)}
            />
          ) : (
            <>
              <div className="flex-1 overflow-y-auto bg-bg px-3.5 py-4">
                {hydrating ? (
                  <div aria-busy className="flex flex-col gap-3">
                    <div className="ml-auto h-10 w-3/5 animate-pulse rounded-2xl bg-soft-2" />
                    <div className="h-24 w-4/5 animate-pulse rounded-2xl border border-line bg-surface" />
                  </div>
                ) : messages.length === 0 ? (
                  <WelcomeView
                    role={role}
                    prompts={quickPrompts}
                    onSelectPrompt={(q) => void sendMessage(q)}
                  />
                ) : (
                  <div className="flex flex-col gap-3.5">
                    {messages.map((msg, idx) => (
                      <MessageBubble
                        key={msg.id}
                        msg={msg}
                        isLatest={idx === messages.length - 1 && !sending}
                        onSelectPrompt={(q) => void sendMessage(q)}
                        onNavigate={closeOnMobileNavigate}
                      />
                    ))}

                    {sending && (
                      <div className="flex items-start gap-2">
                        <div className="flex items-center gap-2 rounded-2xl rounded-bl-sm border border-line bg-surface px-3.5 py-2.5 text-small text-text-3 shadow-[0_2px_8px_rgba(24,24,27,0.04)]">
                          <span className="flex gap-1" aria-hidden>
                            <span className="size-1.5 animate-bounce rounded-full bg-accent [animation-delay:-0.2s]" />
                            <span className="size-1.5 animate-bounce rounded-full bg-accent [animation-delay:-0.1s]" />
                            <span className="size-1.5 animate-bounce rounded-full bg-accent" />
                          </span>
                          <span>Đang tra cứu thông tin…</span>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {error && (
                  <Alert tone="danger" className="mt-3 flex flex-col gap-2 bg-danger-soft">
                    <p>{error.message}</p>
                    <div className="flex flex-wrap items-center gap-2">
                      {error.retryText && (
                        <Button
                          variant="secondary"
                          size="s"
                          onClick={() => void sendMessage(error.retryText!, { skipAppendUser: true })}
                        >
                          Thử lại
                        </Button>
                      )}
                      {error.needLogin && (
                        <AppLink
                          href={loginHref}
                          state={{ from: location.pathname + location.search }}
                          className={buttonClasses({ variant: 'primary', size: 's' })}
                        >
                          Đăng nhập lại
                        </AppLink>
                      )}
                    </div>
                  </Alert>
                )}

                <div ref={listEndRef} />
              </div>

              {/* Composer */}
              <form
                className="shrink-0 border-t border-line bg-surface p-3"
                onSubmit={(e) => {
                  e.preventDefault()
                  void sendMessage(draft)
                }}
              >
                <div className="flex items-end gap-2 rounded-xl border border-line-strong bg-bg px-3 py-2 transition-colors focus-within:border-text focus-within:bg-surface">
                  <textarea
                    ref={textareaRef}
                    rows={1}
                    maxLength={MAX_MESSAGE_CHARS}
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                        e.preventDefault()
                        void sendMessage(draft)
                      }
                    }}
                    placeholder={
                      role === 'SELLER'
                        ? 'Hỏi về hoa hồng 5%, rút tiền, hạn giao 7 ngày…'
                        : 'Tìm sản phẩm theo giá, hỏi hủy đơn, hoàn tiền…'
                    }
                    aria-label="Nhập câu hỏi cho trợ lý"
                    className="max-h-24 min-h-[24px] flex-1 resize-none bg-transparent text-small text-text outline-none placeholder:text-text-3"
                  />
                  <Button
                    type="submit"
                    variant="dark"
                    size="s"
                    disabled={sending || draft.trim().length === 0}
                    loading={sending}
                    aria-label="Gửi tin nhắn"
                    className="size-8 shrink-0 px-0"
                    icon={sending ? undefined : <IconSend2 size={16} />}
                  />
                </div>
                <div className="mt-1.5 flex items-center justify-between gap-2 px-0.5 text-[11px] text-text-3">
                  <span>Enter để gửi · Shift+Enter xuống dòng</span>
                  {draft.length > 350 && (
                    <span className={cn('tabular-nums', draft.length >= MAX_MESSAGE_CHARS && 'font-medium text-danger')}>
                      {draft.length}/{MAX_MESSAGE_CHARS}
                    </span>
                  )}
                </div>
              </form>
            </>
          )}
        </section>
      )}
    </>
  )
}

function GuestSignInBody({
  loginHref,
  returnTo,
  onClose,
}: {
  loginHref: string
  returnTo: string
  onClose: () => void
}) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-4 bg-bg p-6 text-center">
      <div aria-hidden="true" className="relative flex size-20 items-center justify-center">
        <span className="absolute inset-0 rounded-full border border-dashed border-[var(--color-hero-border)] bg-[var(--color-hero-soft)]" />
        <span className="absolute -right-0.5 top-1 size-3.5 rounded-full bg-[var(--color-hero)] ring-2 ring-surface" />
        <span className="relative flex size-12 items-center justify-center rounded-2xl bg-surface text-accent shadow-[0_4px_12px_rgba(24,24,27,0.06)] ring-1 ring-line">
          <IconSparkles size={24} />
        </span>
      </div>

      <div className="flex flex-col gap-1.5">
        <h3 className="text-h3 text-text">Đăng nhập để trò chuyện với Trợ lý sàn.</h3>
        <p className="max-w-[300px] text-small text-text-2">
          Tìm sản phẩm theo ngân sách tiếng Việt, so sánh lựa chọn và tra cứu nhanh chính sách đặt hàng, hủy đơn, hoàn tiền.
        </p>
      </div>

      <div className="flex w-full max-w-[260px] flex-col gap-2 pt-1">
        <AppLink
          href={loginHref}
          state={{ from: returnTo }}
          onClick={onClose}
          className={buttonClasses({ variant: 'primary', size: 'm', block: true })}
        >
          <IconLogin size={17} />
          Đăng nhập ngay
        </AppLink>
      </div>
    </div>
  )
}

function WelcomeView({
  role,
  prompts,
  onSelectPrompt,
}: {
  role: 'CUSTOMER' | 'SELLER'
  prompts: string[]
  onSelectPrompt: (prompt: string) => void
}) {
  return (
    <div className="flex flex-col gap-4">
      <div className="rounded-2xl border border-[var(--color-hero-border)] bg-[var(--color-hero-soft)] p-4">
        <div className="flex items-start gap-3">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-[var(--color-hero)] text-[#18181b]">
            <IconSparkles size={18} />
          </span>
          <div className="min-w-0">
            <p className="text-small font-semibold text-text">
              {role === 'SELLER' ? 'Xin chào Người bán!' : 'Xin chào! Tôi có thể giúp gì hôm nay?'}
            </p>
            <p className="mt-1 text-caption leading-relaxed text-text-2">
              {role === 'SELLER'
                ? 'Hỏi nhanh về hoa hồng 5%, điều kiện rút tiền về ví, hạn giao hàng 7 ngày hoặc hủy đơn.'
                : 'Tìm sản phẩm theo tên và mức giá (vd: "tìm sản phẩm mới nhất") hoặc hỏi quy định đặt hàng, hủy đơn, hoàn tiền.'}
            </p>
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <p className="px-0.5 text-caption font-medium text-text-3">Gợi ý nhanh</p>
        <div className="flex flex-wrap gap-1.5">
          {prompts.map((prompt) => (
            <button
              key={prompt}
              type="button"
              onClick={() => onSelectPrompt(prompt)}
              className="cursor-pointer rounded-full border border-line bg-surface px-3 py-1.5 text-left text-caption font-medium text-text-2 transition-colors hover:border-accent/40 hover:bg-[var(--color-hero-soft)] hover:text-text"
            >
              {prompt}
            </button>
          ))}
        </div>
      </div>

      <div className="rounded-xl border border-line bg-surface px-3.5 py-2.5 text-caption text-text-3">
        Chỉ tra cứu dữ liệu công khai &amp; chính sách — không hỗ trợ đặt hay hủy đơn hộ.
      </div>
    </div>
  )
}

function MessageBubble({
  msg,
  isLatest,
  onSelectPrompt,
  onNavigate,
}: {
  msg: ChatMessageItem
  isLatest: boolean
  onSelectPrompt: (prompt: string) => void
  onNavigate: () => void
}) {
  if (msg.role === 'USER') {
    return (
      <div className="flex justify-end">
        <div className="max-w-[84%] whitespace-pre-wrap break-words rounded-2xl rounded-br-sm bg-[#18181b] px-3.5 py-2.5 text-small leading-relaxed text-white dark:bg-[#2a2a34] dark:text-text">
          {msg.content}
        </div>
      </div>
    )
  }

  const badge = getTurnBadge(msg.tier, msg.fallback, msg.fallbackReason)
  const products = msg.products ?? []
  const citations = msg.citations ?? []
  const suggestedPrompts = isLatest ? (msg.suggestedPrompts ?? []) : []

  return (
    <div className="flex flex-col items-start gap-1.5">
      <div className="w-full max-w-[94%] rounded-2xl rounded-bl-sm border border-line bg-surface px-3.5 py-3 shadow-[0_2px_8px_rgba(24,24,27,0.04)]">
        {badge && (
          <div className="mb-2 flex items-center justify-between gap-2">
            <Tag tone={badge.tone} icon={badge.icon}>
              {badge.label}
            </Tag>
          </div>
        )}

        <AssistantMarkdown content={msg.content} />

        {products.length > 0 && (
          <div className="mt-3 flex flex-col gap-2 border-t border-line pt-2.5">
            {products.map((product, idx) => (
              <AssistantProductCard
                key={product.productId}
                product={product}
                index={idx + 1}
                onNavigate={onNavigate}
              />
            ))}
          </div>
        )}

        {citations.length > 0 && (
          <div className="mt-3 flex flex-col gap-1.5 border-t border-line pt-2.5">
            <span className="text-[11px] font-medium text-text-3">Căn cứ chính sách</span>
            <div className="flex flex-wrap gap-1.5">
              {citations.map((citation) =>
                citation.url?.startsWith('/chinh-sach') ? (
                  <AppLink
                    key={citation.policyId}
                    href={citation.url}
                    onClick={onNavigate}
                    className="inline-flex max-w-full items-center gap-1 rounded-lg border border-[var(--color-hero-border)] bg-[var(--color-hero-soft)] px-2.5 py-1 text-[11.5px] font-medium text-accent-dark transition-colors hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                  >
                    <IconBook aria-hidden size={13} className="shrink-0" />
                    <span className="truncate">{citation.title}</span>
                  </AppLink>
                ) : (
                  <span
                    key={citation.policyId}
                    className="inline-flex max-w-full items-center gap-1 rounded-lg border border-[var(--color-hero-border)] bg-[var(--color-hero-soft)] px-2.5 py-1 text-[11.5px] font-medium text-accent-dark"
                  >
                    <IconBook aria-hidden size={13} className="shrink-0" />
                    <span className="truncate">{citation.title}</span>
                  </span>
                ),
              )}
            </div>
          </div>
        )}
      </div>

      {suggestedPrompts.length > 0 && (
        <div className="flex max-w-[94%] flex-wrap gap-1.5 pt-0.5">
          {suggestedPrompts.map((prompt) => (
            <button
              key={prompt}
              type="button"
              onClick={() => onSelectPrompt(prompt)}
              className="cursor-pointer rounded-full border border-line bg-surface px-3 py-1 text-left text-caption font-medium text-text-2 transition-colors hover:border-accent/40 hover:bg-[var(--color-hero-soft)] hover:text-text"
            >
              {prompt}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

function getTurnBadge(
  tier?: string | null,
  fallback?: boolean,
  fallbackReason?: string | null,
): { label: string; tone: TagTone; icon?: React.ReactNode } | null {
  // Spec REQ/assistant.md §2.1: when fallback = true, do NOT label as AI answer.
  if (fallback) {
    if (fallbackReason === 'QUOTA_EXCEEDED') {
      return { label: 'Hết lượt hỏi nâng cao hôm nay', tone: 'warn' }
    }
    if (fallbackReason === 'LLM_DISABLED') {
      return { label: 'Chế độ cơ bản', tone: 'neutral' }
    }
    if (fallbackReason === 'CATALOG_ERROR') {
      return { label: 'Danh mục tạm gián đoạn', tone: 'warn' }
    }
    if (fallbackReason === 'POSTCHECK_REJECTED') {
      return { label: 'Trích dẫn chính sách', tone: 'neutral', icon: <IconBook aria-hidden size={12} className="mr-1" /> }
    }
    return { label: 'Phản hồi dự phòng', tone: 'neutral' }
  }

  switch (tier) {
    case 'TIER_1_GREETING':
      return { label: 'Trợ lý sàn', tone: 'hero', icon: <IconMessageChatbot aria-hidden size={12} className="mr-1" /> }
    case 'TIER_1_POLICY':
      return { label: 'Chính sách chuẩn', tone: 'green', icon: <IconBook aria-hidden size={12} className="mr-1" /> }
    case 'TIER_2_RULE':
      return { label: 'Tìm nhanh', tone: 'neutral', icon: <IconSearch aria-hidden size={12} className="mr-1" /> }
    case 'TIER_3_LLM':
      return { label: 'Gợi ý AI', tone: 'hero', icon: <IconSparkles aria-hidden size={12} className="mr-1" /> }
    case 'TIER_0_BLOCKED':
      return { label: 'Lưu ý phạm vi', tone: 'warn', icon: <IconShieldCheck aria-hidden size={12} className="mr-1" /> }
    default:
      return null
  }
}

function mapAssistantError(err: unknown, retryText: string): AssistantErrorState {
  if (!(err instanceof ApiError)) {
    return { message: 'Không thể gửi yêu cầu lúc này. Vui lòng thử lại.', retryText }
  }
  switch (err.code) {
    case 'RATE_LIMITED':
      return { message: 'Bạn đang gửi tin hơi nhanh (tối đa 10 tin/phút). Vui lòng đợi giây lát rồi thử lại.' }
    case 'SERVICE_UNAVAILABLE':
      return { message: 'Trợ lý AI đang bận xử lý nhiều yêu cầu. Vui lòng thử lại sau ít giây.', retryText }
    case 'ACCOUNT_DISABLED':
      return { message: 'Tài khoản đã bị vô hiệu hóa nên không thể sử dụng trợ lý.' }
    case 'FORBIDDEN':
      return { message: 'Tài khoản hiện tại không có quyền sử dụng trợ lý.' }
    case 'UNAUTHENTICATED':
    case 'TOKEN_EXPIRED':
    case 'TOKEN_STALE':
      return { message: 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.', needLogin: true }
    case 'VALIDATION_ERROR':
      return { message: err.message || `Tin nhắn không hợp lệ (tối đa ${MAX_MESSAGE_CHARS} ký tự).` }
    case 'NETWORK_ERROR':
      return { message: 'Không kết nối được máy chủ. Vui lòng kiểm tra mạng và thử lại.', retryText }
    default:
      return { message: err.message || 'Đã có lỗi xảy ra. Vui lòng thử lại.', retryText }
  }
}
