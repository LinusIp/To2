// O'yinlar hub v4 rules (pure, unit-tested in hub.test.ts): which game is today's "Kun o'yini" (×2 XP), the stars on
// each name plate (from the best score), and when the Vulqon sirri volcano opens.
import type { GameId } from "./answer";

/** the games on the meadow, in hub order (the volcano is not a game yet) */
export const HUB_GAMES = ["tower", "speed", "bus", "memory", "mission"] as const satisfies readonly GameId[];
export type HubGame = (typeof HUB_GAMES)[number];

/** Uzbekistan time (UTC+5, no DST), so the daily game changes at local midnight */
const TZ_OFFSET_MS = 5 * 60 * 60 * 1000;
export const dayNumber = (now: Date | number) => Math.floor((+now + TZ_OFFSET_MS) / 86_400_000);

/** today's game rotates through the hub games, one per day */
export const dailyGame = (now: Date | number = Date.now()): HubGame => HUB_GAMES[((dayNumber(now) % HUB_GAMES.length) + HUB_GAMES.length) % HUB_GAMES.length];

/** XP multiplier for an answer in `game` today */
export const dailyMultiplier = (game: string, now: Date | number = Date.now()) => (game === dailyGame(now) ? 2 : 1);

/** best score → 1, 2, 3 stars (0 = never played). Tezkor hisob keeps its own stars (race.ts raceStars). */
const STAR_AT: Record<Exclude<HubGame, "speed">, [number, number, number]> = {
  tower: [6, 12, 18], // tower height (combo blocks count 2–3)
  bus: [4, 7, 10], // passengers of 10
  memory: [400, 700, 900], // memoryScore
  mission: [2, 4, 5], // steps of 5
};
export function starsFor(game: HubGame, best: number | null | undefined, raceStars = 0): 0 | 1 | 2 | 3 {
  if (game === "speed") return Math.max(0, Math.min(3, Math.floor(raceStars))) as 0 | 1 | 2 | 3;
  const b = best ?? 0;
  const [a, m, c] = STAR_AT[game];
  return b >= c ? 3 : b >= m ? 2 : b >= a ? 1 : 0;
}

/** race stars: 1 = finished, 2 = beat Blokbek, 3 = beat him with no mistakes */
export const raceStars = (o: { won: boolean; mistakes: number }) => (o.won ? (o.mistakes === 0 ? 3 : 2) : 1);

/** Vulqon sirri opens after this many finished games */
export const VOLCANO_GOAL = 10;
export const volcanoOpen = (played: number) => played >= VOLCANO_GOAL;
