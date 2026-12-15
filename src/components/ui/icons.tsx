// The one icon set (inline SVG, currentColor, aria-hidden).
//   v4 (docs/design/buddy-design-v4/generator/v3ds.py IC): <Icon name="bolt" size={24} /> — 24-px grid, rounded 2.5 stroke.
//   The named icons below keep their v1/v2 names and props; the ones v4 also has now draw the v4 paths.
import type { ReactNode } from "react";
import { brand } from "@/config/brand";
type P = { size?: number; className?: string };

/** v4 icon paths (v3ds.py IC), 24×24, stroke = currentColor */
const IC = {
  x: <path d="M6 6l12 12M18 6L6 18" />,
  back: <path d="M15 5l-7 7 7 7" />,
  chev: <path d="M9 5l7 7-7 7" />,
  check: <path d="M5 12.5l4.5 4.5L19 7.5" />,
  play: <path d="M8 5.5v13l10.5-6.5z" fill="currentColor" />,
  flame: <path d="M12 2.8c.6 3.6 5.6 5.6 5.6 11a5.6 5.6 0 0 1-11.2 0c0-2.8 1.6-4 2-6.6 1.5 1.1 2.4 2.6 2.4 4.4 1.2-2 1.4-5.6 1.2-8.8z" fill="currentColor" stroke="none" />,
  bolt: <path d="M13.5 2L4.5 13.5h6.5L10 22l9.5-12H13z" fill="currentColor" stroke="none" />,
  star: <path d="M12 2.8l2.8 5.8 6.3.9-4.6 4.5 1.1 6.3L12 17.3l-5.6 3 1.1-6.3L2.9 9.5l6.3-.9z" fill="currentColor" stroke="none" />,
  lock: (
    <>
      <rect x="5" y="10.5" width="14" height="10" rx="2.5" fill="currentColor" stroke="none" />
      <path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" />
    </>
  ),
  speaker: (
    <>
      <path d="M4 9.5v5h4l5 4v-13l-5 4z" fill="currentColor" stroke="none" />
      <path d="M16.5 9a4 4 0 0 1 0 6M19 6.5a7.5 7.5 0 0 1 0 11" />
    </>
  ),
  mic: (
    <>
      <rect x="9" y="3" width="6" height="11" rx="3" fill="currentColor" stroke="none" />
      <path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21" />
    </>
  ),
  kb: (
    <>
      <rect x="2.5" y="6" width="19" height="12" rx="3" />
      <path d="M7 10h.01M11 10h.01M15 10h.01M7 14h10" />
    </>
  ),
  flag: <path d="M5 21V4M5 4h11l-2 4 2 4H5" />,
  more: (
    <>
      <circle cx="5" cy="12" r="1.6" fill="currentColor" />
      <circle cx="12" cy="12" r="1.6" fill="currentColor" />
      <circle cx="19" cy="12" r="1.6" fill="currentColor" />
    </>
  ),
  gear: (
    <>
      <circle cx="12" cy="12" r="3" />
      <path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1" />
    </>
  ),
  home: (
    <>
      <path d="M3.5 11L12 4l8.5 7" />
      <path d="M6 9.5V20h12V9.5" />
    </>
  ),
  map: (
    <>
      <path d="M9 4L3.5 6v14L9 18l6 2 5.5-2V4L15 6z" />
      <path d="M9 4v14M15 6v14" />
    </>
  ),
  game: (
    <>
      <rect x="2.5" y="7" width="19" height="11" rx="5.5" />
      <path d="M7.5 10.5v4M5.5 12.5h4" />
      <circle cx="15.5" cy="11.5" r="1.1" fill="currentColor" />
      <circle cx="18" cy="13.8" r="1.1" fill="currentColor" />
    </>
  ),
  hero: (
    <>
      <circle cx="12" cy="8" r="4" />
      <path d="M4.5 21c1-4 3.9-6 7.5-6s6.5 2 7.5 6" />
    </>
  ),
  trophy: (
    <>
      <path d="M8 21h8M12 16.5V21M7 3.5h10v5a5 5 0 0 1-10 0z" />
      <path d="M17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3" />
    </>
  ),
  target: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <circle cx="12" cy="12" r="4.5" />
      <circle cx="12" cy="12" r="1" fill="currentColor" />
    </>
  ),
  clock: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7.5V12l3 2" />
    </>
  ),
  bell: (
    <>
      <path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 1.5h-15z" />
      <path d="M10 20.5a2 2 0 0 0 4 0" />
    </>
  ),
  eye: (
    <>
      <path d="M2 12s3.8-6.5 10-6.5S22 12 22 12s-3.8 6.5-10 6.5S2 12 2 12z" />
      <circle cx="12" cy="12" r="3" />
    </>
  ),
  ear: <path d="M6.5 9a5.5 5.5 0 1 1 11 0c0 3.2-3 4-3 7a2.8 2.8 0 0 1-5.6.5" />,
  hand: <path d="M8 13V5.5a1.5 1.5 0 0 1 3 0V11M11 11V4a1.5 1.5 0 0 1 3 0v7M14 11V5.8a1.5 1.5 0 0 1 3 0V14a7 7 0 0 1-7 7c-3 0-4.5-1.5-6-4l-2-3a1.5 1.5 0 0 1 2.4-1.8L8 15" />,
  brain: <path d="M9 4a3 3 0 0 0-3 3 3 3 0 0 0-2 5 3 3 0 0 0 2 5 3 3 0 0 0 6 1V5.5A2 2 0 0 0 9 4zM15 4a3 3 0 0 1 3 3 3 3 0 0 1 2 5 3 3 0 0 1-2 5 3 3 0 0 1-6 1" />,
  shield: <path d="M12 3l7.5 3v6c0 4.5-3.2 7.8-7.5 9-4.3-1.2-7.5-4.5-7.5-9V6z" />,
  globe: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M3.5 12h17M12 3.5c2.6 2.6 2.6 14.4 0 17M12 3.5c-2.6 2.6-2.6 14.4 0 17" />
    </>
  ),
  /** Ustoz (the tutor tab): a person in front of a chalkboard — Profil keeps the plain person (wave 2) */
  tutor: (
    <>
      <path d="M9.5 4h10.5a1.5 1.5 0 0 1 1.5 1.5v7a1.5 1.5 0 0 1-1.5 1.5h-5.5" />
      <path d="M14 9h4" />
      <circle cx="6.5" cy="9" r="3.2" />
      <path d="M2 21c.6-3.4 2.2-5.4 4.5-5.4s3.9 2 4.5 5.4" />
    </>
  ),
  user: (
    <>
      <circle cx="12" cy="8" r="4" />
      <path d="M4.5 21c1-4 3.9-6 7.5-6s6.5 2 7.5 6" />
    </>
  ),
  plus: <path d="M12 5v14M5 12h14" />,
  minus: <path d="M5 12h14" />,
  heart: <path d="M12 20s-7.5-4.5-7.5-10A4.5 4.5 0 0 1 12 7a4.5 4.5 0 0 1 7.5 3c0 5.5-7.5 10-7.5 10z" />,
  bus: (
    <>
      <rect x="4" y="3" width="16" height="15" rx="3" />
      <path d="M4 11h16M8 21v-3M16 21v-3" />
    </>
  ),
  calendar: (
    <>
      <rect x="3.5" y="5" width="17" height="15.5" rx="3" />
      <path d="M3.5 10h17M8 3v4M16 3v4" />
    </>
  ),
  snow: <path d="M12 2.5v19M3.8 7.2l16.4 9.6M3.8 16.8l16.4-9.6" />,
  // feat/lesson-fullscreen: full screen on / off, and the board-only switch (a chalkboard on its stand)
  expand: <path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5" />,
  shrink: <path d="M9 4v5H4M15 4v5h5M15 20v-5h5M9 20v-5H4" />,
  board: (
    <>
      <rect x="3" y="4" width="18" height="12" rx="2" />
      <path d="M7 9.5l2-2 2 2M13 8h4M13 11.5h3M8 20l2-4M16 20l-2-4" />
    </>
  ),
} satisfies Record<string, ReactNode>;
export type IconName = keyof typeof IC;
export const ICON_NAMES = Object.keys(IC) as IconName[];

