// Profil "Bu hafta" (Buddy-06-Profil.html .bars): seven bars, Monday first. Pure, tested in week.test.ts.
//   past days: hatched teal, height from that day's XP; today: solid teal + the "N XP" tooltip; days ahead: outlined.
// Heights follow the mockup's scale — 4 px per XP (its sample: 24 XP today = 96 px, the goal 20 XP = 80 px) — and shrink
// when a big day would outgrow the card: the tallest bar is ≤ 112 px, so today's tooltip stays clear of the heading.
// A day with no XP keeps a 12 px stub so the row never looks broken; a day ahead is the mockup's 62 px outline.
import type { DayKey } from "@/lib/progress/time";

export type WeekBarKind = "past" | "today" | "next";
export interface WeekBar {
  /** 0 = Monday … 6 = Sunday */
  i: number;
  kind: WeekBarKind;
  xp: number;
  /** px */
  h: number;
}

export const BAR_PX_PER_XP = 4;
export const BAR_MAX = 112;
export const BAR_MIN = 12;
export const BAR_NEXT = 62;

/** Monday = 0 for a Tashkent day key ("2026-12-09" → 2, a Wednesday) */
export function weekdayIndex(day: DayKey): number {
  const d = new Date(`${day}T00:00:00Z`).getUTCDay();
  return Number.isNaN(d) ? 0 : (d + 6) % 7;
}

/** `today` = the snapshot's day (null offline → Monday is today, every day 0 XP); `weekXp` = Mon..Sun XP */
export function weekBars(today: DayKey | null, weekXp: readonly number[] | null): WeekBar[] {
  const t = today ? weekdayIndex(today) : 0;
  const raw = Array.from({ length: 7 }, (_, i) => (i > t ? 0 : Math.max(0, weekXp?.[i] ?? 0)));
  const top = Math.max(0, ...raw);
  const scale = top * BAR_PX_PER_XP > BAR_MAX ? BAR_MAX / top : BAR_PX_PER_XP;
  return raw.map((x, i) => {
    const kind: WeekBarKind = i < t ? "past" : i === t ? "today" : "next";
    const h = kind === "next" ? BAR_NEXT : x > 0 ? Math.max(BAR_MIN, Math.round(x * scale)) : BAR_MIN;
    return { i, kind, xp: Math.round(x), h };
  });
}
