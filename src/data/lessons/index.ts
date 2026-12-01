// The 4 demo lessons as lesson scripts (docs/interfaces-v4.md §4). Data lives in the JSON files next to this one;
// it is parsed (zod) once at import, so a broken file fails loudly in tests and the build, never mid-lesson.
import { loadLessonScript, type LessonScript } from "@/lib/lesson/script";
import fracAddUnlike from "./frac-add-unlike.json";
import eqTwoStep from "./eq-two-step.json";
import pctOfNumber from "./pct-of-number.json";
import geoAreaRect from "./geo-area-rect.json";

export const DEMO_SCRIPTS: Record<string, LessonScript> = Object.fromEntries(
  [
    loadLessonScript(fracAddUnlike, "frac-add-unlike.json"),
    loadLessonScript(eqTwoStep, "eq-two-step.json"),
    loadLessonScript(pctOfNumber, "pct-of-number.json"),
    loadLessonScript(geoAreaRect, "geo-area-rect.json"),
  ].map((s) => [s.skillId, s]),
);

/** The demo script for a skill, or undefined (no "nearest lesson" guessing: the runner decides the fallback). */
export function demoScriptFor(skillId: string): LessonScript | undefined {
  return DEMO_SCRIPTS[skillId];
}
