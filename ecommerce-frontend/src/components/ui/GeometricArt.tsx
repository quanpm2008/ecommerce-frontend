import { cn } from '../../utils/cn'

/**
 * Pure geometric vector art primitives for "sàn. Fresh Minimal".
 * Decorative only (aria-hidden, pointer-events-none); built strictly from
 * brand palette tokens (#E2F684, #dce5b8, #0f766e, #18181b).
 */

/** Right-aligned geometric arcs & rings for page headers and mid-page banners. */
export function BannerPattern({
  variant = 'soft',
  className,
}: {
  variant?: 'soft' | 'hero' | 'dark'
  className?: string
}) {
  const strokePrimary =
    variant === 'dark'
      ? 'rgba(226, 246, 132, 0.22)'
      : variant === 'hero'
        ? 'color-mix(in srgb, var(--color-text) 12%, transparent)'
        : 'color-mix(in srgb, var(--color-accent) 18%, transparent)'
  const fillAccent =
    variant === 'dark'
      ? 'rgba(226, 246, 132, 0.12)'
      : variant === 'hero'
        ? 'color-mix(in srgb, var(--color-surface) 32%, transparent)'
        : 'color-mix(in srgb, var(--color-hero) 38%, transparent)'
  const dotFill =
    variant === 'dark'
      ? 'rgba(226, 246, 132, 0.35)'
      : variant === 'hero'
        ? 'color-mix(in srgb, var(--color-accent) 26%, transparent)'
        : 'color-mix(in srgb, var(--color-accent) 24%, transparent)'

  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 420 160"
      fill="none"
      preserveAspectRatio="xMaxYMid slice"
      className={cn('pointer-events-none select-none', className)}
    >
      <circle cx="340" cy="80" r="118" stroke={strokePrimary} strokeWidth="1.25" />
      <circle cx="340" cy="80" r="78" fill={fillAccent} />
      <circle cx="340" cy="80" r="44" stroke={strokePrimary} strokeWidth="1.25" strokeDasharray="4 5" />
      <rect x="210" y="24" width="46" height="46" rx="12" stroke={strokePrimary} strokeWidth="1.25" />
      <circle cx="176" cy="118" r="16" fill={fillAccent} />
      <circle cx="242" cy="120" r="4" fill={dotFill} />
      <circle cx="258" cy="120" r="4" fill={dotFill} />
      <circle cx="274" cy="120" r="4" fill={dotFill} />
      <circle cx="242" cy="134" r="4" fill={dotFill} />
      <circle cx="258" cy="134" r="4" fill={dotFill} />
      <circle cx="274" cy="134" r="4" fill={dotFill} />
    </svg>
  )
}

