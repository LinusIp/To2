// One launcher for the roadmap town pins:
//   openQuest("arena", skillId)    → an arena game that fits the skill (Blok minorasi / Tezkor hisob / Juftini top;
//                                   + Qizil avtobus for English skills)
//   openQuest("workshop", skillId) → Kasb sinovi (career mission)
// questHref() is pure (tested); openQuest() navigates in-app (client navigation via the router TabShell registers;
// pass `navigate` to override).
import type { Rng } from "@/data/problems";
import { navigateInApp } from "@/lib/client/navigate";

export type QuestKind = "arena" | "workshop";
export const ARENA_GAMES = ["tower", "speed", "memory", "bus"] as const;
export type ArenaGame = (typeof ARENA_GAMES)[number];

/** which arena games fit a skill: Qizil avtobus (am / is / are) only for English skills */
export function arenaPool(skillId?: string | null): ArenaGame[] {
  return skillId?.startsWith("en-") ? [...ARENA_GAMES] : ARENA_GAMES.filter((g) => g !== "bus");
}

export function questHref(kind: QuestKind, skillId?: string | null, opts: { rng?: Rng; game?: ArenaGame } = {}): string {
  const q = skillId ? `?skill=${encodeURIComponent(skillId)}` : "";
  if (kind === "workshop") return `/games/mission${q}`;
  const pool = arenaPool(skillId);
  const game = opts.game ?? pool[Math.floor((opts.rng ?? Math.random)() * pool.length)];
  return `/games/${game}${q}`;
}

export function openQuest(kind: QuestKind, skillId?: string | null, opts: { rng?: Rng; game?: ArenaGame; navigate?: (href: string) => void } = {}): string {
  const href = questHref(kind, skillId, opts);
  if (opts.navigate) opts.navigate(href);
  else navigateInApp(href);
  return href;
}
