// Pure progress rules: Tashkent days, streak, daily goal, activity (double submit), review scheduler, PIN, badges.
import { describe, expect, it } from "vitest";
import { addDays, dayKey, dayStartMs, diffDays, weekDays, weekdayIndex } from "./time";
import { applyActiveDay, doneToday, seedFromLegacy, visibleStreak, EMPTY_STREAK, type StreakState } from "./streak";
import { crossedGoal, goalOf, goalProgress, planDone, GOALS } from "./goal";
import { applyActivity, emptyDay, KEEP_KEYS, MAX_DAY_MS, MAX_TIME_PING_MS, type ComboState, type DayState } from "./activity";
import { BOX_DAYS, endOfToday, isDue, itemKey, onMiss, onRight, RETRY_MS, type ReviewSchedule } from "./review";
import { afterVerify, checkLock, FREE_TRIES, hashPin, isLocked, LOCK_STEPS_MS, triesLeft, verifyPin, type LockState } from "./pin";
import { badgeViews, newlyUnlocked, type BadgeStats } from "./achievements";

/** UTC ms for a Tashkent wall-clock time (UTC+5). */
const tash = (iso: string) => Date.parse(`${iso}+05:00`);
const H = 3600_000;

describe("Tashkent days", () => {
  it("the day changes at 00:00 Tashkent (= 19:00 UTC), not at UTC midnight", () => {
    expect(dayKey(tash("2026-12-01T23:59:59"))).toBe("2026-12-01");
    expect(dayKey(tash("2026-12-02T00:00:00"))).toBe("2026-12-02");
    expect(dayKey(Date.parse("2026-12-01T18:59:59Z"))).toBe("2026-12-01");
    expect(dayKey(Date.parse("2026-12-01T19:00:00Z"))).toBe("2026-12-02");
    // 02:00 Tashkent is still "yesterday" in UTC — the server must not use UTC days
    expect(dayKey(tash("2026-12-02T02:00:00"))).toBe("2026-12-02");
    expect(new Date(tash("2026-12-02T02:00:00")).toISOString().slice(0, 10)).toBe("2026-12-01");
  });
  it("day arithmetic, week Mon..Sun, start of day", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(diffDays("2026-12-30", "2027-01-02")).toBe(3);
    expect(weekdayIndex("2026-11-30")).toBe(0); // Monday
    expect(weekdayIndex("2026-12-06")).toBe(6); // Sunday
    expect(weekDays("2026-12-03")).toEqual(["2026-11-30", "2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04", "2026-12-05", "2026-12-06"]);
    expect(dayStartMs("2026-12-02")).toBe(tash("2026-12-02T00:00:00"));
  });
});