/** Deterministic Swiss-minimal geometric cover banner for shop storefronts (II.5). */
export function SellerCoverArt({ seed, className }: { seed: string; className?: string }) {
  let hash = 0
  for (const ch of seed) hash = (hash * 31 + ch.charCodeAt(0)) | 0
  const pattern = Math.abs(hash) % 4

  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 1280 220"
      fill="none"
      preserveAspectRatio="xMidYMid slice"
      className={cn('pointer-events-none size-full select-none', className)}
    >
      <rect width="1280" height="220" fill="var(--color-hero-soft)" />
      {pattern === 0 && (
        <>
          <circle cx="1090" cy="110" r="170" fill="var(--color-hero)" fillOpacity="0.4" />
          <circle cx="1090" cy="110" r="112" stroke="var(--color-accent)" strokeOpacity="0.22" strokeWidth="1.5" />
          <circle cx="920" cy="185" r="76" fill="var(--color-accent)" fillOpacity="0.1" />
          <rect x="180" y="34" width="110" height="110" rx="28" stroke="var(--color-text)" strokeOpacity="0.1" strokeWidth="1.5" />
          <circle cx="290" cy="156" r="24" fill="var(--color-hero)" fillOpacity="0.65" />
        </>
      )}
      {pattern === 1 && (
        <>
          <rect x="860" y="-30" width="260" height="260" rx="56" fill="var(--color-hero)" fillOpacity="0.38" transform="rotate(12 860 -30)" />
          <circle cx="1140" cy="175" r="90" fill="var(--color-accent)" fillOpacity="0.12" />
          <circle cx="780" cy="54" r="44" stroke="var(--color-text)" strokeOpacity="0.12" strokeWidth="1.5" strokeDasharray="5 6" />
          <rect x="110" y="96" width="160" height="54" rx="27" fill="var(--color-surface)" fillOpacity="0.65" />
          <circle cx="310" cy="60" r="18" fill="var(--color-accent)" fillOpacity="0.16" />
        </>
      )}
      {pattern === 2 && (
        <>
          <path d="M840 220C840 100 940 10 1060 10C1180 10 1280 100 1280 220H840Z" fill="var(--color-hero)" fillOpacity="0.42" />
          <path d="M920 220C920 144 982 82 1058 82C1134 82 1196 144 1196 220" stroke="var(--color-accent)" strokeOpacity="0.22" strokeWidth="1.5" />
          <rect x="650" y="36" width="84" height="84" rx="20" fill="var(--color-surface)" fillOpacity="0.6" />
          <circle cx="240" cy="110" r="68" stroke="var(--color-accent)" strokeOpacity="0.16" strokeWidth="1.5" />
          <circle cx="240" cy="110" r="32" fill="var(--color-hero)" fillOpacity="0.42" />
        </>
      )}
      {pattern === 3 && (
        <>
          <circle cx="1160" cy="40" r="150" fill="var(--color-accent)" fillOpacity="0.1" />
          <circle cx="980" cy="170" r="120" fill="var(--color-hero)" fillOpacity="0.42" />
          <rect x="930" y="28" width="108" height="108" rx="24" stroke="var(--color-text)" strokeOpacity="0.12" strokeWidth="1.5" />
          <circle cx="420" cy="40" r="56" fill="var(--color-surface)" fillOpacity="0.65" />
          <circle cx="160" cy="160" r="46" stroke="var(--color-accent)" strokeOpacity="0.18" strokeWidth="1.5" strokeDasharray="4 6" />
        </>
      )}
      {/* Subtle geometric dot matrix */}
      {[0, 1, 2, 3, 4].map((col) =>
        [0, 1, 2].map((row) => (
          <circle
            key={`${col}-${row}`}
            cx={60 + col * 18}
            cy={42 + row * 18}
            r="2.2"
            fill="var(--color-accent)"
            fillOpacity="0.22"
          />
        )),
      )}
    </svg>
  )
}

/** Crisp geometric accent backdrop for Auth split-screen brand panel. */
export function AuthPanelArt({ variant = 'dark', className }: { variant?: 'dark' | 'lime'; className?: string }) {
  const ring = variant === 'dark' ? 'rgba(226, 246, 132, 0.18)' : 'rgba(24, 24, 27, 0.12)'
  const fill = variant === 'dark' ? 'rgba(226, 246, 132, 0.08)' : 'rgba(255, 255, 255, 0.35)'
  const teal = variant === 'dark' ? 'rgba(15, 118, 110, 0.28)' : 'rgba(15, 118, 110, 0.16)'

  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 560 720"
      fill="none"
      preserveAspectRatio="xMidYMid slice"
      className={cn('pointer-events-none size-full select-none', className)}
    >
      <circle cx="470" cy="110" r="190" fill={fill} />
      <circle cx="470" cy="110" r="132" stroke={ring} strokeWidth="1.5" />
      <circle cx="70" cy="640" r="210" fill={teal} />
      <circle cx="70" cy="640" r="145" stroke={ring} strokeWidth="1.5" strokeDasharray="6 7" />
      <rect x="380" y="520" width="120" height="120" rx="28" stroke={ring} strokeWidth="1.5" />
      {[0, 1, 2, 3].map((c) =>
        [0, 1, 2, 3].map((r) => (
          <circle key={`${c}-${r}`} cx={412 + c * 18} cy={552 + r * 18} r="2.2" fill={ring} />
        )),
      )}
    </svg>
  )
}
