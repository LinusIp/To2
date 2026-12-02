// Lesson scripts (docs/interfaces-v4.md §4). Data lives in the JSON files next to this one; it is parsed (zod) once at
// import, so a broken file fails loudly in tests and the build, never mid-lesson.
//
// - PATH_SCRIPTS: the first 5 lessons of the grade-5 learning path, in path order (src/lib/learning/path.ts gives a
//   fresh grade-5 learner nat-place-value → nat-add-sub → nat-mul → nat-div; nat-order-ops is the next grade-5 skill).
// - DEMO_SCRIPTS: the 4 demo lessons of CLAUDE.md §15 (unchanged keys; To2-scene's /dev/stage plays these).
// - PHYSICS_SCRIPTS / ENGLISH_SCRIPTS: the first 5 lessons of the Fizika and Ingliz tili paths, in path order
//   (buildPath gives a fresh learner fiz-masofa-vaqt → fiz-tezlik → fiz-ortacha-tezlik → fiz-massa, then fiz-kuch;
//   en-alphabet → en-pronouns → en-to-be → en-articles, then en-plurals).
// - SUBJECT_PATH_SCRIPTS: those path lists by curriculum id (src/data/curricula.ts).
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
import fizMasofaVaqt from "./fiz-masofa-vaqt.json";
import fizTezlik from "./fiz-tezlik.json";
import fizOrtachaTezlik from "./fiz-ortacha-tezlik.json";
import fizMassa from "./fiz-massa.json";
import fizKuch from "./fiz-kuch.json";
import enAlphabet from "./en-alphabet.json";
import enPronouns from "./en-pronouns.json";
import enToBe from "./en-to-be.json";
import enArticles from "./en-articles.json";
import enPlurals from "./en-plurals.json";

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

/** The first 5 lessons of the Fizika (7-sinf) path, in order. */
export const PHYSICS_SCRIPTS: LessonScript[] = [
  loadLessonScript(fizMasofaVaqt, "fiz-masofa-vaqt.json"),
  loadLessonScript(fizTezlik, "fiz-tezlik.json"),
  loadLessonScript(fizOrtachaTezlik, "fiz-ortacha-tezlik.json"),
  loadLessonScript(fizMassa, "fiz-massa.json"),
  loadLessonScript(fizKuch, "fiz-kuch.json"),
];

/** The first 5 lessons of the Ingliz tili path, in order (taught in Uzbek; English words carry `english` marks). */
export const ENGLISH_SCRIPTS: LessonScript[] = [
  loadLessonScript(enAlphabet, "en-alphabet.json"),
  loadLessonScript(enPronouns, "en-pronouns.json"),
  loadLessonScript(enToBe, "en-to-be.json"),
  loadLessonScript(enArticles, "en-articles.json"),
  loadLessonScript(enPlurals, "en-plurals.json"),
];

/** The path lessons by curriculum id. */
export const SUBJECT_PATH_SCRIPTS: Record<string, LessonScript[]> = {
  matematika: PATH_SCRIPTS,
  fizika: PHYSICS_SCRIPTS,
  ingliz: ENGLISH_SCRIPTS,
};

/** Every bundled lesson script, by skill id. */
export const LESSON_SCRIPTS: Record<string, LessonScript> = {
  ...bySkill(PATH_SCRIPTS),
  ...DEMO_SCRIPTS,
  ...bySkill(PHYSICS_SCRIPTS),
  ...bySkill(ENGLISH_SCRIPTS),
};

/** The bundled script for a skill, or undefined (no "nearest lesson" guessing: the runner decides the fallback). */
export function scriptFor(skillId: string): LessonScript | undefined {
  return LESSON_SCRIPTS[skillId];
}

/** Kept for existing callers; now finds every bundled lesson, not only the 4 demos. */
export const demoScriptFor = scriptFor;
