import {
  IconArrowRight,
  IconBabyCarriage,
  IconBallFootball,
  IconBook,
  IconBuildingStore,
  IconCategory,
  IconClockCheck,
  IconDeviceLaptop,
  IconDeviceMobile,
  IconHeadphones,
  IconHeartbeat,
  IconHome,
  IconPuzzle,
  IconSearch,
  IconShieldCheck,
  IconShirt,
  IconSparkles,
  IconStarFilled,
  IconToolsKitchen2,
  IconTruck,
} from '@tabler/icons-react'
import type { ReactNode } from 'react'
import { useNavigate } from 'react-router'
import {
  PageContainer,
  ProductSearchBox,
  useCustomerLinks,
  type SearchSuggestionFetcher,
} from '../../../components/customer'
import AppLink from '../../../components/ui/AppLink'
import Button from '../../../components/ui/Button'
import { buttonClasses } from '../../../components/ui/button-styles'
import { BannerPattern } from '../../../components/ui/GeometricArt'
import Pagination from '../../../components/ui/Pagination'
import type { Category, ProductCard } from '../../../types'
import { formatRating, formatVnd } from '../../../utils/format'
import ProductCarousel from '../components/ProductCarousel'
import ProductGrid from '../components/ProductGrid'
import ProductImage from '../components/ProductImage'
import { SellerTile } from '../components/SellerCards'
import type { ListStatus, SellerSummary } from '../types'

export type HomeScreenProps = ListStatus & {
  /** GET /categories */
  categories: Category[]
  /** GET /products?sort=createdAt,desc&page= — "Mới lên kệ". */
  products: ProductCard[]
  /** GET /products?sort=soldCount,desc&size=10 — "Bán chạy". */
  bestSellingProducts?: ProductCard[]
  bestSellingLoading?: boolean
  /** GET /products?sort=ratingAverage,desc&size=10 — "Được đánh giá cao". */
  topRatedProducts?: ProductCard[]
  topRatedLoading?: boolean
  /** LocalStorage-backed recently viewed products (auto-hidden when empty). */
  recentlyViewed?: ProductCard[]
  onClearRecentlyViewed?: () => void
  page: number
  totalPages: number
  onPageChange: (page: number) => void
  /** GET /identity/sellers — "Người bán mới tham gia" (block hidden when empty). */
  sellers: SellerSummary[]
  /** Defaults to navigating to the search page (II.2). */
  onSearch?: (q: string) => void
  /** Optional live search suggestion fetcher (returns matching products + total). */
  fetchSuggestions?: SearchSuggestionFetcher
  /** Mock/preview only. */
  placeholderFor?: (productId: string) => ReactNode
}

function categoryIcon(name: string): ReactNode {
  const n = name.toLowerCase()
  if (n.includes('thời trang') || n.includes('quần áo')) return <IconShirt aria-hidden size={22} stroke={1.7} />
  if (n.includes('điện thoại')) return <IconDeviceMobile aria-hidden size={22} stroke={1.7} />
  if (n.includes('máy tính') || n.includes('laptop')) return <IconDeviceLaptop aria-hidden size={22} stroke={1.7} />
  if (n.includes('mẹ') || n.includes('bé')) return <IconBabyCarriage aria-hidden size={22} stroke={1.7} />
  if (n.includes('gia dụng') || n.includes('nhà cửa')) return <IconHome aria-hidden size={22} stroke={1.7} />
  if (n.includes('sắc đẹp') || n.includes('mỹ phẩm') || n.includes('làm đẹp') || n.includes('chăm sóc')) {
    return <IconSparkles aria-hidden size={22} stroke={1.7} />
  }
  if (n.includes('sức khỏe')) return <IconHeartbeat aria-hidden size={22} stroke={1.7} />
  if (n.includes('sách')) return <IconBook aria-hidden size={22} stroke={1.7} />
  if (n.includes('thể thao')) return <IconBallFootball aria-hidden size={22} stroke={1.7} />
  if (n.includes('đồ chơi')) return <IconPuzzle aria-hidden size={22} stroke={1.7} />
  if (n.includes('thực phẩm')) return <IconToolsKitchen2 aria-hidden size={22} stroke={1.7} />
  if (n.includes('phụ kiện')) return <IconHeadphones aria-hidden size={22} stroke={1.7} />
  return <IconCategory aria-hidden size={22} stroke={1.7} />
}

/**
 * II.1 Trang chủ · UC-B01. Same content for guests and customers; the shell
 * switches the navbar. No flash sale / vouchers / banners (out of FRD scope).
 */
