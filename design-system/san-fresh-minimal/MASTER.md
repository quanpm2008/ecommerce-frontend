# Design System Master File — sàn. Fresh Minimal

> **SOURCE OF TRUTH** for `ecommerce-frontend` ("Fresh Minimal & High-Density", inspired by Back Market).
> Built on Tailwind CSS v4 CSS-first `@theme` (`ecommerce-frontend/src/styles/tokens.css`) and `@tabler/icons-react`.
>
> **NON-NEGOTIABLE GUARDRAIL (Zero Logic Diff & FRD Compliance):**
> - Never modify `src/services/*`, `src/types/*`, `src/features/*/integration.ts`, `src/features/auth/validation.ts`, `Idempotency-Key`, React Query keys/mutations, or route logic (sole approved exception: `size: 15` on `HomePage.tsx` and default `size = 15` in `src/preview/mocks/catalog.tsx` for even 5×3 grids).
> - Never invent out-of-FRD features (no flash sales, vouchers, fake strikethrough prices, color/size variants, wishlists, or chat). Preserve `OUT_OF_STOCK` visibility, `paymentBlocked` banner, and `G-15` simulated-payment footer notice.
> - Zero extra UI libraries (`shadcn/ui`, etc.) and zero `tailwind.config.js`.

---

## 1. Visual Direction — Fresh Minimal & High-Density

- **Aesthetic:** Crisp white canvas, calm charcoal ink (`#18181b`), soft pastel lime signature (`#E2F684`) reserved for the homepage hero canvas, highlight badges, and trust icons, paired with Calm Teal (`#0f766e`) links/Freeship accents and rectangular `8px` (`rounded-lg`) charcoal buttons (`#1d1d1f`).
- **Density:** **5 products / row** on desktop (`max-w-[1280px]`, `grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5`, `gap-2.5`), compact `aspect-[4/3]` product cards, horizontal filter bar on search/category pages, and crisp dense tables on Seller/Admin portals.
- **Anti-Patterns:**
  - No thick dark borders — use hairline `--color-line: #ececf0` and `--color-line-strong: #d4d4dc`.
  - No emojis as structural UI icons — strictly `@tabler/icons-react`.
  - Never suppress `focus-visible` outlines; offset sticky header with `scroll-padding-top: 96px`.
  - Respect `prefers-reduced-motion: reduce`.

---

## 2. Color Palette & Semantic Tokens (`src/styles/tokens.css`)

All semantic CSS variable names are preserved 1-to-1 across 40+ screens (Customer, Auth, Seller, Admin):

| Token | Value | Role & Contrast |
|---|---|---|
| `--color-bg` | `#f8f8fa` | Soft off-white canvas so white cards lift cleanly across all screens |
| `--color-surface` | `#ffffff` | Cards, panels, sticky headers |
| `--color-soft` | `#f4f4f6` | Search box, image frame, secondary table header, inactive chips |
| `--color-soft-2` | `#eaeaef` | Hover surface |
| `--color-line` | `#ececf0` | Hairline divider & card border |
| `--color-line-strong` | `#d4d4dc` | Input borders, secondary button border (hover `#c8c8d2`) |
| `--color-text` | `#18181b` | Soft charcoal primary ink (`17.9:1` on white) |
| `--color-text-2` | `#4b4b55` | Secondary body copy (`8.6:1` on white) |
| `--color-text-3` | `#686873` | Metadata & input placeholders (`5.4:1` on white, `4.9:1` on `#f4f4f6`) |
| `--color-placeholder` | `#858590` | Placeholder icons & dashed simulation border |
| `--color-hero` | `#e2f684` | Soft pastel lime — hero canvas, Freeship/highlight pill, trust icons (`14.9:1` with `#18181b`) |
| `--color-hero-soft` | `#f4f8e2` | Soft lime tint — 7-day protection box, Related Seller strip, unread notification tint |
| `--color-hero-border` | `#dce5b8` | Border for `--color-hero-soft` surfaces |
| `--color-accent` | `#0f766e` | Calm Teal — links, Freeship label, focus ring (`5.4:1` on white — WCAG AA) |
| `--color-accent-dark` | `#115e59` | Hover accent & active sidebar text (`7.3:1` on `#ecfdf5`) |
| `--color-accent-soft` | `#ecfdf5` | Soft teal tint for active sidebar nav & focus ring |
| `--color-success` / `-soft` | `#166534` / `#e6f4ea` | Positive status tags (`Đã duyệt`, `Đang bán`, `Hoạt động`) |
| `--color-warn` / `-soft` | `#a16207` / `#fef7e6` | Pending / attention warnings |
| `--color-danger` / `-soft` | `#dc2626` / `#fef2f2` | Destructive actions & errors |
| `--color-info` / `-soft` | `#1d4ed8` / `#eff6ff` | Informational badges |
| `--color-star` | `#d97706` | Star rating icon |

