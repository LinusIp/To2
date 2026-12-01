// Badge catalogue ("Yutuqlar", Achievements / GoalDone "Yangi yutuq"). Pure.
// Ids match the UI stubs (src/lib/client/progress.ts AchievementId); titles/descriptions live in the UI strings.
// A badge unlocks once and stays unlocked with its date, even if the stat later drops (e.g. the streak breaks).

export const BADGE_IDS = ["fiery", "scholar", "builder", "sharp", "fast", "traveller"] as const;
export type BadgeId = (typeof BADGE_IDS)[number];

export interface BadgeStats {
  /** best streak ever (server-side "Rekord") */
  bestStreak: number;
  lessonsFinished: number;
  /** highest Blok minorasi tower */
  towerBest: number;
  /** most right answers in a row */
  bestCombo: number;
  /** Tezkor hisob races won */
  raceWins: number;
  /** sections ("orol") with at least one finished lesson */
  islands: number;
}

export interface BadgeDef {
  id: BadgeId;
  goal: number;
  stat: keyof BadgeStats;
}

export const BADGES: readonly BadgeDef[] = [
  { id: "fiery", goal: 7, stat: "bestStreak" }, // Olovli — 7 kunlik seriya
  { id: "scholar", goal: 10, stat: "lessonsFinished" }, // Bilimdon — 10 ta dars tugat
  { id: "builder", goal: 10, stat: "towerBest" }, // Quruvchi — minorani 10 qavat qur
  { id: "sharp", goal: 20, stat: "bestCombo" }, // Aniq nishon — 20 ta ketma-ket to'g'ri
  { id: "fast", goal: 5, stat: "raceWins" }, // Tezkor — poygada 5 marta g'alaba
  { id: "traveller", goal: 3, stat: "islands" }, // Sayohatchi — 3 ta orolda dars
];

export interface BadgeView {
  id: BadgeId;
  value: number;
  goal: number;
  unlocked: boolean;
  unlockedAt: number | null;
  /** unlocked but not yet shown to the learner */
  isNew: boolean;
}

export interface UnlockedRow {
  id: BadgeId;
  unlockedAt: number;
  seenAt: number | null;
}

/** Badges whose goal is reached now but which are not unlocked yet. */
export function newlyUnlocked(stats: BadgeStats, unlocked: ReadonlySet<string>): BadgeId[] {
  return BADGES.filter((b) => !unlocked.has(b.id) && stats[b.stat] >= b.goal).map((b) => b.id);
}

export function badgeViews(stats: BadgeStats, rows: readonly UnlockedRow[]): BadgeView[] {
  const by = new Map(rows.map((r) => [r.id, r]));
  return BADGES.map((b) => {
    const r = by.get(b.id);
    return {
      id: b.id,
      value: r ? b.goal : Math.min(b.goal, Math.max(0, stats[b.stat])),
      goal: b.goal,
      unlocked: !!r,
      unlockedAt: r?.unlockedAt ?? null,
      isNew: !!r && r.seenAt == null,
    };
  });
}
