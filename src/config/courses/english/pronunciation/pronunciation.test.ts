import { describe, expect, it } from "vitest";
import { validateLessonScript, type AskStep } from "@/lib/lesson/script";
import { ALL_ITEMS, LETTERS, PHRASES, PRON_UNITS, SOUNDS } from "./items";
import { checkPronunciation, mockHearing, teacherMove, type PronCheck } from "./check";
import { PRONUNCIATION_SCRIPTS } from "./lesson";

const item = (id: string) => ALL_ITEMS.find((i) => i.id === id)!;

describe("pronunciation items", () => {
  it("covers the whole alphabet in order, each letter with an example word", () => {
    expect(LETTERS.map((l) => l.en).join("")).toBe("ABCDEFGHIJKLMNOPQRSTUVWXYZ");
    for (const l of LETTERS) expect(l.example?.en, l.id).toBeTruthy();
  });
  it("a near-miss is never also an accepted answer", () => {
    for (const it of ALL_ITEMS) {
      const near = new Set(it.close.flatMap((c) => c.heard));
      for (const a of it.accept) expect(near.has(a), `${it.id}: "${a}" is both`).toBe(false);
    }
  });
  it("the tutor's own reading of every item counts as right (except sounds the Uzbek voice cannot make)", () => {
    for (const it of ALL_ITEMS) if (!("native" in it)) expect(checkPronunciation(it, it.say).verdict, it.id).toBe("right");
    for (const it of ALL_ITEMS) expect(checkPronunciation(it, it.en).verdict, `${it.id} "${it.en}"`).not.toBe("miss");
  });
  it("lists the items that need the English voice (no th in Uzbek)", () => {
    expect(SOUNDS.filter((s) => s.native).map((s) => s.id)).toEqual(["sound-th"]);
  });
  it("every near-miss is caught as close, with the sound to fix", () => {
    for (const it of ALL_ITEMS)
      for (const c of it.close)
        for (const h of c.heard) {
          const r = checkPronunciation(it, h);
          expect(r.verdict, `${it.id} "${h}"`).toBe("close");
          expect(r.focus_uz).toBe(c.focus_uz);
        }
  });
  it("units run letters → sounds → words → phrases", () => {
    expect(PRON_UNITS.map((u) => u.id)).toEqual(["en-say-letters-1", "en-say-letters-2", "en-say-letters-3", "en-say-sounds", "en-say-words", "en-say-phrases"]);
    expect(PRON_UNITS.slice(0, 3).flatMap((u) => u.items)).toHaveLength(26);
  });
});

describe("checkPronunciation", () => {
  const B = item("letter-b");
  it("hears English spellings, the Uzbek reading, the bare letter and Cyrillic", () => {
    for (const t of ["bee", "Bi.", "b", "би", "um... bi"]) expect(checkPronunciation(B, t).verdict, t).toBe("right");
  });
  it("Uzbek letter names are close, not wrong", () => {
    const r = checkPronunciation(B, "be");
    expect(r).toMatchObject({ verdict: "close", score: 0.5 });
    expect(r.focus_uz).toMatch(/bi/);
  });
  it("silence and fillers are silent; other words are a miss", () => {
    expect(checkPronunciation(B, "").verdict).toBe("silent");
    expect(checkPronunciation(B, "um uh").verdict).toBe("silent");
    expect(checkPronunciation(B, "kitob").verdict).toBe("miss");
  });
  it("a self-corrected try counts (\"be... bi\")", () => {
    expect(checkPronunciation(B, "be bi").verdict).toBe("right");
  });
  it("Uzbek vowels are near-misses for A, I, U", () => {
    expect(checkPronunciation(item("letter-a"), "a").verdict).toBe("close");
    expect(checkPronunciation(item("letter-i"), "i").verdict).toBe("close");
    expect(checkPronunciation(item("letter-u"), "u").verdict).toBe("close");
    expect(checkPronunciation(item("letter-i"), "ay").verdict).toBe("right");
  });
  it("th: 'sank you' is close with the tongue tip", () => {
    const th = PHRASES.find((p) => p.en === "Thank you!")!;
    expect(checkPronunciation(th, "thank you").verdict).toBe("right");
    const r = checkPronunciation(th, "sank you");
    expect(r.verdict).toBe("close");
    expect(r.focus_uz).toMatch(/tishlar/);
    expect(checkPronunciation(SOUNDS[0], "tink").verdict).toBe("close");
  });
  it("phrases score every word (heard / near / missing)", () => {
    const name = PHRASES.find((p) => p.en.startsWith("My name"))!;
    const ok = checkPronunciation(name, "my name is Aziz");
    expect(ok.verdict).toBe("right");
    expect(ok.words?.every((w) => w.mark === "heard")).toBe(true);
    const part = checkPronunciation(name, "name Aziz");
    expect(part.verdict).toBe("miss");
    expect(part.words?.map((w) => w.mark)).toEqual(["missing", "heard", "missing", "heard"]);
    const most = checkPronunciation(name, "my name Aziz");
    expect(most.verdict).toBe("close");
    expect(most.focus_uz).toMatch(/is/);
  });
});

