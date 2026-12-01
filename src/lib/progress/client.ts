"use client";
// Typed browser client for the v4 progress APIs (To2-progress). Screens call these instead of the localStorage stubs
// in src/lib/client/progress.ts — the mapping is in docs/interfaces.md → "To2-progress: v4 data".
//
// Offline / no profile: reads return null (the screen keeps its local default); writes resolve to a `{ ok: false }`-ish
// value and never throw, so a lost network never breaks a lesson.
import type { BadgeId, BadgeView } from "./achievements";
import type { GoalId } from "./goal";
import type {
  ActivityOutcome,
  AvatarColor,
  ParentSummary,
  PinStatus,
  ProgressSnapshot,
  Reminder,
  ReviewAnswerResult,
  ReviewList,
  SettingsPatch,
  SettingsView,
  UnlockResult,
} from "./types";

export { GOALS, goalOf, GOAL_IDS, type Goal, type GoalId } from "./goal";
export { BADGES, BADGE_IDS, type BadgeId, type BadgeView } from "./achievements";
export { AVATAR_COLORS, REMINDER_PERMISSIONS } from "./types";
export type { ActivityOutcome, AvatarColor, ParentSummary, PinStatus, ProgressSnapshot, Reminder, ReminderPermission, ReviewAnswerResult, ReviewItemView, ReviewList, SettingsView, UnlockResult } from "./types";

async function call<T>(url: string, init?: { method?: string; body?: unknown }): Promise<{ ok: boolean; status: number; data: T | null }> {
  try {
    const r = await fetch(url, {
      method: init?.method ?? "GET",
      cache: "no-store",
      headers: init?.body !== undefined ? { "content-type": "application/json" } : undefined,
      body: init?.body !== undefined ? JSON.stringify(init.body) : undefined,
    });
    const data = (await r.json().catch(() => null)) as T | null;
    return { ok: r.ok, status: r.status, data };
  } catch {
    return { ok: false, status: 0, data: null };
  }
}

// ── snapshot + settings ──────────────────────────────────────────────────────────────────────────────────────────
/** Everything Home / Streak / GoalDone / AllDone / Achievements need in one request. null = no profile or offline. */
export async function getProgress(): Promise<ProgressSnapshot | null> {
  return (await call<{ snapshot: ProgressSnapshot | null }>("/api/progress")).data?.snapshot ?? null;
}

/** Save any subset of the settings. Returns the saved settings, or null (no profile / offline). */
export async function saveSettings(patch: SettingsPatch): Promise<SettingsView | null> {
  return (await call<{ settings: SettingsView }>("/api/progress", { method: "PATCH", body: patch })).data?.settings ?? null;
}

export const setDailyGoal = (goalId: GoalId) => saveSettings({ goalId });
/** OnbReminder: store the wish + what the OS said. Scheduling the notification itself is To2-native's job. */
export const setReminder = (r: Partial<Reminder>) => saveSettings({ reminder: r });
export const setAvatarColor = (avatarColor: AvatarColor) => saveSettings({ avatarColor });
export const setWithParent = (withParent: boolean) => saveSettings({ withParent });

/** Add active learning time to today (call when a lesson / practice / game screen closes, or every few minutes). */
export async function addTime(ms: number, key?: string): Promise<ActivityOutcome | null> {
  const r = await call<{ ok: boolean; progress?: ActivityOutcome }>("/api/progress/time", { method: "POST", body: { ms: Math.max(0, Math.min(3_600_000, Math.round(ms))), key } });
  return r.data?.progress ?? null;
}

/** GoalDone was shown (so it shows once a day). */
export async function markGoalShown(): Promise<void> {
  await call("/api/progress/goal-shown", { method: "POST", body: {} });
}

