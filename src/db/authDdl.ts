// Accounts, sessions, parent consent, email/reset tokens, audit, throttle and merges (src/lib/auth/**). Idempotent: bootstrapped
// by src/db/client.ts on a fresh D1 before migrations run. Mirrors drizzle/0004_accounts.sql; src/lib/auth/store.test.ts checks
// that both create the same tables, columns and indexes.
//
// Kids' privacy: the account row is the only place with an email or a birth year. Tokens are stored as SHA-256 hashes only.
// The audit keeps hashes, never a plain user id or email, so it can outlive a deleted account without personal data.
export const AUTH_DDL: readonly string[] = [
  // 1:1 with users (the guest keeps its id). email lowercased; NULL for Google-only logins without an email.
  `CREATE TABLE IF NOT EXISTS accounts (user_id text PRIMARY KEY NOT NULL, email text, email_verified_at integer, pw_hash text, pw_salt text, pw_iter integer, google_sub text, display_name text NOT NULL, birth_year integer NOT NULL, consent_status text DEFAULT 'not_needed' NOT NULL, created_at integer NOT NULL, updated_at integer NOT NULL, last_login_at integer)`,
  `CREATE UNIQUE INDEX IF NOT EXISTS accounts_email_idx ON accounts (email)`,
  `CREATE UNIQUE INDEX IF NOT EXISTS accounts_google_idx ON accounts (google_sub)`,
  // one row per device login; id = SHA-256(cookie token). kind: guest | account. install_id: the device's random id (no PII)
  `CREATE TABLE IF NOT EXISTS sessions (id text PRIMARY KEY NOT NULL, user_id text NOT NULL, kind text DEFAULT 'guest' NOT NULL, install_id text, created_at integer NOT NULL, expires_at integer NOT NULL, revoked_at integer)`,
  `CREATE INDEX IF NOT EXISTS sessions_user_idx ON sessions (user_id)`,
  // under-16 consent requests. status: pending | granted | denied | expired | replaced
  `CREATE TABLE IF NOT EXISTS parent_consents (id text PRIMARY KEY NOT NULL, user_id text NOT NULL, parent_email text NOT NULL, token_hash text NOT NULL, status text DEFAULT 'pending' NOT NULL, policy_version text NOT NULL, created_at integer NOT NULL, expires_at integer NOT NULL, decided_at integer)`,
  `CREATE UNIQUE INDEX IF NOT EXISTS parent_consents_token_idx ON parent_consents (token_hash)`,
  `CREATE INDEX IF NOT EXISTS parent_consents_user_idx ON parent_consents (user_id, created_at)`,
  // single-use links. purpose: verify_email | reset_password | oauth_state. data: small JSON (e.g. the profile typed before Google)
  `CREATE TABLE IF NOT EXISTS auth_tokens (id text PRIMARY KEY NOT NULL, user_id text, purpose text NOT NULL, email text, data text, created_at integer NOT NULL, expires_at integer NOT NULL, used_at integer)`,
  `CREATE INDEX IF NOT EXISTS auth_tokens_user_idx ON auth_tokens (user_id, purpose)`,
  // consent + deletion evidence, hashes only
  `CREATE TABLE IF NOT EXISTS auth_audit (id integer PRIMARY KEY AUTOINCREMENT NOT NULL, at integer NOT NULL, user_hash text NOT NULL, event text NOT NULL, detail text)`,
  `CREATE INDEX IF NOT EXISTS auth_audit_user_idx ON auth_audit (user_hash, at)`,
  // durable fixed-window rate limits (key = hash of bucket + ip/email)
  `CREATE TABLE IF NOT EXISTS auth_throttle (key text PRIMARY KEY NOT NULL, window_start integer NOT NULL, n integer NOT NULL)`,
  // guest → account merges (a retry is a no-op)
  `CREATE TABLE IF NOT EXISTS merges (guest_id text PRIMARY KEY NOT NULL, user_id text NOT NULL, at integer NOT NULL, summary text NOT NULL)`,
];
