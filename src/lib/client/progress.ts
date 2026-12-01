"use client";
// Typed STUBS for the progress data the v4 screens need but the backend doesn't store yet (daily goal, reminder,
// avatar colour, parent PIN, achievements, review queue, weekly minutes, app version). Every function here is small
// and pure-ish over localStorage, so a later To2-progress session can swap the body for D1/KV sync without touching
// screens. Listed (with signatures) in docs/interfaces.md → "To2-ui-ux: v4 screens"; To2-progress (feat/progress-v4,
// src/lib/progress/client.ts) replaces the bodies. No server tables or APIs here.
import { readPref, writePref } from "./prefs";

// ── daily goal ───────────────────────────────────────────────────────────────────────────────────────────────────
export type GoalId = "light" | "medium" | "serious" | "intense";
export const GOALS: { id: GoalId; minutes: number; xp: number }[] = [
  { id: "light", minutes: 5, xp: 10 },
  { id: "medium", minutes: 10, xp: 20 },
  { id: "serious", minutes: 15, xp: 30 },
  { id: "intense", minutes: 20, xp: 50 },
];
export const goalOf = (id: string): (typeof GOALS)[number] => GOALS.find((g) => g.id === id) ?? GOALS[1];
export const getDailyGoal = (): GoalId => goalOf(readPref("goal", "medium")).id;
export const setDailyGoal = (id: GoalId) => writePref("goal", id);

const today = () => new Date().toISOString().slice(0, 10);
/** XP earned today on this device (practice adds to it); STUB: the server knows the real number */
export function getTodayXp(): number {
  const [d, v] = readPref("today-xp", "").split("|");
  return d === today() ? Number(v) || 0 : 0;
}
export function addTodayXp(xp: number): { before: number; after: number } {
  const before = getTodayXp();
  const after = before + Math.max(0, xp);
  writePref("today-xp", `${today()}|${after}`);
  return { before, after };
}
/** minutes spent today (STUB: practice/lesson time measured on this device) */
export function addTodayMinutes(ms: number) {
  const [d, v] = readPref("today-min", "").split("|");
  const cur = d === today() ? Number(v) || 0 : 0;
  writePref("today-min", `${today()}|${cur + ms / 60000}`);
  const week = getWeekMinutes();
  week[(new Date().getDay() + 6) % 7] = Math.round(cur + ms / 60000);
  writePref("week-min", JSON.stringify({ week: weekKey(), m: week }));
}
export const getTodayMinutes = (): number => {
  const [d, v] = readPref("today-min", "").split("|");
  return d === today() ? Math.round(Number(v) || 0) : 0;
};
/** the goal was just reached (the "Kunlik maqsad bajarildi" screen shows once a day) */
export function goalJustReached(before: number, after: number): boolean {
  const goal = goalOf(getDailyGoal()).xp;
  if (before >= goal || after < goal) return false;
  if (readPref("goal-shown", "") === today()) return false;
  writePref("goal-shown", today());
  return true;
}

// ── week (parent dashboard) ──────────────────────────────────────────────────────────────────────────────────────
const weekKey = () => {
  const d = new Date();
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return d.toISOString().slice(0, 10);
};
/** minutes per weekday Mon..Sun this week (STUB: device-local) */
export function getWeekMinutes(): number[] {
  try {
    const j = JSON.parse(readPref("week-min", "{}")) as { week?: string; m?: number[] };
    if (j.week === weekKey() && Array.isArray(j.m) && j.m.length === 7) return j.m.map((x) => Number(x) || 0);
  } catch {
    /* fresh week */
  }
  return [0, 0, 0, 0, 0, 0, 0];
}
/** weekdays (Mon..Sun) with practice this week, for the streak screen */
export const activeDays = (): boolean[] => getWeekMinutes().map((m) => m > 0);

// ── reminder ─────────────────────────────────────────────────────────────────────────────────────────────────────
export interface Reminder {
  on: boolean;
  time: string; // "19:00"
}
export const getReminder = (): Reminder => {
  const v = readPref("reminder", "");
  return v ? { on: v !== "off", time: v === "off" ? "19:00" : v } : { on: false, time: "19:00" };
};
/** STUB: stores the wish; scheduling a local notification is To2-native's (Capacitor LocalNotifications) */
export const setReminder = (r: Reminder) => writePref("reminder", r.on ? r.time : "off");

