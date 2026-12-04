import { sqliteTable, text, integer, real, primaryKey, index, uniqueIndex } from "drizzle-orm/sqlite-core";

export const users = sqliteTable("users", {
  id: text("id").primaryKey(),
  nickname: text("nickname").notNull(),
  grade: integer("grade").notNull(),
  characterId: text("character_id").notNull().default("blokbek"),
  xp: integer("xp").notNull().default(0),
  streakDays: integer("streak_days").notNull().default(0),
  lastActiveAt: integer("last_active_at").notNull(),
  createdAt: integer("created_at").notNull(),
});

export const skillMastery = sqliteTable(
  "skill_mastery",
  {
    userId: text("user_id").notNull(),
    skillId: text("skill_id").notNull(),
    pMastery: real("p_mastery").notNull(),
    attempts: integer("attempts").notNull().default(0),
    correct: integer("correct").notNull().default(0),
    updatedAt: integer("updated_at").notNull(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.skillId] })],
);

export const attempts = sqliteTable(
  "attempts",
  {
    id: text("id").primaryKey(),
    userId: text("user_id").notNull(),
    skillId: text("skill_id").notNull(),
    problemJson: text("problem_json").notNull(),
    answer: text("answer").notNull(),
    isCorrect: integer("is_correct", { mode: "boolean" }).notNull(),
    hintUsed: integer("hint_used", { mode: "boolean" }).notNull().default(false),
    msTaken: integer("ms_taken"),
    createdAt: integer("created_at").notNull(),
  },
  (t) => [index("attempts_user_idx").on(t.userId, t.createdAt)],
);

export const lessons = sqliteTable("lessons", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull(),
  skillId: text("skill_id").notNull(),
  startedAt: integer("started_at").notNull(),
  finishedAt: integer("finished_at"),
  segmentsJson: text("segments_json"),
});

export const roadmaps = sqliteTable("roadmaps", {
  userId: text("user_id").primaryKey(),
  nodesJson: text("nodes_json").notNull(),
  generatedAt: integer("generated_at").notNull(),
});

export type User = typeof users.$inferSelect;
export type SkillMasteryRow = typeof skillMastery.$inferSelect;

/**
 * "Xabar berish": a learner flagged a tutor answer (src/app/api/report, /dev/reports).
 * NO personal data: no user id, nickname, IP or voice — only what the tutor said and why it was flagged.
 */
export const aiReports = sqliteTable(
  "ai_reports",
  {
    id: text("id").primaryKey(),
    createdAt: integer("created_at").notNull(),
    kind: text("kind").notNull(), // lesson | note (answer to a learner's question) | practice
    skillId: text("skill_id").notNull(),
    segmentId: text("segment_id"),
    answerLogId: integer("answer_log_id"), // answer_log.id of a live answer (note), when found
    source: text("source"), // pinned / interrupt-cache / llm / mock / demo / practice …
    tutor: text("tutor"),
    question: text("question"),
    answer: text("answer").notNull(),
    reason: text("reason").notNull(), // math | unclear | offtopic | inappropriate
    comment: text("comment"),
  },
  (t) => [index("ai_reports_created_idx").on(t.createdAt)],
);
export type AiReportRow = typeof aiReports.$inferSelect;

// ── v4 progress layer (To2-progress, src/lib/progress/**). Mirrors drizzle/0002_progress_v4.sql. ──────────────────
// Kids' privacy: no names, phones, e-mails, IPs or device ids here — only learning counters, preferences and dates.

