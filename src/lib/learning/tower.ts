// Topic tower (Buddy UI v2, mockup 4-mavzu-minorasi.png): one course section as a painted tower.
// Lesson stops sit ON the painted road, bottom → top, one per skill of the section, in learning order; the castle at
// the top is the final "Qal'a — sinov". Pure functions (tested in tower.test.ts).
import type { Skill } from "@/data/skills";
import { isSpeakingId, speakingHref } from "@/config/courses/english/speaking/skills";
import { MASTERED, P_START } from "./mastery";
import { buildMindMap, buildPath, type Curriculum, type MasteryMap, type PathOptions } from "./path";

/** The 4 states a stop can show (colour + icon + word). */
export type StopState = "mastered" | "current" | "next" | "locked";

export interface TowerStop {
  /** 1-based number along the road (the castle is the last one) */
  n: number;
  kind: "lesson" | "castle";
  /** skill id (castle: the section's last skill — the final test practises it) */
  id: string;
  title: string;
  state: StopState;
  p: number;
  /** position on the art, 0..1 */
  x: number;
  y: number;
  /** label card side (alternates along the road) and the free width there, as a share of the visible column */
  side: "left" | "right";
  room: number;
  reach: number;
  /** locked: the unmastered prerequisite to finish first */
  lockedBy: string | null;
  /**
   * locked lessons only: "next" = the first locked lesson along the road (the one that opens soonest; orange + lock on
   * the island), "later" = every locked lesson after it (brown stone + star). null for open stops and the castle.
   */
  lockTier: "next" | "later" | null;
  href: string | null;
}

export interface Tower {
  curriculum: string;
  curriculumTitle: string;
  section: string;
  slug: string;
  stops: TowerStop[];
  /** stops done (mastered lessons) / all stops incl. the castle */
  done: number;
  total: number;
  /** mean mastery of the section's skills, 0..100 */
  percent: number;
  current: TowerStop | null;
}

