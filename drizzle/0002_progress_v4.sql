-- v4 progress layer (To2-progress): goal/reminder prefs, server-side streak + best, daily activity, badges, parent PIN
-- (hash only), spaced review queue. No personal data. IF NOT EXISTS: src/db/client.ts bootstraps the same tables.
-- Apply at release time only (orchestrator): pnpm wrangler d1 execute to2 --remote --file drizzle/0002_progress_v4.sql --yes
CREATE TABLE IF NOT EXISTS `achievements` (
	`user_id` text NOT NULL,
	`badge_id` text NOT NULL,
	`unlocked_at` integer NOT NULL,
	`seen_at` integer,
	PRIMARY KEY(`user_id`, `badge_id`)
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `daily_activity` (
	`user_id` text NOT NULL,
	`day` text NOT NULL,
	`xp` integer DEFAULT 0 NOT NULL,
	`active_ms` integer DEFAULT 0 NOT NULL,
	`answers` integer DEFAULT 0 NOT NULL,
	`correct` integer DEFAULT 0 NOT NULL,
	`lessons` integer DEFAULT 0 NOT NULL,
	`goal_done_at` integer,
	`goal_shown_at` integer,
	`event_keys` text DEFAULT '[]' NOT NULL,
	`version` integer DEFAULT 0 NOT NULL,
	`updated_at` integer NOT NULL,
	PRIMARY KEY(`user_id`, `day`)
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `parent_pins` (
	`user_id` text PRIMARY KEY NOT NULL,
	`hash` text NOT NULL,
	`salt` text NOT NULL,
	`iterations` integer NOT NULL,
	`failed` integer DEFAULT 0 NOT NULL,
	`locked_until` integer,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `progress_profile` (
	`user_id` text PRIMARY KEY NOT NULL,
	`goal_id` text DEFAULT 'medium' NOT NULL,
	`reminder_on` integer DEFAULT false NOT NULL,
	`reminder_time` text DEFAULT '19:00' NOT NULL,
	`reminder_permission` text DEFAULT 'unknown' NOT NULL,
	`avatar_color` text DEFAULT 'brand' NOT NULL,
	`with_parent` integer DEFAULT true NOT NULL,
	`streak_current` integer DEFAULT 0 NOT NULL,
	`streak_best` integer DEFAULT 0 NOT NULL,
	`streak_last_day` text,
	`combo_current` integer DEFAULT 0 NOT NULL,
	`combo_best` integer DEFAULT 0 NOT NULL,
	`race_wins` integer DEFAULT 0 NOT NULL,
	`tower_best` integer DEFAULT 0 NOT NULL,
	`version` integer DEFAULT 0 NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `review_items` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`item_key` text NOT NULL,
	`skill_id` text NOT NULL,
	`question` text NOT NULL,
	`given` text NOT NULL,
	`answer` text NOT NULL,
	`expect_json` text NOT NULL,
	`box` integer DEFAULT 0 NOT NULL,
	`due_at` integer NOT NULL,
	`lapses` integer DEFAULT 0 NOT NULL,
	`reps` integer DEFAULT 0 NOT NULL,
	`done_at` integer,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS `review_items_user_key_idx` ON `review_items` (`user_id`,`item_key`);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `review_items_due_idx` ON `review_items` (`user_id`,`done_at`,`due_at`);