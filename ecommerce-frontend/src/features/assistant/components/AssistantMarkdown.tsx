import { Fragment, type ReactNode } from 'react'
import { cn } from '../../../utils/cn'

/**
 * Lightweight, XSS-safe Markdown subset renderer matching assistant-service output rules:
 * supports paragraphs, unordered lists (`- ` / `* `), ordered lists (`1. `),
 * inline `**bold**`, `*italic*`, and `` `code` ``. Never injects raw HTML.
 */
export default function AssistantMarkdown({
  content,
  className,
}: {
  content: string
  className?: string
}) {
  const blocks = parseBlocks(content)

  return (
    <div className={cn('flex flex-col gap-2 text-small leading-relaxed text-text', className)}>
      {blocks.map((block, index) => {
        if (block.type === 'ul') {
          return (
            <ul key={index} className="flex flex-col gap-1 pl-4">
              {block.items.map((item, idx) => (
                <li key={idx} className="list-disc marker:text-text-3">
                  {renderInline(item.text)}
                  {item.subItems.length > 0 && (
                    <ul className="mt-1 flex flex-col gap-1 pl-4">
                      {item.subItems.map((sub, sIdx) => (
                        <li key={sIdx} className="list-[circle] marker:text-text-3">
                          {renderInline(sub)}
                        </li>
                      ))}
                    </ul>
                  )}
                </li>
              ))}
            </ul>
          )
        }
        if (block.type === 'ol') {
          return (
            <ol key={index} className="flex flex-col gap-1 pl-4">
              {block.items.map((item, idx) => (
                <li key={idx} className="list-decimal marker:font-medium marker:text-text-3">
                  {renderInline(item)}
                </li>
              ))}
            </ol>
          )
        }
        return (
          <p key={index} className="whitespace-pre-line">
            {renderInline(block.text)}
          </p>
        )
      })}
    </div>
  )
}

type UlItem = { text: string; subItems: string[] }
type Block =
  | { type: 'p'; text: string }
  | { type: 'ul'; items: UlItem[] }
  | { type: 'ol'; items: string[] }

function parseBlocks(raw: string): Block[] {
  const lines = raw.replace(/\r\n?/g, '\n').split('\n')
  const blocks: Block[] = []
  let paragraphLines: string[] = []
  let ulItems: UlItem[] = []
  let olItems: string[] = []

  const flushParagraph = () => {
    if (paragraphLines.length === 0) return
    const text = paragraphLines.join('\n').trim()
    if (text) blocks.push({ type: 'p', text })
    paragraphLines = []
  }

  const flushUl = () => {
    if (ulItems.length === 0) return
    blocks.push({ type: 'ul', items: ulItems })
    ulItems = []
  }

  const flushOl = () => {
    if (olItems.length === 0) return
    blocks.push({ type: 'ol', items: olItems })
    olItems = []
  }

  for (const line of lines) {
    const trimmed = line.trim()
    if (!trimmed) {
      flushParagraph()
      flushUl()
      flushOl()
      continue
    }

    const nestedBullet = line.match(/^\s{2,}[-*]\s+(.+)$/)
    if (nestedBullet && ulItems.length > 0) {
      ulItems[ulItems.length - 1].subItems.push(nestedBullet[1].trim())
      continue
    }

    const bullet = trimmed.match(/^[-*]\s+(.+)$/)
    if (bullet) {
      flushParagraph()
      flushOl()
      ulItems.push({ text: bullet[1].trim(), subItems: [] })
      continue
    }

    const ordered = trimmed.match(/^\d+\.\s+(.+)$/)
    if (ordered) {
      flushParagraph()
      flushUl()
      olItems.push(ordered[1].trim())
      continue
    }

    flushUl()
    flushOl()
    paragraphLines.push(trimmed)
  }

  flushParagraph()
  flushUl()
  flushOl()
  return blocks
}

const INLINE_TOKEN = /(\*\*[^*]+\*\*|`[^`]+`|\*[^*\n]+\*)/g

function renderInline(text: string): ReactNode[] {
  const parts = text.split(INLINE_TOKEN)
  return parts.map((part, idx) => {
    if (!part) return null
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-text">
          {renderInline(part.slice(2, -2))}
        </strong>
      )
    }
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <code key={idx} className="rounded bg-soft px-1.5 py-0.5 font-mono text-[12px] text-text">
          {part.slice(1, -1)}
        </code>
      )
    }
    if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
      return (
        <em key={idx} className="italic text-text-2">
          {part.slice(1, -1)}
        </em>
      )
    }
    return <Fragment key={idx}>{part}</Fragment>
  })
}
