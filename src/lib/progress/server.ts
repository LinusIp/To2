// v4 progress layer on D1: goal + reminder, streak (+ best), daily activity, badges, parent PIN, review queue, parent
// summary. Every function takes the database as `db` (production: env.DB via ./d1.ts; tests: an in-memory SQLite with
// the same SQL), so the rules in the pure modules AND the SQL here are unit-tested together.
//
// Writes go to D1 only (never Workers KV: 1,000 writes/day). Concurrency: rows carry a `version`; updates are
// compare-and-swap (`WHERE version = ?`) and retried, so two answers arriving together never lose XP or double-count.
import { checkAnswer } from "@/lib/learning/checker";
import { level as masteryLevel } from "@/lib/learning/mastery";
import { getSkill } from "@/data/skills";
import type { Expect } from "@/lib/ai/schema";
import { applyToDay, applyToProfile, emptyDay, type ActivityEvent, type ComboState, type DayState } from "./activity";
import { BADGES, badgeViews, newlyUnlocked, type BadgeId, type BadgeStats, type BadgeView, type UnlockedRow } from "./achievements";
import { DEFAULT_GOAL, goalOf, goalProgress, planDone, type GoalId } from "./goal";
import { afterVerify, checkLock, hashPin, triesLeft, verifyPin, PIN_RE, type PinOutcome } from "./pin";
import { endOfToday, itemKey, onMiss, onRight, REVIEW_MAX_OPEN, REVIEW_PAGE, type ReviewSchedule } from "./review";
import { doneToday, seedFromLegacy, visibleStreak, type StreakState } from "./streak";
import { dayKey, weekDays, addDays, type DayKey } from "./time";
import type { AvatarColor, ParentSummary, ProgressSnapshot, ReminderPermission, ReviewItemView, ReviewList, SettingsPatch, SettingsView, ActivityOutcome } from "./types";

// ── minimal D1 surface (D1Database satisfies it) ─────────────────────────────────────────────────────────────────
export interface SqlStmt {
  bind(...values: unknown[]): SqlStmt;
  first<T = Record<string, unknown>>(): Promise<T | null>;
  all<T = Record<string, unknown>>(): Promise<{ results: T[] }>;
  run(): Promise<{ meta: { changes?: number } }>;
}
export interface SqlDb {
  prepare(sql: string): SqlStmt;
  batch(stmts: SqlStmt[]): Promise<unknown[]>;
}

const MAX_TRIES = 4;
const changes = (r: { meta: { changes?: number } }) => r.meta.changes ?? 0;

// ── profile (prefs + streak + counters) ──────────────────────────────────────────────────────────────────────────
interface ProfileRow {
  user_id: string;
  goal_id: string;
  reminder_on: number;
  reminder_time: string;
  reminder_permission: string;
  avatar_color: string;
  with_parent: number;
  streak_current: number;
  streak_best: number;
  streak_last_day: string | null;
  combo_current: number;
  combo_best: number;
  race_wins: number;
  tower_best: number;
  version: number;
}

const streakOf = (p: ProfileRow): StreakState => ({ current: p.streak_current, best: p.streak_best, lastDay: p.streak_last_day });
const comboOf = (p: ProfileRow): ComboState => ({ current: p.combo_current, best: p.combo_best });

/** The learner's profile row; created on first use, seeding the streak from the pre-v4 users row. */
export async function loadProfile(db: SqlDb, userId: string, now: number): Promise<ProfileRow> {
  const sel = () => db.prepare("SELECT * FROM progress_profile WHERE user_id = ?").bind(userId).first<ProfileRow>();
  const row = await sel();
  if (row) return row;
  const legacy = await db.prepare("SELECT streak_days, last_active_at, created_at FROM users WHERE id = ?").bind(userId).first<{ streak_days: number; last_active_at: number; created_at: number }>();
  // createUser stamps streak_days = 1 at sign-up: a learner who has not done anything since has no streak yet
  const active = legacy && legacy.last_active_at > legacy.created_at;
  const s = active ? seedFromLegacy(legacy.streak_days, dayKey(legacy.last_active_at)) : seedFromLegacy(0, null);
  await db
    .prepare("INSERT OR IGNORE INTO progress_profile (user_id, goal_id, streak_current, streak_best, streak_last_day, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)")
    .bind(userId, DEFAULT_GOAL, s.current, s.best, s.lastDay, now, now)
    .run();
  return (await sel())!;
}