// ── achievements ─────────────────────────────────────────────────────────────────────────────────────────────────
export async function getAchievements(): Promise<BadgeView[] | null> {
  return (await call<{ badges: BadgeView[] | null }>("/api/achievements")).data?.badges ?? null;
}
/** Tezkor hisob won → may unlock "Tezkor". */
export async function noteRaceWin(): Promise<BadgeId[]> {
  return (await call<{ newBadges: BadgeId[] }>("/api/achievements", { method: "POST", body: { event: "race-win" } })).data?.newBadges ?? [];
}
/** Blok minorasi finished with this many floors → may unlock "Quruvchi". */
export async function noteTower(floors: number): Promise<BadgeId[]> {
  return (await call<{ newBadges: BadgeId[] }>("/api/achievements", { method: "POST", body: { event: "tower", floors } })).data?.newBadges ?? [];
}
/** The learner saw these new badges (empty = all). */
export async function markBadgesSeen(ids: BadgeId[] = []): Promise<void> {
  await call("/api/achievements", { method: "POST", body: { event: "seen", ids } });
}

// ── review queue ─────────────────────────────────────────────────────────────────────────────────────────────────
export async function getReview(): Promise<ReviewList | null> {
  return (await call<{ review: ReviewList }>("/api/review")).data?.review ?? null;
}
/** Answer a queued item. `attemptId` (e.g. crypto.randomUUID() per tap) makes a double tap count once. */
export async function answerReview(id: string, given: string, attemptId?: string): Promise<ReviewAnswerResult | null> {
  const r = await call<ReviewAnswerResult>("/api/review/answer", { method: "POST", body: { id, given, attemptId } });
  return r.ok ? r.data : null;
}

// ── parent PIN + dashboard ───────────────────────────────────────────────────────────────────────────────────────
export async function getPinStatus(): Promise<PinStatus | null> {
  const r = await call<PinStatus>("/api/parent/pin");
  return r.ok ? r.data : null;
}
export type SetPinResult = { ok: true } | { ok: false; reason: "bad-pin" | "need-current" | "wrong-current" | "locked" | "offline"; lockedUntil?: number | null };
/** First time: setParentPin("1234"). Change: setParentPin("5678", "1234"). Success also unlocks the panel. */
export async function setParentPin(pin: string, currentPin?: string): Promise<SetPinResult> {
  const r = await call<SetPinResult>("/api/parent/pin", { method: "POST", body: { pin, currentPin } });
  return r.data ?? { ok: false, reason: "offline" };
}
/** ParentPin keypad → "ok" opens the panel for 15 min. */
export async function unlockParent(pin: string): Promise<UnlockResult | { result: "offline" }> {
  return (await call<UnlockResult>("/api/parent/unlock", { method: "POST", body: { pin } })).data ?? { result: "offline" };
}
export async function lockParent(): Promise<void> {
  await call("/api/parent/lock", { method: "POST", body: {} });
}
/** ParentDash data; null = locked (show ParentPin) or offline. */
export async function getParentSummary(): Promise<ParentSummary | null> {
  const r = await call<{ summary: ParentSummary }>("/api/parent/summary");
  return r.ok ? (r.data?.summary ?? null) : null;
}

// ── placement test (OnbPlacement / OnbPlacementQ) = the existing adaptive diagnostic ─────────────────────────────
/** 8 questions (src/lib/learning/diagnostic.ts DIAG_LENGTH), ~5 minutes. */
export const PLACEMENT_LENGTH = 8;
export interface PlacementQuestion {
  index: number;
  total: number;
  skillId: string;
  skillTitle: string;
  q: string;
  kind: "number" | "fraction" | "expression" | "choice";
  choices?: string[];
  prompt?: string;
}
export interface PlacementStep {
  problem?: PlacementQuestion;
  correct?: boolean;
  answer?: string;
  done?: boolean;
  weakCount?: number;
  currentId?: string;
}
const placement = async (body: object) => (await call<PlacementStep>("/api/diagnostic", { method: "POST", body })).data;
export const startPlacement = () => placement({ action: "start" });
export const answerPlacement = (answer: string) => placement({ action: "answer", answer });
/** "Bilmayman": counted as not known (never as a mistake shown to the learner). */
export const dontKnowPlacement = () => placement({ action: "answer", answer: "" });
/** "Testsiz boshlash": finish now; the rest counts as unknown. */
export const skipPlacement = () => placement({ action: "skip" });
