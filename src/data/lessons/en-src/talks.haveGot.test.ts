// The end-of-lesson talks of en-have-got and en-present-simple (same checks as the "conversation specs" block in
// src/lib/lesson/converse.test.ts): every model answer and starter passes its own turn, the typical mistakes are
// caught as traps, and the English lines stay short.
import { describe, expect, it } from "vitest";
import { hear } from "@/lib/lesson/converse";
import { haveGotTalk } from "./lessons/haveGot";
import { presentSimpleTalk } from "./lessons/presentSimple";

const TALKS = { "en-have-got": haveGotTalk, "en-present-simple": presentSimpleTalk };

describe("have got / present simple talks", () => {
  for (const [id, spec] of Object.entries(TALKS)) {
    it(`${id}: every model answer passes its own turn; starters are understood; lines stay short`, () => {
      for (const t of spec.turns) {
        expect(["answer", "trap"], `${id}/${t.id}: "${t.model.en}"`).toContain(hear(t, t.model.en).kind);
        expect(hear(t, t.model.en).kind, `${id}/${t.id}: the model hits no trap`).toBe("answer");
        for (const s of t.starters) expect(hear(t, s).kind, `${id}/${t.id} starter "${s}"`).toBe("answer");
        for (const l of [t.ask, t.react, t.model, ...(t.no ? [t.no] : []), ...t.traps.map((x) => x.recast)])
          expect(l.en.split(/(?<=[.!?])\s+/).length, `${id}/${t.id}: ${l.en}`).toBeLessThanOrEqual(2);
      }
    });
  }

  it("en-have-got: contractions and typical mistakes", () => {
    const [pet, family, mum] = haveGotTalk.turns;
    expect(hear(pet, "I've got a dog").kind).toBe("answer");
    expect(hear(pet, "No, I haven't.")).toMatchObject({ kind: "answer", pattern: "no i have not" });
    expect(hear(pet, "I has got a cat")).toMatchObject({ kind: "trap", trap: { mistake: "has-for-all" } });
    expect(hear(pet, "I am a cat")).toMatchObject({ kind: "trap", trap: { mistake: "be-for-possession" } });
    expect(hear(family, "I have got two brother")).toMatchObject({ kind: "trap", trap: { mistake: "no-plural-after-number" } });
    expect(hear(family, "I have got two brothers").kind).toBe("answer");
    expect(hear(mum, "She's got a phone").kind).toBe("answer");
    expect(hear(mum, "She have got a phone")).toMatchObject({ kind: "trap", trap: { mistake: "have-with-third-person" } });
    expect(hear(mum, "No, she hasn't.")).toMatchObject({ kind: "answer", pattern: "no she has not" });
  });

  it("en-present-simple: typical mistakes", () => {
    const [morning, play, family] = presentSimpleTalk.turns;
    expect(hear(morning, "I get up at six")).toMatchObject({ kind: "answer", slots: { number: "six" } });
    expect(hear(morning, "I am get up at six")).toMatchObject({ kind: "trap", trap: { mistake: "be-with-verb" } });
    expect(hear(play, "No, I don't.")).toMatchObject({ kind: "answer", pattern: "no i do not" });
    expect(hear(play, "I plays football")).toMatchObject({ kind: "trap", trap: { mistake: "s-with-i-you-we-they" } });
    expect(hear(family, "She like tea")).toMatchObject({ kind: "trap", trap: { mistake: "no-third-person-s" } });
    expect(hear(family, "My dad likes football")).toMatchObject({ kind: "answer", slots: { any: "football" } });
  });
});
