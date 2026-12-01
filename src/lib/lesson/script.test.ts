import { describe, expect, it } from "vitest";
import {
  countSentences,
  DEFAULT_RIGHT,
  LessonScript,
  parseLessonScript,
  parseSteps,
  scriptToSegments,
  segmentsToScript,
  validateLessonScript,
  type LessonScript as Script,
  type Step,
} from "./script";
import { DEMO_LESSONS } from "@/lib/ai/mock/lessons";
import { DEMO_SCRIPTS } from "@/data/lessons";
import { LessonSegment, type BoardCommand } from "@/lib/ai/schema";

const base = (steps: unknown[]) => ({ id: "t", skillId: "frac-add-unlike", title: "Test", steps });
const ask = (over: Record<string, unknown> = {}) => ({
  kind: "ask",
  id: "q1",
  text: "Ikki qo'shuv ikki nechaga teng?",
  expect: { kind: "number", answer: "4" },
  hints: ["Barmoqlaringda sana."],
  right: "To'g'ri!",
  wrong: "Yana urinib ko'r.",
  ...over,
});
const mustParse = (data: unknown): Script => {
  const r = parseLessonScript(data);
  if (!r.ok) throw new Error(r.errors.join("\n"));
  return r.value;
};
const issuesOf = (steps: unknown[]) => validateLessonScript(mustParse(base(steps))).issues;

describe("parseLessonScript", () => {
  it("parses a minimal script from an object or a JSON string", () => {
    const data = base([{ kind: "say", id: "s1", text: "Salom!" }, ask(), { kind: "pause", ms: 300 }]);
    expect(parseLessonScript(data).ok).toBe(true);
    expect(parseLessonScript(JSON.stringify(data)).ok).toBe(true);
  });

  it("names the step index, kind and id in errors", () => {
    const { expect: _drop, ...noExpect } = ask();
    void _drop;
    const r = parseLessonScript(base([{ kind: "say", id: "s1", text: "Salom!" }, noExpect]));
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errors.join("\n")).toMatch(/^steps\[1\] \(ask "q1"\)\.expect: /m);
  });

  it("reports bad JSON, unknown step kinds and empty text readably", () => {
    const bad = parseLessonScript("{nope");
    expect(!bad.ok && bad.errors[0]).toMatch(/not valid JSON/);
    const kind = parseLessonScript(base([{ kind: "dance", id: "d" }]));
    expect(!kind.ok && kind.errors[0]).toMatch(/^steps\[0\] \(dance "d"\)/);
    const empty = parseLessonScript(base([{ kind: "say", id: "s", text: "  " }]));
    expect(!empty.ok && empty.errors[0]).toMatch(/steps\[0\] \(say "s"\)\.text: text is empty/);
  });

  it("chalk is strict by default and lenient on request (LLM output)", () => {
    const steps = [{ kind: "write", id: "w", chalk: [{ op: "write", id: "a", x: 10, y: 10, text: "1 + 1" }, { op: "explode", id: "b" }] }];
    const strict = parseLessonScript(base(steps));
    expect(strict.ok).toBe(false);
    if (!strict.ok) expect(strict.errors[0]).toMatch(/^steps\[0\] \(write "w"\)\.chalk\[1\]/);
    const loose = parseLessonScript(base(steps), { lenientChalk: true });
    expect(loose.ok && loose.value.steps[0].kind === "write" && loose.value.steps[0].chalk.length).toBe(1);
  });

  it("parseSteps accepts a bare array or {steps}", () => {
    const steps = [{ kind: "say", id: "s1", text: "Salom!" }];
    expect(parseSteps(steps).ok).toBe(true);
    expect(parseSteps(JSON.stringify({ steps })).ok).toBe(true);
    const r = parseSteps([{ kind: "ask", id: "q" }]);
    expect(!r.ok && r.errors[0]).toMatch(/^steps\[0\]|^\[0\]|^0|expect|text/);
  });
});