/** a v4 icon by name. `strokeWidth` 2.5 by default (v3ds ic()), 2.6–2.8 for small bold icons. */
export const Icon = ({ name, size = 24, strokeWidth = 2.5, className }: { name: IconName; size?: number; strokeWidth?: number; className?: string }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
    {IC[name]}
  </svg>
);

export const HomeIcon = ({ size = 24, className }: P) => (
  <svg width={size} height={size} viewBox="0 0 24 24" className={className} aria-hidden>
    <path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z" fill="currentColor" />
  </svg>
);
export const BookIcon = ({ size = 24, className }: P) => (
  <svg width={size} height={size} viewBox="0 0 24 24" className={className} aria-hidden>
    <path d="M4 5c3-1.5 5.5-1.5 8 0v15c-2.5-1.5-5-1.5-8 0zM12 5c2.5-1.5 5-1.5 8 0v15c-3-1.5-5.5-1.5-8 0z" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
  </svg>
);
export const ChartIcon = ({ size = 24, className }: P) => (
  <svg width={size} height={size} viewBox="0 0 24 24" className={className} aria-hidden>
    <g fill="currentColor">
      <rect x="4" y="12" width="4" height="8" rx="1" />
      <rect x="10" y="7" width="4" height="13" rx="1" />
      <rect x="16" y="3" width="4" height="17" rx="1" />
    </g>
  </svg>
);
export const GearIcon = ({ size = 24, className }: P) => <Icon name="gear" size={size} strokeWidth={2.4} className={className} />;
export const FlameIcon = ({ size = 20, className }: P) => (
  <svg width={size} height={size} viewBox="0 0 24 24" className={className} aria-hidden>
    <path d="M12 2c1.5 4.5 6 6 6 12a6 6 0 0 1-12 0c0-2.6 1.3-4 2.6-5.2.2 2.3 1.3 3.4 2.4 3.4 0-3.6-1.4-6 1-10.2z" fill="var(--color-streak)" />
    <path d="M12 12c.8 2 2.6 2.7 2.6 5a2.6 2.6 0 0 1-5.2 0c0-1.5.9-2.4 1.6-3 .1 1 .6 1.5 1 1.5 0-1.5-.6-2.5 0-3.5z" fill="var(--color-xp)" />
  </svg>
);
export const StarIcon = ({ size = 40, className }: P) => (
  <svg width={size} height={size} viewBox="0 0 24 24" className={className} aria-hidden>
    <path d="M12 2l3 6.5 7 .8-5.2 4.8 1.5 7L12 17.6 5.7 21l1.5-7L2 9.3l7-.8z" fill="var(--color-xp)" stroke="var(--color-xp-pressed)" strokeWidth="1" />
  </svg>
);
export const TrophyIcon = ({ size = 46, className }: P) => (
  <svg width={size} height={size} viewBox="0 0 24 24" className={className} aria-hidden>
    <path d="M7 3h10v5a5 5 0 0 1-10 0z" fill="var(--color-xp)" />
    <path d="M7 5H4v2a3 3 0 0 0 3 3M17 5h3v2a3 3 0 0 1-3 3" fill="none" stroke="var(--color-xp-pressed)" strokeWidth="1.6" />
    <rect x="10.5" y="12.5" width="3" height="4" fill="var(--color-xp-pressed)" />
    <rect x="7.5" y="16.5" width="9" height="3" rx="1" fill="var(--color-xp-icon)" />
    <path d="M12 4.5l.9 1.8 2 .2-1.5 1.3.4 2-1.8-1-1.8 1 .4-2L9.1 6.5l2-.2z" fill="var(--color-streak-soft)" />
  </svg>
);
export const BackIcon = ({ size = 22, className }: P) => <Icon name="back" size={size} strokeWidth={2.8} className={className} />;
export const ArrowIcon = ({ size = 20, className }: P) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
    <path d="M5 12h14M13 6l6 6-6 6" />
  </svg>
);
export const ChevronIcon = ({ size = 16, className }: P) => <Icon name="chev" size={size} strokeWidth={2.6} className={className} />;
export const CloseIcon = ({ size = 22, className }: P) => <Icon name="x" size={size} strokeWidth={2.8} className={className} />;
export const MicIcon = ({ size = 22, className }: P) => <Icon name="mic" size={size} strokeWidth={2.5} className={className} />;
export const SpeakerIcon = ({ size = 22, className }: P) => <Icon name="speaker" size={size} strokeWidth={2.5} className={className} />;
// mockup v2 tab icons
export const CupIcon = ({ size = 24, className }: P) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden>
    <path d="M7 4h10v5a5 5 0 01-10 0zM4 5h3v3a3 3 0 01-3-3zM20 5h-3v3a3 3 0 003-3zM10 15h4v3h3v3H7v-3h3z" />
  </svg>
);
export const UserIcon = ({ size = 24, className }: P) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden>
    <circle cx="12" cy="8" r="4" />
    <path d="M4 21c1-5 5-7 8-7s7 2 8 7z" />
  </svg>
);
export const CheckIcon = ({ size = 16, className, color = "currentColor" }: P & { color?: string }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
    <path d="M5 12l5 5 9-10" />
  </svg>
);
export const LockIcon = ({ size = 12, className }: P) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" className={className} aria-hidden>
    <rect x="5" y="11" width="14" height="10" rx="2" />
    <path d="M8 11V8a4 4 0 0 1 8 0v3" />
  </svg>
);
export const TriangleIcon = ({ size = 30, color = "#fff" }: P & { color?: string }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2.6" strokeLinejoin="round" aria-hidden>
    <path d="M12 4l9 16H3z" />
  </svg>
);
export const BarsIcon = ({ size = 30, color = "#fff" }: P & { color?: string }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill={color} aria-hidden>
    <rect x="3" y="13" width="4" height="8" rx="1" />
    <rect x="10" y="8" width="4" height="13" rx="1" />
    <rect x="17" y="3" width="4" height="18" rx="1" />
  </svg>
);
/** number keypad "delete one digit" (a key with a ✕ inside, pointing left) */
export const BackspaceIcon = ({ size = 22, className }: P) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
    <path d="M9 5h10a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H9l-6-7z" />
    <path d="M12.5 9.5l5 5M17.5 9.5l-5 5" />
  </svg>
);
export const KeyboardIcon = ({ size = 22, className }: P) => <Icon name="kb" size={size} strokeWidth={2.4} className={className} />;
export const ReplayIcon = ({ size = 18, className }: P) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
    <path d="M4 12a8 8 0 1 0 3-6.2" />
    <path d="M4 4v5h5" />
  </svg>
);
/** the Buddy wordmark (owner pick 11 Dec 2026, logo option 4): lowercase, Lilita One, dark teal on paper */
export const Logo = ({ size = 36 }: { size?: number }) => (
  <span translate="no" style={{ fontFamily: "var(--font-logo)", fontWeight: 400, fontSynthesis: "none", lineHeight: 1, fontSize: size, color: "var(--color-teal-ink)" }}>
    {brand.name.toLowerCase()}
  </span>
);
/** a little stack of voxel blocks (was the O'yinlar tab icon) */
export const BlocksIcon = ({ size = 24, className }: P) => (
  <svg width={size} height={size} viewBox="0 0 24 24" className={className} aria-hidden>
    <rect x="3" y="13" width="8" height="8" rx="1.5" fill="currentColor" />
    <rect x="13" y="13" width="8" height="8" rx="1.5" fill="currentColor" opacity=".7" />
    <rect x="8" y="3.5" width="8" height="8" rx="1.5" fill="none" stroke="currentColor" strokeWidth="2.2" />
  </svg>
);