function settingsView(p: ProfileRow): SettingsView {
  return {
    goalId: goalOf(p.goal_id).id,
    reminder: { on: !!p.reminder_on, time: p.reminder_time, permission: p.reminder_permission as ReminderPermission },
    avatarColor: p.avatar_color as AvatarColor,
    withParent: !!p.with_parent,
  };
}

export async function updateSettings(db: SqlDb, userId: string, patch: SettingsPatch, now: number): Promise<SettingsView> {
  const p = await loadProfile(db, userId, now);
  const sets: string[] = [];
  const vals: unknown[] = [];
  const set = (col: string, v: unknown) => (sets.push(`${col} = ?`), vals.push(v));
  if (patch.goalId) set("goal_id", patch.goalId);
  if (patch.reminder?.on != null) set("reminder_on", patch.reminder.on ? 1 : 0);
  if (patch.reminder?.time) set("reminder_time", patch.reminder.time);
  if (patch.reminder?.permission) set("reminder_permission", patch.reminder.permission);
  if (patch.avatarColor) set("avatar_color", patch.avatarColor);
  if (patch.withParent != null) set("with_parent", patch.withParent ? 1 : 0);
  if (sets.length) {
    await db
      .prepare(`UPDATE progress_profile SET ${sets.join(", ")}, version = version + 1, updated_at = ? WHERE user_id = ?`)
      .bind(...vals, now, userId)
      .run();
  }
  return sets.length ? settingsView(await loadProfile(db, userId, now)) : settingsView(p);
}

// ── daily rows ───────────────────────────────────────────────────────────────────────────────────────────────────
interface DayRow {
  user_id: string;
  day: string;
  xp: number;
  active_ms: number;
  answers: number;
  correct: number;
  lessons: number;
  goal_done_at: number | null;
  goal_shown_at: number | null;
  event_keys: string;
  version: number;
}

const dayOf = (r: DayRow): DayState => {
  let keys: string[] = [];
  try {
    const k = JSON.parse(r.event_keys);
    if (Array.isArray(k)) keys = k.map(String);
  } catch {
    /* corrupt list → treat as empty */
  }
  return { day: r.day, xp: r.xp, activeMs: r.active_ms, answers: r.answers, correct: r.correct, lessons: r.lessons, goalDoneAt: r.goal_done_at, goalShownAt: r.goal_shown_at, keys };
};

const loadDay = (db: SqlDb, userId: string, day: DayKey) => db.prepare("SELECT * FROM daily_activity WHERE user_id = ? AND day = ?").bind(userId, day).first<DayRow>();

/** Write today's row: INSERT when new, else compare-and-swap on version. false = someone else wrote first. */
async function writeDay(db: SqlDb, userId: string, prev: DayRow | null, d: DayState, now: number): Promise<boolean> {
  const keys = JSON.stringify(d.keys);
  if (!prev) {
    const r = await db
      .prepare("INSERT OR IGNORE INTO daily_activity (user_id, day, xp, active_ms, answers, correct, lessons, goal_done_at, goal_shown_at, event_keys, version, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)")
      .bind(userId, d.day, d.xp, d.activeMs, d.answers, d.correct, d.lessons, d.goalDoneAt, d.goalShownAt, keys, now)
      .run();
    return changes(r) === 1;
  }
  const r = await db
    .prepare("UPDATE daily_activity SET xp = ?, active_ms = ?, answers = ?, correct = ?, lessons = ?, goal_done_at = ?, goal_shown_at = ?, event_keys = ?, version = version + 1, updated_at = ? WHERE user_id = ? AND day = ? AND version = ?")
    .bind(d.xp, d.activeMs, d.answers, d.correct, d.lessons, d.goalDoneAt, d.goalShownAt, keys, now, userId, d.day, prev.version)
    .run();
  return changes(r) === 1;
}

// ── activity (the one entry point the answer / lesson / time hooks call) ────────────────────────────────────────
/**
 * Record one learning event: today's XP/time/answers, the goal, streak (+ best), combo; then evaluates badges.
 * Idempotent per `ev.key` within a day. Never throws for a missing user; the caller decides what to do with errors.
 */
