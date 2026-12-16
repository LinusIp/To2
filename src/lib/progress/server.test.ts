// The D1 layer with its REAL SQL: an in-memory SQLite (node:sqlite) built from the migration files, behind the same
// small prepare/bind/first/all/run/batch surface D1 has. Covers double submits, the goal, streak over days, the review
// queue, PIN lockout, the parent summary, deletion, and that the bootstrap DDL matches migration 0002.
import { readFileSync } from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { beforeEach, describe, expect, it } from "vitest";
import { PROGRESS_DDL } from "@/db/progressDdl";
import type { Expect } from "@/lib/ai/schema";
import { LOCK_STEPS_MS } from "./pin";
import { RETRY_MS } from "./review";
import {
  answerReview,
  deleteProgress,
  getBadges,
  listReview,
  loadProfile,
  markBadgesSeen,
  markGoalShown,
  noteActivity,
  noteVisit,
  parentSummary,
  pinStatus,
  reviewOnAnswer,
  setPin,
  snapshot,
  tryPin,
  updateSettings,
  PROGRESS_TABLES,
  type SqlDb,
  type SqlStmt,
} from "./server";

const root = path.resolve(__dirname, "../../..");
const migration = (f: string) => readFileSync(path.join(root, "drizzle", f), "utf8");

function sqlite(): SqlDb & { raw: DatabaseSync } {
  const raw = new DatabaseSync(":memory:");
  const stmt = (sql: string, args: unknown[] = []): SqlStmt => ({
    bind: (...a: unknown[]) => stmt(sql, a),
    first: async <T,>() => ((raw.prepare(sql).get(...(args as never[])) as T | undefined) ?? null),
    all: async <T,>() => ({ results: raw.prepare(sql).all(...(args as never[])) as T[] }),
    run: async () => ({ meta: { changes: Number(raw.prepare(sql).run(...(args as never[])).changes) } }),
  });
  return {
    raw,
    prepare: (sql) => stmt(sql),
    batch: async (stmts) => {
      raw.exec("BEGIN");
      try {
        const out = [];
        for (const s of stmts) out.push(await s.run());
        raw.exec("COMMIT");
        return out;
      } catch (e) {
        raw.exec("ROLLBACK");
        throw e;
      }
    },
  };
}

const tash = (iso: string) => Date.parse(`${iso}+05:00`);
const H = 3600_000;
const U = "user-1";
const fracExpect: Expect = { kind: "fraction", answer: "5/7" };

let db: ReturnType<typeof sqlite>;
beforeEach(async () => {
  db = sqlite();
  db.raw.exec(migration("0000_init.sql"));
  db.raw.exec(migration("0002_progress_v4.sql"));
  db.raw.exec(migration("0003_drop_games.sql"));
  db.raw.prepare("INSERT INTO users (id, nickname, grade, character_id, xp, streak_days, last_active_at, created_at) VALUES (?, 'Aziz', 6, 'blokbek', 0, 0, ?, ?)").run(U, 0, 0);
});

describe("migration + bootstrap", () => {
  it("migrations 0002 + 0003 and src/db/progressDdl.ts create the same tables, columns and indexes", () => {
    const other = new DatabaseSync(":memory:");
    for (const s of PROGRESS_DDL) other.exec(s);
    const shape = (d: DatabaseSync) =>
      PROGRESS_TABLES.map((t) => ({
        t,
        cols: (d.prepare(`PRAGMA table_info(${t})`).all() as { name: string; type: string; notnull: number; dflt_value: unknown; pk: number }[]).map((c) => [c.name, c.type, c.notnull, String(c.dflt_value), c.pk]),
        idx: (d.prepare(`PRAGMA index_list(${t})`).all() as { name: string; unique: number }[]).map((i) => [i.name, i.unique]).sort(),
      }));
    expect(shape(other)).toEqual(shape(db.raw));
    // idempotent: running both again changes nothing
    db.raw.exec(migration("0002_progress_v4.sql"));
    for (const s of PROGRESS_DDL) db.raw.exec(s);
  });
  it("migration 0003 drops the game counters and deletes only the games' data", () => {
    const d = new DatabaseSync(":memory:");
    d.exec(migration("0000_init.sql"));
    d.exec(migration("0002_progress_v4.sql"));
    d.exec("CREATE TABLE kv_store (key text PRIMARY KEY NOT NULL, value blob NOT NULL, mime text, expires_at integer)");
    d.exec("INSERT INTO progress_profile (user_id, race_wins, tower_best, created_at, updated_at) VALUES ('u', 3, 9, 1, 1)");
    d.exec("INSERT INTO achievements (user_id, badge_id, unlocked_at) VALUES ('u', 'builder', 1), ('u', 'fast', 1), ('u', 'fiery', 1)");
    d.exec("INSERT INTO kv_store (key, value) VALUES ('games:best:u', '{}'), ('games:race:u', '{}'), ('tts/abc', 'x'), ('tts-keep/abc', 'x')");
    d.exec(migration("0003_drop_games.sql"));
    const cols = (d.prepare("PRAGMA table_info(progress_profile)").all() as { name: string }[]).map((c) => c.name);
    expect(cols).not.toContain("race_wins");
    expect(cols).not.toContain("tower_best");
    expect(d.prepare("SELECT streak_best FROM progress_profile WHERE user_id = 'u'").get()).toEqual({ streak_best: 0 });
    expect((d.prepare("SELECT badge_id FROM achievements").all() as { badge_id: string }[]).map((r) => r.badge_id)).toEqual(["fiery"]);
    expect((d.prepare("SELECT key FROM kv_store ORDER BY key").all() as { key: string }[]).map((r) => r.key)).toEqual(["tts-keep/abc", "tts/abc"]);
  });
});