// ── v2 tab bar icons (docs/mockups/v2): 1.9-px line icons in currentColor ──
const line = { fill: "none", stroke: "currentColor", strokeWidth: 1.9, strokeLinecap: "round", strokeLinejoin: "round" } as const;
export const GlobeIcon = ({ size = 24, className }: P) => (
  <svg width={size} height={size} viewBox="0 0 24 24" className={className} aria-hidden {...line}>
    <circle cx="12" cy="12" r="9" />
    <path d="M3 12h18M12 3c2.8 3 2.8 15 0 18M12 3c-2.8 3-2.8 15 0 18" />
  </svg>
);
export const LessonsIcon = ({ size = 24, className }: P) => (
  <svg width={size} height={size} viewBox="0 0 24 24" className={className} aria-hidden {...line}>
    <rect x="5" y="3.5" width="14" height="17" rx="2.5" />
    <path d="M5 15.5h14" />
  </svg>
);
export const GamepadIcon = ({ size = 24, className }: P) => (
  <svg width={size} height={size} viewBox="0 0 24 24" className={className} aria-hidden {...line}>
    <rect x="2.5" y="7" width="19" height="11" rx="5.5" />
    <path d="M7.5 10.5v4M5.5 12.5h4" />
    <circle cx="15.5" cy="11.5" r=".6" fill="currentColor" />
    <circle cx="17.5" cy="13.5" r=".6" fill="currentColor" />
  </svg>
);
export const TutorIcon = ({ size = 24, className }: P) => (
  <svg width={size} height={size} viewBox="0 0 24 24" className={className} aria-hidden {...line}>
    <circle cx="12" cy="8" r="4" />
    <path d="M4.5 20.5c1.2-4.2 4.2-6.2 7.5-6.2s6.3 2 7.5 6.2" />
  </svg>
);
export const StarLineIcon = ({ size = 24, className }: P) => (
  <svg width={size} height={size} viewBox="0 0 24 24" className={className} aria-hidden {...line}>
    <path d="M12 3.2l2.6 5.5 6 .8-4.4 4.1 1.1 5.9L12 16.6l-5.3 2.9 1.1-5.9-4.4-4.1 6-.8z" />
  </svg>
);
export const BoltIcon = ({ size = 20, className }: P) => <Icon name="bolt" size={size} strokeWidth={2.5} className={className} />;
export const PlayIcon = ({ size = 20, className }: P) => <Icon name="play" size={size} strokeWidth={2.5} className={className} />;
export const SearchIcon = ({ size = 22, className }: P) => (
  <svg width={size} height={size} viewBox="0 0 24 24" className={className} aria-hidden {...line} strokeWidth={2.4}>
    <circle cx="11" cy="11" r="7" />
    <path d="M16.5 16.5L21 21" />
  </svg>
);

