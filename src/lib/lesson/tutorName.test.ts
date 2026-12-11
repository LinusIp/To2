import { describe, expect, it } from "vitest";
import { fillTutor, scriptWithTutor, stepWithTutor, tutorDisplayName } from "./tutorName";
import type { LessonScript, Step } from "./script";

const ASK: Step = {
  kind: "ask",
  id: "q",
  text: "{tutor} so‘raydi: nechta?",
  expect: { kind: "number", answer: "5", prompt: "{tutor}: ?" },
  hints: ["{tutor} maslahati: sana."],
  right: "Barakalla! {tutor} xursand.",
  wrong: "Hechqisi yo‘q, {tutor} yordam beradi.",
  distractors: [{ answer: "4", misconception: "miscount-groups", feedback: "{tutor}: bitta kam sanading." }],
};

describe("{tutor} → the learner's tutor name", () => {
  it("fills every token, leaves other text as is", () => {
    expect(fillTutor("Salom! Men {tutor}man. {tutor} bilan o‘rganamiz.", "Ziyo")).toBe("Salom! Men Ziyoman. Ziyo bilan o‘rganamiz.");
    expect(fillTutor("Men Lola!", "Ziyo")).toBe("Men Lola!");
    expect(tutorDisplayName("ziyo")).toBe("Ziyo");
    expect(tutorDisplayName("lola")).toBe("Lola");
    expect(tutorDisplayName("nobody")).toBe("Blokbek");
  });

  it("covers say / write text + chalk, ask text, hints, right, wrong, prompt and distractor feedback", () => {
    const say = stepWithTutor({ kind: "say", id: "s", text: "Men {tutor}.", chalk: [{ op: "write", id: "t", x: 1, y: 1, text: "{tutor}" }] }, "Ziyo");
    expect(say).toMatchObject({ text: "Men Ziyo.", chalk: [{ text: "Ziyo" }] });
    const write = stepWithTutor({ kind: "write", id: "w", text: "{tutor} yozadi.", chalk: [{ op: "write", id: "t", x: 1, y: 1, text: "5" }] }, "Ziyo");
    expect(write).toMatchObject({ text: "Ziyo yozadi." });
    expect(JSON.stringify(stepWithTutor(ASK, "Lola"))).not.toContain("{tutor}");
    expect(stepWithTutor(ASK, "Lola")).toMatchObject({
      text: "Lola so‘raydi: nechta?",
      hints: ["Lola maslahati: sana."],
      right: "Barakalla! Lola xursand.",
      wrong: "Hechqisi yo‘q, Lola yordam beradi.",
      expect: { prompt: "Lola: ?" },
      distractors: [{ feedback: "Lola: bitta kam sanading." }],
    });
  });

  it("steps without the token come back as the same object; a whole script is filled", () => {
    const plain: Step = { kind: "say", id: "p", text: "Salom!" };
    expect(stepWithTutor(plain, "Ziyo")).toBe(plain);
    const script: LessonScript = { id: "s", skillId: "x", title: "{tutor} darsi", steps: [plain, ASK] };
    const out = scriptWithTutor(script, "Ziyo");
    expect(out.title).toBe("Ziyo darsi");
    expect(out.steps[0]).toBe(plain);
    expect(JSON.stringify(out)).not.toContain("{tutor}");
  });
});

describe("the English teacher's name", () => {
  it("speaking-buddy is Buddy, never the picker's first tutor (warm-up lines = what the lesson says)", async () => {
    const { tutorDisplayName } = await import("./tutorName");
    const { SPEAKING_PERSONA } = await import("@/config/courses/english/speaking/persona");
    expect(tutorDisplayName("speaking-buddy")).toBe(SPEAKING_PERSONA.name);
  });
});
