// Data access for users, mastery and attempts (Drizzle on D1).
import { and, desc, eq } from "drizzle-orm";
import { getDb, schema } from "@/db/client";
import { levelFromXp, nextStreak, updateMastery, xpInLevel, XP_PER_LEVEL, P_START } from "@/lib/learning/mastery";
import { buildRoadmap, type Roadmap } from "@/lib/learning/roadmap";
import type { Expect } from "@/lib/ai/schema";
import { safely } from "@/lib/progress/d1";
import { deleteProgress, noteActivity, reviewOnAnswer } from "@/lib/progress/server";
import type { ActivityOutcome } from "@/lib/progress/types";

export type UserRow = typeof schema.users.$inferSelect;

export async function getUser(id: string | null): Promise<UserRow | null> {
  if (!id) return null;
  const db = await getDb();
  const r = await db.select().from(schema.users).where(eq(schema.users.id, id)).limit(1);
  return r[0] ?? null;
}

export async function createUser(u: { nickname: string; grade: number; characterId: string }): Promise<UserRow> {
  const db = await getDb();
  const now = Date.now();
  const row: UserRow = { id: crypto.randomUUID(), nickname: u.nickname, grade: u.grade, characterId: u.characterId, xp: 0, streakDays: 1, lastActiveAt: now, createdAt: now };
  await db.insert(schema.users).values(row);
  return row;
}

export async function updateUser(id: string, patch: Partial<Pick<UserRow, "nickname" | "grade" | "characterId">>) {
  const db = await getDb();
  await db.update(schema.users).set(patch).where(eq(schema.users.id, id));
}

export async function deleteUser(id: string) {
  const db = await getDb();
  await safely("delete", (d) => deleteProgress(d, id)); // v4 progress tables (goal, streak, badges, PIN, review)
  await db.batch([
    db.delete(schema.attempts).where(eq(schema.attempts.userId, id)),
    db.delete(schema.skillMastery).where(eq(schema.skillMastery.userId, id)),
    db.delete(schema.lessons).where(eq(schema.lessons.userId, id)),
    db.delete(schema.roadmaps).where(eq(schema.roadmaps.userId, id)),
    db.delete(schema.users).where(eq(schema.users.id, id)),
  ]);
}

export async function getMastery(userId: string): Promise<Record<string, number>> {
  const db = await getDb();
  const rows = await db.select().from(schema.skillMastery).where(eq(schema.skillMastery.userId, userId));
  return Object.fromEntries(rows.map((r) => [r.skillId, r.pMastery]));
}

export async function setMasteryBulk(userId: string, m: Record<string, number>) {
  const db = await getDb();
  const now = Date.now();
  const entries = Object.entries(m);
  if (!entries.length) return;
  await db.batch(
    entries.map(([skillId, p]) =>
      db
        .insert(schema.skillMastery)
        .values({ userId, skillId, pMastery: p, attempts: 0, correct: 0, updatedAt: now })
        .onConflictDoUpdate({ target: [schema.skillMastery.userId, schema.skillMastery.skillId], set: { pMastery: p, updatedAt: now } }),
    ) as [never, ...never[]],
  );
}