// ── v2 flat line icons ──
export const BoltLineIcon = ({ size = 20, className }: P) => (
  <svg width={size} height={size} viewBox="0 0 24 24" className={className} aria-hidden fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinejoin="round">
    <path d="M13 2L4 14h7l-1 8 9-12h-7z" />
  </svg>
);

export const BusIcon = ({ size = 20, className }: P) => (
  <svg width={size} height={size} viewBox="0 0 24 24" className={className} aria-hidden fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
    <rect x="4" y="3" width="16" height="15" rx="3" />
    <path d="M4 11h16M8 18v3M16 18v3M8 14.5h.01M16 14.5h.01" />
  </svg>
);

export const TrophyLineIcon = ({ size = 20, className }: P) => (
  <svg width={size} height={size} viewBox="0 0 24 24" className={className} aria-hidden fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round">
    <path d="M8 4h8v5a4 4 0 0 1-8 0zM8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M8 21h8M10 17h4" />
  </svg>
);

export const FlameLineIcon = ({ size = 20, className }: P) => (
  <svg width={size} height={size} viewBox="0 0 24 24" className={className} aria-hidden fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinejoin="round">
    <path d="M12 3c1 3 5 5 5 10a5 5 0 0 1-10 0c0-3 2-4 2-7 1 1 2 2 3 2 0-2-1-3 0-5z" />
  </svg>
);

