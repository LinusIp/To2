// Guest → account merge: a device with guest progress logs into an existing account (docs/plan/registration/plan.md §4).
//
//   XP adds up · mastery keeps the best (attempts/correct summed) · attempts, lessons, answer_log move over ·
//   daily activity is summed per day · the streak is recounted from the union of active days (best = max) ·
//   the ACCOUNT's tutor choice, grade, nickname, settings and parent PIN are kept (the PIN moves only if the account has none) ·
//   badges union (earliest date) · review items union (newer wins on a clash) · town progress union · roadmap regenerated ·
//   the guest is deleted with its sessions.
//
// No question is asked of a 10-year-old and nothing is lost. All writes go in ONE D1 batch (all-or-nothing), and a `merges` row
// is written in the same batch, so running it again (a double tap, a retry after a timeout) changes nothing.
//
// Usage counters and the chosen subject: none are stored on the server today (the subject is per-device UI state). When the
// business plan adds daily counters, sum them per day here, in the same batch.
import type { SqlDb, SqlStmt } from "@/lib/progress/server";
import { KEEP_KEYS } from "@/lib/progress/activity";
import { diffDays, dayKey, type DayKey } from "@/lib/progress/time";
import type { StreakState } from "@/lib/progress/streak";

// ── pure parts ───────────────────────────────────────────────────────────────────────────────────────────────────
export interface DayRow {
  day: DayKey;
  xp: number;
  active_ms: number;
  answers: number;
  correct: number;
  lessons: number;
  goal_done_at: number | null;
  goal_shown_at: number | null;
  event_keys: string;
}

const keysOf = (s: string): string[] => {
  try {
    const k = JSON.parse(s);
    return Array.isArray(k) ? k.filter((x) => typeof x === "string") : [];
  } catch {
    return [];
  }
};
const minOrNull = (a: number | null, b: number | null) => (a == null ? b : b == null ? a : Math.min(a, b));

/** One Tashkent day of two learners, added together. */
export function mergeDay(a: DayRow, b: DayRow): DayRow {
  const keys = [...new Set([...keysOf(a.event_keys), ...keysOf(b.event_keys)])].slice(-KEEP_KEYS);
  return {
    day: a.day,
    xp: a.xp + b.xp,
    active_ms: a.active_ms + b.active_ms,
    answers: a.answers + b.answers,
    correct: a.correct + b.correct,
    lessons: a.lessons + b.lessons,
    goal_done_at: minOrNull(a.goal_done_at, b.goal_done_at),
    goal_shown_at: minOrNull(a.goal_shown_at, b.goal_shown_at),
    event_keys: JSON.stringify(keys),
  };
}

/** A day counts for the streak when it taught something (same rule as progress/activity.ts countsForStreak). */
export const activeDay = (d: Pick<DayRow, "xp" | "answers" | "lessons">) => d.xp > 0 || d.answers > 0 || d.lessons > 0;

/**
 * The streak of the merged learner: the run of consecutive active days ending at the latest one, from the union of both
 * learners' days. A profile's own streak can be longer than its recorded days (pre-v4 learners have no daily rows), so a
 * profile ending on that same latest day can only lengthen it. best = the longest run seen anywhere.
 */
export function recountStreak(days: DayKey[], profiles: StreakState[]): StreakState {
  const set = new Set(days);
  for (const p of profiles) if (p.lastDay && p.current > 0) set.add(p.lastDay);
  const sorted = [...set].sort();
  const bestOfProfiles = Math.max(0, ...profiles.map((p) => p.best));
  if (!sorted.length) return { current: 0, best: bestOfProfiles, lastDay: null };
  let best = 1;
  let run = 1;
  for (let i = 1; i < sorted.length; i++) {
    run = diffDays(sorted[i - 1], sorted[i]) === 1 ? run + 1 : 1;
    best = Math.max(best, run);
  }
  const last = sorted[sorted.length - 1];
  let current = run; // the run that ends at `last`
  for (const p of profiles) if (p.lastDay === last) current = Math.max(current, p.current);
  return { current, best: Math.max(best, current, bestOfProfiles), lastDay: last };
}

