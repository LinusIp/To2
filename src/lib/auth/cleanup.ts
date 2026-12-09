// Opportunistic cleanup of dead auth rows (no cron, no KV): on about 1 in 50 auth POSTs, delete at most SWEEP_LIMIT rows per
// table of expired or revoked sessions, used or expired single-use tokens, and rate-limit rows whose window has ended. Each
// delete is bounded, so a big backlog drains over many requests instead of slowing one; the route never waits for it.
import type { SqlDb } from "@/lib/progress/server";
import { MAX_WINDOW_SEC } from "./throttle";

export const SWEEP_ODDS = 1 / 50;
export const SWEEP_LIMIT = 200;

export interface SweepResult {
  sessions: number;
  tokens: number;
  throttle: number;
}

/** Delete up to `limit` dead rows per table. Times: sessions/tokens in ms, throttle windows in seconds. */
export async function sweepExpired(db: SqlDb, now = Date.now(), limit = SWEEP_LIMIT): Promise<SweepResult> {
  const deadThrottle = Math.floor(now / 1000) - MAX_WINDOW_SEC;
  const [s, t, th] = await db.batch([
    db.prepare("DELETE FROM sessions WHERE id IN (SELECT id FROM sessions WHERE expires_at <= ? OR revoked_at IS NOT NULL LIMIT ?)").bind(now, limit),
    db.prepare("DELETE FROM auth_tokens WHERE id IN (SELECT id FROM auth_tokens WHERE expires_at <= ? OR used_at IS NOT NULL LIMIT ?)").bind(now, limit),
    db.prepare("DELETE FROM auth_throttle WHERE key IN (SELECT key FROM auth_throttle WHERE window_start < ? LIMIT ?)").bind(deadThrottle, limit),
  ]);
  const n = (r: unknown) => (r as { meta?: { changes?: number } })?.meta?.changes ?? 0;
  return { sessions: n(s), tokens: n(t), throttle: n(th) };
}

/**
 * Maybe start a sweep for this request without delaying it: next/server's after() (→ the Worker's waitUntil) keeps it alive
 * past the response; where that isn't available (tests) it simply runs in the background. Errors are only logged.
 */
export function maybeSweep(getDb: () => Promise<SqlDb>, rand: () => number = Math.random): Promise<SweepResult | null> | null {
  if (rand() >= SWEEP_ODDS) return null;
  const job = getDb()
    .then((db) => sweepExpired(db))
    .catch((e) => {
      console.warn(`[auth] cleanup failed: ${(e as Error).message}`);
      return null;
    });
  void import("next/server").then((m) => m.after(job)).catch(() => {});
  return job;
}