describe("activity", () => {
  it("double submit (same key) counts XP once; a parallel double submit too", async () => {
    const t = tash("2026-12-01T16:00:00");
    const a = await noteActivity(db, U, { key: "att-1", xp: 10, answer: { correct: true } }, t);
    const b = await noteActivity(db, U, { key: "att-1", xp: 10, answer: { correct: true } }, t + 50);
    expect(a.duplicate).toBe(false);
    expect(b.duplicate).toBe(true);
    const [c, d] = await Promise.all([noteActivity(db, U, { key: "att-2", xp: 5, answer: { correct: true } }, t + 100), noteActivity(db, U, { key: "att-2", xp: 5, answer: { correct: true } }, t + 100)]);
    expect([c.duplicate, d.duplicate].sort()).toEqual([false, true]);
    const s = await snapshot(db, U, t + 200);
    expect(s.today).toMatchObject({ xp: 15, answers: 2 });
  });

  it("goal: goalJustDone once, GoalDone shown once, changing the goal applies today", async () => {
    const t = tash("2026-12-01T16:00:00");
    await updateSettings(db, U, { goalId: "light" }, t); // 10 XP
    const a = await noteActivity(db, U, { key: "a", xp: 6, answer: { correct: true } }, t);
    const b = await noteActivity(db, U, { key: "b", xp: 6, answer: { correct: true } }, t + 1);
    const c = await noteActivity(db, U, { key: "c", xp: 6, answer: { correct: true } }, t + 2);
    expect([a.goalJustDone, b.goalJustDone, c.goalJustDone]).toEqual([false, true, false]);
    let s = await snapshot(db, U, t + 3);
    expect(s.today).toMatchObject({ goalDone: true, goalShown: false, xp: 18, planDone: true });
    expect(s.today.goal).toMatchObject({ id: "light", xp: 10, minutes: 5 });
    await markGoalShown(db, U, t + 4);
    s = await snapshot(db, U, t + 5);
    expect(s.today.goalShown).toBe(true);
  });

  it("streak over days: midnight +1, missed day → 1, best kept, users.streak_days in step, week chart", async () => {
    await noteActivity(db, U, { key: "1", xp: 10, answer: { correct: true } }, tash("2026-11-30T23:59:00")); // Mon
    await noteActivity(db, U, { key: "2", xp: 10, answer: { correct: true } }, tash("2026-12-01T00:01:00")); // Tue
    await noteActivity(db, U, { key: "3", xp: 10, answer: { correct: true } }, tash("2026-12-02T20:00:00")); // Wed
    let s = await snapshot(db, U, tash("2026-12-02T21:00:00"));
    expect(s.streak).toMatchObject({ current: 3, best: 3, doneToday: true });
    expect(s.streak.week).toEqual([true, true, true, false, false, false, false]);
    expect(s.streak.weekXp).toEqual([10, 10, 10, 0, 0, 0, 0]); // Profil "Bu hafta"
    expect((db.raw.prepare("SELECT streak_days FROM users WHERE id = ?").get(U) as { streak_days: number }).streak_days).toBe(3);
    // Thursday nothing; Friday: shows 0 before, 1 after
    s = await snapshot(db, U, tash("2026-12-04T09:00:00"));
    expect(s.streak.current).toBe(0);
    expect(s.streak.best).toBe(3);
    const r = await noteActivity(db, U, { key: "4", xp: 1, answer: { correct: false } }, tash("2026-12-04T09:00:00"));
    expect(r).toMatchObject({ streak: 1, bestStreak: 3, streakExtended: true });
  });

  it("a time ping adds minutes but no streak day", async () => {
    const t = tash("2026-12-01T10:00:00");
    await noteActivity(db, U, { key: "t:1", ms: 7 * 60_000 }, t);
    const s = await snapshot(db, U, t);
    expect(s.today.minutes).toBe(7);
    expect(s.streak.current).toBe(0);
  });

  it("legacy learner: the first v4 read seeds the streak from users.streak_days", async () => {
    const t = tash("2026-12-01T10:00:00");
    db.raw.prepare("UPDATE users SET streak_days = 4, last_active_at = ? WHERE id = ?").run(tash("2026-11-30T19:00:00"), U);
    // (a fresh sign-up has streak_days = 1 but no activity: no streak)
    db.raw.prepare("INSERT INTO users (id, nickname, grade, character_id, xp, streak_days, last_active_at, created_at) VALUES ('fresh', 'N', 6, 'blokbek', 0, 1, 77, 77)").run();
    expect((await loadProfile(db, "fresh", t)).streak_current).toBe(0);
    const p = await loadProfile(db, U, t);
    expect([p.streak_current, p.streak_best, p.streak_last_day]).toEqual([4, 4, "2026-11-30"]);
    const r = await noteActivity(db, U, { key: "x", xp: 10, answer: { correct: true } }, t);
    expect(r.streak).toBe(5);
  });
});