describe("teacherMove (a human teacher's next move)", () => {
  const B = item("letter-b");
  const c = (t: string) => checkPronunciation(B, t);
  it("right first time: specific praise, full mastery", () => {
    expect(teacherMove(B, [c("bi")])).toMatchObject({ move: "praise", mastery: 1 });
  });
  it("close: names the exact sound and retries", () => {
    const m = teacherMove(B, [c("be")]);
    expect(m.move).toBe("retry");
    expect(m.lines.join(" ")).toMatch(/Oxiri e emas, i: bi/);
  });
  it("right after a retry: praise, lower mastery", () => {
    expect(teacherMove(B, [c("be"), c("bi")])).toMatchObject({ move: "praise", mastery: 0.7 });
  });
  it("two misses: models it slowly and moves on with no penalty", () => {
    const m = teacherMove(B, [c("kitob"), c("be")]);
    expect(m).toMatchObject({ move: "model-and-move-on", practiseLater: true });
    expect(m.lines[0]).toBe("Sekin eshit: bi.");
  });
  it("silence: asks again louder; skip is always allowed", () => {
    expect(teacherMove(B, [c("")]).lines[0]).toMatch(/Eshitmadim/);
    expect(teacherMove(B, [], true)).toMatchObject({ move: "skipped", practiseLater: true });
  });
  it("runs a whole try with the mock STT (MOCK_AI): be → bi", async () => {
    const hear = mockHearing(["be", "bi"]);
    const tries: PronCheck[] = [];
    let move = teacherMove(B, tries);
    while (move.move === "retry") {
      tries.push(checkPronunciation(B, (await hear()).text));
      move = teacherMove(B, tries);
    }
    expect(tries.map((t) => t.verdict)).toEqual(["close", "right"]);
    expect(move.move).toBe("praise");
  });
});

describe("pronunciation lessons (lesson-script format)", () => {
  for (const s of PRONUNCIATION_SCRIPTS) {
    it(`${s.id} passes the lesson validator`, () => {
      const { issues } = validateLessonScript(s);
      expect(issues.filter((i) => i.level === "error")).toEqual([]);
    });
    it(`${s.id}: every item is shown, said, then asked out loud`, () => {
      const asks = s.steps.filter((x): x is AskStep => x.kind === "ask");
      expect(asks.length).toBeGreaterThanOrEqual(4);
      for (const a of asks) {
        expect(a.answerMode).toBe("voice");
        expect(a.text).toMatch(/ayt/);
        expect(a.hints.length).toBe(2);
      }
    });
  }
  it("starts the course with the alphabet, said aloud", () => {
    const first = PRONUNCIATION_SCRIPTS[0];
    expect(first.steps[0]).toMatchObject({ kind: "say" });
    const asks = first.steps.filter((x): x is AskStep => x.kind === "ask");
    expect(asks.map((a) => a.expect.answer)).toEqual(["A (ey)", "B (bi)", "C (si)", "D (di)", "E (i)", "F (ef)", "G (ji)", "H (eych)", "I (ay)"]);
  });
});
