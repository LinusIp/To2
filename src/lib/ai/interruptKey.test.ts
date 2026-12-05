// Bug 4: "whatever I ask, the same answer". The cache key must tell different questions apart and
// treat the same question with different punctuation/case as one.
import { describe, expect, it } from "vitest";
import { interruptKey, interruptKeys } from "./interruptKey";

const key = (question: string, step = 3) => interruptKey({ skillId: "lcm", characterId: "ziyo", simpler: false, step, question });

describe("interrupt cache key", () => {
  it("10 different questions → 10 different keys", async () => {
    const qs = [
      "Nega 12?",
      "Nega 6?",
      "EKUK nima uchun kerak?",
      "4 va 6 ning EKUKi nechchi?",
      "Karrali nima degani?",
      "Nega eng kichigini olamiz?",
      "o'n ikki qayerdan chiqdi?",
      "on ikki qayerdan chiqdi?",
      "EKUB nima?",
      "Nega uchga ko'paytirdik?",
    ];
    const keys = await Promise.all(qs.map((q) => key(q)));
    expect(new Set(keys).size).toBe(10);
  });

  it("same question, different punctuation / case / apostrophe → the same key", async () => {
    const variants = ["Nega o'n ikki?", "nega O‘N IKKI", "  Nega   oʻn ikki?! ", "Nega o’n ikki…"];
    const keys = await Promise.all(variants.map((q) => key(q)));
    expect(new Set(keys).size).toBe(1);
  });

  it("the same question at another lesson step → another key (answers are per step)", async () => {
    expect(await key("Nega 12?", 2)).not.toBe(await key("Nega 12?", 5));
  });
});

describe("interrupt cache keys v5 (canonical question)", () => {
  const keys = (question: string, step = 3) => interruptKeys({ skillId: "frac-add-unlike", characterId: "lola", simpler: false, step, question });

  it("variants of one question share the step key; the exact key stays the v4 one", async () => {
    const a = await keys("Kasr nima o'zi?");
    const b = await keys("kasr degani nima");
    expect(a.step).toBe(b.step);
    expect(a.exact).not.toBe(b.exact);
    expect(a.exact).toBe(await interruptKey({ skillId: "frac-add-unlike", characterId: "lola", simpler: false, step: 3, question: "Kasr nima o'zi?" }));
  });

  it("a self-contained question gets a lesson-wide key, the same at every step", async () => {
    const a = await keys("Kasr nima?", 2);
    const b = await keys("Kasr degani nima?", 7);
    expect(a.skill).not.toBeNull();
    expect(a.skill).toBe(b.skill);
    expect(a.step).not.toBe(b.step);
  });

  it("a question that points at the moment has no lesson-wide key", async () => {
    expect((await keys("Bu qanday chiqdi?")).skill).toBeNull();
    expect((await keys("Nega?")).skill).toBeNull();
  });

  it("different questions never share a v5 key", async () => {
    const qs = ["Nega maxrajlarni ko'paytirdik?", "Nega maxrajlarni ko'paytirmadik?", "Surat nima?", "Maxraj nima?", "Nega oltiga?", "Nega oltidan?"];
    const ks = await Promise.all(qs.map((q) => keys(q)));
    expect(new Set(ks.map((k) => k.step)).size).toBe(qs.length);
  });
});