describe("streak", () => {
  const s = (current: number, lastDay: string | null, best = current): StreakState => ({ current, best, lastDay });

  it("first activity starts at 1", () => {
    const r = applyActiveDay(EMPTY_STREAK, "2026-12-01");
    expect(r.state).toEqual({ current: 1, best: 1, lastDay: "2026-12-01" });
    expect(r.extended).toBe(true);
  });
  it("midnight: 23:59 and 00:01 are two days → +1", () => {
    const a = applyActiveDay(EMPTY_STREAK, dayKey(tash("2026-12-01T23:59:00"))).state;
    const b = applyActiveDay(a, dayKey(tash("2026-12-02T00:01:00")));
    expect(b.state.current).toBe(2);
    expect(b.extended).toBe(true);
  });
  it("same day again (double submit, many answers) → unchanged", () => {
    const st = s(4, "2026-12-01", 6);
    const r = applyActiveDay(st, "2026-12-01");
    expect(r.state).toBe(st);
    expect(r.extended).toBe(false);
  });
  it("a missed day restarts at 1 but keeps the best", () => {
    const r = applyActiveDay(s(6, "2026-12-01", 9), "2026-12-03");
    expect(r.state).toEqual({ current: 1, best: 9, lastDay: "2026-12-03" });
    expect(r.restarted).toBe(true);
  });
  it("best grows with the streak", () => {
    expect(applyActiveDay(s(9, "2026-12-01", 9), "2026-12-02").state.best).toBe(10);
  });
  it("a clock that went backwards changes nothing", () => {
    const st = s(3, "2026-12-05");
    expect(applyActiveDay(st, "2026-12-04").state).toBe(st);
  });
  it("visible streak: alive through yesterday, 0 after a missed day", () => {
    const st = s(5, "2026-12-01");
    expect(visibleStreak(st, "2026-12-01")).toBe(5);
    expect(visibleStreak(st, "2026-12-02")).toBe(5); // today not over yet
    expect(visibleStreak(st, "2026-12-03")).toBe(0);
    expect(doneToday(st, "2026-12-01")).toBe(true);
    expect(doneToday(st, "2026-12-02")).toBe(false);
  });
  it("timezone change on the device does not matter: days are Tashkent days from server time", () => {
    // learner in Tashkent at 23:30 Mon, phone then switches to New York (UTC−5) — the next answer comes 1 h later.
    // A device-local day would say "Mon 14:30 → still Monday" or worse; the server says Tue 00:30 Tashkent → +1.
    const mon = tash("2026-11-30T23:30:00");
    const a = applyActiveDay(EMPTY_STREAK, dayKey(mon)).state;
    const b = applyActiveDay(a, dayKey(mon + H)).state;
    expect(b).toEqual({ current: 2, best: 2, lastDay: "2026-12-01" });
    // 20 h later ("New York afternoon") is still Tuesday in Tashkent → unchanged; 24 h later is Wednesday → +1
    expect(applyActiveDay(b, dayKey(mon + H + 20 * H)).state).toBe(b);
    expect(applyActiveDay(b, dayKey(mon + H + 24 * H)).state.current).toBe(3);
  });
  it("legacy users keep their running streak", () => {
    expect(seedFromLegacy(4, "2026-12-01")).toEqual({ current: 4, best: 4, lastDay: "2026-12-01" });
    expect(seedFromLegacy(0, "2026-12-01")).toEqual(EMPTY_STREAK);
  });
});

describe("daily goal", () => {
  it("catalogue matches the OnbGoal mockup", () => {
    expect(GOALS.map((g) => [g.id, g.minutes, g.xp])).toEqual([
      ["light", 5, 10],
      ["medium", 10, 20],
      ["serious", 15, 30],
      ["intense", 20, 50],
    ]);
    expect(goalOf("nope").id).toBe("medium");
  });
  it("progress by XP, minutes shown", () => {
    const g = goalProgress(goalOf("medium"), 15, 11 * 60_000);
    expect(g).toMatchObject({ xp: 15, minutes: 11, ratio: 0.75, done: false });
    expect(goalProgress(goalOf("medium"), 26, 0)).toMatchObject({ ratio: 1, done: true });
  });
  it("crossing is detected exactly once", () => {
    expect(crossedGoal(20, 10, 20)).toBe(true);
    expect(crossedGoal(20, 20, 30)).toBe(false);
    expect(crossedGoal(20, 5, 15)).toBe(false);
  });
  it("AllDone needs the goal AND an empty review for today", () => {
    expect(planDone(true, 0)).toBe(true);
    expect(planDone(true, 2)).toBe(false);
    expect(planDone(false, 0)).toBe(false);
  });
});

