import { drizzle } from "drizzle-orm/d1";
import * as schema from "./schema";
import { getEnv } from "@/lib/env";
import { PROGRESS_DDL } from "./progressDdl";
import { AUTH_DDL } from "./authDdl";

// Idempotent bootstrap so a fresh D1 (local or remote) works even before
// `drizzle/` migrations are applied. Mirrors drizzle/0000_init.sql (+ 0001_ai_reports.sql, 0002_progress_v4.sql, 0004_accounts.sql).
const BOOTSTRAP = [
  `CREATE TABLE IF NOT EXISTS users (id text PRIMARY KEY NOT NULL, nickname text NOT NULL, grade integer NOT NULL, character_id text DEFAULT 'blokbek' NOT NULL, xp integer DEFAULT 0 NOT NULL, streak_days integer DEFAULT 0 NOT NULL, last_active_at integer NOT NULL, created_at integer NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS skill_mastery (user_id text NOT NULL, skill_id text NOT NULL, p_mastery real NOT NULL, attempts integer DEFAULT 0 NOT NULL, correct integer DEFAULT 0 NOT NULL, updated_at integer NOT NULL, PRIMARY KEY(user_id, skill_id))`,
  `CREATE TABLE IF NOT EXISTS attempts (id text PRIMARY KEY NOT NULL, user_id text NOT NULL, skill_id text NOT NULL, problem_json text NOT NULL, answer text NOT NULL, is_correct integer NOT NULL, hint_used integer DEFAULT false NOT NULL, ms_taken integer, created_at integer NOT NULL)`,
  `CREATE INDEX IF NOT EXISTS attempts_user_idx ON attempts (user_id, created_at)`,
  `CREATE TABLE IF NOT EXISTS lessons (id text PRIMARY KEY NOT NULL, user_id text NOT NULL, skill_id text NOT NULL, started_at integer NOT NULL, finished_at integer, segments_json text)`,
  `CREATE TABLE IF NOT EXISTS roadmaps (user_id text PRIMARY KEY NOT NULL, nodes_json text NOT NULL, generated_at integer NOT NULL)`,
  // key-value store (sessions, caches, TTS audio): KV allows only 1,000 writes/day on our plan, D1 100,000
  `CREATE TABLE IF NOT EXISTS kv_store (key text PRIMARY KEY NOT NULL, value blob NOT NULL, mime text, expires_at integer)`,
  // VoiceLab TTS spend, one row per synthesized clip (src/lib/server/credits.ts)
  `CREATE TABLE IF NOT EXISTS credits_log (id integer PRIMARY KEY AUTOINCREMENT, at integer NOT NULL, day text NOT NULL, tutor text NOT NULL, source text NOT NULL, model text NOT NULL, chars integer NOT NULL, credits real NOT NULL, text text)`,
  `CREATE INDEX IF NOT EXISTS credits_day_idx ON credits_log (day)`,
  // which path answered each live question (src/lib/server/answerLog.ts, /dev/answers)
  `CREATE TABLE IF NOT EXISTS answer_log (id integer PRIMARY KEY AUTOINCREMENT, at integer NOT NULL, user_id text NOT NULL, skill text NOT NULL, tutor text NOT NULL, step integer NOT NULL, question text NOT NULL, cache_key text NOT NULL, source text NOT NULL, reason text NOT NULL, display text NOT NULL, segments integer NOT NULL, ms integer NOT NULL)`,
  `CREATE INDEX IF NOT EXISTS answer_log_user_idx ON answer_log (user_id, id)`,
  // "Xabar berish": flagged tutor answers, NO personal data (src/lib/server/reports.ts, /dev/reports). Mirrors drizzle/0001_ai_reports.sql
  `CREATE TABLE IF NOT EXISTS ai_reports (id text PRIMARY KEY NOT NULL, created_at integer NOT NULL, kind text NOT NULL, skill_id text NOT NULL, segment_id text, answer_log_id integer, source text, tutor text, question text, answer text NOT NULL, reason text NOT NULL, comment text)`,
  `CREATE INDEX IF NOT EXISTS ai_reports_created_idx ON ai_reports (created_at)`,
  // v4 progress layer (src/lib/progress/**). Mirrors drizzle/0002_progress_v4.sql
  ...PROGRESS_DDL,
  // accounts, sessions, consent, tokens, audit, throttle, merges (src/lib/auth/**). Mirrors drizzle/0004_accounts.sql
  ...AUTH_DDL,
];

let bootstrapped: Promise<void> | null = null;

export async function getDb() {
  const env = getEnv();
  if (!bootstrapped) {
    bootstrapped = env.DB.batch(BOOTSTRAP.map((s) => env.DB.prepare(s)))
      .then(() => undefined)
      .catch((e) => {
        bootstrapped = null;
        throw e;
      });
  }
  await bootstrapped;
  return drizzle(env.DB, { schema });
}

export { schema };
