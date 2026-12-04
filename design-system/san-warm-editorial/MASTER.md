# Design System Master File — San Warm Editorial (Superseded)

> **SUPERSEDED:** The active design system is now **[`san-fresh-minimal/MASTER.md`](../san-fresh-minimal/MASTER.md)** ("sàn. Fresh Minimal & High-Density", Back Market inspired: white canvas, `#E2F684` pastel lime signature, `#1d1d1f` `rounded-lg` buttons, `Be Vietnam Pro` single sans-serif, 5 products/row).
>
> **Original archive notes:**
> Synthesized via `ui-ux-pro-max-skill` (`Minimalism & Swiss Style` + `E-commerce Luxury` / `Warm Terracotta` palettes + `Newsreader` editorial serif + `html-tailwind` v4.3 semantic `@theme`).
>
> **NON-NEGOTIABLE GUARDRAIL (Zero Logic Diff):**
> Retheming touches ONLY design tokens (`src/styles/tokens.css`, `src/index.css`, `index.html`, `preview.html`), UI primitives (`src/components/ui/*`), layout shells, and presentational styling classes.
> NEVER modify `src/services/*`, `src/types/*`, `src/features/*/integration.ts`, `src/features/auth/validation.ts`, React Query keys/mutations, `Idempotency-Key` handling, or route logic.

---

## 1. Visual Direction — Warm Editorial

- **Aesthetic:** Contemporary editorial magazine meets calm multi-vendor marketplace — warm alabaster paper canvas, crisp white gallery cards with hairline stone borders, deep espresso ink, refined burnt-terracotta accent, and editorial serif headings paired with ultra-legible Vietnamese UI sans-serif.
- **Design Dials:**
  - **Variance:** `3/10` — Calm, structured, grid-first (compatible with Customer Storefront AND data-dense Seller/Admin tables).
  - **Motion:** `2/10` — Subtle CSS transitions (`150–250ms ease-out`), no layout-shifting transforms, `prefers-reduced-motion` respected.
  - **Density:** `5/10` — Spacious editorial rhythm on Customer storefront; crisp readable rows on Seller/Admin dashboards.
- **Anti-Patterns to Avoid:**
  - No neon/saturated colors, no loud gradients, no glassmorphism/heavy blur over dense tables.
  - No emojis as UI icons (continue using `@tabler/icons-react` consistently).
  - Never remove `focus-visible` outlines without a clear replacement.
  - Never introduce `tailwind.config.js` or extra UI libraries (`shadcn/ui`, etc.) — stay 100% Tailwind v4 CSS-first `@theme`.

---

## 2. Color Palette & Tailwind v4 `@theme` Token Mapping

All semantic token names in `ecommerce-frontend/src/styles/tokens.css` are **preserved 1-to-1** so all 40+ screens retheme automatically without breaking existing utility classes.

| Semantic Token (`tokens.css`) | Current ("Tĩnh lặng") | New ("Warm Editorial") | Role & Contrast Notes |
|---|---|---|---|
| `--color-bg` | `#fafaf7` | `#faf7f2` | Warm alabaster paper canvas |
| `--color-surface` | `#ffffff` | `#ffffff` | Pure gallery white cards / sheets |
| `--color-soft` | `#f2f1ec` | `#f3eee6` | Warm linen secondary surface / table header / search pill |
| `--color-soft-2` | `#eceae3` | `#e9e2d6` | Hover surface / progress track |
| `--color-line` | `#e6e4dc` | `#e5ddd1` | Hairline editorial divider & card border |
| `--color-line-strong` | `#d5d2c8` | `#cfc5b6` | Input borders & secondary button outline |
| `--color-text` | `#1e1e1b` | `#1c1917` | Deep espresso charcoal ink (`16.5:1` on white) |
| `--color-text-2` | `#5c5b56` | `#57534e` | Warm stone secondary copy (`7.4:1` on white — WCAG AAA) |
| `--color-text-3` | `#8e8c85` | `#78716c` | Muted editorial metadata (`4.7:1` on white — WCAG AA) |
| `--color-placeholder` | `#b7b4aa` | `#a8a29e` | Input placeholder & dashed simulation border |
| `--color-accent` | `#0f6e56` | `#9a3412` | Warm terracotta / burnt sienna primary CTA (`6.6:1` with white text — WCAG AA) |
| `--color-accent-dark` | `#0a5240` | `#7c2d12` | Deep terracotta hover / active text on soft accent |
| `--color-accent-soft` | `#e4f2ec` | `#f9ece6` | Soft terracotta blush tint (active nav, soft KPI highlight) |
| `--color-warn` | `#a8531b` | `#a16207` | Antique amber-ochre warning (`5.0:1` on `#fef7e6`) |
| `--color-warn-soft` | `#fbefe5` | `#fef7e6` | Warm parchment warning surface |
| `--color-danger` | `#a3302d` | `#b91c1c` | Editorial crimson destructive (`6.1:1` on white) |
| `--color-danger-soft` | `#fbeceb` | `#fef2f2` | Soft rose error surface |
| `--color-info` | `#2c4f8a` | `#2f4f73` | Muted slate-indigo info (`7.9:1` on white) |
| `--color-info-soft` | `#e8eef8` | `#edf2f7` | Soft slate info surface |
| `--color-star` | `#c98a1e` | `#b45309` | Warm burnished gold star rating |

