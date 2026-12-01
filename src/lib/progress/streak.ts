// Streak rules ("Seriya"). Pure. Days are Tashkent calendar days (time.ts).
//
//  • A day counts when the learner did something that teaches: answered a question (right OR wrong), finished a
//    lesson, or earned XP. Opening the app or a time ping alone does not count.
//  • Same day again → no change (double submits and many answers a day are safe).
//  • The next day → +1. A gap of one or more empty days → the streak restarts at 1.
//  • A day in the past (clock went backwards) → no change.
//  • "best" never goes down. It is the server-side "Rekord" (before v4 only the phone kept it).
//  • Displayed streak: still alive if the last active day is today or yesterday (today is not over yet); otherwise 0.
import { diffDays, type DayKey } from "./time";

export interface StreakState {
  current: number;
  best: number;
  /** last Tashkent day with activity, null = never */
  lastDay: DayKey | null;
}

export const EMPTY_STREAK: StreakState = { current: 0, best: 0, lastDay: null };

export interface StreakStep {
  state: StreakState;
  /** the streak grew by one today (first activity of a new day continuing the streak, or a fresh start) */
  extended: boolean;
  /** it was broken and restarted at 1 */
  restarted: boolean;
}

export function applyActiveDay(s: StreakState, today: DayKey): StreakStep {
  if (s.lastDay == null || s.current <= 0) {
    const state = { current: 1, best: Math.max(s.best, 1), lastDay: today };
    return { state, extended: true, restarted: false };
  }
  const d = diffDays(s.lastDay, today);
  if (d <= 0) return { state: s, extended: false, restarted: false };
  if (d === 1) {
    const current = s.current + 1;
    return { state: { current, best: Math.max(s.best, current), lastDay: today }, extended: true, restarted: false };
  }
  return { state: { current: 1, best: Math.max(s.best, 1), lastDay: today }, extended: true, restarted: true };
}

/** The streak to show today: alive through the end of the day after the last active day. */
export function visibleStreak(s: StreakState, today: DayKey): number {
  if (s.lastDay == null) return 0;
  const d = diffDays(s.lastDay, today);
  return d <= 1 ? s.current : 0;
}

/** Today already counts towards the streak. */
export const doneToday = (s: StreakState, today: DayKey) => s.lastDay != null && diffDays(s.lastDay, today) <= 0;

/**
 * First v4 read of a learner created before v4: start from the old users.streak_days / last_active_at
 * (same UTC+5 day rule as mastery.ts nextStreak), so nobody loses a running streak at the switch.
 */
export function seedFromLegacy(streakDays: number, lastActiveDay: DayKey | null): StreakState {
  if (!lastActiveDay || streakDays <= 0) return { ...EMPTY_STREAK };
  return { current: streakDays, best: streakDays, lastDay: lastActiveDay };
}
