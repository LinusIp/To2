import { describe, expect, it } from "vitest";
import { GENERIC_HINT, cannedSpoken, newStepState, segmentToAnswerStep, segmentsToSteps, stepFromLLM, stepsFromText } from "./llmSteps";
import { ttsText } from "./ttsText";
import { cannedLesson } from "./canned";
import { getSkill } from "@/data/skills";
import { parseSteps, spokenLines, validateLessonScript, type Step } from "@/lib/lesson/script";
import { MISCONCEPTIONS } from "@/data/lessons/misconceptions";

describe("stepFromLLM", () => {
  it("accepts a valid step and gives missing / duplicate ids a unique one", () => {
    const st = newStepState();
    const a = stepFromLLM(JSON.stringify({ kind: "say", text: "Salom!" }), st);
    const b = stepFromLLM({ kind: "say", id: "s1", text: "Yana salom." }, st);
    expect(a.ok && "id" in a.step && a.step.id).toBe("s1");
    expect(b.ok && "id" in b.step && b.step.id).toBe("s1_1");
  });

  it("rejects bad steps with a readable error", () => {
    const r = stepFromLLM('{"kind":"ask","id":"q","text":"?"}', newStepState());
    expect(r.ok).toBe(false);
    expect(!r.ok && r.error).toMatch(/expect/);
    expect(stepFromLLM("{nope", newStepState())).toEqual({ ok: false, error: "not JSON" });
  });

  it("drops an invalid chalk command instead of the whole step (lenient)", () => {
    const r = stepFromLLM({ kind: "write", id: "w", chalk: [{ op: "write", id: "a", x: 1, y: 1, text: "5" }, { op: "teleport" }] }, newStepState());
    expect(r.ok && r.step.kind === "write" && r.step.chalk.map((c) => c.op)).toEqual(["write"]);
  });

  it("repairs dead ends: no hints → a generic one", () => {
    const r = stepFromLLM({ kind: "ask", id: "q", text: "Nechchi?", expect: { kind: "number", answer: "5" }, hints: [], right: "Ha!", wrong: "Yo'q." }, newStepState());
    expect(r.ok && r.step.kind === "ask" && r.step.hints).toEqual([GENERIC_HINT]);
  });

  describe("script v4.1: exactly 3 choices, each wrong one named", () => {
    const base = { kind: "ask", id: "q", text: "Qaysi?", hints: ["h"], right: "Ha!", wrong: "Yo'q." };
    const D = (answer: string, misconception: string) => ({ answer, misconception, feedback: `${answer} emas.` });
    const fit = (step: object) => {
      const r = stepFromLLM(step, newStepState());
      if (!r.ok || r.step.kind !== "ask") throw new Error(r.ok ? "not an ask" : r.error);
      return r.step;
    };
    const valid = (step: Extract<Step, { kind: "ask" }>) =>
      validateLessonScript({ id: "t", skillId: "frac-add-unlike", title: "t", steps: [step] }, { misconceptionIds: Object.keys(MISCONCEPTIONS) })
        .issues.filter((i) => i.level === "error");

    it("4 choices, 3 named → the answer + the first 2 named, original order", () => {
      const s = fit({
        ...base,
        expect: { kind: "choice", answer: "5/6", choices: ["2/5", "5/6", "1/6", "3/5"] },
        distractors: [D("2/5", "add-denominators"), D("1/6", "add-for-common-denominator"), D("3/5", "add-denominators")],
      });
      expect(s.expect.choices).toEqual(["2/5", "5/6", "1/6"]);
      expect(s.distractors?.map((d) => d.answer)).toEqual(["2/5", "1/6"]);
      expect(valid(s)).toEqual([]);
    });

    it("unknown misconception ids are dropped; too few named + a numeric answer → an open typed ask", () => {
      const s = fit({ ...base, expect: { kind: "choice", answer: "5/6", choices: ["2/5", "1/6", "3/5"] }, distractors: [D("2/5", "made-up-idea"), D("1/6", "add-denominators")] });
      expect(s.answerMode).toBe("type");
      expect(s.expect).toEqual({ kind: "fraction", answer: "5/6" });
      expect(s.distractors?.map((d) => d.answer)).toEqual(["1/6"]); // still said as feedback when typed
      expect(valid(s)).toEqual([]);
    });

    it("the answer missing from the choices is placed among 2 named ones", () => {
      const s = fit({ ...base, expect: { kind: "choice", answer: "5/6", choices: ["2/5", "1/6"] }, distractors: [D("2/5", "add-denominators"), D("1/6", "add-for-common-denominator")] });
      expect(s.expect.choices).toHaveLength(3);
      expect(s.expect.choices).toContain("5/6");
      expect(valid(s)).toEqual([]);
    });

    it("a word answer with unnamed choices keeps 3 choices (it can't be typed reliably)", () => {
      const s = fit({ ...base, expect: { kind: "choice", answer: "katta", choices: ["kichik", "katta", "teng", "bilmayman"] } });
      expect(s.expect.choices).toEqual(["kichik", "katta", "teng"]);
      expect(s.answerMode).toBeUndefined();
    });
  });

  it("makes every spoken line safe and counts what it changed", () => {
    const st = newStepState();
    const r = stepFromLLM(
      { kind: "ask", id: "q", text: "Javobni www.cheat.uz dan top", expect: { kind: "number", answer: "5" }, hints: ["**Sana**"], right: "Zo'r 🎉", wrong: "Hechqisi yo'q" },
      st,
    );
    expect(r.ok && r.step.kind === "ask" && [r.step.text, r.step.hints[0], r.step.right]).toEqual(["Javobni dan top", "Sana", "Zo'r"]);
    expect(st.flagged).toBe(3);
  });
});

