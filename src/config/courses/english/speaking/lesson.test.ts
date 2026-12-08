import { describe, expect, it } from "vitest";
import { checkAnswer } from "@/lib/learning/checker";
import { LessonScript, validateLessonScript } from "@/lib/lesson/script";
import { casesOf, SPEAKING, SpeakingCourse, speakingPath } from ".";
import { BOARD_LINE_MAX, PLACES } from "./schema";
import { caseCard, chalkText, phraseCard, placeSketch, SKETCH } from "./board";
import { ASIDE_MS, phraseExpect, reading, speakingFinalScript, speakingScript, turnExpect } from "./lesson";
import { inkFor } from "@/components/board/ink";
import type { BoardCommand } from "@/lib/ai/schema";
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

const scripts0 = () => speakingPath().map((u) => speakingScript(u, casesOf));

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
      const card = phraseCard(p, "p-");
      expect(inBox(card.chalk), p.id).toBe(true);
      casesOf(p.id).forEach((c, i) => expect(inBox(caseCard(c, i + 1, card.caseTop, null, "p-", card.arrowGap)), `${p.id} case ${i + 1}`).toBe(true));
    }
  });

  it("the case arrow runs in the gap under the divider: it crosses no phrase line and no case text", () => {
    const hit = (a: ReturnType<typeof bbox>, b: ReturnType<typeof bbox>) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
    for (const p of phrases) {
      const card = phraseCard(p, "p-");
      const lines = card.chalk.filter((c) => c.op === "write" || c.op === "line").map((c) => bbox(c));
      casesOf(p.id).forEach((c, i) => {
        const cmds = caseCard(c, i + 1, card.caseTop, null, "p-", card.arrowGap);
        const arrow = cmds.find((x) => x.op === "arrow")!;
        const a = bbox(arrow);
        expect(typeof (arrow as { from: unknown }).from, "a point, not the phrase id").not.toBe("string");
        for (const l of lines) expect(hit(a, l), `${p.id} case ${i + 1} arrow over the phrase card`).toBe(false);
        for (const t of cmds.filter((x) => x.op === "write")) expect(hit(a, bbox(t)), `${p.id} case ${i + 1} arrow over ${"id" in t ? t.id : ""}`).toBe(false);
      });
    }
  });

  it("the arrow's real chalk (the board's own strokes) stays clear of every line of text, at any screen size", () => {
    // the board is one fixed 1000×625 viewBox scaled to the stage, so clear here = clear at every breakpoint
    const ink = (c: BoardCommand) => (isDraw(c) ? inkFor({ key: `main:${c.id}`, cmd: c }, null).box : { x: 0, y: 0, w: 0, h: 0 });
    for (const p of phrases) {
      const card = phraseCard(p, "p-");
      casesOf(p.id).forEach((c, i) => {
        const cmds = caseCard(c, i + 1, card.caseTop, null, "p-", card.arrowGap);
        const a = ink(cmds.find((x) => x.op === "arrow")!);
        for (const t of [...card.chalk, ...cmds].filter((x) => x.op === "write" || x.op === "line")) {
          const b = ink(t);
          if (!(a.x < b.x + b.w && b.x < a.x + a.w)) continue;
          const gap = Math.max(b.y - (a.y + a.h), a.y - (b.y + b.h));
          expect(gap, `${p.id} case ${i + 1}: arrow vs ${"id" in t ? t.id : ""}`).toBeGreaterThanOrEqual(3);
        }
      });
    }
  });

  it("board ids are unique within a lesson (the board keys elements by id: a repeat while wiping = duplicate React keys)", () => {
    const path = speakingPath();
    for (const s of [...scripts0(), speakingFinalScript(path.slice(0, 8), path[7])]) {
      const seen = new Set<string>();
      for (const st of s.steps)
        for (const c of st.kind === "say" || st.kind === "write" ? (st.chalk ?? []) : []) {
          if (!isDraw(c) || !("id" in c)) continue;
          expect(seen.has(c.id), `${s.id} ${c.id}`).toBe(false);
          seen.add(c.id);
        }
    }
  });

  it("after writing a case card he always has a line without chalk (he steps aside before he talks about it)", () => {
    for (const s of scripts0()) {
      s.steps.forEach((st, k) => {
        if (!("id" in st) || !/^p\d+-c\d+$/.test(st.id)) return;
        const after = s.steps.slice(k + 1).filter((x) => x.kind !== "pause");
        const next = after[0];
        expect(next?.kind === "say" && !(next.chalk ?? []).some(isDraw), `${s.id} ${st.id}`).toBe(true);
        // the pause gives the turn + walk time before that line starts
        expect(s.steps[k + 1]).toEqual({ kind: "pause", ms: ASIDE_MS });
      });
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
