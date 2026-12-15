import { useEffect } from 'react'
import { Link, useLocation, useParams } from 'react-router'
import { PageContainer } from '../../components/customer'
import Tag from '../../components/ui/Tag'
import { cn } from '../../utils/cn'
import { findPolicyDoc, POLICY_DOCS } from './policyDocs'

function StaticDoc({ title, paragraphs }: { title: string; paragraphs: string[] }) {
  return (
    <PageContainer className="py-10">
      <article className="mx-auto flex max-w-2xl flex-col gap-4 rounded-card border border-line bg-surface p-7 sm:p-8">
        <h1 className="text-h1 text-text">{title}</h1>
        {paragraphs.map((text, idx) => (
          <p key={idx} className="text-body leading-relaxed text-text-2">
            {text}
          </p>
        ))}
      </article>
    </PageContainer>
  )
}

export function AboutPage() {
  return (
    <StaticDoc
      title="Giới thiệu về sàn."
      paragraphs={[
        'sàn. là nền tảng thương mại điện tử đa gian hàng thuộc dự án Cloud Computing (UET), xây dựng theo kiến trúc microservices với đầy đủ quy trình mua sắm, bán hàng và quản trị vận hành.',
        'Mọi giao dịch thanh toán, hoàn tiền và rút tiền trên hệ thống đều hoạt động qua bộ giả lập nội bộ, không phát sinh giao dịch tiền thật.',
      ]}
    />
  )
}

export function ContactPage() {
  return (
    <StaticDoc
      title="Liên hệ"
      paragraphs={[
        'Nếu bạn cần hỗ trợ về tài khoản, đơn hàng hoặc đăng ký gian hàng, vui lòng liên hệ nhóm phát triển dự án Cloud Computing — Trường Đại học Công nghệ (UET - VNU).',
        'Thời gian hỗ trợ: Thứ 2 – Thứ 6, 08:30 – 17:30 (GMT+7).',
      ]}
    />
  )
}

export function PolicyPage() {
  const { docId } = useParams<{ docId?: string }>()
  const { hash } = useLocation()
  const activeDoc = findPolicyDoc(docId)
  const activeSectionId = hash.replace(/^#/, '')

  useEffect(() => {
    if (!activeSectionId) {
      window.scrollTo({ top: 0 })
      return
    }
    const target = document.getElementById(activeSectionId)
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
  }, [activeDoc.id, activeSectionId])

  return (
    <PageContainer className="py-8 sm:py-10">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[260px_1fr] lg:items-start">
        <aside className="rounded-card border border-line bg-surface p-3 lg:sticky lg:top-20">
          <p className="px-3 py-2 text-caption font-semibold uppercase tracking-wide text-text-3">
            Chính sách &amp; FAQ
          </p>
          <nav aria-label="Danh mục chính sách" className="flex flex-col gap-1">
            {POLICY_DOCS.map((doc) => {
              const active = doc.id === activeDoc.id
              return (
                <Link
                  key={doc.id}
                  to={`/chinh-sach/${doc.id}`}
                  className={cn(
                    'flex items-center justify-between gap-2 rounded-field px-3 py-2 text-small transition-colors',
                    active ? 'bg-accent-soft font-medium text-accent' : 'text-text-2 hover:bg-soft hover:text-text',
                  )}
                >
                  <span className="line-clamp-2">{doc.title}</span>
                  {doc.audience === 'SELLER' && <Tag tone="green">Seller</Tag>}
                </Link>
              )
            })}
          </nav>
        </aside>

        <article className="flex flex-col gap-5 rounded-card border border-line bg-surface p-6 sm:p-8">
          <div className="flex flex-wrap items-center gap-2 border-b border-line pb-4">
            <h1 className="text-h1 text-text">{activeDoc.title}</h1>
            <Tag tone={activeDoc.audience === 'SELLER' ? 'green' : 'neutral'}>
              {activeDoc.audience === 'SELLER' ? 'Người bán' : 'Công khai'}
            </Tag>
          </div>

          <div className="flex flex-col gap-5">
            {activeDoc.sections.map((section) => {
              const highlighted = activeSectionId === section.id
              return (
                <section
                  key={section.id}
                  id={section.id}
                  className={cn(
                    'scroll-mt-24 rounded-card border p-4 transition-colors',
                    highlighted
                      ? 'border-[var(--color-hero-border)] bg-[var(--color-hero-soft)]'
                      : 'border-line bg-bg/50',
                  )}
                >
                  <h2 className="text-h3 text-text">{section.heading}</h2>
                  <ul className="mt-2.5 flex list-disc flex-col gap-1.5 pl-5 text-body leading-relaxed text-text-2">
                    {section.points.map((point, idx) => (
                      <li key={idx}>{point}</li>
                    ))}
                  </ul>
                </section>
              )
            })}
          </div>
        </article>
      </div>
    </PageContainer>
  )
}