export async function noteActivity(db: SqlDb, userId: string, ev: ActivityEvent, now: number): Promise<ActivityOutcome> {
  const today = dayKey(now);
  let profile = await loadProfile(db, userId, now);
  const goal = goalOf(profile.goal_id);

  // 1. today's row (the double-submit guard lives here)
  let dayRes: ReturnType<typeof applyToDay> | null = null;
  for (let i = 0; i < MAX_TRIES && !dayRes; i++) {
    const prev = await loadDay(db, userId, today);
    const r = applyToDay(prev ? dayOf(prev) : null, ev, goal.xp, now);
    if (r.duplicate) return outcome(profile, r.day, { duplicate: true, goalJustDone: false, streakExtended: false, newBadges: [] }, today, goal.xp);
    if (await writeDay(db, userId, prev, r.day, now)) dayRes = r;
  }
  if (!dayRes) throw new Error("daily_activity: too much contention");

  // 2. streak + combo on the profile
  let extended = false;
  for (let i = 0; i < MAX_TRIES; i++) {
    const p = applyToProfile({ streak: streakOf(profile), combo: comboOf(profile) }, ev, now);
    if (sameStreak(p.streak, streakOf(profile)) && p.combo.current === profile.combo_current && p.combo.best === profile.combo_best) break;
    const r = await db
      .prepare("UPDATE progress_profile SET streak_current = ?, streak_best = ?, streak_last_day = ?, combo_current = ?, combo_best = ?, version = version + 1, updated_at = ? WHERE user_id = ? AND version = ?")
      .bind(p.streak.current, p.streak.best, p.streak.lastDay, p.combo.current, p.combo.best, now, userId, profile.version)
      .run();
    if (changes(r) === 1) {
      extended = p.streakExtended;
      // keep the pre-v4 column in step: publicUser().streak and the Shadow unlock still read users.streak_days
      if (p.streak.current !== profile.streak_current) await db.prepare("UPDATE users SET streak_days = ? WHERE id = ?").bind(p.streak.current, userId).run();
      profile = { ...profile, streak_current: p.streak.current, streak_best: p.streak.best, streak_last_day: p.streak.lastDay, combo_current: p.combo.current, combo_best: p.combo.best, version: profile.version + 1 };
      break;
    }
    profile = await loadProfile(db, userId, now);
  }

  const newBadges = await evaluateBadges(db, userId, now, profile);
  return outcome(profile, dayRes.day, { duplicate: false, goalJustDone: dayRes.goalJustDone, streakExtended: extended, newBadges }, today, goal.xp);
}

const sameStreak = (a: StreakState, b: StreakState) => a.current === b.current && a.best === b.best && a.lastDay === b.lastDay;

function outcome(p: ProfileRow, d: DayState, x: { duplicate: boolean; goalJustDone: boolean; streakExtended: boolean; newBadges: BadgeId[] }, today: DayKey, goalXp: number): ActivityOutcome {
  const s = streakOf(p);
  return { ...x, todayXp: d.xp, goalXp, goalDone: d.xp >= goalXp, streak: visibleStreak(s, today), bestStreak: s.best };
}

export async function markGoalShown(db: SqlDb, userId: string, now: number): Promise<void> {
  await db.prepare("UPDATE daily_activity SET goal_shown_at = ?, version = version + 1, updated_at = ? WHERE user_id = ? AND day = ? AND goal_shown_at IS NULL").bind(now, now, userId, dayKey(now)).run();
}

// ── badges ───────────────────────────────────────────────────────────────────────────────────────────────────────
async function badgeStats(db: SqlDb, userId: string, p: ProfileRow): Promise<BadgeStats> {
  const { results } = await db.prepare("SELECT skill_id FROM lessons WHERE user_id = ? AND finished_at IS NOT NULL").bind(userId).all<{ skill_id: string }>();
  const islands = new Set(results.map((r) => getSkill(r.skill_id)?.section).filter(Boolean));
  return { bestStreak: p.streak_best, lessonsFinished: results.length, towerBest: p.tower_best, bestCombo: p.combo_best, raceWins: p.race_wins, islands: islands.size };
}

async function unlockedRows(db: SqlDb, userId: string): Promise<UnlockedRow[]> {
  const { results } = await db.prepare("SELECT badge_id, unlocked_at, seen_at FROM achievements WHERE user_id = ?").bind(userId).all<{ badge_id: string; unlocked_at: number; seen_at: number | null }>();
  return results.map((r) => ({ id: r.badge_id as BadgeId, unlockedAt: r.unlocked_at, seenAt: r.seen_at }));
}

