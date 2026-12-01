// Tezkor hisob finish line, server side (pure, unit-tested): the record is the best race time, XP is paid once here.
import { z } from "zod";
import { raceXp, isRecord } from "./race";
import { raceStars } from "./hub";

/** faster than this is not a real race (8 checkpoints at the quickest usual time with full nitro) */
export const MIN_RACE_MS = 6000;
/** right answers that can count: 8 checkpoints + their requeued repeats */
export const MAX_RACE_RIGHT = 16;

export const RaceFinishBody = z.object({
  mode: z.enum(["race", "calm"]),
  finishMs: z.number().int().min(0).max(3_600_000).nullable(),
  right: z.number().int().min(0).max(100),
  mistakes: z.number().int().min(0).max(100),
  won: z.boolean(),
  /** one id per race (client): a retried finish pays XP once (progress-v4 addXp key) */
  raceId: z.string().max(64).optional(),
});
export type RaceFinishBody = z.infer<typeof RaceFinishBody>;

export interface RaceRecord {
  bestMs: number | null;
  wins: number;
  races: number;
  /** best stars so far (hub name plate) */
  stars: number;
}
export const emptyRecord = (): RaceRecord => ({ bestMs: null, wins: 0, races: 0, stars: 0 });

export function settleRace(prev: RaceRecord | null, b: RaceFinishBody, xpMultiplier = 1): { rec: RaceRecord; xp: number; record: boolean; prevBestMs: number | null } {
  const p = prev ?? emptyRecord();
  const finishMs = b.mode === "race" && b.finishMs != null && b.finishMs >= MIN_RACE_MS ? b.finishMs : null;
  const record = isRecord(p.bestMs, finishMs, b.mode);
  const right = Math.min(MAX_RACE_RIGHT, b.right);
  const xp = raceXp({ right, won: b.won, record }) * xpMultiplier;
  const rec: RaceRecord = {
    bestMs: record ? finishMs : p.bestMs,
    wins: p.wins + (b.won ? 1 : 0),
    races: p.races + 1,
    stars: Math.max(p.stars, raceStars({ won: b.won, mistakes: b.mistakes })),
  };
  return { rec, xp, record, prevBestMs: p.bestMs };
}

/** the client copy and the server copy merged (the better of each) */
export function mergeRecords(a: RaceRecord | null | undefined, b: RaceRecord | null | undefined): RaceRecord {
  const x = a ?? emptyRecord();
  const y = b ?? emptyRecord();
  const best = [x.bestMs, y.bestMs].filter((v): v is number => v != null && v > 0);
  return { bestMs: best.length ? Math.min(...best) : null, wins: Math.max(x.wins, y.wins), races: Math.max(x.races, y.races), stars: Math.max(x.stars, y.stars) };
}