---

## 3. Typography (Single Sans-Serif Family)

- **Single Font:** `Be Vietnam Pro` (`400;500;600;700`), loaded in `index.html` and `preview.html` (serif `Newsreader` removed).
- Both `--font-sans` and `--font-serif` map to `'Be Vietnam Pro', ui-sans-serif, system-ui, sans-serif` so any legacy `font-serif` utility stays consistent.
- All prices (`text-price`, `text-price-l`, `text-number`), ratings, counts, and quantities use `font-variant-numeric: tabular-nums`.

---

## 4. Geometry & Controls

- **Buttons (`button-styles.ts`):** Rectangular `rounded-lg` (`8px`).
  - `primary`: `bg-accent text-white hover:bg-accent-dark` (Calm Teal `#0f766e` — WCAG AA 5.4:1 with white text).
  - `dark`: `bg-[#1d1d1f] text-white hover:bg-[#323236]` (Hero search & PDP "Mua ngay").
  - `secondary`: `border border-line-strong bg-surface text-text hover:border-[#c8c8d2] hover:bg-soft`.
- **Chips (`Chip.tsx`):** `rounded-full`, active `bg-[#1d1d1f] text-white`, inactive `bg-soft text-text-2`, `whitespace-nowrap shrink-0`.
- **Radii:** `--radius-field: 8px`, `--radius-card: 12px`, `--radius-media: 10px`.

---

## 5. Layout Architecture

- **Container (`PageContainer`):** `max-w-[1280px] px-4 sm:px-6`.
- **Header (`CustomerNavbar`):** Sticky `56px` white bar with `sàn.` square mark (`#18181b` + `#e2f684`), pill search (`h-[36px] bg-soft`), navigation links, and Guest / Customer controls.
- **Home (`HomeScreen`):** Full-bleed compact pastel lime Hero (`7/12` headline + search, `5/12` 2 real spotlight mini-cards) with geometric backdrop, 8-col category icon strip, 5-col `Mới lên kệ` (15 items/page), 3-col compact Trust Strip, dark charcoal mid-page Seller Channel CTA Banner (`Đăng ký bán hàng`), 4-col `Người bán mới tham gia`.
- **Sub-page Headers (`Search`, `Sellers`, `Cart`, `Checkout`, `Account`):** Soft `#f4f8e2` header bands with right-anchored vector `BannerPattern` and contextual trust/preview pills (overlapping shop avatars, Freeship & 7-day protection badges).
- **PDP (`ProductDetailScreen`):** 7-col `aspect-[4/3]` gallery + 5-col sticky Buy Box (tinted price box + `#e2f684` `Miễn phí VC` pill + 7-day `--color-hero-soft` protection box) + 5-col single-row `Có thể bạn cũng thích`.
- **Seller (`SellerScreen`):** Deterministic geometric SVG cover (`SellerCoverArt`) seeded by `sellerId` + verified badge + 5-col `ProductGrid`.
- **Auth (`AuthShell` & `SellerLoginScreen`):** Soft fresh-tinted backdrop (`#f7f9f2`) with animated floating product cards/pastel lime chips (`FloatingProducts`) and seller notification cards (`FloatingNotices`) floating around the centered crisp white form card (`SellerLoginScreen` retains its pastel lime `#E2F684` showcase card alongside the form).
- **Empty States (`EmptyState`):** Multi-layered pastel graphic emblem (dashed `--color-hero-border` ring, `#E2F684` dot accent, elevated icon badge).
- **Seller / Admin Dashboards:** Soft geometric overview banner + pastel KPI icon badges on `#f8f8fa` workspace canvas.