describe("activity (XP, goal, streak, combo)", () => {
  const combo0: ComboState = { current: 0, best: 0 };
  const t0 = tash("2026-12-01T18:00:00");
  const run = (evs: Parameters<typeof applyActivity>[1][], start?: { day?: DayState | null; streak?: StreakState; combo?: ComboState }, at = t0) => {
    let st = { day: start?.day ?? null, streak: start?.streak ?? EMPTY_STREAK, combo: start?.combo ?? combo0, goalXp: 20 };
    const out = [];
    for (const ev of evs) {
      const r = applyActivity(st, ev, at);
      out.push(r);
      st = { ...st, day: r.day, streak: r.streak, combo: r.combo };
    }
    return out;
  };

  it("double submit with the same key: XP, answers and goal counted once", () => {
    const [a, b] = run([
      { key: "att-1", xp: 10, answer: { correct: true } },
      { key: "att-1", xp: 10, answer: { correct: true } },
    ]);
    expect(a.duplicate).toBe(false);
    expect(b.duplicate).toBe(true);
    expect(b.day.xp).toBe(10);
    expect(b.day.answers).toBe(1);
    expect(b.combo.current).toBe(1);
  });
  it("goalJustDone fires on the crossing event only", () => {
    const r = run([
      { key: "a", xp: 10, answer: { correct: true } },
      { key: "b", xp: 10, answer: { correct: true } },
      { key: "c", xp: 10, answer: { correct: true } },
    ]);
    expect(r.map((x) => x.goalJustDone)).toEqual([false, true, false]);
    expect(r[2].day.goalDoneAt).toBe(t0);
  });
  it("a stored row from yesterday is not today's row (midnight resets today's XP)", () => {
    const yesterday: DayState = { ...emptyDay("2026-11-30"), xp: 50, goalDoneAt: 1, keys: ["x"] };
    const [r] = run([{ key: "x", xp: 6, answer: { correct: true } }], { day: yesterday });
    expect(r.duplicate).toBe(false); // keys are per day
    expect(r.day).toMatchObject({ day: "2026-12-01", xp: 6, goalDoneAt: null });
  });
  it("a time ping adds minutes but does not count for the streak; capped per ping and per day", () => {
    const [r] = run([{ key: "t1", ms: 60 * 60_000 }]);
    expect(r.day.activeMs).toBe(MAX_TIME_PING_MS);
    expect(r.counted).toBe(false);
    expect(r.streak).toEqual(EMPTY_STREAK);
    const full = run([{ ms: MAX_TIME_PING_MS }], { day: { ...emptyDay("2026-12-01"), activeMs: MAX_DAY_MS - 1000 } });
    expect(full[0].day.activeMs).toBe(MAX_DAY_MS);
  });
  it("a wrong answer still counts for the streak and resets the combo; best combo stays", () => {
    const r = run([
      { key: "1", xp: 10, answer: { correct: true } },
      { key: "2", xp: 10, answer: { correct: true } },
      { key: "3", xp: 1, answer: { correct: false } },
    ]);
    expect(r[2].combo).toEqual({ current: 0, best: 2 });
    expect(r[2].streak.current).toBe(1);
    expect(r[2].day.correct).toBe(2);
  });
  it("only the last KEEP_KEYS keys are kept", () => {
    const evs = Array.from({ length: KEEP_KEYS + 5 }, (_, i) => ({ key: `k${i}`, xp: 1 }));
    const r = run(evs);
    expect(r.at(-1)!.day.keys.length).toBe(KEEP_KEYS);
    expect(r.at(-1)!.day.keys[0]).toBe("k5");
  });
});

describe("review scheduler", () => {
  const now = tash("2026-12-01T17:00:00");
  it("a miss comes back RETRY_MS later in box 0", () => {
    const s = onMiss(null, now);
    expect(s).toEqual({ box: 0, dueAt: now + RETRY_MS, lapses: 0, reps: 0, doneAt: null });
    expect(isDue(s, now)).toBe(false);
    expect(isDue(s, now + RETRY_MS)).toBe(true);
  });
  it("an instant right retry (not due) changes nothing", () => {
    const s = onMiss(null, now);
    expect(onRight(s, now + 1000)).toBe(s);
  });
  it("right when due → boxes 1, 2, 3 at the start of +1, +3, +7 Tashkent days, then done", () => {
    let s: ReviewSchedule = onMiss(null, now);
    let t = s.dueAt;
    const dues: string[] = [];
    for (let i = 0; i < BOX_DAYS.length; i++) {
      s = onRight(s, t);
      expect(s.box).toBe(i + 1);
      expect(dayStartMs(dayKey(s.dueAt))).toBe(s.dueAt); // due at 00:00 Tashkent
      dues.push(dayKey(s.dueAt));
      t = s.dueAt + H;
    }
    expect(dues).toEqual(["2026-12-02", "2026-12-05", "2026-12-12"]);
    s = onRight(s, t);
    expect(s.doneAt).toBe(t);
    expect(isDue(s, t + 1e9)).toBe(false);
  });
  it("a miss in a later box goes back to box 0 with a lapse", () => {
    const s = onRight(onMiss(null, now), now + RETRY_MS);
    const m = onMiss(s, now + 2 * 86_400_000);
    expect(m).toMatchObject({ box: 0, lapses: 1, reps: 2, doneAt: null });
  });
  it("the Review screen may review today's items early (dueBy = end of today), but not tomorrow's", () => {
    const s = onMiss(null, now);
    expect(onRight(s, now + 1000, endOfToday(now) - 1).box).toBe(1);
    const tomorrow = { ...s, box: 1, dueAt: endOfToday(now) };
    expect(onRight(tomorrow, now, endOfToday(now) - 1)).toBe(tomorrow);
  });
  it("item key: same question (spacing/case) → same key; other answer or skill → other key", () => {
    expect(itemKey("frac-add", "2/7 + 3/7", "5/7")).toBe(itemKey("frac-add", "  2/7  +  3/7 ", "5/7"));
    expect(itemKey("frac-add", "2/7 + 3/7", "5/7")).not.toBe(itemKey("frac-add", "2/7 + 3/7", "5/8"));
    expect(itemKey("a", "q", "1")).not.toBe(itemKey("b", "q", "1"));
    expect(itemKey("a", "q", "1")).toMatch(/^[0-9a-f]{16}$/);
  });
});

