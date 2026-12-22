import { IconArrowLeft, IconHistory, IconMessagePlus, IconTrash } from '@tabler/icons-react'
import { useState } from 'react'
import Alert from '../../../components/ui/Alert'
import Button from '../../../components/ui/Button'
import Tag from '../../../components/ui/Tag'
import type { SessionSummaryResponse } from '../../../types'
import { cn } from '../../../utils/cn'
import { formatDateTime } from '../../../utils/format'

type AssistantHistoryPanelProps = {
  sessions: SessionSummaryResponse[]
  totalItems: number
  activeSessionId: string | null
  loading: boolean
  error: string | null
  deletingId: string | null
  deleteError: string | null
  onBackToChat: () => void
  onNewChat: () => void
  onRetry: () => void
  onSelectSession: (sessionId: string) => void
  onDeleteSession: (sessionId: string) => void
  onDismissDeleteError: () => void
}

export default function AssistantHistoryPanel({
  sessions,
  totalItems,
  activeSessionId,
  loading,
  error,
  deletingId,
  deleteError,
  onBackToChat,
  onNewChat,
  onRetry,
  onSelectSession,
  onDeleteSession,
  onDismissDeleteError,
}: AssistantHistoryPanelProps) {
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null)

  return (
    <div className="flex flex-1 flex-col overflow-hidden bg-bg">
      {/* Sub-header */}
      <div className="flex shrink-0 items-center justify-between gap-2 border-b border-line bg-surface px-3.5 py-2.5">
        <div className="flex min-w-0 items-center gap-2">
          <button
            type="button"
            onClick={onBackToChat}
            aria-label="Quay lại khung chat"
            className="flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-lg text-text-2 transition-colors hover:bg-soft hover:text-text"
          >
            <IconArrowLeft size={16} />
          </button>
          <div className="min-w-0">
            <h3 className="truncate text-small font-semibold text-text">Lịch sử đoạn chat</h3>
            <p className="truncate text-[11px] text-text-3">
              {loading ? 'Đang tải…' : `Đang lưu ${totalItems}/50 đoạn chat · tối đa 200 tin/đoạn`}
            </p>
          </div>
        </div>

        <Button
          variant="primary"
          size="s"
          onClick={onNewChat}
          icon={<IconMessagePlus size={15} />}
          className="shrink-0"
        >
          Đoạn mới
        </Button>
      </div>

      {/* List Body */}
      <div className="flex-1 overflow-y-auto px-3.5 py-3">
        {deleteError && (
          <Alert tone="danger" className="mb-3 flex items-center justify-between gap-2 bg-danger-soft">
            <span>{deleteError}</span>
            <button
              type="button"
              onClick={onDismissDeleteError}
              className="shrink-0 cursor-pointer text-caption font-semibold underline"
            >
              Đóng
            </button>
          </Alert>
        )}

        {loading ? (
          <div aria-busy className="flex flex-col gap-2.5">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-20 animate-pulse rounded-xl border border-line bg-surface p-3" />
            ))}
          </div>
        ) : error ? (
          <Alert tone="danger" className="flex flex-col gap-2 bg-danger-soft">
            <p>{error}</p>
            <div>
              <Button variant="secondary" size="s" onClick={onRetry}>
                Thử lại
              </Button>
            </div>
          </Alert>
        ) : sessions.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-line bg-surface px-5 py-10 text-center">
            <span className="flex size-11 items-center justify-center rounded-xl bg-[var(--color-hero-soft)] text-accent-dark ring-1 ring-[var(--color-hero-border)]">
              <IconHistory size={22} />
            </span>
            <div className="space-y-1">
              <p className="text-small font-semibold text-text">Chưa có đoạn chat nào</p>
              <p className="text-caption text-text-3">
                Các cuộc trò chuyện của bạn sẽ tự động được lưu lại tại đây để xem lại và tiếp tục bất kỳ lúc nào.
              </p>
            </div>
            <Button variant="primary" size="s" onClick={onNewChat} icon={<IconMessagePlus size={15} />}>
              Bắt đầu trò chuyện
            </Button>
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            {sessions.map((item) => {
              const isActive = item.sessionId === activeSessionId
              const isConfirming = confirmDeleteId === item.sessionId
              const isDeleting = deletingId === item.sessionId
              const titleText = item.title?.trim() || 'Đoạn chat không tiêu đề'

              return (
                <div
                  key={item.sessionId}
                  className={cn(
                    'flex items-start gap-2 rounded-xl border bg-surface p-3 transition-colors',
                    isActive
                      ? 'border-[var(--color-hero-border)] bg-[var(--color-hero-soft)]/45'
                      : 'border-line hover:border-line-strong',
                  )}
                >
                  <button
                    type="button"
                    onClick={() => onSelectSession(item.sessionId)}
                    className="min-w-0 flex-1 cursor-pointer text-left"
                  >
                    <div className="flex items-center gap-1.5">
                      <span className="truncate text-small font-semibold text-text">{titleText}</span>
                      {isActive && (
                        <Tag tone="hero" className="shrink-0">
                          Đang mở
                        </Tag>
                      )}
                    </div>
                    {item.lastMessagePreview && (
                      <p className="mt-1 line-clamp-2 text-caption leading-snug text-text-2">
                        {cleanPreview(item.lastMessagePreview)}
                      </p>
                    )}
                    <div className="mt-1.5 flex items-center gap-1.5 text-[11px] text-text-3 tabular-nums">
                      <span>{item.turnCount} lượt hỏi</span>
                      <span aria-hidden>·</span>
                      <span>{formatDateTime(item.updatedAt)}</span>
                    </div>
                  </button>

                  <div className="flex shrink-0 items-center gap-1 pt-0.5">
                    {isConfirming ? (
                      <>
                        <Button
                          variant="danger"
                          size="s"
                          loading={isDeleting}
                          onClick={() => {
                            setConfirmDeleteId(null)
                            onDeleteSession(item.sessionId)
                          }}
                          className="h-7 px-2 text-[11.5px]"
                        >
                          Xóa
                        </Button>
                        <button
                          type="button"
                          disabled={isDeleting}
                          onClick={() => setConfirmDeleteId(null)}
                          className="h-7 cursor-pointer rounded-md px-1.5 text-[11.5px] font-medium text-text-2 hover:bg-soft"
                        >
                          Hủy
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        disabled={isDeleting}
                        onClick={() => setConfirmDeleteId(item.sessionId)}
                        title="Xóa đoạn chat"
                        aria-label={`Xóa đoạn chat ${titleText}`}
                        className="flex size-7 cursor-pointer items-center justify-center rounded-lg text-text-3 transition-colors hover:bg-danger-soft hover:text-danger disabled:opacity-50"
                      >
                        <IconTrash size={15} />
                      </button>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}

function cleanPreview(text: string): string {
  return text
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/^#+\s+/gm, '')
    .trim()
}

