// One learning event → today's counters, streak, combo and goal. Pure; the D1 layer (server.ts) reads the rows,
// calls applyActivity and writes the result back with a compare-and-swap, so the rules live (and are tested) here.
//
// Double submits: every event may carry a `key` (the answer's attemptId, a lesson id …). Today's row remembers the
// last KEEP_KEYS keys; an event whose key is already there changes nothing.
import { applyActiveDay, type StreakState } from "./streak";
import { crossedGoal } from "./goal";
import { dayKey, type DayKey } from "./time";

export const KEEP_KEYS = 64;
/** one time ping may add at most this much (a tab left open must not count hours) */
export const MAX_TIME_PING_MS = 10 * 60_000;
/** and a day at most this much */
export const MAX_DAY_MS = 4 * 3600_000;

export interface DayState {
  day: DayKey;
  xp: number;
  activeMs: number;
  answers: number;
  correct: number;
  lessons: number;
  goalDoneAt: number | null;
  goalShownAt: number | null;
  keys: string[];
}

export const emptyDay = (day: DayKey): DayState => ({ day, xp: 0, activeMs: 0, answers: 0, correct: 0, lessons: 0, goalDoneAt: null, goalShownAt: null, keys: [] });

export interface ComboState {
  current: number;
  best: number;
}

export interface ActivityEvent {
  /** idempotency key; repeated keys are ignored */
  key?: string;
  xp?: number;
  ms?: number;
  answer?: { correct: boolean };
  lesson?: boolean;
}

export interface ActivityResult {
  day: DayState;
  streak: StreakState;
  combo: ComboState;
  duplicate: boolean;
  /** this event crossed the daily goal */
  goalJustDone: boolean;
  streakExtended: boolean;
  /** the event counts for the streak (it taught something) */
  counted: boolean;
}

/** An event that teaches something counts for the streak (a bare time ping does not). */
export const countsForStreak = (ev: ActivityEvent) => !!ev.answer || !!ev.lesson || Math.floor(ev.xp ?? 0) > 0;

/** Today's row part. `duplicate` = the key was already seen today (nothing changes). */
export function applyToDay(day0In: DayState | null, ev: ActivityEvent, goalXp: number, now: number): { day: DayState; duplicate: boolean; goalJustDone: boolean } {
  const today = dayKey(now);
  // a stored row from an earlier day is not today's row
  const day0 = day0In && day0In.day === today ? day0In : emptyDay(today);
  if (ev.key && day0.keys.includes(ev.key)) return { day: day0, duplicate: true, goalJustDone: false };
  const xp = Math.max(0, Math.floor(ev.xp ?? 0));
  const ms = Math.min(MAX_TIME_PING_MS, Math.max(0, Math.floor(ev.ms ?? 0)));
  const day: DayState = {
    ...day0,
    xp: day0.xp + xp,
    activeMs: Math.min(MAX_DAY_MS, day0.activeMs + ms),
    answers: day0.answers + (ev.answer ? 1 : 0),
    correct: day0.correct + (ev.answer?.correct ? 1 : 0),
    lessons: day0.lessons + (ev.lesson ? 1 : 0),
    keys: ev.key ? [...day0.keys, ev.key].slice(-KEEP_KEYS) : day0.keys,
  };
  const goalJustDone = day0.goalDoneAt == null && crossedGoal(goalXp, day0.xp, day.xp);
  if (goalJustDone) day.goalDoneAt = now;
  return { day, duplicate: false, goalJustDone };
}

/** The learner's profile part: streak + right-in-a-row combo. Call only for non-duplicate events. */
export function applyToProfile(p: { streak: StreakState; combo: ComboState }, ev: ActivityEvent, now: number): { streak: StreakState; combo: ComboState; streakExtended: boolean } {
  const step = countsForStreak(ev) ? applyActiveDay(p.streak, dayKey(now)) : { state: p.streak, extended: false };
  let combo = p.combo;
  if (ev.answer) {
    const current = ev.answer.correct ? p.combo.current + 1 : 0;
    combo = { current, best: Math.max(p.combo.best, current) };
  }
  return { streak: step.state, combo, streakExtended: step.extended };
}

export function applyActivity(
  input: { day: DayState | null; streak: StreakState; combo: ComboState; goalXp: number },
  ev: ActivityEvent,
  now: number,
): ActivityResult {
  const d = applyToDay(input.day, ev, input.goalXp, now);
  if (d.duplicate) return { day: d.day, streak: input.streak, combo: input.combo, duplicate: true, goalJustDone: false, streakExtended: false, counted: false };
  const p = applyToProfile(input, ev, now);
  return { day: d.day, streak: p.streak, combo: p.combo, duplicate: false, goalJustDone: d.goalJustDone, streakExtended: p.streakExtended, counted: countsForStreak(ev) };
}