/** Unlock every badge whose goal is now reached; returns the ids unlocked by THIS call. */
export async function evaluateBadges(db: SqlDb, userId: string, now: number, profile?: ProfileRow): Promise<BadgeId[]> {
  const p = profile ?? (await loadProfile(db, userId, now));
  const stats = await badgeStats(db, userId, p);
  const have = new Set((await unlockedRows(db, userId)).map((r) => r.id));
  const fresh = newlyUnlocked(stats, have);
  const won: BadgeId[] = [];
  for (const id of fresh) {
    const r = await db.prepare("INSERT OR IGNORE INTO achievements (user_id, badge_id, unlocked_at) VALUES (?, ?, ?)").bind(userId, id, now).run();
    if (changes(r) === 1) won.push(id);
  }
  return won;
}

export async function getBadges(db: SqlDb, userId: string, now: number): Promise<BadgeView[]> {
  const p = await loadProfile(db, userId, now);
  return badgeViews(await badgeStats(db, userId, p), await unlockedRows(db, userId));
}

/** The learner saw these badges (or all unseen ones when `ids` is empty). */
export async function markBadgesSeen(db: SqlDb, userId: string, ids: readonly BadgeId[], now: number): Promise<void> {
  if (!ids.length) {
    await db.prepare("UPDATE achievements SET seen_at = ? WHERE user_id = ? AND seen_at IS NULL").bind(now, userId).run();
    return;
  }
  await db.batch(ids.map((id) => db.prepare("UPDATE achievements SET seen_at = ? WHERE user_id = ? AND badge_id = ? AND seen_at IS NULL").bind(now, userId, id)));
}

/** Game counters the badges need (Tezkor hisob win, Blok minorasi height). The client reports them. */
export async function noteGame(db: SqlDb, userId: string, ev: { kind: "race-win" } | { kind: "tower"; floors: number }, now: number): Promise<BadgeId[]> {
  await loadProfile(db, userId, now);
  if (ev.kind === "race-win") await db.prepare("UPDATE progress_profile SET race_wins = race_wins + 1, version = version + 1, updated_at = ? WHERE user_id = ?").bind(now, userId).run();
  else await db.prepare("UPDATE progress_profile SET tower_best = MAX(tower_best, ?), version = version + 1, updated_at = ? WHERE user_id = ?").bind(Math.max(0, Math.floor(ev.floors)), now, userId).run();
  return evaluateBadges(db, userId, now);
}

// ── review queue ─────────────────────────────────────────────────────────────────────────────────────────────────
interface ReviewRow {
  id: string;
  user_id: string;
  item_key: string;
  skill_id: string;
  question: string;
  given: string;
  answer: string;
  expect_json: string;
  box: number;
  due_at: number;
  lapses: number;
  reps: number;
  done_at: number | null;
}
const scheduleOf = (r: ReviewRow): ReviewSchedule => ({ box: r.box, dueAt: r.due_at, lapses: r.lapses, reps: r.reps, doneAt: r.done_at });

const reviewView = (r: ReviewRow, now: number): ReviewItemView => ({
  id: r.id,
  skillId: r.skill_id,
  skillTitle: getSkill(r.skill_id)?.title_uz ?? "",
  q: r.question,
  given: r.given,
  answer: r.answer,
  box: r.box,
  dueAt: r.due_at,
  dueToday: r.due_at < endOfToday(now),
});

/**
 * Called for every checked answer that has a question text. A miss queues it (or resets it to box 0);
 * a right answer advances it when due (`dueBy`, see review.ts onRight).
 */