describe("settings", () => {
  it("defaults, partial patch, reminder permission stored as a preference", async () => {
    const t = 1_000;
    let s = (await snapshot(db, U, t)).settings;
    expect(s).toEqual({ goalId: "medium", reminder: { on: false, time: "19:00", permission: "unknown" }, avatarColor: "brand", withParent: true });
    s = await updateSettings(db, U, { reminder: { on: true, time: "18:30", permission: "granted" }, avatarColor: "teal" }, t);
    expect(s).toEqual({ goalId: "medium", reminder: { on: true, time: "18:30", permission: "granted" }, avatarColor: "teal", withParent: true });
    s = await updateSettings(db, U, { reminder: { on: false } }, t);
    expect(s.reminder).toEqual({ on: false, time: "18:30", permission: "granted" });
  });
});

describe("review queue", () => {
  const q = { skillId: "frac-add-like", question: "2/7 + 3/7", expect: fracExpect };

  it("miss → queued; instant right retry → unchanged; Review screen answer → box 1 tomorrow; same question never twice", async () => {
    const t = tash("2026-12-01T15:00:00");
    await reviewOnAnswer(db, U, { ...q, given: "5/14", correct: false }, t);
    await reviewOnAnswer(db, U, { ...q, given: "5/14", correct: false }, t + 1000); // same question again
    let list = await listReview(db, U, t + 2000);
    expect(list.dueToday).toBe(1);
    expect(list.today[0]).toMatchObject({ q: "2/7 + 3/7", given: "5/14", answer: "5/7", box: 0, dueToday: true, skillTitle: expect.any(String) });
    expect(list.today[0].dueAt).toBe(t + 1000 + RETRY_MS);
    // a right answer in practice right away is not a review
    await reviewOnAnswer(db, U, { ...q, given: "5/7", correct: true }, t + 3000);
    expect((await listReview(db, U, t + 3000)).today[0].box).toBe(0);
    // on the Review screen: server re-checks, records through deps, schedules for tomorrow
    const recorded: unknown[] = [];
    const r = await answerReview(db, U, list.today[0].id, "5/7", t + 4000, { record: async (o) => (recorded.push(o), {}) });
    expect(r).toMatchObject({ correct: true, unreadable: false, duplicate: false });
    expect(r!.schedule).toMatchObject({ box: 1, dueAt: tash("2026-12-02T00:00:00") });
    expect(recorded).toHaveLength(1);
    list = await listReview(db, U, t + 5000);
    expect(list).toMatchObject({ dueToday: 0, later: 1, nextDueAt: tash("2026-12-02T00:00:00") });
    // AllDone counts today's review
    expect((await snapshot(db, U, t + 5000)).today.reviewDue).toBe(0);
  });

  it("a duplicate review answer (record says duplicate) does not move the item twice", async () => {
    const t = tash("2026-12-01T15:00:00");
    await reviewOnAnswer(db, U, { ...q, given: "1", correct: false }, t);
    const id = (await listReview(db, U, t)).today[0].id;
    await answerReview(db, U, id, "5/7", t + 1, { record: async () => ({}) });
    const again = await answerReview(db, U, id, "5/7", t + 2, { record: async () => ({ duplicate: true }) });
    expect(again?.duplicate).toBe(true);
    expect((await listReview(db, U, t + 3)).later).toBe(1);
    const row = db.raw.prepare("SELECT box FROM review_items WHERE id = ?").get(id) as { box: number };
    expect(row.box).toBe(1);
  });

  it("another learner cannot answer my item", async () => {
    const t = 1_000_000;
    await reviewOnAnswer(db, U, { ...q, given: "1", correct: false }, t);
    const id = (await listReview(db, U, t)).today[0].id;
    expect(await answerReview(db, "someone-else", id, "5/7", t, { record: async () => ({}) })).toBeNull();
  });
});

