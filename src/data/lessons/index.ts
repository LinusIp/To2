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
import exprEval from "./expr-eval.json";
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
import enHaveGot from "./en-have-got.json";
import enPresentSimple from "./en-present-simple.json";
import enPresentContinuous from "./en-present-continuous.json";
import enPastSimple from "./en-past-simple.json";
import enSayLetters1 from "./en-say-letters-1.json";
import enSayLetters2 from "./en-say-letters-2.json";
import enSayLetters3 from "./en-say-letters-3.json";
import enSaySounds from "./en-say-sounds.json";
import enSayWords from "./en-say-words.json";
import enSayPhrases from "./en-say-phrases.json";

const bySkill = (list: LessonScript[]): Record<string, LessonScript> => Object.fromEntries(list.map((s) => [s.skillId, s]));

/** The first 5 lessons of the grade-5 path, in order. */
export const PATH_SCRIPTS: LessonScript[] = [
  loadLessonScript(natPlaceValue, "nat-place-value.json"),
  loadLessonScript(natAddSub, "nat-add-sub.json"),
  loadLessonScript(natMul, "nat-mul.json"),
  loadLessonScript(natDiv, "nat-div.json"),
  loadLessonScript(natOrderOps, "nat-order-ops.json"),
];

/**
 * Prepared lessons a learner of another grade meets first: expr-eval opens grade 7 ("x" = a box of apples). It used to be
 * written by the AI while the learner waited (14 Dec 2026).
 */
export const EXTRA_SCRIPTS: LessonScript[] = [loadLessonScript(exprEval, "expr-eval.json")];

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

/** The 9 lessons of the Ingliz tili path, in order (taught in Uzbek; English words carry `english` marks). */
export const ENGLISH_SCRIPTS: LessonScript[] = [
  loadLessonScript(enAlphabet, "en-alphabet.json"),
  loadLessonScript(enPronouns, "en-pronouns.json"),
  loadLessonScript(enToBe, "en-to-be.json"),
  loadLessonScript(enArticles, "en-articles.json"),
  loadLessonScript(enPlurals, "en-plurals.json"),
  loadLessonScript(enHaveGot, "en-have-got.json"),
  loadLessonScript(enPresentSimple, "en-present-simple.json"),
  loadLessonScript(enPresentContinuous, "en-present-continuous.json"),
  loadLessonScript(enPastSimple, "en-past-simple.json"),
];

/**
 * "Talaffuz": the pronunciation units (say it aloud, letter by letter, checked by checkPronunciation). Their skill is
 * en-alphabet (mastery), so they are found by their own unit id: /lesson/en-say-letters-1 …
 */
export const PRONUNCIATION_SCRIPTS: LessonScript[] = [
  loadLessonScript(enSayLetters1, "en-say-letters-1.json"),
  loadLessonScript(enSayLetters2, "en-say-letters-2.json"),
  loadLessonScript(enSayLetters3, "en-say-letters-3.json"),
  loadLessonScript(enSaySounds, "en-say-sounds.json"),
  loadLessonScript(enSayWords, "en-say-words.json"),
  loadLessonScript(enSayPhrases, "en-say-phrases.json"),
];
export const PRONUNCIATION_UNIT_IDS = PRONUNCIATION_SCRIPTS.map((s) => s.id.replace(/^path-/, ""));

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
  ...bySkill(EXTRA_SCRIPTS),
  ...bySkill(PHYSICS_SCRIPTS),
  ...bySkill(ENGLISH_SCRIPTS),
  ...Object.fromEntries(PRONUNCIATION_SCRIPTS.map((s) => [s.id.replace(/^path-/, ""), s])),
};

/** The bundled script for a skill, or undefined (no "nearest lesson" guessing: the runner decides the fallback). */
export function scriptFor(skillId: string): LessonScript | undefined {
  return LESSON_SCRIPTS[skillId];
}

/** Kept for existing callers; now finds every bundled lesson, not only the 4 demos. */
export const demoScriptFor = scriptFor;
