-- Games removed (chore/focus-core-tutor): the game counters and the games' stored data.
-- NOT APPLIED. Apply only at release time, with the user's OK, and only AFTER the code without games is live
-- (the old code still writes race_wins / tower_best): pnpm wrangler d1 execute to2 --remote --file drizzle/0003_drop_games.sql --yes
-- Deletes data: the retired badges (Quruvchi, Tezkor) and the per-learner game records (games:best:*, games:race:*).
-- Not idempotent (DROP COLUMN fails the second time); run it once.
ALTER TABLE `progress_profile` DROP COLUMN `race_wins`;--> statement-breakpoint
ALTER TABLE `progress_profile` DROP COLUMN `tower_best`;--> statement-breakpoint
DELETE FROM `achievements` WHERE `badge_id` IN ('builder', 'fast');--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `kv_store` (`key` text PRIMARY KEY NOT NULL, `value` blob NOT NULL, `mime` text, `expires_at` integer);--> statement-breakpoint
DELETE FROM `kv_store` WHERE `key` LIKE 'games:%';