describe("badges", () => {
  it("unlock with a date, once; seen; retired game badges are ignored", async () => {
    const t = tash("2026-12-01T12:00:00");
    let won: string[] = [];
    for (let i = 0; i < 20; i++) won = won.concat((await noteActivity(db, U, { key: `k${i}`, xp: 10, answer: { correct: true } }, t + i)).newBadges);
    expect(won).toEqual(["sharp"]);
    // a row of a retired games badge (unlocked before the games were removed) is never shown or counted
    db.raw.prepare("INSERT INTO achievements (user_id, badge_id, unlocked_at, seen_at) VALUES (?, 'builder', ?, NULL)").run(U, t);
    let s = await snapshot(db, U, t);
    expect(s.newBadges).toEqual(["sharp"]);
    await markBadgesSeen(db, U, ["sharp"], t);
    s = await snapshot(db, U, t);
    expect(s.newBadges).toEqual([]);
    const b = await getBadges(db, U, t);
    expect(b.map((x) => x.id)).toEqual(["fiery", "scholar", "sharp", "traveller"]);
    expect(b.find((x) => x.id === "sharp")).toMatchObject({ unlocked: true, unlockedAt: t + 19 });
  });

  it("lessons finished → Bilimdon at 10, Sayohatchi at 3 sections", async () => {
    const t = 5_000;
    const skills = ["frac-add-like", "frac-add-unlike", "eq-one-step", "pct-of-number", "geo-area-rect", "dec-add-sub", "int-add-sub", "coord-plane", "lcm", "gcd"];
    skills.forEach((s, i) => db.raw.prepare("INSERT INTO lessons (id, user_id, skill_id, started_at, finished_at) VALUES (?, ?, ?, 1, 2)").run(`l${i}`, U, s));
    const won = (await noteActivity(db, U, { key: "lesson:l9", lesson: true }, t)).newBadges;
    expect(won).toContain("scholar");
    expect(won).toContain("traveller");
  });
});

describe("parent PIN", () => {
  it("set once (hash only), change needs the current PIN, lockout after 5 wrong", async () => {
    const t = 10_000_000;
    expect(await pinStatus(db, U, t)).toMatchObject({ hasPin: false });
    expect(await setPin(db, U, "12a4", t)).toEqual({ ok: false, reason: "bad-pin" });
    expect(await setPin(db, U, "4821", t)).toEqual({ ok: true });
    const row = db.raw.prepare("SELECT * FROM parent_pins WHERE user_id = ?").get(U) as Record<string, unknown>;
    expect(JSON.stringify(row)).not.toContain("4821");
    expect(await setPin(db, U, "1111", t)).toEqual({ ok: false, reason: "need-current" });
    expect((await tryPin(db, U, "4821", t)).result).toBe("ok");
    for (let i = 0; i < 4; i++) expect((await tryPin(db, U, "0000", t)).result).toBe("wrong");
    const fifth = await tryPin(db, U, "0000", t);
    expect(fifth).toMatchObject({ result: "wrong", triesLeft: 0, lockedUntil: t + LOCK_STEPS_MS[0] });
    // locked: even the right PIN is refused (not checked)
    expect(await tryPin(db, U, "4821", t + 1000)).toMatchObject({ result: "locked" });
    expect(await pinStatus(db, U, t + 1000)).toMatchObject({ hasPin: true, locked: true, triesLeft: 0 });
    expect(await setPin(db, U, "1111", t + 1000, "4821")).toMatchObject({ ok: false, reason: "locked" });
    // after the lock the right PIN works and resets the counter; change PIN
    const later = t + LOCK_STEPS_MS[0] + 1;
    expect(await setPin(db, U, "1111", later, "4821")).toEqual({ ok: true });
    expect((await tryPin(db, U, "4821", later)).result).toBe("wrong");
    expect((await tryPin(db, U, "1111", later)).result).toBe("ok");
    expect(await pinStatus(db, U, later)).toMatchObject({ locked: false, triesLeft: 5 });
  });
});

