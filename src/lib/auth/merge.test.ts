// Guest → account merge on real SQL: XP adds up, mastery keeps the best, attempts/lessons/answer_log move, daily activity sums,
// the streak is recounted, the account's tutor + settings stay, badges/review/town union, the guest is gone, and a retry is a
// no-op (idempotent).
import { beforeEach, describe, expect, it } from "vitest";
import { mergeDay, mergeGuestInto, recountStreak, type DayRow } from "./merge";
import { signup } from "./accounts";
import { createSessionRow } from "./sessions";
import { addUser, migratedDb, type TestDb } from "./testkit";

const NOW = Date.parse("2026-12-08T10:00:00Z");
const tash = (iso: string) => Date.parse(`${iso}T12:00:00+05:00`);

let db: TestDb;
const q = <T,>(sql: string, ...a: unknown[]) => db.raw.prepare(sql).all(...(a as never[])) as T[];
const one = <T,>(sql: string, ...a: unknown[]) => db.raw.prepare(sql).get(...(a as never[])) as T;

function day(userId: string, d: string, o: Partial<DayRow> = {}) {
  db.raw
    .prepare("INSERT INTO daily_activity (user_id, day, xp, active_ms, answers, correct, lessons, goal_done_at, goal_shown_at, event_keys, version, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 0)")
    .run(userId, d, o.xp ?? 10, o.active_ms ?? 1000, o.answers ?? 1, o.correct ?? 1, o.lessons ?? 0, o.goal_done_at ?? null, o.goal_shown_at ?? null, o.event_keys ?? "[]");
}
function profile(userId: string, o: { cur: number; best: number; last: string | null; goal?: string; combo?: number }) {
  db.raw
    .prepare("INSERT INTO progress_profile (user_id, goal_id, streak_current, streak_best, streak_last_day, combo_best, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, 0, 0)")
    .run(userId, o.goal ?? "medium", o.cur, o.best, o.last, o.combo ?? 0);
}

