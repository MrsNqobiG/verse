// 1.5px-stroke line icons (design direction §6: zero emoji in UI chrome). All decorative: aria-hidden.
const P: Record<string, string> = {
  home: 'M3.5 10.2 12 3.5l8.5 6.7V20a.8.8 0 0 1-.8.8H15v-6H9v6H4.3a.8.8 0 0 1-.8-.8z',
  book: 'M5.5 4.8A1.8 1.8 0 0 1 7.3 3H19v15.2H7.3a1.8 1.8 0 0 0-1.8 1.8m0-15.2V20a1.8 1.8 0 0 0 1.8 1.8H19v-3.6',
  open: 'M2.5 5.5C5.6 4.4 8.8 4.6 12 7c3.2-2.4 6.4-2.6 9.5-1.5V19c-3.1-1.1-6.3-.9-9.5 1.5C8.8 18.1 5.6 17.9 2.5 19zM12 7v13.5',
  content: 'M6.5 4h11A1.5 1.5 0 0 1 19 5.5v13a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 5 18.5v-13A1.5 1.5 0 0 1 6.5 4zM8.5 9h7M8.5 12.5h7M8.5 16h4.5',
  people: 'M9 11.5a3.6 3.6 0 1 0 0-7.2 3.6 3.6 0 0 0 0 7.2M2.8 20c.5-3.6 3-5.6 6.2-5.6s5.7 2 6.2 5.6M15.6 4.6a3.6 3.6 0 0 1 0 6.6M18 14.7c2 .8 3.2 2.6 3.4 5.3',
  search: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14m9 2-4-4',
  bell: 'M6 16V11a6 6 0 1 1 12 0v5l1.6 2H4.4zM10 20.5a2 2 0 0 0 4 0',
  user: 'M12 21.5a9.5 9.5 0 1 0 0-19 9.5 9.5 0 0 0 0 19m0-9.3a3.3 3.3 0 1 0 0-6.6 3.3 3.3 0 0 0 0 6.6M5.8 18.6c1.3-2.3 3.5-3.6 6.2-3.6s4.9 1.3 6.2 3.6',
  back: 'M15 5l-7 7 7 7',
  bookmark: 'M6.5 3.5h11v17L12 16.5l-5.5 4z',
  compare: 'M4 5h7v14H4zm9 0h7v14h-7zM12 3v18M7 12h10m-2-2 2 2-2 2M9 10l-2 2 2 2',
  headphones: 'M4 15v-3a8 8 0 0 1 16 0v3M4 15a2 2 0 0 1 2-2h1v7H6a2 2 0 0 1-2-2zm16 0a2 2 0 0 0-2-2h-1v7h1a2 2 0 0 0 2-2z',
  play: 'M8 5.5v13l10-6.5z',
  next: 'M6 5.5v13l9-6.5zM18 5v14',
  arrow: 'M4 12h15m-6-6 6 6-6 6',
  lots: 'M5 9a8.5 8.5 0 0 1 14 0M7.5 11.5a5 5 0 0 1 9 0M8 18.5c0-1.5 1.8-2.5 4-2.5s4 1 4 2.5-1.8 2-4 2-4-.5-4-2zM8 18.5V16c0-1.5 1.8-2.5 4-2.5s4 1 4 2.5v2.5',
  filter: 'M4 7h9m4 0h3M4 12h3m4 0h9M4 17h11m4 0h1M15 5v4M9 10v4M17 15v4',
  share: 'M14 5l6 6-6 6M20 11h-8a7 7 0 0 0-7 7v1',
  hands: 'M8 21v-6l3.5-8a1.3 1.3 0 0 1 2.4 1L12.5 12M16 21v-6l-3.5-8',
  mic: 'M9 6a3 3 0 0 1 6 0v5a3 3 0 0 1-6 0zM5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21',
  voice: 'M5 10v4M8.5 7v10M12 4v16M15.5 7v10M19 10v4',
};
export function Icon({ n, size }: { n: keyof typeof P | string; size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth={1.5}
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <path d={P[n]} />
    </svg>
  );
}

// Brand mark: speaking lips with sound waves, traced from the user's logo
// (kit/gab-design-kit/logo-marks/gab-logo-speaking-lips.jpg, chosen 2026-12-12). Replaces the sunrise.
export const LIPS_PATH = 'M560 812C670 735 855 525 990 497C1020 492 1040 512 1055 518C1075 510 1095 490 1125 492C1165 495 1170 560 1140 610C1115 650 1080 660 1040 663C880 688 720 768 560 812C690 836 885 942 1040 947C1110 950 1140 1000 1130 1050C1120 1095 1080 1110 1030 1112C900 1108 800 1030 710 935C650 875 600 840 560 812ZM1140 730Q1226 810 1140 888M1213 665Q1347 810 1213 955M1283 600Q1467 810 1283 1020';
export const BRAND_ORANGE = '#F5A962';
export function Mark({ w = 64, stroke = BRAND_ORANGE }: { w?: number; stroke?: string; sun?: boolean }) {
  return (
    <svg width={w} height={w * 0.69} viewBox="545 482 930 645" fill="none" stroke={stroke} strokeWidth={Math.max(13, 1500 / w)} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={LIPS_PATH} />
    </svg>
  );
}

/** The VERSE wordmark as drawn letters, with the open Λ from the brand kit. */
export function Wordmark({ h = 24, color = 'currentColor', weight = 5.5 }: { h?: number; color?: string; weight?: number }) {
  // VERSE (renamed 2026-12-15; before that Hark, and Gab, which clashed with the gab.com trademark). The V mirrors the open Λ from the brand kit.
  return (
    <svg height={h} width={h * (360 / 70)} viewBox="141 287 360 70" fill="none" stroke={color} strokeWidth={weight} strokeLinecap="round" strokeLinejoin="round" role="img" aria-label="Verse">
      <path d="M150 292L173 352L196 292" />
      <path d="M268 292L232 292L232 352L268 352M232 322L262 322" />
      <path d="M304 352L304 292L325 292A15 15 0 0 1 325 322L304 322M321 322L344 352" />
      <path d="M418 301A18 13 0 0 0 400 292A18 15 0 0 0 400 322A19 15 0 0 1 400 352A19 13 0 0 1 381 343" />
      <path d="M492 292L456 292L456 352L492 352M456 322L486 322" />
    </svg>
  );
}

/** Mark and wordmark together, side by side or stacked. */
export function Logo({ layout = 'inline', size = 24, color = BRAND_ORANGE, markStroke }: { layout?: 'inline' | 'stacked'; size?: number; color?: string; markStroke?: string }) {
  return (
    <span className={`logo logo-${layout}`} role="img" aria-label="Verse">
      <Mark w={size * (layout === 'stacked' ? 1.2 : 1.1)} stroke={markStroke} />
      <Wordmark h={size * (layout === 'stacked' ? 0.62 : 0.78)} color={color} />
    </span>
  );
}