/** Record an answer: mastery (BKT-lite), attempts log, XP, streak. */
export async function recordAnswer(opts: {
  userId: string;
  skillId: string;
  problem: unknown;
  answer: string;
  correct: boolean;
  hintUsed: boolean;
  xp: number;
  msTaken?: number;
  /** games: mastery may rise only up to this (never lowered by it) — mastering needs a lesson/quiz */
  maxP?: number;
  /** client idempotency key: the same attemptId twice (double tap, retry) is recorded once */
  attemptId?: string;
}): Promise<{ p: number; before: number; xp: number; streak: number; duplicate?: boolean; progress?: ActivityOutcome | null }> {
  const db = await getDb();
  const now = Date.now();
  const attemptId = opts.attemptId ? `c:${opts.userId.slice(0, 8)}:${opts.attemptId}` : crypto.randomUUID();
  if (opts.attemptId) {
    const [dup] = await db.select({ id: schema.attempts.id }).from(schema.attempts).where(eq(schema.attempts.id, attemptId)).limit(1);
    if (dup) return duplicateAnswer(opts.userId, opts.skillId);
  }
  const [cur] = await db
    .select()
    .from(schema.skillMastery)
    .where(and(eq(schema.skillMastery.userId, opts.userId), eq(schema.skillMastery.skillId, opts.skillId)))
    .limit(1);
  const before = cur?.pMastery ?? P_START;
  const raw = updateMastery(before, opts.correct, opts.hintUsed);
  const p = opts.maxP == null ? raw : Math.min(raw, Math.max(before, opts.maxP));
  const user = await getUser(opts.userId);
  const streak = user ? nextStreak(user.streakDays, user.lastActiveAt, now) : 1;
  try {
  await db.batch([
    db
      .insert(schema.skillMastery)
      .values({ userId: opts.userId, skillId: opts.skillId, pMastery: p, attempts: 1, correct: opts.correct ? 1 : 0, updatedAt: now })
      .onConflictDoUpdate({
        target: [schema.skillMastery.userId, schema.skillMastery.skillId],
        set: { pMastery: p, attempts: (cur?.attempts ?? 0) + 1, correct: (cur?.correct ?? 0) + (opts.correct ? 1 : 0), updatedAt: now },
      }),
    db.insert(schema.attempts).values({
      id: attemptId,
      userId: opts.userId,
      skillId: opts.skillId,
      problemJson: JSON.stringify(opts.problem).slice(0, 2000),
      answer: opts.answer.slice(0, 200),
      isCorrect: opts.correct,
      hintUsed: opts.hintUsed,
      msTaken: opts.msTaken ?? null,
      createdAt: now,
    }),
    db
      .update(schema.users)
      .set({ xp: (user?.xp ?? 0) + opts.xp, streakDays: streak, lastActiveAt: now })
      .where(eq(schema.users.id, opts.userId)),
  ]);
  } catch (e) {
    // the batch is one transaction: a parallel request with the same attemptId hit the primary key → nothing was written
    if (opts.attemptId) return duplicateAnswer(opts.userId, opts.skillId);
    throw e;
  }
  // v4 progress: today's XP + goal, streak (+ best), combo, badges, review queue. Secondary: never fails the answer.
  const progress = await safely("answer", (d) => noteActivity(d, opts.userId, { key: attemptId, xp: opts.xp, answer: { correct: opts.correct } }, now));
  const pr = (opts.problem ?? {}) as { q?: unknown; expect?: Expect; review?: boolean };
  // (answers given ON the Review screen are scheduled by /api/review/answer itself)
  if (typeof pr.q === "string" && pr.expect?.answer != null && !pr.review) {
    const q = pr.q;
    const expect = pr.expect;
    await safely("review", (d) => reviewOnAnswer(d, opts.userId, { skillId: opts.skillId, question: q, expect, given: opts.answer, correct: opts.correct }, now));
  }
  return { p, before, xp: (user?.xp ?? 0) + opts.xp, streak: progress?.streak ?? streak, progress };
}

/** A repeated attemptId: report the current state, change nothing. */
async function duplicateAnswer(userId: string, skillId: string) {
  const db = await getDb();
  const [cur] = await db.select().from(schema.skillMastery).where(and(eq(schema.skillMastery.userId, userId), eq(schema.skillMastery.skillId, skillId))).limit(1);
  const user = await getUser(userId);
  const p = cur?.pMastery ?? P_START;
  return { p, before: p, xp: user?.xp ?? 0, streak: user?.streakDays ?? 0, duplicate: true, progress: null };
}

export async function addXp(userId: string, xp: number, opts: { key?: string } = {}) {
  const user = await getUser(userId);
  if (!user) return;
  const db = await getDb();
  const now = Date.now();
  await db
    .update(schema.users)
    .set({ xp: user.xp + xp, streakDays: nextStreak(user.streakDays, user.lastActiveAt, now), lastActiveAt: now })
    .where(eq(schema.users.id, userId));
  return safely("xp", (d) => noteActivity(d, userId, { xp, key: opts.key }, now));
}