describe("countSentences", () => {
  it.each([
    ["Salom!", 1],
    ["Salom! Bugun kasrlarni qo'shamiz.", 2],
    ["Hmm… bo'laklar har xil. Bizga bir xil bloklar kerak!", 2],
    ["Voy, to'g'ri, olti! Endi bo'lamiz. Bloklar bir xil!", 3],
    ["Nega?! Chunki", 2],
  ])("%s → %i", (t, n) => expect(countSentences(t)).toBe(n));
});

describe("validateLessonScript", () => {
  it("a clean script has no issues", () => {
    expect(issuesOf([{ kind: "say", id: "s1", text: "Salom!" }, ask()])).toEqual([]);
  });

  it("spoken lines: max 2 sentences (error), digits/symbols (warn)", () => {
    const iss = issuesOf([{ kind: "say", id: "s1", text: "Bir. Ikki. Uch." }, ask({ right: "To'g'ri, 4!" })]);
    expect(iss.find((i) => i.rule === "sentences")).toMatchObject({ level: "error", stepId: "s1" });
    expect(iss.find((i) => i.rule === "tts-symbols")).toMatchObject({ level: "warn", stepId: "q1" });
  });

  it("asks need a hint; choice asks need the answer among distinct choices", () => {
    expect(issuesOf([ask({ hints: [] })]).map((i) => i.rule)).toContain("ask-hints");
    const notIn = issuesOf([ask({ expect: { kind: "number", answer: "4", choices: ["3", "5"] } })]);
    expect(notIn.find((i) => i.rule === "ask-choices")?.message).toMatch(/not one of the choices/);
    const dup = issuesOf([ask({ expect: { kind: "choice", answer: "a", choices: ["a", "A "] } })]);
    expect(dup.find((i) => i.rule === "ask-choices")?.message).toMatch(/same/);
  });

  it("chalk targets must already be on the board; erase removes them", () => {
    const iss = issuesOf([
      { kind: "write", id: "w1", chalk: [{ op: "highlight", target: "ghost" }] },
      { kind: "write", id: "w2", chalk: [{ op: "write", id: "a", x: 10, y: 10, text: "a" }, { op: "erase", target: "a" }, { op: "strike", id: "s", target: "a" }] },
      ask(),
    ]);
    expect(iss.filter((i) => i.rule === "chalk-target").map((i) => i.stepId)).toEqual(["w1", "w2"]);
  });

  it("chalk off the board and a second self-correction are warnings; duplicate ids are errors", () => {
    const iss = issuesOf([
      { kind: "write", id: "w", chalk: [{ op: "write", id: "a", x: 980, y: 10, text: "juda uzun yozuv" }, { op: "strike", id: "s1", target: "a" }, { op: "strike", id: "s2", target: "a" }] },
      { kind: "say", id: "w", text: "Salom." },
      ask(),
    ]);
    expect(iss.find((i) => i.rule === "chalk-bounds")?.level).toBe("warn");
    expect(iss.find((i) => i.rule === "self-correction")?.level).toBe("warn");
    expect(iss.find((i) => i.rule === "duplicate-id")?.level).toBe("error");
  });

  it("re-checks chalk of hand-built (unparsed) scripts", () => {
    const s = { ...base([]), steps: [{ kind: "write", id: "w", chalk: [{ op: "write", id: "a", x: "nope", y: 0, text: "a" }] }, ask()] } as unknown as Script;
    expect(validateLessonScript(s).issues.find((i) => i.rule === "chalk-invalid")).toBeTruthy();
  });

  it("a lesson with no ask gets a warning", () => {
    expect(issuesOf([{ kind: "say", id: "s1", text: "Salom!" }]).map((i) => i.rule)).toEqual(["no-ask"]);
  });
});

// ── converters ─────────────────────────────────────────────────────────────

const flatBoard = (segs: LessonSegment[]): BoardCommand[] => segs.flatMap((s) => s.board);
const spoken = (segs: LessonSegment[]) => segs.map((s) => s.say);