beforeEach(async () => {
  db = migratedDb();
  // the account (made on another device): blokbek → lola, 300 XP, goal "serious", 3-day streak ending 12-07
  addUser(db, "acc", { xp: 300, character: "lola", nickname: "Aziz", grade: 7, created: 1, lastActive: tash("2026-12-07") });
  await signup(db, { guestId: "acc", displayName: "Aziz", age: 17, email: "aziz@gmail.com", password: "parol-12345" }, NOW);
  profile("acc", { cur: 3, best: 5, last: "2026-12-07", goal: "serious", combo: 4 });
  day("acc", "2026-12-05", { xp: 30 });
  day("acc", "2026-12-06", { xp: 30, event_keys: '["a1"]' });
  day("acc", "2026-12-07", { xp: 30 });
  db.raw.exec(`INSERT INTO skill_mastery (user_id, skill_id, p_mastery, attempts, correct, updated_at) VALUES ('acc', 'frac-add', 0.9, 6, 5, 100), ('acc', 'lcm', 0.4, 2, 1, 100);
    INSERT INTO achievements (user_id, badge_id, unlocked_at) VALUES ('acc', 'first', 500);
    INSERT INTO review_items (id, user_id, item_key, skill_id, question, given, answer, expect_json, due_at, created_at, updated_at) VALUES ('r1', 'acc', 'k-same', 's', 'q', 'g', 'a', '{}', 0, 0, 100), ('r2', 'acc', 'k-acc', 's', 'q', 'g', 'a', '{}', 0, 0, 100);
    INSERT INTO kv_store (key, value) VALUES ('town:acc:kasr', '[1,2]');
    INSERT INTO parent_pins (user_id, hash, salt, iterations, created_at, updated_at) VALUES ('acc', 'h-acc', 's', 1, 0, 0);`);

  // the guest on this device: blokbek, 120 XP, played 12-06 and 12-08
  addUser(db, "guest", { xp: 120, character: "blokbek", grade: 5, created: 1, lastActive: tash("2026-12-08") });
  profile("guest", { cur: 1, best: 2, last: "2026-12-08", goal: "light", combo: 9 });
  day("guest", "2026-12-06", { xp: 20, answers: 2, correct: 1, goal_done_at: 50, event_keys: '["g1"]' });
  day("guest", "2026-12-08", { xp: 40, lessons: 1 });
  db.raw.exec(`INSERT INTO skill_mastery (user_id, skill_id, p_mastery, attempts, correct, updated_at) VALUES ('guest', 'frac-add', 0.5, 3, 1, 200), ('guest', 'lcm', 0.7, 4, 3, 200), ('guest', 'pct', 0.6, 1, 1, 200);
    INSERT INTO attempts (id, user_id, skill_id, problem_json, answer, is_correct, created_at) VALUES ('a1', 'guest', 'lcm', '{}', '6', 1, 1), ('a2', 'guest', 'pct', '{}', '5', 0, 2);
    INSERT INTO lessons (id, user_id, skill_id, started_at, finished_at) VALUES ('l1', 'guest', 'frac-add', 1, 2);
    INSERT INTO answer_log (at, user_id, skill, tutor, step, question, cache_key, source, reason, display, segments, ms) VALUES (1, 'guest', 's', 't', 0, 'q', 'k', 'mock', '', 'note', 1, 1);
    INSERT INTO achievements (user_id, badge_id, unlocked_at) VALUES ('guest', 'first', 100), ('guest', 'streak3', 200);
    INSERT INTO review_items (id, user_id, item_key, skill_id, question, given, answer, expect_json, due_at, created_at, updated_at) VALUES ('r3', 'guest', 'k-same', 's', 'q-new', 'g', 'a', '{}', 0, 0, 900), ('r4', 'guest', 'k-guest', 's', 'q', 'g', 'a', '{}', 0, 0, 100);
    INSERT INTO kv_store (key, value) VALUES ('town:guest:kasr', '[2,3]'), ('town:guest:foiz', '[1]'), ('diag:guest', '{}');
    INSERT INTO roadmaps (user_id, nodes_json, generated_at) VALUES ('acc', '{}', 0), ('guest', '{}', 0);
    INSERT INTO parent_pins (user_id, hash, salt, iterations, created_at, updated_at) VALUES ('guest', 'h-guest', 's', 1, 0, 0);`);
  await createSessionRow(db, "guest", "guest", null, NOW);
});