export interface MergeSummary {
  merged: boolean;
  /** XP brought over from the guest */
  xp: number;
  skills: number;
  attempts: number;
  lessons: number;
  days: number;
  streak: number;
}

const EMPTY: MergeSummary = { merged: false, xp: 0, skills: 0, attempts: 0, lessons: 0, days: 0, streak: 0 };

// ── D1 ───────────────────────────────────────────────────────────────────────────────────────────────────────────
interface UserRow {
  id: string;
  xp: number;
  streak_days: number;
  last_active_at: number;
  created_at: number;
}
interface ProfileRow {
  user_id: string;
  streak_current: number;
  streak_best: number;
  streak_last_day: string | null;
  combo_best: number;
}

const streakOf = (p: ProfileRow | null): StreakState | null => (p ? { current: p.streak_current, best: p.streak_best, lastDay: p.streak_last_day } : null);

/** Did the guest do anything worth keeping? */
async function hasProgress(db: SqlDb, g: UserRow): Promise<boolean> {
  if (g.xp > 0) return true;
  const a = await db.prepare("SELECT 1 AS x FROM attempts WHERE user_id = ? LIMIT 1").bind(g.id).first();
  if (a) return true;
  const l = await db.prepare("SELECT 1 AS x FROM lessons WHERE user_id = ? LIMIT 1").bind(g.id).first();
  return !!l;
}

/** Statements that delete everything a learner owns (shared with account deletion). */
export function deleteLearnerStmts(db: SqlDb, userId: string): SqlStmt[] {
  const by = (t: string, col = "user_id") => db.prepare(`DELETE FROM ${t} WHERE ${col} = ?`).bind(userId);
  return [
    by("attempts"),
    by("skill_mastery"),
    by("lessons"),
    by("roadmaps"),
    by("answer_log"),
    by("progress_profile"),
    by("daily_activity"),
    by("achievements"),
    by("parent_pins"),
    by("review_items"),
    by("sessions"),
    db.prepare("DELETE FROM kv_store WHERE key LIKE ? OR key = ?").bind(`town:${userId}:%`, `diag:${userId}`),
    by("users", "id"),
  ];
}

/**
 * Merge guest `guestId` into account learner `targetId`. Idempotent: a guest already merged (or gone) changes nothing.
 * A guest with no progress is simply deleted.
 */