// ── profile extras ───────────────────────────────────────────────────────────────────────────────────────────────
export const AVATAR_COLORS = ["brand", "success", "purple", "orange", "teal"] as const;
export type AvatarColor = (typeof AVATAR_COLORS)[number];
export const getAvatarColor = (): AvatarColor => {
  const v = readPref("avatar", "brand");
  return (AVATAR_COLORS as readonly string[]).includes(v) ? (v as AvatarColor) : "brand";
};
export const setAvatarColor = (c: AvatarColor) => writePref("avatar", c);
export const getWithParent = () => readPref("with-parent", "1") === "1";
export const setWithParent = (v: boolean) => writePref("with-parent", v ? "1" : "0");
/** when this learner started (first seen on this device) */
export function joinedAt(): Date {
  let v = readPref("joined", "");
  if (!v) {
    v = new Date().toISOString();
    writePref("joined", v);
  }
  return new Date(v);
}

// ── parent PIN ───────────────────────────────────────────────────────────────────────────────────────────────────
/** STUB: a 4-digit PIN kept on the device. First use sets it. A real lock lives on the server with a parent account. */
export const hasParentPin = () => readPref("parent-pin", "") !== "";
export function checkParentPin(pin: string): "ok" | "set" | "wrong" {
  const cur = readPref("parent-pin", "");
  if (!cur) {
    writePref("parent-pin", pin);
    return "set";
  }
  return cur === pin ? "ok" : "wrong";
}

// ── achievements ─────────────────────────────────────────────────────────────────────────────────────────────────
export type AchievementId = "fiery" | "scholar" | "builder" | "sharp" | "fast" | "traveller";
export interface Achievement {
  id: AchievementId;
  value: number;
  goal: number;
}
/** computed from what the app knows (streak, lessons, XP, mastery); the rest is device-local (STUB) */
export function achievements(s: { streak: number; lessonsFinished: number; bestCombo?: number; worldsVisited?: number; towerFloors?: number; raceWins?: number }): Achievement[] {
  const list: Achievement[] = [
    { id: "fiery", value: s.streak, goal: 7 },
    { id: "scholar", value: s.lessonsFinished, goal: 10 },
    { id: "builder", value: s.towerFloors ?? Number(readPref("tower-floors", "0")), goal: 10 },
    { id: "sharp", value: Math.max(s.bestCombo ?? 0, getBestCombo()), goal: 20 },
    { id: "fast", value: s.raceWins ?? Number(readPref("race-wins", "0")), goal: 5 },
    { id: "traveller", value: s.worldsVisited ?? 1, goal: 3 },
  ];
  return list.map((a) => ({ ...a, value: Math.min(a.value, a.goal) }));
}
export const getBestCombo = () => Number(readPref("best-combo", "0")) || 0;
export const noteCombo = (n: number) => {
  if (n > getBestCombo()) writePref("best-combo", String(n));
};

// ── review queue (Takrorlash) ────────────────────────────────────────────────────────────────────────────────────
export interface ReviewItem {
  skillId: string;
  q: string;
  given: string;
  answer: string;
  at: number;
}
const REVIEW_MAX = 12;
export function getReviewQueue(): ReviewItem[] {
  try {
    const v = JSON.parse(readPref("review", "[]")) as ReviewItem[];
    return Array.isArray(v) ? v.slice(0, REVIEW_MAX) : [];
  } catch {
    return [];
  }
}
/** practice pushes every wrong answer; a later right answer on the same question clears it */
export function pushReview(item: ReviewItem) {
  const q = getReviewQueue().filter((x) => x.q !== item.q);
  writePref("review", JSON.stringify([item, ...q].slice(0, REVIEW_MAX)));
}
export function clearReview(q: string) {
  writePref("review", JSON.stringify(getReviewQueue().filter((x) => x.q !== q)));
}

// ── daily plan / app version ─────────────────────────────────────────────────────────────────────────────────────
/** STUB: "today's plan is done" = the daily goal is reached and nothing is left on the review queue */
export const dailyPlanDone = () => getTodayXp() >= goalOf(getDailyGoal()).xp && getReviewQueue().length === 0;
/** STUB: a newer app build exists (To2-native fills this from the store / a version endpoint) */
export async function checkForUpdate(): Promise<{ version: string; url?: string } | null> {
  return null;
}