describe("mergeGuestInto", () => {
  it("adds XP, keeps the account's tutor, grade and nickname", async () => {
    const s = await mergeGuestInto(db, "guest", "acc", NOW);
    expect(s).toMatchObject({ merged: true, xp: 120, attempts: 2, lessons: 1, skills: 3, days: 2 });
    expect(one("SELECT xp, character_id, grade, nickname FROM users WHERE id = 'acc'")).toEqual({ xp: 420, character_id: "lola", grade: 7, nickname: "Aziz" });
  });

  it("mastery: best p per skill, attempts and correct summed, new skills added", async () => {
    await mergeGuestInto(db, "guest", "acc", NOW);
    expect(q("SELECT skill_id, p_mastery, attempts, correct FROM skill_mastery WHERE user_id = 'acc' ORDER BY skill_id")).toEqual([
      { skill_id: "frac-add", p_mastery: 0.9, attempts: 9, correct: 6 },
      { skill_id: "lcm", p_mastery: 0.7, attempts: 6, correct: 4 },
      { skill_id: "pct", p_mastery: 0.6, attempts: 1, correct: 1 },
    ]);
  });

  it("attempts, lessons and answer_log move to the account", async () => {
    await mergeGuestInto(db, "guest", "acc", NOW);
    expect(q("SELECT id FROM attempts WHERE user_id = 'acc' ORDER BY id")).toEqual([{ id: "a1" }, { id: "a2" }]);
    expect(q("SELECT id FROM lessons WHERE user_id = 'acc'")).toEqual([{ id: "l1" }]);
    expect(one("SELECT count(*) AS n FROM answer_log WHERE user_id = 'acc'")).toEqual({ n: 1 });
  });

  it("daily activity is summed per day (earliest goal time, keys unioned)", async () => {
    await mergeGuestInto(db, "guest", "acc", NOW);
    const rows = q<{ day: string; xp: number; answers: number; goal_done_at: number | null; event_keys: string }>("SELECT day, xp, answers, goal_done_at, event_keys FROM daily_activity WHERE user_id = 'acc' ORDER BY day");
    expect(rows.map((r) => [r.day, r.xp])).toEqual([
      ["2026-12-05", 30],
      ["2026-12-06", 50],
      ["2026-12-07", 30],
      ["2026-12-08", 40],
    ]);
    const d6 = rows.find((r) => r.day === "2026-12-06")!;
    expect(d6.answers).toBe(3);
    expect(d6.goal_done_at).toBe(50);
    expect(JSON.parse(d6.event_keys)).toEqual(["a1", "g1"]);
  });

  it("the streak is recounted from the union of days (5 → 8 Dec = 4), best kept, the account's settings stay", async () => {
    const s = await mergeGuestInto(db, "guest", "acc", NOW);
    expect(s.streak).toBe(4);
    expect(one("SELECT streak_current, streak_best, streak_last_day, goal_id, combo_best FROM progress_profile WHERE user_id = 'acc'")).toEqual({
      streak_current: 4,
      streak_best: 5,
      streak_last_day: "2026-12-08",
      goal_id: "serious",
      combo_best: 9,
    });
    expect(one("SELECT streak_days FROM users WHERE id = 'acc'")).toEqual({ streak_days: 4 });
  });

  it("badges union with the earliest date; review items union, newer wins on a clash; the account's PIN stays", async () => {
    await mergeGuestInto(db, "guest", "acc", NOW);
    expect(q("SELECT badge_id, unlocked_at FROM achievements WHERE user_id = 'acc' ORDER BY badge_id")).toEqual([
      { badge_id: "first", unlocked_at: 100 },
      { badge_id: "streak3", unlocked_at: 200 },
    ]);
    expect(q("SELECT item_key, question FROM review_items WHERE user_id = 'acc' ORDER BY item_key")).toEqual([
      { item_key: "k-acc", question: "q" },
      { item_key: "k-guest", question: "q" },
      { item_key: "k-same", question: "q-new" },
    ]);
    expect(q("SELECT user_id, hash FROM parent_pins")).toEqual([{ user_id: "acc", hash: "h-acc" }]);
  });

  it("town progress unions; diag and roadmaps dropped; the guest and its sessions are gone", async () => {
    await mergeGuestInto(db, "guest", "acc", NOW);
    expect(q("SELECT key, value FROM kv_store ORDER BY key")).toEqual([
      { key: "town:acc:foiz", value: "[1]" },
      { key: "town:acc:kasr", value: "[1,2,3]" },
    ]);
    expect(one("SELECT count(*) AS n FROM roadmaps")).toEqual({ n: 0 });
    for (const t of ["skill_mastery", "attempts", "lessons", "daily_activity", "progress_profile", "achievements", "review_items", "parent_pins", "sessions", "answer_log"]) {
      expect(one(`SELECT count(*) AS n FROM ${t} WHERE user_id = 'guest'`), t).toEqual({ n: 0 });
    }
    expect(one("SELECT count(*) AS n FROM users WHERE id = 'guest'")).toEqual({ n: 0 });
  });

  it("is idempotent: a second run changes nothing", async () => {
    const first = await mergeGuestInto(db, "guest", "acc", NOW);
    const snap = () => JSON.stringify([q("SELECT * FROM users ORDER BY id"), q("SELECT * FROM skill_mastery ORDER BY user_id, skill_id"), q("SELECT * FROM daily_activity ORDER BY user_id, day"), q("SELECT * FROM progress_profile")]);
    const before = snap();
    const again = await mergeGuestInto(db, "guest", "acc", NOW + 1000);
    expect(again).toMatchObject({ merged: false, xp: first.xp });
    expect(snap()).toBe(before);
  });

  it("the PIN moves when the account has none", async () => {
    db.raw.exec("DELETE FROM parent_pins WHERE user_id = 'acc'");
    await mergeGuestInto(db, "guest", "acc", NOW);
    expect(q("SELECT user_id, hash FROM parent_pins")).toEqual([{ user_id: "acc", hash: "h-guest" }]);
  });

  it("a guest with no progress is just deleted; an account is never merged into another", async () => {
    addUser(db, "empty");
    expect(await mergeGuestInto(db, "empty", "acc", NOW)).toMatchObject({ merged: false, xp: 0 });
    expect(one("SELECT count(*) AS n FROM users WHERE id = 'empty'")).toEqual({ n: 0 });
    expect(one("SELECT xp FROM users WHERE id = 'acc'")).toEqual({ xp: 300 });
    addUser(db, "acc2", { xp: 99 });
    await signup(db, { guestId: "acc2", displayName: "B", age: 20, email: "b@b.uz", password: "parol-12345" }, NOW);
    expect(await mergeGuestInto(db, "acc2", "acc", NOW)).toMatchObject({ merged: false });
    expect(one("SELECT xp FROM users WHERE id = 'acc2'")).toEqual({ xp: 99 });
    expect(await mergeGuestInto(db, "acc", "acc", NOW)).toMatchObject({ merged: false });
  });

  it("an account that never opened the v4 layer takes the guest's profile row", async () => {
    db.raw.exec("DELETE FROM progress_profile WHERE user_id = 'acc'");
    await mergeGuestInto(db, "guest", "acc", NOW);
    expect(one("SELECT user_id, goal_id, streak_current FROM progress_profile")).toEqual({ user_id: "acc", goal_id: "light", streak_current: 4 });
  });
});

