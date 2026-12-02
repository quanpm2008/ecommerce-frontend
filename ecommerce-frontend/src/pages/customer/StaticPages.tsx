import { PageContainer } from '../../components/customer'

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
  return (
    <StaticDoc
      title="Chính sách & Điều khoản"
      paragraphs={[
        '1. Thanh toán & giữ hàng: Đơn hàng chờ thanh toán được giữ tồn kho trong thời hạn quy định. Nếu quá hạn hoặc thanh toán thất bại, tồn kho tự động hoàn lại.',
        '2. Xác nhận giao nhận: Sau khi người bán xác nhận đã giao hàng, khách hàng có 7 ngày để xác nhận đã nhận; quá hạn hệ thống tự động xác nhận và quyết toán cho người bán.',
        '3. Hoàn tiền & rút tiền: Mọi giao dịch tài chính đều sử dụng bộ giả lập nội bộ và được ghi nhận minh bạch trong lịch sử đơn hàng và ví người bán.',
      ]}
    />
  )
}