export async function reviewOnAnswer(
  db: SqlDb,
  userId: string,
  a: { skillId: string; question: string; expect: Expect; given: string; correct: boolean; dueBy?: number },
  now: number,
): Promise<ReviewSchedule | null> {
  const q = a.question.trim().slice(0, 300);
  if (!q) return null;
  const key = itemKey(a.skillId, q, a.expect.answer);
  const row = await db.prepare("SELECT * FROM review_items WHERE user_id = ? AND item_key = ?").bind(userId, key).first<ReviewRow>();
  if (a.correct) {
    if (!row) return null;
    const next = onRight(scheduleOf(row), now, a.dueBy ?? now);
    if (next.box === row.box && next.dueAt === row.due_at && next.doneAt === row.done_at) return next;
    await db.prepare("UPDATE review_items SET box = ?, due_at = ?, reps = ?, done_at = ?, updated_at = ? WHERE id = ?").bind(next.box, next.dueAt, next.reps, next.doneAt, now, row.id).run();
    return next;
  }
  const next = onMiss(row ? scheduleOf(row) : null, now);
  const given = a.given.slice(0, 100);
  if (row) {
    await db.prepare("UPDATE review_items SET box = ?, due_at = ?, lapses = ?, reps = ?, done_at = NULL, given = ?, updated_at = ? WHERE id = ?").bind(next.box, next.dueAt, next.lapses, next.reps, given, now, row.id).run();
  } else {
    await db
      .prepare("INSERT OR IGNORE INTO review_items (id, user_id, item_key, skill_id, question, given, answer, expect_json, box, due_at, lapses, reps, done_at, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?, ?)")
      .bind(crypto.randomUUID(), userId, key, a.skillId, q, given, a.expect.answer.slice(0, 100), JSON.stringify(a.expect).slice(0, 2000), next.box, next.dueAt, next.lapses, next.reps, now, now)
      .run();
    // keep the open queue bounded: drop the oldest open items beyond REVIEW_MAX_OPEN
    await db
      .prepare("DELETE FROM review_items WHERE user_id = ? AND done_at IS NULL AND id NOT IN (SELECT id FROM review_items WHERE user_id = ? AND done_at IS NULL ORDER BY created_at DESC LIMIT ?)")
      .bind(userId, userId, REVIEW_MAX_OPEN)
      .run();
  }
  return next;
}

export async function countReviewDueToday(db: SqlDb, userId: string, now: number): Promise<number> {
  const r = await db.prepare("SELECT COUNT(*) AS n FROM review_items WHERE user_id = ? AND done_at IS NULL AND due_at < ?").bind(userId, endOfToday(now)).first<{ n: number }>();
  return r?.n ?? 0;
}

export async function listReview(db: SqlDb, userId: string, now: number): Promise<ReviewList> {
  const { results } = await db.prepare("SELECT * FROM review_items WHERE user_id = ? AND done_at IS NULL ORDER BY due_at ASC LIMIT ?").bind(userId, REVIEW_MAX_OPEN).all<ReviewRow>();
  const views = results.map((r) => reviewView(r, now));
  const today = views.filter((v) => v.dueToday);
  return { today: today.slice(0, REVIEW_PAGE), dueToday: today.length, later: views.length - today.length, nextDueAt: views.find((v) => !v.dueToday)?.dueAt ?? null };
}

export interface ReviewAnswerDeps {
  /** the regular answer path (mastery + XP + attempts + activity), i.e. repo.recordAnswer */
  record: (o: { skillId: string; question: string; expect: Expect; given: string; correct: boolean }) => Promise<{ duplicate?: boolean }>;
}

/** Answer one queued item on the Review screen. The server re-checks; the client never sends `correct`. */
export async function answerReview(db: SqlDb, userId: string, id: string, given: string, now: number, deps: ReviewAnswerDeps) {
  const row = await db.prepare("SELECT * FROM review_items WHERE id = ? AND user_id = ?").bind(id, userId).first<ReviewRow>();
  if (!row) return null;
  const expect = JSON.parse(row.expect_json) as Expect;
  const res = checkAnswer(expect, given);
  if (res.unreadable) return { correct: false, unreadable: true, answer: row.answer, schedule: scheduleOf(row), duplicate: false };
  // mastery/XP/attempts through the shared path (deps.record must NOT run the review hook: problem.review = true),
  // then schedule here with "due by the end of today"
  const rec = await deps.record({ skillId: row.skill_id, question: row.question, expect, given, correct: res.correct });
  if (rec.duplicate) return { correct: res.correct, unreadable: false, answer: row.answer, schedule: scheduleOf(row), duplicate: true };
  const schedule = await reviewOnAnswer(db, userId, { skillId: row.skill_id, question: row.question, expect, given, correct: res.correct, dueBy: endOfToday(now) - 1 }, now);
  return { correct: res.correct, unreadable: false, answer: row.answer, schedule, duplicate: false };
}