describe("segmentsToScript ⇄ scriptToSegments", () => {
  for (const [skill, lesson] of Object.entries(DEMO_LESSONS)) {
    it(`${skill}: segments → script → segments keeps every line, ask and board command in order`, () => {
      const segs = lesson.segments.filter((s) => s.layer !== "note");
      const script = segmentsToScript(segs, { id: `conv-${skill}`, skillId: skill, title: skill });
      // the converted script is a valid LessonScript
      const parsed = LessonScript.safeParse(script);
      expect(parsed.success, parsed.success ? "" : JSON.stringify(parsed.error.issues[0])).toBe(true);
      // every ask became an ask step with its expect, its praise became `right`
      const asks = script.steps.filter((s) => s.kind === "ask");
      expect(asks.length).toBe(segs.filter((s) => s.type === "ask").length);

      const back = scriptToSegments(script);
      expect(spoken(back)).toEqual(spoken(segs));
      expect(flatBoard(back)).toEqual(flatBoard(segs));
      expect(back.map((s) => s.type === "ask")).toEqual(segs.map((s) => s.type === "ask"));
      expect(back.filter((s) => s.expect).map((s) => s.expect)).toEqual(segs.filter((s) => s.expect).map((s) => s.expect));
      // each praise keeps the board it had (it is drawn while the praise is spoken)
      segs.forEach((s, i) => {
        if (s.type === "praise" && segs[i - 1]?.type === "ask") expect(back[i].board).toEqual(s.board);
      });
      for (const s of back) expect(LessonSegment.safeParse(s).success).toBe(true);
    });
  }

  it("hint segments after an ask become its hints; note-layer segments are dropped", () => {
    const segs: LessonSegment[] = [
      { id: "a", type: "ask", emotion: "encouraging", say: "Nechta?", board: [], expect: { kind: "number", answer: "3" } },
      { id: "h", type: "hint", emotion: "encouraging", say: "Sanab ko'r.", board: [] },
      { id: "n", type: "explain", layer: "note", emotion: "neutral", say: "Savolga javob.", board: [] },
    ];
    const script = segmentsToScript(segs, { id: "x", skillId: "x", title: "x" });
    expect(script.steps).toEqual([
      { kind: "ask", id: "a", text: "Nechta?", expect: { kind: "number", answer: "3" }, hints: ["Sanab ko'r."], right: DEFAULT_RIGHT, wrong: expect.any(String) },
    ]);
  });

  it("text-less writes and pauses carry their chalk forward; at the end they join the last segment", () => {
    const w = (id: string): BoardCommand => ({ op: "write", id, x: 10, y: 10, text: id });
    const steps: Step[] = [
      { kind: "write", id: "w0", chalk: [w("a")] },
      { kind: "say", id: "s1", text: "Bir." },
      { kind: "pause", ms: 200 },
      { kind: "write", id: "w1", chalk: [w("b")] },
    ];
    const segs = scriptToSegments({ id: "x", skillId: "x", title: "x", steps });
    expect(segs).toHaveLength(1);
    expect(segs[0].board.map((c) => c.op === "write" ? c.id : c.op)).toEqual(["a", "pause", "b"]);
  });

  for (const s of Object.values(DEMO_SCRIPTS)) {
    it(`${s.skillId}: demo script → segments → script keeps spoken lines and chalk`, () => {
      const segs = scriptToSegments(s);
      for (const seg of segs) expect(LessonSegment.safeParse(seg).success).toBe(true);
      const again = segmentsToScript(segs, s);
      const lines = (x: Script) => x.steps.flatMap((st) => (st.kind === "ask" ? [st.text, st.right] : "text" in st && st.text ? [st.text] : []));
      const chalk = (x: Script) => x.steps.flatMap((st) => (st.kind === "say" || st.kind === "write" ? st.chalk ?? [] : []));
      expect(lines(again)).toEqual(lines(s));
      expect(chalk(again)).toEqual(chalk(s));
      expect(again.steps.filter((st) => st.kind === "ask").map((st) => (st.kind === "ask" ? st.expect : null))).toEqual(
        s.steps.filter((st) => st.kind === "ask").map((st) => (st.kind === "ask" ? st.expect : null)),
      );
    });
  }
});
