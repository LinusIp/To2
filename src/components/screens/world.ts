// Learn-world helpers shared by Main, Subject and Path: a unit's glyph + colour, the subject list on the world map.
import type { TopicKind } from "@/components/ui/v4";

/** the glyph of a unit (a curriculum section) */
export function unitKind(section: string): TopicKind {
  const s = section.toLowerCase();
  if (/foiz|protsent/.test(s)) return "foiz";
  if (/tenglam|ifoda|algebr/.test(s)) return "tenglama";
  if (/geometr|shakl|perimetr|yuz|burchak/.test(s)) return "geo";
  return "kasr";
}

/** a unit's tile colour (top + edge, token vars), by position in the subject: blue, teal, purple, orange, green.
 *  Every top carries white 15 px text at ≥ 4.5:1 (the mockup's lighter teal/orange don't, so they are one step darker). */
export const UNIT_TONES = [
  { top: "var(--color-brand)", side: "var(--color-brand-pressed)" },
  { top: "var(--color-teal-edge)", side: "var(--color-teal-deep)" },
  { top: "var(--color-purple)", side: "var(--color-block-purple-edge)" },
  { top: "var(--color-subj-physics-ink)", side: "var(--color-orange-deep)" },
  { top: "var(--color-success)", side: "var(--color-cta-pressed)" },
] as const;
export const unitTone = (i: number) => UNIT_TONES[i % UNIT_TONES.length];

/** the subject islands on the world map (label anchors in % of the 2:3 map, measured on the v4 Main mockup) */
export const ISLANDS = [
  { id: "kimyo", name: "Kimyo", left: 9.2, top: 34.2, color: "", href: null as string | null },
  { id: "fizika", name: "Fizika", left: 60.5, top: 40.3, color: "var(--color-subj-physics)", href: "/fan/fizika" },
  { id: "matematika", name: "Matematika", left: 6.2, top: 68, color: "var(--color-subj-math)", href: "/fan/matematika" },
  { id: "ingliz", name: "Ingliz tili", left: 58, top: 85.5, color: "var(--color-subj-english)", href: "/fan/ingliz" },
] as const;
