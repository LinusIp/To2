// Data for the v5 Dunyo / Darslar / topic screens: a subject's units (= curriculum sections, the mockup's "topics")
// with the learner's progress, the Darslar filters and the topic-card colours. Pure (tested in units.test.ts).
import type { BentoTone } from "@/components/ui/bentoTone";
import type { Skill } from "@/data/skills";
import type { Roadmap } from "@/lib/learning/roadmap";
import { MASTERED } from "@/lib/learning/mastery";
import { buildTower, sectionSlug } from "@/lib/learning/tower";
import { findCourseSection } from "@/data/curricula";
import { towerArtFor } from "@/config/towers";

export interface Unit {
  sec: string;
  slug: string;
  /** lessons (skills) in the unit */
  total: number;
  /** mastered lessons */
  done: number;
  /** the learner has practised at least one lesson */
  touched: boolean;
  /** every lesson of the unit is locked (withTowerLocks: the same states its topic page shows) */
  locked: boolean;
  /** the first unmastered lesson (else the first) */
  first: string;
  /** locked units: the unit to finish first */
  needs: string | null;
  pct: number;
  stars: number;
}

export type UnitFilter = "all" | "started" | "finished";

export const starsOf = (pct: number) => (pct >= 100 ? 3 : pct >= 60 ? 2 : pct >= 25 ? 1 : 0);

/** the subject's units in curriculum order (`skills` already topologically ordered) */
export function subjectUnits(skills: Skill[], mastery: Record<string, number>, roadmap: Roadmap | null): Unit[] {
  const nodes = new Map((roadmap?.nodes ?? []).map((n) => [n.id, n]));
  const sections = [...new Set(skills.map((s) => s.section))];
  return sections.map((sec) => {
    const list = skills.filter((s) => s.section === sec);
    const done = list.filter((s) => (mastery[s.id] ?? 0) >= MASTERED).length;
    const touched = list.some((s) => (mastery[s.id] ?? 0) > 0 || nodes.get(s.id)?.started);
    const pct = Math.round((done / list.length) * 100);
    const first = (list.find((s) => (mastery[s.id] ?? 0) < MASTERED) ?? list[0]).id;
    return { sec, slug: sectionSlug(sec), total: list.length, done, touched, locked: false, first, needs: null, pct, stars: starsOf(pct) };
  });
}

/** a topic is locked when every lesson on its page is locked (buildTower, the topic page's own states); `needs` = the
 *  topic that holds the first lesson's blocker */
export function topicLock(lessons: { state: string; lockedBy: string | null }[], skills: Skill[], section: string): { locked: boolean; needs: string | null } {
  const locked = lessons.length > 0 && lessons.every((l) => l.state === "locked");
  const b = locked && lessons[0].lockedBy ? skills.find((k) => k.id === lessons[0].lockedBy) : undefined;
  return { locked, needs: b && b.section !== section ? b.section : null };
}

/** the units with their locks, as their topic pages will show them */
export function withTowerLocks(units: Unit[], subjectId: string, mastery: Record<string, number>, grade: number, started: string[]): Unit[] {
  return units.map((u) => {
    const found = findCourseSection(u.slug, subjectId);
    if (!found) return u;
    const tower = buildTower(found.curriculum, found.section, mastery, grade, towerArtFor(u.slug), { started });
    return { ...u, ...topicLock(tower.stops.filter((s) => s.kind === "lesson"), found.curriculum.skills, found.section) };
  });
}

export const isFinished = (u: Unit) => u.total > 0 && u.done >= u.total;
export const isStarted = (u: Unit) => !isFinished(u) && (u.done > 0 || u.touched);

export function filterUnits(units: Unit[], f: UnitFilter): Unit[] {
  if (f === "finished") return units.filter(isFinished);
  if (f === "started") return units.filter(isStarted);
  return units;
}

export const filterCounts = (units: Unit[]) => ({ all: units.length, started: units.filter(isStarted).length, finished: units.filter(isFinished).length });

/** the unit of the current lesson (if it is in this subject), else the first open unfinished one, else the first */
export function currentUnit(units: Unit[], roadmap: Roadmap | null, skills: Skill[]): Unit | undefined {
  const curSec = roadmap?.currentId ? skills.find((s) => s.id === roadmap.currentId)?.section : undefined;
  return units.find((u) => u.sec === curSec && !u.locked) ?? units.find((u) => !u.locked && !isFinished(u)) ?? units.find((u) => !u.locked) ?? units[0];
}

/** Darslar topic cards, in the mockup's order: mint, cyan, sand, teal-soft, sand-soft, mint-soft. With 2 or 3 columns
 *  no card has a left/right or up/down neighbour of the same colour (tested). */
export const TOPIC_TONES: readonly BentoTone[] = ["mint", "cyan", "sand", "teal-soft", "sand-soft", "mint-soft"];
export const topicTone = (i: number): BentoTone => TOPIC_TONES[i % TOPIC_TONES.length];

/** Dunyo subject cards, in the mockup's order: cyan, sand, mint (+ teal-soft); locked ones are white */
export const SUBJECT_TONES: readonly BentoTone[] = ["cyan", "sand", "mint", "teal-soft"];