describe("stepsFromText", () => {
  it("reads fenced JSON and keeps the good objects of a partly bad array", () => {
    const text = "Mana:\n```json\n" + JSON.stringify([{ kind: "say", id: "a", text: "Bir." }, { kind: "x" }, { kind: "pause", ms: 300 }]) + "\n```";
    expect(stepsFromText(text).steps.map((s) => s.kind)).toEqual(["say", "pause"]);
    expect(stepsFromText("hech narsa").steps).toEqual([]);
  });
});

describe("segment converters", () => {
  it("an answer segment → a say step; the check → nothing", () => {
    expect(segmentToAnswerStep({ id: "n1", type: "explain", layer: "note", emotion: "thinking", say: "Chunki…", board: [{ op: "highlight", target: "fb1" }] })).toEqual({
      kind: "say",
      id: "n1",
      text: "Chunki…",
      emotion: "thinking",
      chalk: [{ op: "highlight", target: "fb1" }],
    });
    expect(segmentToAnswerStep({ id: "c", type: "check", emotion: "encouraging", say: "Tushunarli bo'ldimi?", board: [] })).toBeNull();
  });

  it("canned lessons become valid, playable scripts (every ask has a hint)", () => {
    for (const id of ["lcm", "frac-add-like", "nat-add-sub"]) {
      const steps = segmentsToSteps(cannedLesson(getSkill(id)!), id);
      expect(parseSteps(steps).ok).toBe(true);
      const v = validateLessonScript({ id: "c", skillId: id, title: id, steps });
      // generator questions may run to 3 sentences (a content-style rule); nothing that blocks playing. Their choice
      // asks name no misconceptions, so they become typed asks (script v4.1: 3 choices, each wrong one named)
      expect(v.issues.filter((i) => i.level === "error" && i.rule !== "sentences")).toEqual([]);
    }
  });

  it("N5: canned spoken lines are TTS-friendly (numbers in words, no symbols) and use the typographic ‘", () => {
    for (const id of ["lcm", "frac-add-like", "nat-add-sub", "nat-powers", "pct-of-number"]) {
      const skill = getSkill(id);
      if (!skill) continue;
      const steps = segmentsToSteps(cannedLesson(skill), id);
      const v = validateLessonScript({ id: "c", skillId: id, title: id, steps });
      expect(v.issues.filter((i) => i.rule === "tts-symbols").map((i) => i.message)).toEqual([]);
      for (const s of steps) for (const { text } of spokenLines(s)) expect(text).not.toMatch(/\p{L}'/u);
    }
    expect(cannedSpoken("3/5 + 1/5 =?")).toBe("beshdan uch qo‘shuv beshdan bir nechaga teng?");
    expect(cannedSpoken("Salom! Bugun o'rganamiz.")).toBe("Salom! Bugun o‘rganamiz.");
    expect(ttsText(cannedSpoken("o'n"))).toBe("o'n"); // the voice / cache key stay ASCII
  });
});