// ── snapshot (Home / GoalDone / Streak / AllDone / onboarding) ─────────────────────────────────────────────────
export async function snapshot(db: SqlDb, userId: string, now: number): Promise<ProgressSnapshot> {
  const today = dayKey(now);
  const p = await loadProfile(db, userId, now);
  const goal = goalOf(p.goal_id);
  const days = weekDays(today);
  const { results } = await db.prepare("SELECT * FROM daily_activity WHERE user_id = ? AND day >= ? AND day <= ?").bind(userId, days[0], days[6]).all<DayRow>();
  const byDay = new Map(results.map((r) => [r.day, dayOf(r)]));
  const d = byDay.get(today) ?? emptyDay(today);
  const gp = goalProgress(goal, d.xp, d.activeMs);
  const reviewDue = await countReviewDueToday(db, userId, now);
  const s = streakOf(p);
  const badges = await getBadges(db, userId, now);
  const placed = await db.prepare("SELECT 1 AS x FROM roadmaps WHERE user_id = ?").bind(userId).first();
  return {
    day: today,
    settings: settingsView(p),
    today: {
      goal: gp.goal,
      xp: gp.xp,
      minutes: gp.minutes,
      ratio: gp.ratio,
      goalDone: gp.done,
      goalDoneAt: d.goalDoneAt,
      goalShown: d.goalShownAt != null,
      answers: d.answers,
      lessons: d.lessons,
      reviewDue,
      planDone: planDone(gp.done, reviewDue),
    },
    streak: {
      current: visibleStreak(s, today),
      best: s.best,
      doneToday: doneToday(s, today),
      week: days.map((k) => {
        const x = byDay.get(k);
        return !!x && (x.answers > 0 || x.lessons > 0 || x.xp > 0);
      }),
    },
    badges,
    newBadges: badges.filter((b) => b.isNew).map((b) => b.id),
    placementDone: !!placed,
  };
}

// ── parent PIN ───────────────────────────────────────────────────────────────────────────────────────────────────
interface PinRow {
  hash: string;
  salt: string;
  iterations: number;
  failed: number;
  locked_until: number | null;
}
const loadPin = (db: SqlDb, userId: string) => db.prepare("SELECT hash, salt, iterations, failed, locked_until FROM parent_pins WHERE user_id = ?").bind(userId).first<PinRow>();

export async function pinStatus(db: SqlDb, userId: string, now: number) {
  const r = await loadPin(db, userId);
  if (!r) return { hasPin: false, locked: false, lockedUntil: null as number | null, triesLeft: 0 };
  const lock = { failed: r.failed, lockedUntil: r.locked_until };
  const locked = r.locked_until != null && now < r.locked_until;
  return { hasPin: true, locked, lockedUntil: locked ? r.locked_until : null, triesLeft: triesLeft(lock, now) };
}

/** Try a PIN. While locked the PIN is not even checked. */
export async function tryPin(db: SqlDb, userId: string, pin: string, now: number): Promise<PinOutcome | { result: "no-pin" }> {
  const r = await loadPin(db, userId);
  if (!r) return { result: "no-pin" };
  const lock = { failed: r.failed, lockedUntil: r.locked_until };
  const locked = checkLock(lock, now);
  if (locked) return locked;
  const ok = await verifyPin(pin, { hash: r.hash, salt: r.salt, iterations: r.iterations });
  const out = afterVerify(lock, ok, now);
  // failed = failed + 1 in SQL: two parallel wrong guesses both count
  if (ok) await db.prepare("UPDATE parent_pins SET failed = 0, locked_until = NULL, updated_at = ? WHERE user_id = ?").bind(now, userId).run();
  else await db.prepare("UPDATE parent_pins SET failed = failed + 1, locked_until = ?, updated_at = ? WHERE user_id = ?").bind(out.state.lockedUntil, now, userId).run();
  return out;
}

/**
 * Set the PIN. First time: no current PIN needed. Changing it: `currentPin` must pass `tryPin` (same lockout).
 */
