// The end-of-lesson talks of the two tense lessons (Present Continuous, Past Simple): every model answer and starter
// passes its own turn, every trap fires on its own words, and the English lines stay short. The lessons themselves
// validate with no warnings (build.test.ts fails only on errors).
import { describe, expect, it } from "vitest";
import { hear } from "@/lib/lesson/converse";
import { loadLessonScript, validateLessonScript } from "@/lib/lesson/script";
import { MISCONCEPTION_IDS } from "@/data/lessons/misconceptions";
import { CURRICULA } from "@/data/curricula";
import { presentContinuous, presentContinuousTalk } from "./lessons/presentContinuous";
import { pastSimple, pastSimpleTalk } from "./lessons/pastSimple";

const SKILL_IDS = Object.values(CURRICULA).flatMap((c) => c.skills.map((s) => s.id));

describe("tense talks", () => {
  for (const spec of [presentContinuousTalk, pastSimpleTalk]) {
    it(`${spec.id}: model answers and starters pass, traps fire, lines stay short`, () => {
      expect(spec.turns.length).toBeGreaterThanOrEqual(3);
      expect(spec.turns.length).toBeLessThanOrEqual(4);
      for (const t of spec.turns) {
        expect(["answer", "trap"], `${spec.id}/${t.id}: "${t.model.en}"`).toContain(hear(t, t.model.en).kind);
        for (const s of t.starters) expect(hear(t, s.replace(/…/g, "Aziz")).kind, `${spec.id}/${t.id} starter "${s}"`).toBe("answer");
        for (const trap of t.traps) expect(hear(t, `${trap.said} now`).kind, `${spec.id}/${t.id} trap "${trap.said}"`).toBe("trap");
        for (const l of [t.ask, t.react, t.model, ...(t.no ? [t.no] : []), ...t.traps.map((x) => x.recast)])
          expect(l.en.split(/(?<=[.!?])\s+/).length, `${spec.id}/${t.id}: ${l.en}`).toBeLessThanOrEqual(2);
      }
    });
  }

  it("a 'no' answer gets the no reaction line where the question allows it", () => {
    const friends = presentContinuousTalk.turns.find((t) => t.id === "friends")!;
    expect(hear(friends, "No, they are not.").kind).toBe("answer");
    const sunday = pastSimpleTalk.turns.find((t) => t.id === "sunday")!;
    expect(hear(sunday, "No.").kind).toBe("answer");
  });
});

describe("tense lessons", () => {
  for (const make of [presentContinuous, pastSimple]) {
    it(`${make.name}: no validator warnings, 24–36 steps (the talk included), 6–9 asks`, () => {
      const s = loadLessonScript(make(), make.name);
      const v = validateLessonScript(s, { skillIds: SKILL_IDS, misconceptionIds: MISCONCEPTION_IDS });
      expect(v.issues.map((i) => `${i.level} ${i.stepId ?? ""} ${i.rule}: ${i.message}`)).toEqual([]);
      expect(s.steps.length).toBeGreaterThanOrEqual(24);
      expect(s.steps.length).toBeLessThanOrEqual(36);
      const asks = s.steps.filter((x) => x.kind === "ask").length;
      expect(asks).toBeGreaterThanOrEqual(6);
      expect(asks).toBeLessThanOrEqual(9);
    });
  }
});
