// Lesson scripts (docs/interfaces-v4.md §4). Data lives in the JSON files next to this one; it is parsed (zod) once at
// import, so a broken file fails loudly in tests and the build, never mid-lesson.
//
// - PATH_SCRIPTS: the first 5 lessons of the grade-5 learning path, in path order (src/lib/learning/path.ts gives a
//   fresh grade-5 learner nat-place-value → nat-add-sub → nat-mul → nat-div; nat-order-ops is the next grade-5 skill).
// - DEMO_SCRIPTS: the 4 demo lessons of CLAUDE.md §15 (unchanged keys; To2-scene's /dev/stage plays these).
// - LESSON_SCRIPTS: all of them by skill id.
import { loadLessonScript, type LessonScript } from "@/lib/lesson/script";
import natPlaceValue from "./nat-place-value.json";
import natAddSub from "./nat-add-sub.json";
import natMul from "./nat-mul.json";
import natDiv from "./nat-div.json";
import natOrderOps from "./nat-order-ops.json";
import fracAddUnlike from "./frac-add-unlike.json";
import eqTwoStep from "./eq-two-step.json";
import pctOfNumber from "./pct-of-number.json";
import geoAreaRect from "./geo-area-rect.json";

const bySkill = (list: LessonScript[]): Record<string, LessonScript> => Object.fromEntries(list.map((s) => [s.skillId, s]));

/** The first 5 lessons of the grade-5 path, in order. */
export const PATH_SCRIPTS: LessonScript[] = [
  loadLessonScript(natPlaceValue, "nat-place-value.json"),
  loadLessonScript(natAddSub, "nat-add-sub.json"),
  loadLessonScript(natMul, "nat-mul.json"),
  loadLessonScript(natDiv, "nat-div.json"),
  loadLessonScript(natOrderOps, "nat-order-ops.json"),
];

export const DEMO_SCRIPTS: Record<string, LessonScript> = bySkill([
  loadLessonScript(fracAddUnlike, "frac-add-unlike.json"),
  loadLessonScript(eqTwoStep, "eq-two-step.json"),
  loadLessonScript(pctOfNumber, "pct-of-number.json"),
  loadLessonScript(geoAreaRect, "geo-area-rect.json"),
]);

/** Every bundled lesson script, by skill id. */
export const LESSON_SCRIPTS: Record<string, LessonScript> = { ...bySkill(PATH_SCRIPTS), ...DEMO_SCRIPTS };

/** The bundled script for a skill, or undefined (no "nearest lesson" guessing: the runner decides the fallback). */
export function scriptFor(skillId: string): LessonScript | undefined {
  return LESSON_SCRIPTS[skillId];
}

/** Kept for existing callers; now finds every bundled lesson, not only the 4 demos. */
export const demoScriptFor = scriptFor;
