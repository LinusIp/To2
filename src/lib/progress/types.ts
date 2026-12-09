// Wire types + zod bodies for the v4 progress APIs. Shared by the routes (server) and client.ts (browser):
// no server-only imports here.
import { z } from "zod";
import type { BadgeId, BadgeView } from "./achievements";
import { GOAL_IDS, type Goal, type GoalId } from "./goal";
import type { DayKey } from "./time";

export const AVATAR_COLORS = ["brand", "success", "purple", "orange", "teal"] as const;
export type AvatarColor = (typeof AVATAR_COLORS)[number];

/** what the OS said about notifications; we store only this preference (the notification itself is To2-native's) */
export const REMINDER_PERMISSIONS = ["unknown", "granted", "denied", "later"] as const;
export type ReminderPermission = (typeof REMINDER_PERMISSIONS)[number];

export interface Reminder {
  on: boolean;
  /** "HH:MM", Tashkent time */
  time: string;
  permission: ReminderPermission;
}

export interface SettingsView {
  goalId: GoalId;
  reminder: Reminder;
  avatarColor: AvatarColor;
  withParent: boolean;
}

export const SettingsPatch = z
  .object({
    goalId: z.enum(GOAL_IDS),
    reminder: z
      .object({
        on: z.boolean(),
        time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
        permission: z.enum(REMINDER_PERMISSIONS),
      })
      .partial(),
    avatarColor: z.enum(AVATAR_COLORS),
    withParent: z.boolean(),
  })
  .partial()
  .strict();
export type SettingsPatch = z.infer<typeof SettingsPatch>;

export interface TodayView {
  goal: Goal;
  xp: number;
  minutes: number;
  /** 0..1 */
  ratio: number;
  goalDone: boolean;
  goalDoneAt: number | null;
  /** GoalDone was already shown today (POST /api/progress/goal-shown) */
  goalShown: boolean;
  answers: number;
  lessons: number;
  /** review items due by the end of today */
  reviewDue: number;
  /** AllDone: goal met and nothing left to review today */
  planDone: boolean;
}

export interface StreakView {
  current: number;
  /** server-side "Rekord" */
  best: number;
  doneToday: boolean;
  /** Mon..Sun of this Tashkent week: a day with learning */
  week: boolean[];
  /** Mon..Sun of this Tashkent week: the XP earned that day (0 for days ahead; Profil "Bu hafta") */
  weekXp: number[];
}

export interface ProgressSnapshot {
  /** today, Asia/Tashkent */
  day: DayKey;
  settings: SettingsView;
  today: TodayView;
  streak: StreakView;
  badges: BadgeView[];
  /** unlocked badges not shown yet (POST /api/achievements {seen}) */
  newBadges: BadgeId[];
  /** the placement test (/api/diagnostic) has been finished: a roadmap exists */
  placementDone: boolean;
}

/** Returned with every recorded answer / lesson / time ping (`progress` in /api/answer, /api/review/answer…). */
export interface ActivityOutcome {
  duplicate: boolean;
  goalJustDone: boolean;
  streakExtended: boolean;
  newBadges: BadgeId[];
  todayXp: number;
  goalXp: number;
  goalDone: boolean;
  streak: number;
  bestStreak: number;
}

export const TimeBody = z.object({
  ms: z.number().int().min(0).max(3_600_000),
  /** idempotency key (e.g. `${screen}:${sessionId}:${n}`); a repeated key is ignored */
  key: z.string().min(1).max(80).optional(),
});

/** POST /api/achievements: the learner saw these new badges (empty = all). */
export const BadgeSeenBody = z.object({ event: z.literal("seen"), ids: z.array(z.string().max(32)).max(20).default([]) });

export interface ReviewItemView {
  id: string;
  skillId: string;
  skillTitle: string;
  q: string;
  /** what the learner answered last time */
  given: string;
  /** the right answer */
  answer: string;
  box: number;
  dueAt: number;
  dueToday: boolean;
}

export interface ReviewList {
  /** due by the end of today, oldest due first (max REVIEW_PAGE) */
  today: ReviewItemView[];
  dueToday: number;
  /** open items due on a later day */
  later: number;
  nextDueAt: number | null;
}

export const ReviewAnswerBody = z.object({ id: z.string().min(1).max(64), given: z.string().max(100), attemptId: z.string().min(8).max(64).optional() });

export interface ReviewAnswerResult {
  correct: boolean;
  unreadable: boolean;
  answer: string;
  /** null = no longer queued */
  box: number | null;
  dueAt: number | null;
  done: boolean;
  progress: ActivityOutcome | null;
}

export const PinBody = z.object({ pin: z.string().regex(/^\d{4}$/) });
export const SetPinBody = z.object({ pin: z.string().regex(/^\d{4}$/), currentPin: z.string().regex(/^\d{4}$/).optional() });

export interface PinStatus {
  hasPin: boolean;
  locked: boolean;
  lockedUntil: number | null;
  triesLeft: number;
  /** this browser holds an unlocked parent session */
  unlocked: boolean;
}

export type UnlockResult =
  | { result: "ok" }
  | { result: "wrong"; triesLeft: number; lockedUntil: number | null }
  | { result: "locked"; lockedUntil: number }
  | { result: "no-pin" };

export interface ParentSummary {
  nickname: string;
  grade: number;
  week: { days: DayKey[]; minutes: number[]; totalMinutes: number };
  streak: { current: number; best: number };
  goal: Goal;
  /** most recently practised first */
  skills: { skillId: string; title: string; section: string; subject: string; p: number; level: "mastered" | "progress" | "weak"; updatedAt: number }[];
  counts: { mastered: number; inProgress: number; weak: number; lessonsFinished: number; badges: number };
  /** for the tutor's tip ("Foizlarda qiynalyapti…") */
  weakest: { skillId: string; title: string; p: number } | null;
  /** last days with activity, newest first (max 7) */
  recent: { day: DayKey; xp: number; minutes: number; answers: number; correct: number; lessons: number }[];
}
