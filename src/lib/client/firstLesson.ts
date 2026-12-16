"use client";
// From a visitor to their first lesson: the guest profile and where that lesson is. Used by onboarding (after the tutor
// step), by a subject's own link (/ingliz), which skips the subject, tutor and sign-in steps, and by a lesson opened from a
// shared link (StageLesson), so what a new visitor learns there is saved too.
import { subjectOfSkill } from "@/config/subjects";
import { getSkill } from "@/data/skills";
import { GUEST_NAME } from "@/config/brand";
import { loadSettings } from "@/lib/a11y/settings";
import type { PublicUser } from "@/lib/server/repo";
import { joinedAt } from "./device";
import { useMe } from "./me";
import { DEFAULT_GRADE, firstLessonHref } from "./onboarding";
import { currentLessonId, readSubject, writeSubject, type StartSubject } from "./subject";

/** Creates the guest, or updates the learner who is already here (their name and grade stay). */
export async function saveLearner(characterId: string): Promise<PublicUser> {
  const { user, setUser, load } = useMe.getState();
  const body = { nickname: user?.nickname ?? GUEST_NAME, grade: user?.grade ?? DEFAULT_GRADE, characterId };
  const r = await fetch("/api/user", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  if (!r.ok) throw new Error(String(r.status));
  const saved = ((await r.json()) as { user: PublicUser }).user;
  joinedAt();
  setUser(saved);
  await load(true);
  return saved;
}

let making: Promise<boolean> | null = null;

/**
 * Makes a guest only when this browser really has no learner → true = made now. The server is asked first: after a failed
 * load the store looks like a new visitor, and saving then would rename a known learner and reset their grade.
 */
function ensureGuest(characterId: string): Promise<boolean> {
  making ??= (async () => {
    const r = await fetch("/api/user", { cache: "no-store" });
    if (!r.ok) throw new Error(String(r.status));
    const known = !!((await r.json()) as { user: PublicUser | null }).user;
    if (known) await useMe.getState().load(true);
    else await saveLearner(characterId);
    return !known;
  })().finally(() => (making = null));
  return making;
}

/** A lesson opened from a shared link by a new visitor: the guest (with the tutor on screen), on the lesson's subject. */
export async function guestFromLesson(skillId: string, characterId: string): Promise<boolean> {
  const made = await ensureGuest(characterId);
  const skill = getSkill(skillId);
  if (made && skill) writeSubject(subjectOfSkill(skill).id);
  return made;
}

/** The current lesson of the learner's subject (/qulaylik first when an inclusive mode is already on). */
export function lessonHref(): string {
  const me = useMe.getState();
  return firstLessonHref(currentLessonId(readSubject(), { roadmap: me.roadmap, mastery: me.mastery, grade: me.user?.grade ?? DEFAULT_GRADE }), loadSettings());
}

/** A subject link's «Boshlash»: a guest with the default tutor → the subject's first lesson. */
export async function startSubject(subject: StartSubject): Promise<string> {
  writeSubject(subject);
  await ensureGuest("blokbek");
  return lessonHref();
}

export { writeSubject };
