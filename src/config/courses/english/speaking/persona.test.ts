import { describe, expect, it } from "vitest";
import { CHARACTERS } from "@/config/characters";
import { SUBJECTS } from "@/config/subjects";
import { stepWithTutor } from "@/lib/lesson/tutorName";
import { WORKING_NAME } from "./character";
import { lessonCharacter, SPEAKING_PERSONA } from "./persona";
import { SPEAKING_TUTOR_ID } from "./tutor3d";
import { englishLessonVoiced, VOICED_ENGLISH_LESSONS } from "./voice";

describe("one English teacher (owner, 11 Dec 2026)", () => {
  it("English names the speaking tutor as its fixed teacher; every other subject keeps the learner's tutor", () => {
    for (const s of SUBJECTS) expect(s.tutor, s.id).toBe(s.id === "ingliz" ? SPEAKING_TUTOR_ID : undefined);
  });
  it("/api/tutor gets HIS persona, never the first picker tutor's", () => {
    const ch = lessonCharacter(SPEAKING_TUTOR_ID);
    expect(ch).toBe(SPEAKING_PERSONA);
    expect(ch.id).toBe(SPEAKING_TUTOR_ID);
    expect(ch.name).toBe(WORKING_NAME);
    expect(ch.name).not.toBe(CHARACTERS[0].name);
    expect(stepWithTutor({ kind: "say", id: "hello", text: "Salom, men {tutor}!" }, ch.name)).toMatchObject({ text: `Salom, men ${WORKING_NAME}!` });
  });
  it("the picker tutors are unchanged", () => {
    expect(lessonCharacter("lola").id).toBe("lola");
    expect(lessonCharacter(undefined).id).toBe(CHARACTERS[0].id);
  });
  it("only the warmed English lessons (5 lessons + 6 drills) play his voice; the rest stay captions-only (no live TTS spend)", () => {
    expect(VOICED_ENGLISH_LESSONS.size).toBe(11);
    expect(englishLessonVoiced("en-to-be")).toBe(true);
    expect(englishLessonVoiced("en-past-simple")).toBe(false);
    expect(englishLessonVoiced("en-say-letters-1")).toBe(true);
    expect(englishLessonVoiced("en-have-got")).toBe(false);
  });
});
