import PagePlaceholder from '../../components/common/PagePlaceholder'
import { PageContainer } from '../../components/customer'

/** Placeholder until II.1 HomeScreen is wired to product-service. */
export default function HomePage() {
  return (
    <PageContainer className="py-12">
      <PagePlaceholder
        title="Chào mừng đến với sàn."
        description="Trang chủ cửa hàng (II.1) sẽ hiển thị sản phẩm khi product-service có API. Xem giao diện tại /preview.html#customer."
      />
    </PageContainer>
  )
}
