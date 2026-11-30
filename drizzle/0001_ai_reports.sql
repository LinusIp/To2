-- "Xabar berish" (P6): flagged tutor answers. No personal data. IF NOT EXISTS: src/db/client.ts bootstraps the same table.
-- Apply at release time only (orchestrator): pnpm wrangler d1 execute to2 --remote --file drizzle/0001_ai_reports.sql --yes
CREATE TABLE IF NOT EXISTS `ai_reports` (
	`id` text PRIMARY KEY NOT NULL,
	`created_at` integer NOT NULL,
	`kind` text NOT NULL,
	`skill_id` text NOT NULL,
	`segment_id` text,
	`answer_log_id` integer,
	`source` text,
	`tutor` text,
	`question` text,
	`answer` text NOT NULL,
	`reason` text NOT NULL,
	`comment` text
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `ai_reports_created_idx` ON `ai_reports` (`created_at`);