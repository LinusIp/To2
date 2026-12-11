// The English lesson sources (authoring DSL in ./dsl.ts). One file per lesson in ./lessons; build.test.ts checks
// each one (validator, layout, glyphs) and that src/data/lessons/<skillId>.json is exactly what it builds.
import { alphabet } from "./lessons/alphabet";
import { pronouns } from "./lessons/pronouns";
import { toBe } from "./lessons/toBe";
import { articles } from "./lessons/articles";
import { plurals } from "./lessons/plurals";
import { haveGot } from "./lessons/haveGot";
import { presentSimple } from "./lessons/presentSimple";
import { presentContinuous } from "./lessons/presentContinuous";
import { pastSimple } from "./lessons/pastSimple";
import { PRON_UNITS } from "@/config/courses/english/pronunciation/items";
import { pronunciationScript } from "@/config/courses/english/pronunciation/lesson";

/**
 * builders; a builder returning null is a lesson not written yet. The JSON file is named after the lesson id without
 * "path-" (path-en-to-be → en-to-be.json, path-en-say-letters-1 → en-say-letters-1.json).
 */
export const EN_LESSON_SOURCES: (() => { id: string; skillId: string } | null)[] = [
  alphabet,
  pronouns,
  toBe,
  articles,
  plurals,
  haveGot,
  presentSimple,
  presentContinuous,
  pastSimple,
  // "Talaffuz": the pronunciation units (letters → sounds → words → phrases), built from the item table
  ...PRON_UNITS.map((u) => Object.defineProperty(() => pronunciationScript(u.id), "name", { value: u.id })),
];