describe("pure helpers", () => {
  const d = (day: string, o: Partial<DayRow> = {}): DayRow => ({ day, xp: 0, active_ms: 0, answers: 0, correct: 0, lessons: 0, goal_done_at: null, goal_shown_at: null, event_keys: "[]", ...o });
  it("mergeDay sums counters and keeps the earliest goal time", () => {
    expect(mergeDay(d("2026-12-01", { xp: 5, goal_done_at: 9 }), d("2026-12-01", { xp: 7, goal_done_at: 3, lessons: 1 }))).toMatchObject({ xp: 12, lessons: 1, goal_done_at: 3 });
    expect(mergeDay(d("x", { event_keys: "not json" }), d("x", { event_keys: '["k"]' })).event_keys).toBe('["k"]');
  });

  it("recountStreak: runs, gaps, profiles that know more than the daily rows", () => {
    expect(recountStreak([], [])).toEqual({ current: 0, best: 0, lastDay: null });
    expect(recountStreak(["2026-12-01", "2026-12-02", "2026-12-04"], [])).toEqual({ current: 1, best: 2, lastDay: "2026-12-04" });
    // a pre-v4 learner: 10-day streak ending 12-04, but only that day has a row
    expect(recountStreak(["2026-12-04"], [{ current: 10, best: 10, lastDay: "2026-12-04" }])).toEqual({ current: 10, best: 10, lastDay: "2026-12-04" });
    // that streak is over if the union continues past it with a gap
    expect(recountStreak(["2026-12-04", "2026-12-06"], [{ current: 10, best: 10, lastDay: "2026-12-04" }])).toEqual({ current: 1, best: 10, lastDay: "2026-12-06" });
  });
});
