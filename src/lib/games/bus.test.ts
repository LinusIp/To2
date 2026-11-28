import { describe, expect, it, vi } from "vitest";
import { seeded } from "@/data/problems";
import { checkAnswer } from "@/lib/learning/checker";
import { getSkill } from "@/data/skills";
import { BE_FORMS, BUS_BANK, BUS_PASSENGERS, BUS_SKILL, beFor, pickBus } from "./bus";
import { gameAnswer, GAME_IDS, GAME_MAX_P } from "./answer";
import { questHref, ARENA_GAMES } from "./quest";

describe("Qizil avtobus questions", () => {
  it("10 different passengers, every one on en-to-be with am / is / are", () => {
    for (let seed = 1; seed <= 30; seed++) {
      const qs = pickBus({ rng: seeded(seed) });
      expect(qs).toHaveLength(BUS_PASSENGERS);
      expect(new Set(qs.map((q) => q.q.toLowerCase())).size).toBe(BUS_PASSENGERS);
      for (const q of qs) {
        expect(q.skillId).toBe(BUS_SKILL);
        expect(q.choices).toEqual([...BE_FORMS]);
        expect(q.q).toContain("___");
        expect(`${q.before} ___ ${q.after}`).toBe(q.q.replace(/\s+/g, " ").trim());
        expect(checkAnswer(q.expect, q.choices[q.correct]).correct, q.q).toBe(true);
        q.choices.forEach((c, i) => i !== q.correct && expect(checkAnswer(q.expect, c).correct).toBe(false));
      }
    }
  });
  it("the bank is grammatical: pronouns follow I-am / he-she-it-is / we-you-they-are", () => {
    for (const [subject, answer] of BUS_BANK) {
      const rule = beFor(subject);
      if (rule) expect(answer, subject).toBe(rule);
    }
    // nouns: one thing → is, many → are (written out, not guessed)
    expect(BUS_BANK.find(([s]) => s === "The bus")?.[1]).toBe("is");
    expect(BUS_BANK.find(([s]) => s === "Tom and Ann")?.[1]).toBe("are");
    expect(BUS_BANK.every(([, , , uz]) => uz.length > 0)).toBe(true);
  });
  it("also uses the English course's own en-to-be sentences", () => {
    const all = Array.from({ length: 20 }, (_, s) => pickBus({ rng: seeded(s + 1) })).flat();
    expect(all.some((q) => q.uz === "")).toBe(true); // a course sentence (no bus-bank meaning)
  });
  it("en-to-be is a real course skill, and a right answer counts toward its mastery (capped)", async () => {
    expect(getSkill(BUS_SKILL)).toBeTruthy();
    expect(GAME_IDS).toContain("bus");
    const q = pickBus({ rng: seeded(3) })[0];
    const rec = vi.fn(async (_o: unknown) => ({ p: 0.4, before: 0.3, xp: 5, streak: 1 }));
    const r = await gameAnswer("u", { game: "bus", kind: "q", skillId: q.skillId, expect: q.expect, given: q.choices[q.correct] }, { skillExists: (id) => !!getSkill(id), recordAnswer: rec });
    expect(r).toMatchObject({ ok: true, correct: true, recorded: true });
    expect(rec.mock.calls[0][0]).toMatchObject({ skillId: "en-to-be", maxP: GAME_MAX_P });
  });
  it("is in the arena pool for English skills", () => {
    expect(ARENA_GAMES).toContain("bus");
    expect(questHref("arena", "en-to-be", { game: "bus" })).toBe("/games/bus?skill=en-to-be");
  });
});