export async function setPin(db: SqlDb, userId: string, pin: string, now: number, currentPin?: string): Promise<{ ok: true } | { ok: false; reason: "bad-pin" | "need-current" | "wrong-current" | "locked"; lockedUntil?: number | null }> {
  if (!PIN_RE.test(pin)) return { ok: false, reason: "bad-pin" };
  const cur = await loadPin(db, userId);
  if (cur) {
    if (!currentPin) return { ok: false, reason: "need-current" };
    const t = await tryPin(db, userId, currentPin, now);
    if (t.result === "locked") return { ok: false, reason: "locked", lockedUntil: t.lockedUntil };
    if (t.result !== "ok") return { ok: false, reason: "wrong-current", lockedUntil: t.result === "wrong" ? t.lockedUntil : null };
  }
  const h = await hashPin(pin);
  if (cur) {
    await db.prepare("UPDATE parent_pins SET hash = ?, salt = ?, iterations = ?, failed = 0, locked_until = NULL, updated_at = ? WHERE user_id = ?").bind(h.hash, h.salt, h.iterations, now, userId).run();
    return { ok: true };
  }
  // INSERT OR IGNORE: two "first PIN" requests at once → the first wins, the second must use change-PIN
  const r = await db.prepare("INSERT OR IGNORE INTO parent_pins (user_id, hash, salt, iterations, failed, locked_until, created_at, updated_at) VALUES (?, ?, ?, ?, 0, NULL, ?, ?)").bind(userId, h.hash, h.salt, h.iterations, now, now).run();
  return changes(r) === 1 ? { ok: true } : { ok: false, reason: "need-current" };
}

// ── parent dashboard ─────────────────────────────────────────────────────────────────────────────────────────────
export async function parentSummary(db: SqlDb, userId: string, now: number): Promise<ParentSummary | null> {
  const user = await db.prepare("SELECT nickname, grade FROM users WHERE id = ?").bind(userId).first<{ nickname: string; grade: number }>();
  if (!user) return null;
  const today = dayKey(now);
  const p = await loadProfile(db, userId, now);
  const days = weekDays(today);
  const from = addDays(today, -13) < days[0] ? addDays(today, -13) : days[0];
  const { results: dayRows } = await db.prepare("SELECT * FROM daily_activity WHERE user_id = ? AND day >= ? ORDER BY day DESC").bind(userId, from).all<DayRow>();
  const byDay = new Map(dayRows.map((r) => [r.day, dayOf(r)]));
  const minutes = days.map((k) => Math.round((byDay.get(k)?.activeMs ?? 0) / 60_000));
  const { results: m } = await db.prepare("SELECT skill_id, p_mastery, updated_at FROM skill_mastery WHERE user_id = ? ORDER BY updated_at DESC").bind(userId).all<{ skill_id: string; p_mastery: number; updated_at: number }>();
  const skills = m
    .map((r) => {
      const sk = getSkill(r.skill_id);
      return sk ? { skillId: r.skill_id, title: sk.title_uz, section: sk.section, subject: sk.subject ?? "matematika", p: r.p_mastery, level: masteryLevel(r.p_mastery), updatedAt: r.updated_at } : null;
    })
    .filter((x): x is NonNullable<typeof x> => !!x);
  const weak = skills.filter((s) => s.level === "weak");
  const weakest = [...weak].sort((a, b) => a.p - b.p)[0] ?? null;
  const lessons = await db.prepare("SELECT COUNT(*) AS n FROM lessons WHERE user_id = ? AND finished_at IS NOT NULL").bind(userId).first<{ n: number }>();
  const s = streakOf(p);
  return {
    nickname: user.nickname,
    grade: user.grade,
    week: { days, minutes, totalMinutes: minutes.reduce((a, b) => a + b, 0) },
    streak: { current: visibleStreak(s, today), best: s.best },
    goal: goalOf(p.goal_id),
    skills: skills.slice(0, 12),
    counts: { mastered: skills.filter((x) => x.level === "mastered").length, inProgress: skills.filter((x) => x.level === "progress").length, weak: weak.length, lessonsFinished: lessons?.n ?? 0, badges: (await unlockedRows(db, userId)).length },
    weakest: weakest ? { skillId: weakest.skillId, title: weakest.title, p: weakest.p } : null,
    recent: dayRows
      .filter((r) => r.answers > 0 || r.lessons > 0 || r.xp > 0 || r.active_ms > 0)
      .slice(0, 7)
      .map((r) => ({ day: r.day, xp: r.xp, minutes: Math.round(r.active_ms / 60_000), answers: r.answers, correct: r.correct, lessons: r.lessons })),
  };
}

// ── deletion ("Boshidan boshlash" / deletion on request) ─────────────────────────────────────────────────────────
export const PROGRESS_TABLES = ["progress_profile", "daily_activity", "achievements", "parent_pins", "review_items"] as const;

export async function deleteProgress(db: SqlDb, userId: string): Promise<void> {
  await db.batch(PROGRESS_TABLES.map((t) => db.prepare(`DELETE FROM ${t} WHERE user_id = ?`).bind(userId)));
}

export { BADGES };
