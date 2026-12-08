-- Accounts (owner decisions 8 Dec 2026, docs/plan/registration/plan.md): each child has an account (1:1 with users), sessions in D1
-- (hashed tokens), under-16 parent consent, email-verify / reset / OAuth-state tokens (hashed), audit (hashes only), durable rate
-- limits, guest merges. Additive only: new tables, nothing changed or deleted. Mirrored in src/db/authDdl.ts (bootstrap).
-- Local: pnpm wrangler d1 migrations apply to2 --local. Remote ONLY at release time with the owner's OK.
CREATE TABLE `accounts` (
	`user_id` text PRIMARY KEY NOT NULL,
	`email` text,
	`email_verified_at` integer,
	`pw_hash` text,
	`pw_salt` text,
	`pw_iter` integer,
	`google_sub` text,
	`display_name` text NOT NULL,
	`birth_year` integer NOT NULL,
	`consent_status` text DEFAULT 'not_needed' NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`last_login_at` integer
);
--> statement-breakpoint
CREATE UNIQUE INDEX `accounts_email_idx` ON `accounts` (`email`);--> statement-breakpoint
CREATE UNIQUE INDEX `accounts_google_idx` ON `accounts` (`google_sub`);--> statement-breakpoint
CREATE TABLE `auth_audit` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`at` integer NOT NULL,
	`user_hash` text NOT NULL,
	`event` text NOT NULL,
	`detail` text
);
--> statement-breakpoint
CREATE INDEX `auth_audit_user_idx` ON `auth_audit` (`user_hash`,`at`);--> statement-breakpoint
CREATE TABLE `auth_throttle` (
	`key` text PRIMARY KEY NOT NULL,
	`window_start` integer NOT NULL,
	`n` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `auth_tokens` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text,
	`purpose` text NOT NULL,
	`email` text,
	`data` text,
	`created_at` integer NOT NULL,
	`expires_at` integer NOT NULL,
	`used_at` integer
);
--> statement-breakpoint
CREATE INDEX `auth_tokens_user_idx` ON `auth_tokens` (`user_id`,`purpose`);--> statement-breakpoint
CREATE TABLE `merges` (
	`guest_id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`at` integer NOT NULL,
	`summary` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `parent_consents` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`parent_email` text NOT NULL,
	`token_hash` text NOT NULL,
	`status` text DEFAULT 'pending' NOT NULL,
	`policy_version` text NOT NULL,
	`created_at` integer NOT NULL,
	`expires_at` integer NOT NULL,
	`decided_at` integer
);
--> statement-breakpoint
CREATE UNIQUE INDEX `parent_consents_token_idx` ON `parent_consents` (`token_hash`);--> statement-breakpoint
CREATE INDEX `parent_consents_user_idx` ON `parent_consents` (`user_id`,`created_at`);--> statement-breakpoint
CREATE TABLE `sessions` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`kind` text DEFAULT 'guest' NOT NULL,
	`install_id` text,
	`created_at` integer NOT NULL,
	`expires_at` integer NOT NULL,
	`revoked_at` integer
);
--> statement-breakpoint
CREATE INDEX `sessions_user_idx` ON `sessions` (`user_id`);