/** URL-safe section id: "Bo'linish va EKUK/EKUB" → "bo-linish-va-ekuk-ekub" (Uzbek ʻ ’ ' are separators). */
export function sectionSlug(section: string): string {
  return section
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/** Find a section by slug; maths first, then the other courses (or only `curriculumId` if given). */
export function findSection(curricula: Record<string, Curriculum>, slug: string, curriculumId?: string | null): { curriculum: Curriculum; section: string } | null {
  const order = curriculumId && curricula[curriculumId] ? [curricula[curriculumId]] : Object.values(curricula);
  for (const c of order) {
    const section = [...new Set(c.skills.map((s) => s.section))].find((s) => sectionSlug(s) === slug);
    if (section) return { curriculum: c, section };
  }
  return null;
}

/** Shown on the bottom card (mockup: "Lola bilan · 6 daqiqa · +40 XP"): a typical lesson's length and XP. */
export const LESSON_MINUTES = 6;
export const LESSON_XP = 40;

/** Lesson stops are spread evenly by HEIGHT from the dock up to just below the castle; the castle sits at the road's end. */
export const FIRST_Y = 0.905;
export const LAST_Y = 0.25;
/** Label room is measured from the stop's centre: half a stop (24 px) + a gap, as a share of a 390 px wide column. */
const EDGE = 0.075;

/** x of the road at height y (first crossing walking up from the dock); linear between traced points. */
export function roadXAt(road: [number, number][], y: number): number {
  for (let i = 1; i < road.length; i++) {
    const [x0, y0] = road[i - 1];
    const [x1, y1] = road[i];
    if ((y0 - y) * (y1 - y) <= 0 && y0 !== y1) return x0 + ((x1 - x0) * (y - y0)) / (y1 - y0);
  }
  return road[road.length - 1][0];
}

export interface StopPlace {
  x: number;
  y: number;
  side: "left" | "right";
  /** free width on the label's side, as a share of the VISIBLE column's width (after a 390 px column's stop + gap) */
  room: number;
  /** distance from the stop's centre to the column's edge on the label's side, as a share of the visible width */
  reach: number;
}

/**
 * `count` lesson stops + the castle. Labels alternate sides (neighbours never share one); the phase is chosen so the
 * narrowest label gets the most room.
 */
export function placeStops(road: [number, number][], count: number, zoom = 1): StopPlace[] {
  const pts = Array.from({ length: count }, (_, i) => {
    const y = count <= 1 ? FIRST_Y : FIRST_Y - ((FIRST_Y - LAST_Y) * i) / (count - 1);
    return [roadXAt(road, y), y] as [number, number];
  });
  pts.push(road[road.length - 1]);
  // the art is `zoom`× the column's width, centred: the column shows art x in [visL, visR]
  const visL = 0.5 - 0.5 / zoom;
  const visR = 0.5 + 0.5 / zoom;
  const reachOf = (x: number, side: "left" | "right") => (side === "left" ? (x - visL) * zoom : (visR - x) * zoom);
  const roomOf = (x: number, side: "left" | "right") => reachOf(x, side) - EDGE;
  const sideOf = (i: number, phase: 0 | 1): "left" | "right" => ((i + phase) % 2 === 0 ? "left" : "right");
  const worst = (phase: 0 | 1) => Math.min(...pts.map(([x], i) => roomOf(x, sideOf(i, phase))));
  const phase: 0 | 1 = worst(0) >= worst(1) ? 0 : 1;
  return pts.map(([x, y], i) => {
    const side = sideOf(i, phase);
    return { x, y, side, room: roomOf(x, side), reach: reachOf(x, side) };
  });
}

/**
 * Learning order of a section's skills: prerequisites first (topological inside the section); among ready skills the
 * mastered ones first, then the personal path's order, then grade, then the curriculum's own order.
 */
export function sectionOrder(skills: Skill[], mastery: MasteryMap, pathOrder: string[]): Skill[] {
  const ids = new Set(skills.map((s) => s.id));
  const pos = new Map(pathOrder.map((id, i) => [id, i]));
  const idx = new Map(skills.map((s, i) => [s.id, i]));
  const remaining = new Set(ids);
  const out: Skill[] = [];
  const by = new Map(skills.map((s) => [s.id, s]));
  const key = (s: Skill) => [(mastery[s.id] ?? P_START) >= MASTERED ? 0 : 1, pos.get(s.id) ?? 999, s.grade, idx.get(s.id)!];
  while (remaining.size) {
    const ready = [...remaining].map((id) => by.get(id)!).filter((s) => s.prereqs.every((p) => !remaining.has(p)));
    const pool = ready.length ? ready : [...remaining].map((id) => by.get(id)!); // cycle guard
    pool.sort((a, b) => {
      const ka = key(a);
      const kb = key(b);
      for (let i = 0; i < ka.length; i++) if (ka[i] !== kb[i]) return ka[i] - kb[i];
      return 0;
    });
    out.push(pool[0]);
    remaining.delete(pool[0].id);
  }
  return out;
}

/** a stop's lesson: speaking units (sp-…) play on /speaking/<id>, every other skill on /lesson/<id> */
export function lessonHref(id: string): string {
  return isSpeakingId(id) ? speakingHref(id) : `/lesson/${encodeURIComponent(id)}`;
}
/** the castle's final test: a speaking section ends in a final conversation, the others in a practice set */
export function finalHref(lastId: string): string {
  return isSpeakingId(lastId) ? speakingHref(lastId, true) : `/practice/${encodeURIComponent(lastId)}?final=1`;
}

export function buildTower(
  curriculum: Curriculum,
  section: string,
  mastery: MasteryMap,
  grade: number,
  art: { road: [number, number][]; width: number; height: number; zoom?: number },
  opts: PathOptions = {},
): Tower {
  const path = buildPath(curriculum, mastery, grade, { touched: Object.keys(mastery), ...opts });
  const map = buildMindMap(curriculum, mastery, path, { grade });
  const leaf = new Map(map.branches.flatMap((b) => b.leaves).map((l) => [l.id, l]));
  const step = new Map(path.steps.map((s) => [s.id, s]));
  const skills = sectionOrder(
    curriculum.skills.filter((s) => s.section === section),
    mastery,
    path.order,
  );
  const places = placeStops(art.road, skills.length, art.zoom ?? 1);
  const pOf = (id: string) => mastery[id] ?? P_START;

  // states from the personal path / mind map; optional → next (it is open)
  // English speaking units are a plain chain instead (no grade inference: nobody "already knows" a speaking unit):
  // mastered when practised to MASTERED, open when every prerequisite is mastered, else locked
  const chain = skills.length > 0 && skills.every((s) => isSpeakingId(s.id));
  const states = skills.map((s): StopState => {
    if (chain) return pOf(s.id) >= MASTERED ? "mastered" : s.prereqs.every((p) => pOf(p) >= MASTERED) ? "next" : "locked";
    const st = leaf.get(s.id)?.status ?? "locked";
    if (pOf(s.id) >= MASTERED || st === "mastered") return "mastered";
    if (st === "current") return "current";
    return st === "locked" ? "locked" : "next";
  });
  // exactly one "Hozir": the path's current skill if it is in this section, else the first open stop
  let cur = states.indexOf("current");
  if (cur === -1) cur = states.findIndex((s) => s === "next");
  states.forEach((s, i) => {
    if (s === "current" && i !== cur) states[i] = "next";
  });
  if (cur !== -1) states[cur] = "current";

  const firstLocked = states.indexOf("locked");
  const stops: TowerStop[] = skills.map((s, i) => {
    const { x, y, side, room, reach } = places[i];
    const state = states[i];
    const blocker = state === "locked" ? ((chain ? null : step.get(s.id)?.lockedBy) ?? s.prereqs.find((p) => pOf(p) < MASTERED) ?? null) : null;
    return {
      n: i + 1,
      kind: "lesson",
      id: s.id,
      title: s.title_uz,
      state,
      p: pOf(s.id),
      x,
      y,
      side,
      room,
      reach,
      lockedBy: blocker,
      lockTier: state !== "locked" ? null : i === firstLocked ? "next" : "later",
      href: state === "locked" ? null : lessonHref(s.id),
    };
  });

  const allDone = skills.length > 0 && states.every((s) => s === "mastered");
  const last = skills[skills.length - 1];
  if (last) {
    const { x, y, side, room, reach } = places[places.length - 1];
    stops.push({
      n: stops.length + 1,
      kind: "castle",
      id: last.id,
      title: "",
      state: allDone ? "current" : "locked",
      p: 0,
      x,
      y,
      side,
      room,
      reach,
      lockedBy: allDone ? null : (skills.find((_, i) => states[i] !== "mastered")?.id ?? null),
      lockTier: null,
      href: allDone ? finalHref(last.id) : null,
    });
  }

  const done = states.filter((s) => s === "mastered").length;
  const percent = skills.length ? Math.round((skills.reduce((a, s) => a + Math.min(1, pOf(s.id)), 0) / skills.length) * 100) : 0;
  return {
    curriculum: curriculum.id,
    curriculumTitle: curriculum.title,
    section,
    slug: sectionSlug(section),
    stops,
    done,
    total: stops.length,
    percent,
    current: stops.find((s) => s.state === "current") ?? null,
  };
}

/** Display title of a skill id inside a curriculum (lock reasons). */
export function skillTitle(curriculum: Curriculum, id: string | null): string {
  return (id && curriculum.skills.find((s) => s.id === id)?.title_uz) || "";
}