export async function mergeGuestInto(db: SqlDb, guestId: string, targetId: string, now = Date.now()): Promise<MergeSummary> {
  if (!guestId || guestId === targetId) return EMPTY;
  const done = await db.prepare("SELECT summary FROM merges WHERE guest_id = ?").bind(guestId).first<{ summary: string }>();
  if (done) return { ...(JSON.parse(done.summary) as MergeSummary), merged: false };
  const g = await db.prepare("SELECT id, xp, streak_days, last_active_at, created_at FROM users WHERE id = ?").bind(guestId).first<UserRow>();
  const t = await db.prepare("SELECT id, xp, streak_days, last_active_at, created_at FROM users WHERE id = ?").bind(targetId).first<UserRow>();
  if (!g || !t) return EMPTY;
  // never merge one account into another: only guests (no accounts row) are merged
  const gAcc = await db.prepare("SELECT 1 AS x FROM accounts WHERE user_id = ?").bind(guestId).first();
  if (gAcc) return EMPTY;

  if (!(await hasProgress(db, g))) {
    const summary = { ...EMPTY };
    await db.batch([...deleteLearnerStmts(db, guestId), db.prepare("INSERT OR IGNORE INTO merges (guest_id, user_id, at, summary) VALUES (?, ?, ?, ?)").bind(guestId, targetId, now, JSON.stringify(summary))]);
    return summary;
  }

  const count = async (sql: string) => (await db.prepare(sql).bind(guestId).first<{ n: number }>())?.n ?? 0;
  const attempts = await count("SELECT count(*) AS n FROM attempts WHERE user_id = ?");
  const lessons = await count("SELECT count(*) AS n FROM lessons WHERE user_id = ?");
  const skills = await count("SELECT count(*) AS n FROM skill_mastery WHERE user_id = ?");

  // daily activity + streak, merged in JS (a few dozen rows)
  const daysOf = async (id: string) => (await db.prepare("SELECT day, xp, active_ms, answers, correct, lessons, goal_done_at, goal_shown_at, event_keys FROM daily_activity WHERE user_id = ?").bind(id).all<DayRow>()).results;
  const gDays = await daysOf(guestId);
  const tDays = new Map((await daysOf(targetId)).map((d) => [d.day, d]));
  const mergedDays = gDays.map((d) => (tDays.has(d.day) ? mergeDay(tDays.get(d.day)!, d) : d));
  const allDays = new Map(tDays);
  for (const d of mergedDays) allDays.set(d.day, d);

  const profOf = (id: string) => db.prepare("SELECT user_id, streak_current, streak_best, streak_last_day, combo_best FROM progress_profile WHERE user_id = ?").bind(id).first<ProfileRow>();
  const gProf = await profOf(guestId);
  const tProf = await profOf(targetId);
  const legacy = (u: UserRow): StreakState | null => (u.last_active_at > u.created_at && u.streak_days > 0 ? { current: u.streak_days, best: u.streak_days, lastDay: dayKey(u.last_active_at) } : null);
  const profiles = [streakOf(gProf) ?? legacy(g), streakOf(tProf) ?? legacy(t)].filter((p): p is StreakState => !!p);
  const streak = recountStreak([...allDays.values()].filter(activeDay).map((d) => d.day), profiles);

  // town progress (kv_store town:<id>:<town> → JSON number[]), unioned
  const towns = (await db.prepare("SELECT key, value FROM kv_store WHERE key LIKE ?").bind(`town:${guestId}:%`).all<{ key: string; value: string }>()).results;
  const townStmts: SqlStmt[] = [];
  for (const row of towns) {
    const town = row.key.slice(`town:${guestId}:`.length);
    const tKey = `town:${targetId}:${town}`;
    const mine = await db.prepare("SELECT value FROM kv_store WHERE key = ?").bind(tKey).first<{ value: string }>();
    const parse = (v: string | undefined) => {
      try {
        const a = JSON.parse(v ?? "[]");
        return Array.isArray(a) ? (a as number[]) : [];
      } catch {
        return [];
      }
    };
    const union = [...new Set([...parse(mine?.value), ...parse(row.value)])].sort((a, b) => a - b);
    townStmts.push(db.prepare("INSERT INTO kv_store (key, value, mime, expires_at) VALUES (?, ?, NULL, NULL) ON CONFLICT(key) DO UPDATE SET value = excluded.value").bind(tKey, JSON.stringify(union)));
  }

  const summary: MergeSummary = { merged: true, xp: g.xp, skills, attempts, lessons, days: gDays.length, streak: streak.current };
  const G = guestId;
  const T = targetId;
  const stmts: SqlStmt[] = [
    // mastery: best p, summed counts
    db
      .prepare(
        "INSERT INTO skill_mastery (user_id, skill_id, p_mastery, attempts, correct, updated_at) SELECT ?, skill_id, p_mastery, attempts, correct, updated_at FROM skill_mastery WHERE user_id = ? ON CONFLICT(user_id, skill_id) DO UPDATE SET p_mastery = max(skill_mastery.p_mastery, excluded.p_mastery), attempts = skill_mastery.attempts + excluded.attempts, correct = skill_mastery.correct + excluded.correct, updated_at = max(skill_mastery.updated_at, excluded.updated_at)",
      )
      .bind(T, G),
    // history moves over
    db.prepare("UPDATE attempts SET user_id = ? WHERE user_id = ?").bind(T, G),
    db.prepare("UPDATE lessons SET user_id = ? WHERE user_id = ?").bind(T, G),
    db.prepare("UPDATE answer_log SET user_id = ? WHERE user_id = ?").bind(T, G),
    // badges: union, earliest date
    db
      .prepare(
        "INSERT INTO achievements (user_id, badge_id, unlocked_at, seen_at) SELECT ?, badge_id, unlocked_at, seen_at FROM achievements WHERE user_id = ? ON CONFLICT(user_id, badge_id) DO UPDATE SET unlocked_at = min(achievements.unlocked_at, excluded.unlocked_at), seen_at = coalesce(achievements.seen_at, excluded.seen_at)",
      )
      .bind(T, G),
    // review items: on a clash the more recently updated one wins
    db
      .prepare("DELETE FROM review_items WHERE user_id = ? AND EXISTS (SELECT 1 FROM review_items g WHERE g.user_id = ? AND g.item_key = review_items.item_key AND g.updated_at > review_items.updated_at)")
      .bind(T, G),
    db.prepare("UPDATE OR IGNORE review_items SET user_id = ? WHERE user_id = ?").bind(T, G),
    // the parent PIN moves only when the account has none
    db.prepare("UPDATE parent_pins SET user_id = ? WHERE user_id = ? AND NOT EXISTS (SELECT 1 FROM parent_pins p WHERE p.user_id = ?)").bind(T, G, T),
    // daily activity: summed per day
    ...mergedDays.map((d) =>
      db
        .prepare(
          "INSERT INTO daily_activity (user_id, day, xp, active_ms, answers, correct, lessons, goal_done_at, goal_shown_at, event_keys, version, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?) ON CONFLICT(user_id, day) DO UPDATE SET xp = excluded.xp, active_ms = excluded.active_ms, answers = excluded.answers, correct = excluded.correct, lessons = excluded.lessons, goal_done_at = excluded.goal_done_at, goal_shown_at = excluded.goal_shown_at, event_keys = excluded.event_keys, version = daily_activity.version + 1, updated_at = excluded.updated_at",
        )
        .bind(T, d.day, d.xp, d.active_ms, d.answers, d.correct, d.lessons, d.goal_done_at, d.goal_shown_at, d.event_keys, now),
    ),
    // streak recounted; the account's own settings stay
    tProf
      ? db.prepare("UPDATE progress_profile SET streak_current = ?, streak_best = ?, streak_last_day = ?, combo_best = max(combo_best, ?), version = version + 1, updated_at = ? WHERE user_id = ?").bind(streak.current, streak.best, streak.lastDay, gProf?.combo_best ?? 0, now, T)
      : gProf
        ? // the account never opened the v4 layer: take the guest's row (its settings) with the recounted streak
          db.prepare("UPDATE progress_profile SET user_id = ?, streak_current = ?, streak_best = ?, streak_last_day = ?, version = version + 1, updated_at = ? WHERE user_id = ?").bind(T, streak.current, streak.best, streak.lastDay, now, G)
        : db.prepare("SELECT 1"),
    // XP adds up; the legacy streak column follows the recount
    db.prepare("UPDATE users SET xp = xp + ?, streak_days = ?, last_active_at = max(last_active_at, ?) WHERE id = ?").bind(g.xp, streak.current, g.last_active_at, T),
    ...townStmts,
    // roadmap regenerated on the next read
    db.prepare("DELETE FROM roadmaps WHERE user_id IN (?, ?)").bind(T, G),
    // the guest is gone (what was not moved above is deleted here)
    ...deleteLearnerStmts(db, G),
    db.prepare("INSERT INTO merges (guest_id, user_id, at, summary) VALUES (?, ?, ?, ?)").bind(G, T, now, JSON.stringify(summary)),
  ];
  try {
    await db.batch(stmts);
  } catch (e) {
    // a parallel merge of the same guest won (merges primary key): this batch was rolled back as a whole
    const won = await db.prepare("SELECT summary FROM merges WHERE guest_id = ?").bind(guestId).first<{ summary: string }>();
    if (won) return { ...(JSON.parse(won.summary) as MergeSummary), merged: false };
    throw e;
  }
  return summary;
}
