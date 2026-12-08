import { describe, expect, it } from "vitest";
import { checkAnswer } from "@/lib/learning/checker";
import { LessonScript, validateLessonScript } from "@/lib/lesson/script";
import { casesOf, SPEAKING, SpeakingCourse, speakingPath } from ".";
import { BOARD_LINE_MAX, PLACES } from "./schema";
import { caseCard, chalkText, phraseCard, placeSketch, SKETCH } from "./board";
import { phraseExpect, reading, speakingFinalScript, speakingScript, turnExpect } from "./lesson";
import { bbox, isDraw } from "@/lib/board/model";

const phrases = SPEAKING.units.flatMap((u) => u.phrases);

describe("real-world cases", () => {
  it("the course with its cases passes the schema", () => {
    const r = SpeakingCourse.safeParse(SPEAKING);
    expect(r.success ? [] : r.error.issues.slice(0, 5)).toEqual([]);
  });

  it("every phrase has 2–3 cases, at least one fits, and no case is orphaned", () => {
    const ids = new Set(phrases.map((p) => p.id));
    expect(Object.keys(SPEAKING.cases).filter((k) => !ids.has(k))).toEqual([]);
    for (const p of phrases) {
      const cs = casesOf(p.id);
      expect(cs.length, p.id).toBeGreaterThanOrEqual(2);
      expect(cs.length, p.id).toBeLessThanOrEqual(3);
      expect(cs.some((c) => c.fit === "fits"), p.id).toBe(true);
    }
  });

  it("at least half the phrases contrast a place where a different line is better", () => {
    const withOther = phrases.filter((p) => casesOf(p.id).some((c) => c.fit === "other")).length;
    expect(withOther / phrases.length).toBeGreaterThanOrEqual(0.5);
  });

  it("board lines are short plain ASCII", () => {
    for (const c of Object.values(SPEAKING.cases).flat()) {
      for (const t of [c.say, c.reply]) {
        expect(t.length).toBeLessThanOrEqual(BOARD_LINE_MAX);
        expect(chalkText(t)).toBe(t);
      }
    }
  });
});

const inBox = (cmds: ReturnType<typeof caseCard>) =>
  cmds.filter(isDraw).filter((c) => !(c.op === "arrow" && (typeof c.from === "string" || typeof c.to === "string"))).every((c) => {
    const b = bbox(c);
    return b.x >= 0 && b.y >= 0 && b.x + b.w <= 1000 && b.y + b.h <= 620;
  });

describe("board", () => {
  it("every place has a sketch inside its box", () => {
    for (const place of PLACES) {
      const cmds = placeSketch(place, 0, 0, "s");
      expect(cmds.length, place).toBeGreaterThanOrEqual(3);
      for (const c of cmds.filter(isDraw)) {
        const b = bbox(c);
        expect(b.x >= 0 && b.y >= 0 && b.x + b.w <= SKETCH.w && b.y + b.h <= SKETCH.h, `${place} ${JSON.stringify(c)}`).toBe(true);
      }
    }
  });

  it("every phrase card and case card stays on the board", () => {
    for (const p of phrases) {
      const card = phraseCard(p);
      expect(inBox(card.chalk), p.id).toBe(true);
      casesOf(p.id).forEach((c, i) => expect(inBox(caseCard(c, i + 1, card.caseTop, null)), `${p.id} case ${i + 1}`).toBe(true));
    }
  });
});

