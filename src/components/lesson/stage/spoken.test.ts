import { describe, expect, it } from "vitest";
import { spokenToAnswer, voiceAnswer, wordsToNumber } from "./spoken";
import { checkAnswer } from "@/lib/learning/checker";
import { DEMO_SCRIPTS } from "@/data/lessons";

describe("spoken answers", () => {
  it.each([
    ["yigirma", "20"],
    ["yigirma bir", "21"],
    ["o‘n besh", "15"],
    ["olti", "6"],
    ["beshta", "5"],
    ["ikki yuz o'n", "210"],
    ["oltidan besh", "5/6"],
    ["ikkidan bir", "1/2"],
    ["bir butun ikkidan bir", "1 1/2"],
    ["nol butun besh", "0.5"],
    ["minus uch", "-3"],
    ["javob yigirma", "20"],
    ["5/6", "5/6"],
    ["20", "20"],
  ])("%s → %s", (said, want) => expect(spokenToAnswer(said)).toBe(want));

  it("matches a spoken choice to its tile", () => {
    const choices = ["Ikkala tomondan 3 ni ayiramiz", "Ikkala tomonni 2 ga bo‘lamiz"];
    expect(voiceAnswer("ikkala tomondan 3 ni ayiramiz", choices)).toBe(choices[0]);
    expect(voiceAnswer("menimcha ikkala tomondan 3 ni ayiramiz", choices)).toBe(choices[0]);
    expect(voiceAnswer("olti", ["5", "6", "12"])).toBe("6");
    expect(voiceAnswer("yigirma", undefined)).toBe("20");
  });

  it("keeps non-number speech as it is", () => {
    expect(spokenToAnswer("bilmayman")).toBe("bilmayman");
    expect(wordsToNumber(["salom"])).toBeNull();
  });
});

describe("voice answers for the demo lessons", () => {
  it("every demo question's answer, said as written, checks as right", () => {
    for (const script of Object.values(DEMO_SCRIPTS))
      for (const s of script.steps) if (s.kind === "ask") expect(checkAnswer(s.expect, voiceAnswer(s.expect.answer, s.expect.choices)).correct, `${script.id} ${s.id}`).toBe(true);
  });
});