export default function HomeScreen({
  categories,
  products,
  bestSellingProducts = [],
  bestSellingLoading = false,
  topRatedProducts = [],
  topRatedLoading = false,
  recentlyViewed = [],
  onClearRecentlyViewed,
  page,
  totalPages,
  onPageChange,
  sellers,
  onSearch,
  fetchSuggestions,
  loading,
  error,
  onRetry,
  placeholderFor,
}: HomeScreenProps) {
  const links = useCustomerLinks()
  const navigate = useNavigate()
  const search = (q: string) => (onSearch ? onSearch(q) : navigate(links.search({ q })))

  // Prefer in-stock best-selling & top-rated items for the hero spotlight so it doesn't duplicate "Mới lên kệ".
  const spotlightPool: ProductCard[] = []
  const seenSpotlight = new Set<string>()
  for (const item of [...bestSellingProducts, ...topRatedProducts, ...products]) {
    if (item.stockStatus === 'OUT_OF_STOCK' || seenSpotlight.has(item.productId)) continue
    seenSpotlight.add(item.productId)
    spotlightPool.push(item)
    if (spotlightPool.length === 2) break
  }
  const spotlight = !loading && spotlightPool.length === 2 ? spotlightPool : []

  return (
    <div className="flex flex-col">
      {/* Full-bleed Soft Pastel Lime Hero */}
      <section className="relative z-20 w-full border-b border-[var(--color-hero-border)] bg-[var(--color-hero)] py-6 dark:bg-[#191f12] md:py-7">
        <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
          <BannerPattern variant="hero" className="absolute inset-y-0 right-0 h-full w-[480px] opacity-85" />
        </div>
        <PageContainer className="relative grid items-center gap-6 md:grid-cols-12">
          <div className="flex flex-col gap-3 md:col-span-7">
            <h1 className="text-[26px] font-bold leading-[1.16] tracking-[-0.025em] text-text sm:text-[32px]">
              Mua thẳng từ shop thật, với giá thật.
            </h1>
            <p className="max-w-xl text-small text-text-2 sm:text-body">
              Hàng từ 100% người bán đã được duyệt. Không flash sale ảo, không mã giảm giá — chỉ có giá minh bạch.
            </p>
            <ProductSearchBox
              fetchSuggestions={fetchSuggestions}
              onSubmitSearch={search}
              className="mt-1 w-full max-w-[560px]"
              renderForm={({ inputProps, onSubmit }) => (
                <form
                  role="search"
                  className="flex w-full items-center gap-2 rounded-lg bg-surface p-1.5 shadow-[0_2px_10px_rgba(24,24,27,0.06)] transition focus-within:ring-2 focus-within:ring-text/25 dark:border dark:border-line"
                  onSubmit={onSubmit}
                >
                  <IconSearch aria-hidden size={18} className="ml-2 shrink-0 text-text-3" />
                  <input
                    {...inputProps}
                    placeholder="Áo thun, nồi chiên, Shop Minh Anh…"
                    className="min-w-0 flex-1 bg-transparent py-1.5 text-body text-text outline-none placeholder:text-text-3"
                  />
                  <Button type="submit" variant="dark" size="m">
                    Tìm kiếm
                  </Button>
                </form>
              )}
            />
          </div>

          {spotlight.length === 2 && (
            <div className="hidden md:col-span-5 md:grid md:grid-cols-2 md:gap-3">
              {spotlight.map((item) => {
                const outOfStock = item.stockStatus === 'OUT_OF_STOCK'
                return (
                  <AppLink
                    key={item.productId}
                    href={links.product(item.productId)}
                    className="group flex min-w-0 flex-col rounded-xl bg-surface p-2 shadow-[0_6px_20px_rgba(24,24,27,0.08)] transition duration-200 hover:-translate-y-0.5 hover:shadow-[0_10px_24px_rgba(24,24,27,0.12)] dark:border dark:border-line"
                  >
                    <ProductImage
                      src={item.coverImageUrl}
                      alt={item.productName}
                      placeholder={placeholderFor?.(item.productId)}
                      iconSize={34}
                      dimmed={outOfStock}
                      className="aspect-[4/3] w-full rounded-lg bg-soft"
                    >
                      {outOfStock && (
                        <span className="absolute left-1.5 top-1.5 rounded bg-[#1d1d1f]/85 px-1.5 py-0.5 text-[10px] font-medium leading-tight text-white">
                          Hết hàng
                        </span>
                      )}
                    </ProductImage>
                    <p className="mt-2 truncate text-[12px] font-semibold text-text transition-colors group-hover:text-accent">
                      {item.productName}
                    </p>
                    <div className="mt-0.5 flex items-center justify-between gap-1">
                      <span className="text-[12.5px] font-bold tabular-nums text-text">{formatVnd(item.priceVnd)}</span>
                      {item.ratingCount > 0 && (
                        <span className="flex shrink-0 items-center gap-0.5 text-[11px] font-medium tabular-nums text-text-2">
                          <IconStarFilled aria-hidden size={11} className="text-star" />
                          {formatRating(item.ratingAverage)}
                        </span>
                      )}
                    </div>
                  </AppLink>
                )
              })}
            </div>
          )}
        </PageContainer>
      </section>

      <PageContainer className="flex flex-col gap-8 pb-14 pt-7">
        {/* Compact category strip ("Shop our most wanted" feel) */}
        <section aria-labelledby="home-categories" className="flex flex-col gap-3.5">
          <div className="flex items-baseline justify-between gap-3">
            <h2 id="home-categories" className="text-h2 text-text">
              Khám phá theo danh mục
            </h2>
            <AppLink
              href={links.categories}
              className="flex shrink-0 items-center gap-1 whitespace-nowrap text-small font-medium text-accent transition-colors hover:text-accent-dark"
            >
              Tất cả sản phẩm
              <IconArrowRight aria-hidden size={15} />
            </AppLink>
          </div>
          {categories.length > 0 ? (
            <nav aria-label="Danh mục" className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
              {categories.map((category) => (
                <AppLink
                  key={category.categoryId}
                  href={links.search({ categoryId: category.categoryId })}
                  className="group flex min-w-0 flex-col items-center gap-1.5"
                >
                  <span className="flex h-12 w-full items-center justify-center rounded-xl border border-line bg-surface text-text transition-colors duration-200 group-hover:border-[var(--color-hero-border)] group-hover:bg-[var(--color-hero-soft)]">
                    {categoryIcon(category.categoryName)}
                  </span>
                  <span className="line-clamp-1 text-center text-[11.5px] font-medium text-text-2 transition-colors group-hover:text-text">
                    {category.categoryName}
                  </span>
                </AppLink>
              ))}
            </nav>
          ) : loading ? (
            <div aria-busy className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
              {Array.from({ length: 10 }, (_, i) => (
                <div key={i} aria-hidden className="flex animate-pulse flex-col items-center gap-1.5">
                  <div className="h-12 w-full rounded-xl border border-line bg-surface" />
                  <div className="h-3 w-14 rounded bg-soft" />
                </div>
              ))}
            </div>
          ) : (
            <p className="rounded-xl border border-line bg-surface px-4 py-3 text-small text-text-3">
              {error ? 'Chưa tải được danh mục sản phẩm.' : 'Chưa có danh mục nào.'}
            </p>
          )}
        </section>

        {page === 1 && recentlyViewed.length > 0 && (
          <section aria-labelledby="home-recent" className="flex flex-col gap-4">
            <div className="flex items-baseline gap-2.5 border-t border-line pt-6">
              <h2 id="home-recent" className="text-h2 text-text">
                Đã xem gần đây
              </h2>
              <span className="hidden text-small text-text-3 sm:inline">Lưu trên thiết bị này</span>
              {onClearRecentlyViewed && (
                <button
                  type="button"
                  onClick={onClearRecentlyViewed}
                  className="ml-auto shrink-0 text-small font-medium text-text-3 transition-colors hover:text-text"
                >
                  Xóa lịch sử
                </button>
              )}
            </div>
            <ProductGrid
              columns={5}
              products={recentlyViewed.slice(0, 5)}
              placeholderFor={placeholderFor}
            />
          </section>
        )}

        {page === 1 && (bestSellingLoading || bestSellingProducts.length > 0) && (
          <section aria-labelledby="home-best-selling" className="flex flex-col gap-4">
            <SectionHeader
              id="home-best-selling"
              title="Bán chạy"
              hint="Theo số lượng đã mua thực tế"
            />
            <ProductCarousel
              ariaLabel="Sản phẩm bán chạy"
              products={bestSellingProducts.slice(0, 10)}
              loading={bestSellingLoading}
              skeletonCount={5}
              seeAllHref={links.search({ sort: 'soldCount,desc', minSoldCount: 1 })}
              seeAllTitle="Xem tất cả"
              seeAllSubtitle="Toàn bộ sản phẩm bán chạy"
              placeholderFor={placeholderFor}
            />
          </section>
        )}

        {page === 1 && (topRatedLoading || topRatedProducts.length > 0) && (
          <section aria-labelledby="home-top-rated" className="flex flex-col gap-4">
            <SectionHeader
              id="home-top-rated"
              title="Được đánh giá cao"
              hint="Từ đánh giá thực tế của người mua"
            />
            <ProductCarousel
              ariaLabel="Sản phẩm được đánh giá cao"
              products={topRatedProducts.slice(0, 10)}
              loading={topRatedLoading}
              skeletonCount={5}
              seeAllHref={links.search({ sort: 'ratingAverage,desc', minRating: 4 })}
              seeAllTitle="Xem tất cả"
              seeAllSubtitle="Toàn bộ sản phẩm đánh giá cao"
              placeholderFor={placeholderFor}
            />
          </section>
        )}

        {/* New arrivals — 5 products per row */}
        <section aria-labelledby="home-new" className="flex flex-col gap-4">
          <SectionHeader
            id="home-new"
            title="Mới lên kệ"
            hint="Sắp xếp: mới nhất"
            link={{ href: links.search({}), label: 'Xem tất cả' }}
          />
          <ProductGrid
            columns={5}
            skeletonCount={15}
            products={products}
            loading={loading}
            error={error}
            onRetry={onRetry}
            placeholderFor={placeholderFor}
            empty={<p className="py-10 text-center text-body text-text-2">Chưa có sản phẩm nào được đăng bán.</p>}
          />
          {!error && <Pagination page={page} totalPages={totalPages} onPageChange={onPageChange} className="pt-2" />}
        </section>

        {/* Compact 3-column Trust Strip */}
        <section aria-label="Cam kết từ sàn" className="rounded-xl border border-[var(--color-hero-border)] bg-[var(--color-hero-soft)] px-5 py-4">
          <div className="grid gap-4 sm:grid-cols-3">
            <TrustItem
              icon={<IconShieldCheck aria-hidden size={18} stroke={1.9} />}
              title="Người bán đã xác minh"
              description="100% cửa hàng được kiểm duyệt hồ sơ trước khi đăng bán."
            />
            <TrustItem
              icon={<IconTruck aria-hidden size={18} stroke={1.9} />}
              title="Giá minh bạch, freeship"
              description="Giá niêm yết đã gồm mọi chi phí và miễn phí vận chuyển."
            />
            <TrustItem
              icon={<IconClockCheck aria-hidden size={18} stroke={1.9} />}
              title="Giao tối đa 7 ngày, tự hoàn tiền"
              description="Đơn tự hủy và hoàn tiền ngay nếu người bán xử lý trễ hạn."
            />
          </div>
        </section>

        {/* Compact Mid-Page Seller Channel CTA Banner */}
        <section
          aria-label="Mở gian hàng trên sàn"
          className="relative flex flex-col items-start justify-between gap-4 overflow-hidden rounded-2xl bg-[#18181b] px-6 py-5 text-white dark:border dark:border-line dark:bg-[#202026] sm:flex-row sm:items-center sm:px-7"
        >
          <BannerPattern variant="dark" className="absolute inset-y-0 right-0 h-full w-[380px]" />
          <div className="relative flex items-start gap-3.5">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-[var(--color-hero)] text-[#18181b]">
              <IconBuildingStore aria-hidden size={20} stroke={1.8} />
            </span>
            <div>
              <h2 className="text-h3 font-bold text-white">Bán hàng cùng sàn. — Minh bạch &amp; gọn nhẹ</h2>
              <p className="mt-0.5 text-small text-white/75">
                Mở gian hàng miễn phí, tự quản lý sản phẩm, đơn hàng và đối soát doanh thu rõ ràng.
              </p>
            </div>
          </div>
          <AppLink
            href={links.sellerChannel}
            className={buttonClasses({
              variant: 'hero',
              size: 'm',
              className: 'relative',
            })}
          >
            Đăng ký bán hàng
            <IconArrowRight aria-hidden size={16} />
          </AppLink>
        </section>

        {/* Newly joined sellers */}
        {sellers.length > 0 && (
          <section aria-labelledby="home-sellers" className="flex flex-col gap-4">
            <SectionHeader id="home-sellers" title="Người bán mới tham gia" link={{ href: links.sellers, label: 'Tất cả người bán' }} />
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {sellers.slice(0, 4).map((seller) => (
                <SellerTile key={seller.sellerId} seller={seller} />
              ))}
            </div>
          </section>
        )}
      </PageContainer>
    </div>
  )
}

function TrustItem({ icon, title, description }: { icon: ReactNode; title: string; description: string }) {
  return (
    <div className="flex items-start gap-3">
      <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-[var(--color-hero)] text-[#18181b]">
        {icon}
      </span>
      <div className="min-w-0">
        <p className="text-small font-semibold text-text">{title}</p>
        <p className="mt-0.5 text-caption text-text-3">{description}</p>
      </div>
    </div>
  )
}

function SectionHeader({
  id,
  title,
  hint,
  link,
}: {
  id: string
  title: string
  hint?: string
  link?: { href: string; label: string }
}) {
  return (
    <div className="flex items-baseline gap-2.5 border-t border-line pt-6">
      <h2 id={id} className="text-h2 text-text">
        {title}
      </h2>
      {hint && <span className="hidden text-small text-text-3 sm:inline">{hint}</span>}
      {link && (
        <AppLink
          href={link.href}
          className="ml-auto flex shrink-0 items-center gap-1 whitespace-nowrap text-small font-medium text-accent transition-colors duration-200 hover:text-accent-dark"
        >
          {link.label}
          <IconArrowRight aria-hidden size={15} />
        </AppLink>
      )}
    </div>
  )
}
