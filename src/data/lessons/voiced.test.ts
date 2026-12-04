// The bundled lessons are voiced, and the TTS audio cache is keyed by the spoken text + voice. A board re-layout
// (chalk size, coordinates, wipes) must never change what is spoken, so this compares every lesson with a snapshot
// of everything EXCEPT its chalk, taken before the 4 Dec 2026 chalk re-layout (docs/plan/wave1/w6-chalk.md):
// step ids and order, kinds, spoken text, hints, right/wrong, distractor feedback, English lines, tutor/voice ids.
// Only `chalk` arrays may differ. If a spoken line really has to change, re-voice it first, then update the snapshot.
import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { spokenLines, speechText, type LessonScript } from "@/lib/lesson/script";
import { LESSON_SCRIPTS } from "./index";
import snapshot from "./__fixtures__/voiced.snapshot.json";

const DIR = path.resolve(__dirname);
const files = fs.readdirSync(DIR).filter((f) => f.endsWith(".json")).sort();
const SNAP = snapshot as Record<string, unknown>;

/** the lesson without its chalk (deep) */
function voiced(v: unknown): unknown {
  if (Array.isArray(v)) return v.map(voiced);
  if (v && typeof v === "object") return Object.fromEntries(Object.entries(v).filter(([k]) => k !== "chalk").map(([k, x]) => [k, voiced(x)]));
  return v;
}

/** every TTS request a lesson can make, in order (what keys the audio cache) */
const ttsLines = (s: Pick<LessonScript, "steps">) =>
  s.steps.flatMap((st, i) => spokenLines(st).map((l) => `${"id" in st ? st.id : `#${i}`}/${l.label}: ${speechText(l.text)}`));

describe("re-layouts never change voiced text (paid TTS cache)", () => {
  it("the same 19 lesson files as the snapshot", () => {
    expect(files.map((f) => f.replace(/\.json$/, ""))).toEqual(Object.keys(SNAP).sort());
  });

  for (const f of files) {
    const name = f.replace(/\.json$/, "");
    it(`${name}: everything but chalk is unchanged (ids, order, spoken text, voices)`, () => {
      const now = JSON.parse(fs.readFileSync(path.join(DIR, f), "utf8"));
      expect(voiced(now)).toEqual(SNAP[name]);
    });
  }

  it("the parsed scripts speak exactly the snapshot's lines, in order", () => {
    for (const s of Object.values(LESSON_SCRIPTS)) {
      const snap = Object.values(SNAP).find((x) => (x as { id: string }).id === s.id) as Pick<LessonScript, "steps"> | undefined;
      expect(snap, s.id).toBeTruthy();
      expect(ttsLines(s), s.id).toEqual(ttsLines(snap!));
    }
  });
});