### Special Semantic Surfaces to Verify in Phase 3–4
- **Success / Positive tags** (`Tag tone="green"`, active status, verified badges): Because `--color-accent` shifts from moss green to terracotta, add dedicated `--color-success: #2f6b4f` and `--color-success-soft: #e8f3ed` tokens so positive status tags (`Đang bán`, `Hoạt động`, `Đã duyệt`, `Đã vào khả dụng`) stay unmistakably semantic green instead of terracotta!
- **Inverted Dark Hero Card** (Seller Wallet `III.8`, `bg-text text-white`): `#1c1917` espresso background with `#ffffff` text and `#9a3412` terracotta CTA reads like a bespoke editorial folio card.

---

## 3. Typography (Vietnamese-Verified Pairing)

- **Display / Editorial Headings (`--font-serif`):** `Newsreader` (Google Fonts, full `vietnamese` subset, optical sizing `opsz`, weights `500, 600` + `italic` for subtle brand accent).
  - Used for: Brand wordmark (`sàn.`), `text-display`, `text-h1`, `text-h2` (editorial section & page titles).
- **UI / Body / Data (`--font-sans`):** `Be Vietnam Pro` (Google Fonts, native Vietnamese design, weights `400, 500, 600`).
  - Used for: `text-h3`, `text-body`, `text-small`, `text-caption`, forms, tables, navigation, and **all monetary figures (`text-price`, `text-number`, `text-price-l`)** with `tabular-nums` so numbers align cleanly across Seller/Admin tables and checkout summaries.

### Google Fonts Import (`index.html` & `preview.html`)
```html
<link
  href="https://fonts.googleapis.com/css2?family=Be+Vietnam+Pro:wght@400;500;600&family=Newsreader:ital,opsz,wght@0,6..72,500;0,6..72,600;1,6..72,500&display=swap"
  rel="stylesheet"
/>
```

### Type Scale Adjustments
- `--text-display`: `42px` / `1.12` / `-0.025em` / `500` (Newsreader)
- `--text-h1`: `30px` / `1.2` / `-0.02em` / `500` (Newsreader)
- `--text-h2`: `21px` / `1.3` / `-0.015em` / `500` (Newsreader)
- `--text-h3`: `16px` / `1.4` / `-0.005em` / `600` (Be Vietnam Pro)
- `--text-price-l`: `34px`, `--text-number`: `26px`, `--text-price`: `15px` (Be Vietnam Pro, bold `#1c1917`, `font-variant-numeric: tabular-nums`)
- `--text-body`: `14px` / `1.58`, `--text-small`: `13px` / `1.5`, `--text-caption`: `12px` / `1.45`

---

## 4. Radii, Borders & Elevation

Warm Editorial favors **crisper, architectural corners** and **subtle warm-tinted shadows** instead of overly bubbly pill/round containers:

- `--radius-field`: `8px` (was `10px`) — crisp editorial inputs
- `--radius-card`: `12px` (was `14px`) — structured gallery cards
- `--radius-media`: `12px` (was `16px`) — clean product photography frames
- `--drop-shadow-card`: `0 16px 32px rgb(28 25 23 / 0.08)` (warm espresso shadow)
- `--drop-shadow-float`: `0 4px 12px rgb(28 25 23 / 0.05)`
- **Buttons:** Keep refined pill or subtle rounded (`rounded-full` for primary/secondary CTAs preserves calm tactile feel, or `rounded-lg` — decide in Phase 3; default keep `rounded-full` on storefront CTAs for zero layout shift).

---

## 5. Component & Interaction Rules (Tailwind v4.3)

- **Focus states:** Always `focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent` (keyboard-only, never `focus:outline-none` without replacement).
- **Transitions:** `transition-colors duration-200 ease-out` on links, buttons, cards, and table rows; never animate layout properties (`width`, `height`, `margin`).
- **Reduced motion:** Wrap `@keyframes float` and transitions with `@media (prefers-reduced-motion: reduce)` fallback.
- **Tables (Seller/Admin):** Hairline `border-line`, warm linen header `bg-soft`, uppercase `text-caption tracking-wider text-text-3` column labels, `tabular-nums` on prices/quantities/dates.

---

## 6. Phased Rollout Checklist

- [x] **Phase 0:** Branch `feat/retheme` created from `main`.
- [x] **Phase 1:** `ui-ux-pro-max-skill` installed under `.agents/skills/ui-ux-pro-max/` and `MASTER.md` persisted.
- [x] **Phase 2:** Update `index.html`, `preview.html`, `src/styles/tokens.css`, `src/index.css` (token-level retheme).
- [x] **Phase 3:** Polish `src/components/ui/*` (including `Tag` green → `success` token) and 3 App Shells (`CustomerShell`, `SellerLayout`, `AdminLayout`, `AuthShell`).
- [x] **Phase 4:** Opt-in screen polish (Storefront → Auth/Account → Seller/Admin), strictly 0 logic changes.
- [ ] **Phase 5:** `npm run build`, `npm run lint`, `git diff --stat` audit, visual check on `/preview.html#customer` & live app, atomic `conventional-commit` commits.
