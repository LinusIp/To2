// Subject registry for the personal path / mind map / course towns (src/lib/learning/path.ts).
// The Fizika and Ingliz tili skill graphs are byte-identical copies of the files on feat/subjects-2
// (src/data/skills.fizika.uz.json) and feat/languages (src/config/courses/english/skills.json), so the merge is clean.
import { SKILLS, SPEAKING_GRAPH, type Skill } from "./skills";
import fizikaRaw from "./skills.fizika.uz.json";
import englishRaw from "@/config/courses/english/skills.json";
import type { Curriculum } from "@/lib/learning/path";
import { findSection } from "@/lib/learning/tower";

export const CURRICULA: Record<string, Curriculum> = {
  matematika: { id: "matematika", title: "Matematika", skills: SKILLS },
  fizika: { id: "fizika", title: "Fizika", skills: fizikaRaw as Skill[] },
  ingliz: { id: "ingliz", title: "Ingliz tili", skills: englishRaw as Skill[] },
};

export const DEFAULT_CURRICULUM = "matematika";

/**
 * The English speaking units ("Gapirish 1–3") as their own small curriculum of the `ingliz` course: they are island
 * stops (tiles on /fan/ingliz come from SKILL_GRAPHS.ingliz), but they stay OUT of the English personal path / map /
 * town, so the grammar lessons a learner meets first don't change. Their stops unlock as a chain (tower.ts).
 */
export const SPEAKING_CURRICULUM: Curriculum = { id: "ingliz", title: "Ingliz tili", skills: SPEAKING_GRAPH };

/** a unit (section) of a course by its slug: the course's own sections, then (English) the speaking sections */
export function findCourseSection(slug: string, course?: string | null) {
  return findSection(CURRICULA, slug, course) ?? (!course || course === "ingliz" ? findSection({ speaking: SPEAKING_CURRICULUM }, slug) : null);
}

export function getCurriculum(id?: string | null): Curriculum {
  return (id && CURRICULA[id]) || CURRICULA[DEFAULT_CURRICULUM];
}
