// Review queue ("Xatolarni takrorlash" / Takrorlash). Pure Leitner-style spaced repetition.
//
//  • A missed question enters the queue in box 0, due RETRY_MS later (it comes back later in the same session/day).
//  • Answered right when due → next box: due at the start of a later Tashkent day (1, 3, 7 days).
//    Right in the last box → done (graduated, leaves the queue).
//  • Missed again → back to box 0 (+1 lapse), due RETRY_MS later.
//  • A right answer while NOT yet due changes nothing (an instant retry must not skip the spacing).
//  • The same question (same itemKey) is never queued twice; missing it again just resets it.
import { addDays, dayKey, dayStartMs } from "./time";

export const RETRY_MS = 10 * 60_000;
/** days until the next review after a right answer in box i (box 0 → 1 day, 1 → 3, 2 → 7); box 3 right = done */
export const BOX_DAYS = [1, 3, 7] as const;
export const LAST_BOX = BOX_DAYS.length;
/** queue shown on the Review screen */
export const REVIEW_PAGE = 12;
/** open items kept per learner; the oldest beyond this are dropped */
export const REVIEW_MAX_OPEN = 60;

export interface ReviewSchedule {
  box: number;
  dueAt: number;
  lapses: number;
  reps: number;
  doneAt: number | null;
}

export function onMiss(prev: ReviewSchedule | null, now: number): ReviewSchedule {
  if (!prev || prev.doneAt != null) return { box: 0, dueAt: now + RETRY_MS, lapses: prev ? prev.lapses + 1 : 0, reps: prev?.reps ?? 0, doneAt: null };
  return { box: 0, dueAt: now + RETRY_MS, lapses: prev.lapses + 1, reps: prev.reps + 1, doneAt: null };
}

/**
 * `dueBy`: the item counts as due if dueAt ≤ dueBy. Practice uses `now` (an instant retry changes nothing); the Review
 * screen uses the end of today, so "today's" items (missed 2 minutes ago) can be reviewed there on purpose.
 */
export function onRight(prev: ReviewSchedule, now: number, dueBy = now): ReviewSchedule {
  if (prev.doneAt != null || prev.dueAt > dueBy) return prev;
  if (prev.box >= LAST_BOX) return { ...prev, reps: prev.reps + 1, doneAt: now };
  const box = prev.box + 1;
  const dueAt = dayStartMs(addDays(dayKey(now), BOX_DAYS[prev.box]));
  return { box, dueAt, lapses: prev.lapses, reps: prev.reps + 1, doneAt: null };
}

export const isDue = (s: ReviewSchedule, now: number) => s.doneAt == null && s.dueAt <= now;

/** End of the Tashkent day containing `now` (exclusive): what the Review screen and AllDone call "today". */
export const endOfToday = (now: number) => dayStartMs(addDays(dayKey(now), 1));

/** Same question → same key: skill + normalised question text (+ canonical answer). */
export function itemKey(skillId: string, question: string, answer: string): string {
  const norm = (t: string) => t.toLowerCase().replace(/\s+/g, " ").trim();
  const s = `${skillId}|${norm(question)}|${norm(answer)}`;
  // FNV-1a 32-bit ×2 (different seeds) → 16 hex chars; collisions only merge two queue entries, nothing worse
  let h1 = 0x811c9dc5;
  let h2 = 0x9747b28c;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 0x01000193) >>> 0;
    h2 = Math.imul(h2 ^ c, 0x01000193) >>> 0;
  }
  return h1.toString(16).padStart(8, "0") + h2.toString(16).padStart(8, "0");
}
