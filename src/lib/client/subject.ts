"use client";
// The learner's current subject on this device: picked in the first onboarding step, and whichever subject they open
// later on Darslar. Home's "today" card, the Darslar tab and the very first lesson follow it (testers, 14 Dec 2026:
// an English learner was sent straight into maths). Per device (localStorage), like the other prefs.
import { getCurriculum } from "@/data/curricula";
import { buildPath } from "@/lib/learning/path";
import type { Roadmap } from "@/lib/learning/roadmap";
import { readPref, writePref } from "./prefs";

export const START_SUBJECTS = ["ingliz", "matematika", "fizika"] as const;
export type StartSubject = (typeof START_SUBJECTS)[number];

const isSubject = (s: string): s is StartSubject => (START_SUBJECTS as readonly string[]).includes(s);

export function readSubject(): StartSubject {
  const s = readPref("subject", "matematika");
  return isSubject(s) ? s : "matematika";
}

export function writeSubject(s: string) {
  if (isSubject(s)) writePref("subject", s);
}

/** The lesson to do now in this subject: maths from the server's roadmap, the others from their own path. */
export function currentLessonId(subject: StartSubject, me: { roadmap: Pick<Roadmap, "currentId"> | null; mastery: Record<string, number>; grade: number }): string | null {
  if (subject === "matematika") return me.roadmap?.currentId ?? null;
  return buildPath(getCurriculum(subject), me.mastery, me.grade).currentId;
}