/** One row per learner: goal + reminder preferences, server-side streak (with best = "Rekord"), combo (race_wins / tower_best: game counters, unused — dropped by migration 0003). */
export const progressProfile = sqliteTable("progress_profile", {
  userId: text("user_id").primaryKey(),
  goalId: text("goal_id").notNull().default("medium"), // light | medium | serious | intense (src/lib/progress/goal.ts)
  reminderOn: integer("reminder_on", { mode: "boolean" }).notNull().default(false),
  reminderTime: text("reminder_time").notNull().default("19:00"), // "HH:MM", Tashkent time
  reminderPermission: text("reminder_permission").notNull().default("unknown"), // unknown | granted | denied | later
  avatarColor: text("avatar_color").notNull().default("brand"),
  withParent: integer("with_parent", { mode: "boolean" }).notNull().default(true),
  streakCurrent: integer("streak_current").notNull().default(0),
  streakBest: integer("streak_best").notNull().default(0),
  streakLastDay: text("streak_last_day"), // YYYY-MM-DD, Asia/Tashkent
  comboCurrent: integer("combo_current").notNull().default(0),
  comboBest: integer("combo_best").notNull().default(0),
  raceWins: integer("race_wins").notNull().default(0),
  towerBest: integer("tower_best").notNull().default(0),
  version: integer("version").notNull().default(0), // compare-and-swap counter
  createdAt: integer("created_at").notNull(),
  updatedAt: integer("updated_at").notNull(),
});

/** Per learner per Tashkent day: XP, active time, answers, lessons, goal reached / shown. Feeds goal, streak week, parent chart. */
export const dailyActivity = sqliteTable(
  "daily_activity",
  {
    userId: text("user_id").notNull(),
    day: text("day").notNull(), // YYYY-MM-DD, Asia/Tashkent
    xp: integer("xp").notNull().default(0),
    activeMs: integer("active_ms").notNull().default(0),
    answers: integer("answers").notNull().default(0),
    correct: integer("correct").notNull().default(0),
    lessons: integer("lessons").notNull().default(0),
    goalDoneAt: integer("goal_done_at"),
    goalShownAt: integer("goal_shown_at"),
    eventKeys: text("event_keys").notNull().default("[]"), // last idempotency keys (double-submit guard)
    version: integer("version").notNull().default(0),
    updatedAt: integer("updated_at").notNull(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.day] })],
);

/** Unlocked badges with dates (catalogue: src/lib/progress/achievements.ts). */
export const achievements = sqliteTable(
  "achievements",
  {
    userId: text("user_id").notNull(),
    badgeId: text("badge_id").notNull(),
    unlockedAt: integer("unlocked_at").notNull(),
    seenAt: integer("seen_at"),
  },
  (t) => [primaryKey({ columns: [t.userId, t.badgeId] })],
);

/** Parent PIN: PBKDF2 hash + salt only (never the PIN) and the attempt lockout. */
export const parentPins = sqliteTable("parent_pins", {
  userId: text("user_id").primaryKey(),
  hash: text("hash").notNull(),
  salt: text("salt").notNull(),
  iterations: integer("iterations").notNull(),
  failed: integer("failed").notNull().default(0),
  lockedUntil: integer("locked_until"),
  createdAt: integer("created_at").notNull(),
  updatedAt: integer("updated_at").notNull(),
});

/** Missed questions for spaced review (Leitner boxes, src/lib/progress/review.ts). */
export const reviewItems = sqliteTable(
  "review_items",
  {
    id: text("id").primaryKey(),
    userId: text("user_id").notNull(),
    itemKey: text("item_key").notNull(),
    skillId: text("skill_id").notNull(),
    question: text("question").notNull(),
    given: text("given").notNull(),
    answer: text("answer").notNull(),
    expectJson: text("expect_json").notNull(),
    box: integer("box").notNull().default(0),
    dueAt: integer("due_at").notNull(),
    lapses: integer("lapses").notNull().default(0),
    reps: integer("reps").notNull().default(0),
    doneAt: integer("done_at"),
    createdAt: integer("created_at").notNull(),
    updatedAt: integer("updated_at").notNull(),
  },
  (t) => [uniqueIndex("review_items_user_key_idx").on(t.userId, t.itemKey), index("review_items_due_idx").on(t.userId, t.doneAt, t.dueAt)],
);
