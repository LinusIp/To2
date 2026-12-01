import { describe, expect, it } from "vitest";
import { GENERIC_HINT, newStepState, segmentToAnswerStep, segmentsToSteps, stepFromLLM, stepsFromText } from "./llmSteps";
import { cannedLesson } from "./canned";
import { getSkill } from "@/data/skills";
import { parseSteps, validateLessonScript } from "@/lib/lesson/script";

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

  it("repairs dead ends: no hints → a generic one; the answer missing from the choices → added", () => {
    const r = stepFromLLM(
      { kind: "ask", id: "q", text: "Qaysi?", expect: { kind: "choice", answer: "5/6", choices: ["2/5", "1/6"] }, hints: [], right: "Ha!", wrong: "Yo'q." },
      newStepState(),
    );
    expect(r.ok).toBe(true);
    if (r.ok && r.step.kind === "ask") {
      expect(r.step.hints).toEqual([GENERIC_HINT]);
      expect(r.step.expect.choices).toEqual(["2/5", "1/6", "5/6"]);
    }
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
      // generator questions may run to 3 sentences (a content-style rule); nothing that blocks playing
      expect(v.issues.filter((i) => i.level === "error" && i.rule !== "sentences")).toEqual([]);
    }
  });
});