export const StarOutlineIcon = ({ size = 20, className }: P) => (
  <svg width={size} height={size} viewBox="0 0 24 24" className={className} aria-hidden fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinejoin="round">
    <path d="M12 3l2.7 5.6 6.1.8-4.5 4.2 1.1 6-5.4-2.9-5.4 2.9 1.1-6L3.2 9.4l6.1-.8z" />
  </svg>
);

export const BulbIcon = ({ size = 20, className }: P) => (
  <svg width={size} height={size} viewBox="0 0 24 24" className={className} aria-hidden fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10.5c.7.7 1 1.5 1 2.5h6c0-1 .3-1.8 1-2.5A6 6 0 0 0 12 3z" />
  </svg>
);

export const SoundIcon = ({ size = 20, className }: P) => <Icon name="speaker" size={size} strokeWidth={2.5} className={className} />;

export const CheckLineIcon = ({ size = 20, className }: P) => <Icon name="check" size={size} strokeWidth={2.8} className={className} />;

export const LockLineIcon = ({ size = 20, className }: P) => (
  <svg width={size} height={size} viewBox="0 0 24 24" className={className} aria-hidden fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round">
    <rect x="5" y="11" width="14" height="10" rx="2.5" />
    <path d="M8 11V8a4 4 0 0 1 8 0v3" />
  </svg>
);