describe("parent summary + deletion", () => {
  it("week minutes, skills by level, weakest, recent days — nickname only, no other personal data", async () => {
    const t = tash("2026-12-02T18:00:00"); // Wednesday
    await noteActivity(db, U, { key: "a", xp: 10, answer: { correct: true }, ms: 6 * 60_000 }, tash("2026-11-30T18:00:00"));
    await noteActivity(db, U, { key: "b", ms: 9 * 60_000 }, t);
    await noteActivity(db, U, { key: "c", xp: 1, answer: { correct: false } }, t);
    const ins = db.raw.prepare("INSERT INTO skill_mastery (user_id, skill_id, p_mastery, attempts, correct, updated_at) VALUES (?, ?, ?, 1, 1, ?)");
    ins.run(U, "frac-add-like", 0.9, 3);
    ins.run(U, "pct-of-number", 0.45, 2);
    ins.run(U, "eq-one-step", 0.2, 1);
    ins.run(U, "not-a-skill", 0.5, 4); // unknown ids are skipped
    const s = (await parentSummary(db, U, t))!;
    expect(s.nickname).toBe("Aziz");
    expect(s.week.days[0]).toBe("2026-11-30");
    expect(s.week.minutes).toEqual([6, 0, 9, 0, 0, 0, 0]);
    expect(s.week.totalMinutes).toBe(15);
    expect(s.counts).toMatchObject({ mastered: 1, inProgress: 0, weak: 2 });
    expect(s.skills.map((x) => x.skillId)).toEqual(["frac-add-like", "pct-of-number", "eq-one-step"]);
    expect(s.weakest?.skillId).toBe("eq-one-step");
    expect(s.recent.map((r) => r.day)).toEqual(["2026-12-02", "2026-11-30"]);
    expect(s.recent[0]).toMatchObject({ minutes: 9, answers: 1, correct: 0 });
    expect(Object.keys(s).sort()).toEqual(["counts", "goal", "grade", "nickname", "recent", "skills", "streak", "weakest", "week"]);
  });

  it("a visit is one empty row a day: no streak, not a learning day, and the day's first answer still counts", async () => {
    const DAY = 86_400_000;
    const t = Date.UTC(2026, 11, 2, 7);
    await noteVisit(db, U, t);
    await noteVisit(db, U, t + 3_600_000);
    const days = () => db.raw.prepare("SELECT day, xp, answers FROM daily_activity WHERE user_id = ? ORDER BY day").all(U) as { day: string; xp: number; answers: number }[];
    expect(days()).toEqual([{ day: "2026-12-02", xp: 0, answers: 0 }]);
    let s = await snapshot(db, U, t);
    expect(s.streak).toMatchObject({ current: 0, doneToday: false });
    expect(s.streak.week.some(Boolean)).toBe(false);
    expect((await parentSummary(db, U, t))!.recent).toEqual([]);
    await noteActivity(db, U, { key: "a", xp: 10, answer: { correct: true } }, t + 1000);
    await noteVisit(db, U, t + 2000); // a later visit never wipes the day
    expect(days()).toEqual([{ day: "2026-12-02", xp: 10, answers: 1 }]);
    s = await snapshot(db, U, t + 3000);
    expect(s.streak).toMatchObject({ current: 1, doneToday: true });
    // only looking the next two days doesn't keep the streak
    await noteVisit(db, U, t + DAY);
    await noteVisit(db, U, t + 2 * DAY);
    expect((await snapshot(db, U, t + 2 * DAY)).streak.current).toBe(0);
    expect(days()).toHaveLength(3);
  });

  it("deleteProgress removes every v4 row of that learner only", async () => {
    const t = 1_000_000;
    await noteActivity(db, U, { key: "a", xp: 10, answer: { correct: true } }, t);
    await noteActivity(db, "other", { key: "a", xp: 10, answer: { correct: true } }, t);
    await setPin(db, U, "1234", t);
    await reviewOnAnswer(db, U, { skillId: "frac-add-like", question: "1/2+1/2", expect: { kind: "number", answer: "1" }, given: "2/4", correct: false }, t);
    await deleteProgress(db, U);
    for (const tb of PROGRESS_TABLES) expect((db.raw.prepare(`SELECT COUNT(*) AS n FROM ${tb} WHERE user_id = ?`).get(U) as { n: number }).n).toBe(0);
    expect((db.raw.prepare("SELECT COUNT(*) AS n FROM daily_activity WHERE user_id = 'other'").get() as { n: number }).n).toBe(1);
  });
});