describe("speaking lesson scripts", () => {
  const scripts = speakingPath().map((u) => speakingScript(u, casesOf));

  it("every unit becomes a valid lesson script with no errors and nothing off the board", () => {
    for (const s of scripts) {
      expect(LessonScript.safeParse(s).success, s.id).toBe(true);
      const v = validateLessonScript(s);
      expect(v.issues.filter((i) => i.level === "error" || i.rule === "chalk-bounds"), s.id).toEqual([]);
    }
  });

  it("each phrase is written, revealed with all its cases, then asked", () => {
    const u = speakingPath()[0];
    const s = scripts[0];
    for (const [i, p] of u.phrases.entries()) {
      const w = s.steps.find((x) => "id" in x && x.id === `p${i + 1}-w`);
      expect(w?.kind).toBe("write");
      const reveal = s.steps.filter((x) => "id" in x && new RegExp(`^p${i + 1}-c\\d$`).test(x.id));
      expect(reveal).toHaveLength(casesOf(p.id).length);
      const ask = s.steps.find((x) => "id" in x && x.id === `p${i + 1}-ask`);
      expect(ask?.kind === "ask" && ask.expect.kind).toBe("phrase");
    }
  });

  it("every ask accepts its own model answer (the 'show me' answer is always right)", () => {
    for (const s of scripts) for (const st of s.steps) if (st.kind === "ask") expect(checkAnswer(st.expect, st.expect.answer).correct, `${s.id} ${st.id}`).toBe(true);
  });

  it("section finals are valid too", () => {
    const path = speakingPath();
    const f = speakingFinalScript(path.slice(0, 8), path[7]);
    expect(validateLessonScript(f).issues.filter((i) => i.level === "error" || i.rule === "chalk-bounds")).toEqual([]);
    expect(f.steps.filter((s) => s.kind === "ask")).toHaveLength(8);
  });
});

describe("phrase answers", () => {
  const p = phrases.find((x) => x.en.startsWith("Nice to meet you"))!;
  it("accepts the phrase loosely (case, punctuation, a one-letter typo, extra words)", () => {
    expect(checkAnswer(phraseExpect(p), "nice to meet you").correct).toBe(true);
    expect(checkAnswer(phraseExpect(p), "Oh, nice to meat you, Ali!").correct).toBe(true);
    expect(checkAnswer(phraseExpect(p), "hello").correct).toBe(false);
    expect(checkAnswer(phraseExpect(p), "  ").unreadable).toBe(true);
  });

  it("a dialogue turn counts its typical mistakes as said (communication first)", () => {
    const turn = SPEAKING.units.flatMap((u) => u.dialogue.lines).find((l) => l.kind === "learner" && (l.traps?.length ?? 0) > 0);
    if (!turn || turn.kind !== "learner") throw new Error("no turn with a trap");
    expect(checkAnswer(turnExpect(turn), turn.traps![0].said).correct).toBe(true);
  });

  it("a quoted word inside an Uzbek line does not end the sentence (the stage's rule)", async () => {
    const { firstSentences } = await import("./lesson");
    expect(firstSentences(`Onlayn o'yin. Do'stga oddiy "Hi!" eng tabiiy salom.`)).toBe(`Onlayn o'yin. Do'stga oddiy "Hi!" eng tabiiy salom.`);
  });

  it("the Uzbek reading drops stress caps and punctuation", () => {
    expect(reading("nays tu MIIT yu!")).toBe("nays tu miit yu");
    expect(reading("(th)enk yu")).toBe("thenk yu");
  });
});

describe("role-play reply guards (live LLM check, 8 Dec)", () => {
  it("keeps 2 sentences and drops a fix the learner did not need", async () => {
    const { tidyReply } = await import("../speakingPrompt");
    const unit = SPEAKING.units.find((u) => u.id === "sp-way-directions")!;
    const r = tidyReply({ reply: "Yes! Go straight. Then left. Is it far?", cue: "nod", better: { try: "Go straight and then turn left.", why_uz: "x" } }, "so straight and then left", unit);
    expect(r.reply).toBe("Yes! Go straight.");
    expect(r.better).toBeNull();
    // live run 2: a quote right after "!" used to cut the reply down to a stray "'"
    expect(tidyReply({ reply: "It means 'Yaxshiman, rahmat'. 'I'm fine, thanks!' Try it!", cue: "nod" }, "nima degani").reply).toBe("It means 'Yaxshiman, rahmat'. 'I'm fine, thanks!'");
    const keep = tidyReply({ reply: "Sure.", cue: "nod", better: { try: "I agree.", why_uz: "x" } }, "i am agree", unit);
    expect(keep.better?.try).toBe("I agree.");
  });
});
