// v4 numbers and badges:
//   <StatTile>      variant "banner" (Done / GameWin: a coloured label strip over a white value box) or "card" (Profil:
//                   a v4 card with a coloured icon, the value and a muted label).
//   <ProgressRing>  the daily-goal ring on Main (line track, flame-orange arc, the number in the middle).
//   <Medal>         the hexagon achievement medal (Profil, Yutuqlar) with an icon.
//   <TopicGlyph>    the rounded-square topic picture (kasr · foiz · tenglama · geo) in a subject colour.
import type { CSSProperties, ReactNode } from "react";
import { ui } from "@/i18n/uz-ui";
import { Icon, type IconName } from "../icons";

/** stat colours: the strip / icon colour and the value ink (all AA on white). v5: the banner strip carries white text,
 *  so every strip is ink ("white only on black"); the tone lives in the icon */
export type StatTone = "xp" | "success" | "brand" | "streak";
const STAT: Record<StatTone, { fill: string; icon: string }> = {
  xp: { fill: "var(--color-cta)", icon: "var(--color-xp-icon)" },
  success: { fill: "var(--color-cta)", icon: "var(--color-success)" },
  brand: { fill: "var(--color-brand)", icon: "var(--color-brand)" },
  streak: { fill: "var(--color-cta)", icon: "var(--color-streak)" },
};

export function StatTile({ variant = "banner", tone, label, value, icon, className = "" }: { variant?: "banner" | "card"; tone: StatTone; label: string; value: ReactNode; icon?: IconName; className?: string }) {
  const t = STAT[tone];
  if (variant === "banner")
    return (
      <div className={`v4-stat-banner pop-in ${className}`} style={{ ["--tone" as string]: t.fill } as CSSProperties}>
        <div className="v4-stat-banner-label">{label}</div>
        <div className="v4-stat-banner-value">
          {icon && (
            <span style={{ color: t.icon }}>
              <Icon name={icon} size={20} />
            </span>
          )}
          {value}
        </div>
      </div>
    );
  return (
    <div className={`card flex items-center gap-2.5 p-3 ${className}`}>
      {icon && (
        <span className="flex-none" style={{ color: t.icon }}>
          <Icon name={icon} size={26} />
        </span>
      )}
      <div className="min-w-0">
        <div className="text-[18px] leading-tight font-black">{value}</div>
        <div className="text-caption font-extrabold text-mut">{label}</div>
      </div>
    </div>
  );
}

export function ProgressRing({ value, total, size = 56, tone = "var(--color-streak)", label }: { value: number; total: number; size?: number; tone?: string; /** default "Kunlik maqsad: 12 / 20 XP" */ label?: string }) {
  const r = size / 2 - 5;
  const c = 2 * Math.PI * r;
  const off = c * (1 - Math.max(0, Math.min(1, value / Math.max(1, total))));
  const h = size / 2;
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={label ?? ui.v4.dailyGoal(value, total)} className="flex-none" style={{ ["--tone" as string]: tone } as CSSProperties}>
      <circle className="v4-ring-track" cx={h} cy={h} r={r} fill="none" strokeWidth={7} />
      <circle className="v4-ring-fill" cx={h} cy={h} r={r} fill="none" strokeWidth={7} strokeLinecap="round" strokeDasharray={c.toFixed(1)} strokeDashoffset={off.toFixed(1)} transform={`rotate(-90 ${h} ${h})`} />
      <text x="50%" y="54%" textAnchor="middle" dominantBaseline="middle" fontWeight={900} fontSize={13} fill="var(--color-ink)" fontFamily="var(--font-body)">
        {value}
      </text>
    </svg>
  );
}

export function Medal({ color, icon, size = 64, label }: { /** a token var */ color: string; icon: IconName; size?: number; /** omit when a visible name sits next to it */ label?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" role={label ? "img" : undefined} aria-label={label} aria-hidden={label ? undefined : true} className="flex-none">
      <path d="M32 3l25 14v30L32 61 7 47V17z" fill={color} />
      <path className="v4-medal-shine" d="M32 9l20 11.5v23L32 55 12 43.5v-23z" />
      <g transform="translate(20 20)" color="var(--color-white)">
        <Icon name={icon} size={24} strokeWidth={2.6} />
      </g>
    </svg>
  );
}

export type TopicKind = "kasr" | "foiz" | "tenglama" | "geo";
const GLYPH: Record<TopicKind, ReactNode> = {
  kasr: (
    <>
      <circle cx="32" cy="32" r="18" fill="none" stroke="currentColor" strokeWidth="5" />
      <path d="M32 32V14A18 18 0 0 1 50 32z" fill="currentColor" />
    </>
  ),
  foiz: (
    <>
      <circle cx="21" cy="21" r="6" fill="none" stroke="currentColor" strokeWidth="5" />
      <circle cx="43" cy="43" r="6" fill="none" stroke="currentColor" strokeWidth="5" />
      <path d="M45 17L19 47" stroke="currentColor" strokeWidth="5" strokeLinecap="round" />
    </>
  ),
  tenglama: (
    <>
      <path d="M14 24h14M14 34h14M38 20l12 16M50 20L38 36" stroke="currentColor" strokeWidth="5" strokeLinecap="round" />
      <path d="M16 46h32" stroke="currentColor" strokeWidth="5" strokeLinecap="round" opacity=".6" />
    </>
  ),
  geo: (
    <>
      <path d="M14 46L28 18l14 28z" fill="currentColor" />
      <rect x="34" y="30" width="18" height="18" rx="3" fill="none" stroke="currentColor" strokeWidth="5" />
    </>
  ),
};

export function TopicGlyph({ kind, color, size = 64, className = "" }: { kind: TopicKind; /** the tile colour (a token var) */ color: string; size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden className={`v4-glyph ${className}`} color="var(--color-white)">
      <rect width="64" height="64" rx="18" fill={color} />
      {GLYPH[kind]}
    </svg>
  );
}
