import { describe, expect, it, vi } from "vitest";
import { dailyGame, dailyMultiplier, dayNumber, HUB_GAMES, raceStars, starsFor, volcanoOpen, VOLCANO_GOAL } from "./hub";
import { mergeRecords, MIN_RACE_MS, settleRace, emptyRecord, RaceFinishBody } from "./raceRecord";
import { gameAnswer, type GameAnswerDeps } from "./answer";

describe("hub: the day's game", () => {
  it("changes at Tashkent midnight (UTC+5) and visits every game", () => {
    const before = Date.UTC(2026, 11, 1, 18, 59); // 23:59 in Tashkent
    const after = Date.UTC(2026, 11, 1, 19, 1); // 00:01 next day
    expect(dayNumber(after)).toBe(dayNumber(before) + 1);
    expect(dailyGame(after)).not.toBe(dailyGame(before));
    const seen = new Set(Array.from({ length: HUB_GAMES.length }, (_, d) => dailyGame(after + d * 86_400_000)));
    expect(seen.size).toBe(HUB_GAMES.length);
  });

  it("doubles XP only for the day's game", () => {
    const now = Date.UTC(2026, 11, 1, 12);
    const g = dailyGame(now);
    expect(dailyMultiplier(g, now)).toBe(2);
    expect(dailyMultiplier(HUB_GAMES.find((x) => x !== g)!, now)).toBe(1);
  });

  it("games answers use the multiplier; Tezkor hisob answers pay 0 (its XP comes at the finish line)", async () => {
    const recordAnswer = vi.fn(async () => ({ p: 0.4, before: 0.3, xp: 100, streak: 1 }));
    const deps: GameAnswerDeps = { skillExists: () => true, recordAnswer, xpMultiplier: (g) => (g === "tower" ? 2 : 1) };
    const q = { kind: "q" as const, skillId: "nat-mul", expect: { kind: "number" as const, answer: "42" }, given: "42" };
    expect(await gameAnswer("u1", { game: "tower", ...q }, deps)).toMatchObject({ xp: 10 });
    expect(await gameAnswer("u1", { game: "memory", kind: "pair", pairId: "f-pyth" }, deps)).toMatchObject({ xp: 5 });
    const race = await gameAnswer("u1", { game: "speed", ...q }, deps);
    expect(race).toMatchObject({ correct: true, recorded: true, xp: 0 });
  });
});

describe("hub: stars and the volcano", () => {
  it("stars from the best score, 0 when never played", () => {
    expect(starsFor("tower", undefined)).toBe(0);
    expect(starsFor("tower", 6)).toBe(1);
    expect(starsFor("tower", 12)).toBe(2);
    expect(starsFor("tower", 30)).toBe(3);
    expect(starsFor("bus", 10)).toBe(3);
    expect(starsFor("memory", 650)).toBe(1);
    expect(starsFor("mission", 4)).toBe(2);
    expect(starsFor("speed", 999, 2)).toBe(2); // the race keeps its own stars
  });

  it("race stars: 1 finished, 2 beat Blokbek, 3 beat him with no mistakes", () => {
    expect(raceStars({ won: false, mistakes: 0 })).toBe(1);
    expect(raceStars({ won: true, mistakes: 2 })).toBe(2);
    expect(raceStars({ won: true, mistakes: 0 })).toBe(3);
  });

  it("Vulqon sirri opens after 10 finished games", () => {
    expect(VOLCANO_GOAL).toBe(10);
    expect(volcanoOpen(9)).toBe(false);
    expect(volcanoOpen(10)).toBe(true);
  });
});

describe("race finish line (server)", () => {
  const body = (o: Partial<RaceFinishBody> = {}): RaceFinishBody => ({ mode: "race", finishMs: 48_000, right: 7, mistakes: 1, won: true, ...o });

  it("first race: a record; XP = 10 + 2 × right + 5 win + 5 record", () => {
    const s = settleRace(null, body());
    expect(s).toMatchObject({ record: true, xp: 10 + 14 + 5 + 5, prevBestMs: null });
    expect(s.rec).toEqual({ bestMs: 48_000, wins: 1, races: 1, stars: 2 });
  });

  it("a slower race keeps the record; a faster one replaces it", () => {
    const prev = { bestMs: 52_000, wins: 3, races: 5, stars: 2 };
    expect(settleRace(prev, body({ finishMs: 55_000, won: false })).rec).toEqual({ bestMs: 52_000, wins: 3, races: 6, stars: 2 });
    const s = settleRace(prev, body({ finishMs: 48_000, mistakes: 0, right: 8 }));
    expect(s).toMatchObject({ record: true, prevBestMs: 52_000, xp: 10 + 16 + 5 + 5 });
    expect(s.rec).toEqual({ bestMs: 48_000, wins: 4, races: 6, stars: 3 });
  });

  it("calm mode and impossible times never set a record; right answers are capped; the daily ×2 applies", () => {
    expect(settleRace(null, body({ mode: "calm", finishMs: null })).record).toBe(false);
    expect(settleRace(null, body({ finishMs: MIN_RACE_MS - 1 })).record).toBe(false);
    expect(settleRace(null, body({ right: 99, won: false, finishMs: null })).xp).toBe(10 + 32);
    expect(settleRace(null, body({ won: false, finishMs: null }), 2).xp).toBe(2 * (10 + 14));
  });

  it("merges the device copy with the server copy (the better of each)", () => {
    expect(mergeRecords(null, undefined)).toEqual(emptyRecord());
    expect(mergeRecords({ bestMs: 50_000, wins: 1, races: 4, stars: 1 }, { bestMs: 49_000, wins: 2, races: 3, stars: 3 })).toEqual({ bestMs: 49_000, wins: 2, races: 4, stars: 3 });
    expect(mergeRecords({ bestMs: null, wins: 0, races: 1, stars: 1 }, { bestMs: 60_000, wins: 0, races: 1, stars: 1 }).bestMs).toBe(60_000);
  });

  it("rejects bad bodies", () => {
    expect(RaceFinishBody.safeParse({ mode: "race", finishMs: -1, right: 1, mistakes: 0, won: true }).success).toBe(false);
    expect(RaceFinishBody.safeParse({ mode: "fast", finishMs: 1, right: 1, mistakes: 0, won: true }).success).toBe(false);
  });
});