describe("parent PIN", () => {
  it("hash: salted, never the PIN; verify right/wrong; malformed PIN rejected", async () => {
    const h = await hashPin("4821", 1000);
    expect(h.hash).toMatch(/^[0-9a-f]{64}$/);
    expect(h.hash).not.toContain("4821");
    expect(await verifyPin("4821", h)).toBe(true);
    expect(await verifyPin("4822", h)).toBe(false);
    expect(await verifyPin("48211", h)).toBe(false);
    const h2 = await hashPin("4821", 1000);
    expect(h2.salt).not.toBe(h.salt);
    expect(h2.hash).not.toBe(h.hash);
    await expect(hashPin("12a4")).rejects.toThrow();
  });
  it("lockout: 5 wrong → 1 min lock; next wrong → 5 min; right PIN resets", () => {
    const now = 1_000_000;
    let s: LockState = { failed: 0, lockedUntil: null };
    for (let i = 1; i < FREE_TRIES; i++) {
      const o = afterVerify(s, false, now);
      expect(o.result).toBe("wrong");
      if (o.result === "wrong") expect(o.triesLeft).toBe(FREE_TRIES - i);
      s = o.state;
    }
    let o = afterVerify(s, false, now);
    expect(o.state.lockedUntil).toBe(now + LOCK_STEPS_MS[0]);
    s = o.state;
    expect(isLocked(s, now + 1000)).toBe(true);
    expect(checkLock(s, now + 1000)?.result).toBe("locked");
    expect(triesLeft(s, now + 1000)).toBe(0);
    // after the lock: one more wrong locks again, longer
    const later = now + LOCK_STEPS_MS[0] + 1;
    expect(checkLock(s, later)).toBeNull();
    expect(triesLeft(s, later)).toBe(1);
    o = afterVerify(s, false, later);
    expect(o.state.lockedUntil).toBe(later + LOCK_STEPS_MS[1]);
    // the steps stop growing at the last one
    const many = afterVerify({ failed: 50, lockedUntil: null }, false, now);
    expect(many.state.lockedUntil).toBe(now + LOCK_STEPS_MS[LOCK_STEPS_MS.length - 1]);
    expect(afterVerify(o.state, true, later).state).toEqual({ failed: 0, lockedUntil: null });
  });
});

describe("badges", () => {
  const stats: BadgeStats = { bestStreak: 7, lessonsFinished: 9, towerBest: 3, bestCombo: 25, raceWins: 0, islands: 1 };
  it("unlocks at the goal, once", () => {
    expect(newlyUnlocked(stats, new Set())).toEqual(["fiery", "sharp"]);
    expect(newlyUnlocked(stats, new Set(["fiery"]))).toEqual(["sharp"]);
  });
  it("views: values capped at the goal; unlocked stays unlocked (with date) even if the stat drops", () => {
    const v = badgeViews({ ...stats, bestStreak: 2 }, [{ id: "fiery", unlockedAt: 123, seenAt: null }]);
    const fiery = v.find((b) => b.id === "fiery")!;
    expect(fiery).toMatchObject({ unlocked: true, unlockedAt: 123, value: 7, goal: 7, isNew: true });
    expect(v.find((b) => b.id === "sharp")).toMatchObject({ value: 20, unlocked: false });
    expect(v.find((b) => b.id === "scholar")).toMatchObject({ value: 9, goal: 10 });
  });
});