export async function recentMistakes(userId: string, skillId: string): Promise<string[]> {
  const db = await getDb();
  const rows = await db
    .select()
    .from(schema.attempts)
    .where(and(eq(schema.attempts.userId, userId), eq(schema.attempts.skillId, skillId), eq(schema.attempts.isCorrect, false)))
    .orderBy(desc(schema.attempts.createdAt))
    .limit(3);
  return rows.map((r) => {
    try {
      const p = JSON.parse(r.problemJson) as { q?: string };
      return `${p.q ?? "?"} → "${r.answer}"`;
    } catch {
      return r.answer;
    }
  });
}

export async function roadmapFor(user: UserRow): Promise<Roadmap> {
  const m = await getMastery(user.id);
  return buildRoadmap(m, user.grade, { touched: Object.keys(m), started: await startedSkills(user.id) });
}

/** Skills whose lesson the learner has opened (they stay re-enterable on the roadmap). */
export async function startedSkills(userId: string): Promise<string[]> {
  const db = await getDb();
  const rows = await db.selectDistinct({ skillId: schema.lessons.skillId }).from(schema.lessons).where(eq(schema.lessons.userId, userId));
  return rows.map((r) => r.skillId);
}

export async function saveRoadmap(userId: string, rm: Roadmap) {
  const db = await getDb();
  const nodesJson = JSON.stringify({ path: rm.path, currentId: rm.currentId });
  await db
    .insert(schema.roadmaps)
    .values({ userId, nodesJson, generatedAt: Date.now() })
    .onConflictDoUpdate({ target: schema.roadmaps.userId, set: { nodesJson, generatedAt: Date.now() } });
}

export async function startLessonRow(userId: string, skillId: string) {
  const db = await getDb();
  await db.insert(schema.lessons).values({ id: crypto.randomUUID(), userId, skillId, startedAt: Date.now() });
}

export async function finishLessonRow(userId: string, skillId: string) {
  const db = await getDb();
  const [row] = await db
    .select()
    .from(schema.lessons)
    .where(and(eq(schema.lessons.userId, userId), eq(schema.lessons.skillId, skillId)))
    .orderBy(desc(schema.lessons.startedAt))
    .limit(1);
  if (row && !row.finishedAt) {
    const now = Date.now();
    await db.update(schema.lessons).set({ finishedAt: now }).where(eq(schema.lessons.id, row.id));
    await safely("lesson", (d) => noteActivity(d, userId, { lesson: true, key: `lesson:${row.id}` }, now)); // daily lessons + badges
  }
  return !!row && !row.finishedAt;
}

export async function lessonsFinished(userId: string): Promise<number> {
  const db = await getDb();
  const rows = await db.select().from(schema.lessons).where(eq(schema.lessons.userId, userId));
  return rows.filter((r) => r.finishedAt).length;
}

export function publicUser(u: UserRow) {
  return {
    id: u.id,
    nickname: u.nickname,
    grade: u.grade,
    characterId: u.characterId,
    xp: u.xp,
    streak: u.streakDays,
    level: levelFromXp(u.xp),
    xpInLevel: xpInLevel(u.xp),
    xpPerLevel: XP_PER_LEVEL,
  };
}
export type PublicUser = ReturnType<typeof publicUser>;

/** A finished lesson counts as one more correct observation for its skill. */
export async function bumpMastery(userId: string, skillId: string) {
  const db = await getDb();
  const [cur] = await db
    .select()
    .from(schema.skillMastery)
    .where(and(eq(schema.skillMastery.userId, userId), eq(schema.skillMastery.skillId, skillId)))
    .limit(1);
  const p = updateMastery(cur?.pMastery ?? P_START, true);
  await db
    .insert(schema.skillMastery)
    .values({ userId, skillId, pMastery: p, attempts: 0, correct: 0, updatedAt: Date.now() })
    .onConflictDoUpdate({ target: [schema.skillMastery.userId, schema.skillMastery.skillId], set: { pMastery: p, updatedAt: Date.now() } });
  return p;
}
