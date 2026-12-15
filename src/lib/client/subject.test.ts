import { describe, expect, it } from "vitest";
import { scriptFor } from "@/data/lessons";
import { buildRoadmap } from "@/lib/learning/roadmap";
import { DEFAULT_GRADE } from "./onboarding";
import { currentLessonId, START_SUBJECTS } from "./subject";

describe("the first lesson of every subject", () => {
  const me = { roadmap: buildRoadmap({}, DEFAULT_GRADE), mastery: {}, grade: DEFAULT_GRADE };
  it("is a prepared lesson, never one the AI has to write while the learner waits", () => {
    expect(START_SUBJECTS.map((s) => currentLessonId(s, me))).toEqual(["en-alphabet", "nat-place-value", "fiz-masofa-vaqt"]);
    for (const s of START_SUBJECTS) expect(scriptFor(currentLessonId(s, me)!), s).toBeTruthy();
  });
  it("moves on once a lesson is mastered", () => {
    expect(currentLessonId("ingliz", { ...me, mastery: { "en-alphabet": 0.95 } })).toBe("en-pronouns");
  });
});
