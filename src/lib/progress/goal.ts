// Daily goal ("Kunlik maqsad", OnbGoal / GoalDone / AllDone). Pure.
// The ids, minutes and XP match the v4 mockup (OnbGoal) and the UI stubs in src/lib/client/progress.ts.
// The goal is met by XP (the mockup's "20 / 20 XP · 11 daqiqa"); minutes are shown, not required.

export const GOAL_IDS = ["light", "medium", "serious", "intense"] as const;
export type GoalId = (typeof GOAL_IDS)[number];

export interface Goal {
  id: GoalId;
  minutes: number;
  xp: number;
}

export const GOALS: readonly Goal[] = [
  { id: "light", minutes: 5, xp: 10 },
  { id: "medium", minutes: 10, xp: 20 },
  { id: "serious", minutes: 15, xp: 30 },
  { id: "intense", minutes: 20, xp: 50 },
];

export const DEFAULT_GOAL: GoalId = "medium";

export const goalOf = (id: string | null | undefined): Goal => GOALS.find((g) => g.id === id) ?? GOALS[1];

export interface GoalProgress {
  goal: Goal;
  xp: number;
  minutes: number;
  /** 0..1, for the progress bar */
  ratio: number;
  done: boolean;
}

export function goalProgress(goal: Goal, xp: number, activeMs: number): GoalProgress {
  const x = Math.max(0, xp);
  return { goal, xp: x, minutes: Math.round(Math.max(0, activeMs) / 60_000), ratio: Math.min(1, x / goal.xp), done: x >= goal.xp };
}

/** The XP step from `before` to `after` crossed the goal (GoalDone shows exactly once a day). */
export const crossedGoal = (goalXp: number, before: number, after: number) => before < goalXp && after >= goalXp;

/** AllDone ("Bugungi reja bajarildi"): the goal is met and no review item is due. */
export const planDone = (goalDone: boolean, reviewDue: number) => goalDone && reviewDue === 0;
