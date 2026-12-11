// Durable rate limits for login, sign-up, password reset and consent emails, in the D1 table auth_throttle (never Workers KV:
// 1,000 writes/day). Unlike the in-memory rateLimit() in src/lib/server/session.ts, every Worker isolate sees the same
// counter, so password guessing can't be spread over isolates. Keys are SHA-256 hashes of "bucket:id": no raw IP or email
// is stored. One upsert per check; old windows are simply overwritten.
import type { SqlDb } from "@/lib/progress/server";
import { sha256 } from "./crypto";

export interface Limit {
  limit: number;
  windowSec: number;
}

/**
 * The limits (docs/plan/registration/plan.md §5). Logins: the strict counter is per email AND IP, so a stranger guessing at a
 * child's email can't lock the child out on the child's own network; a loose per-email cap across all IPs still stops
 * distributed guessing (it can be filled by a large botnet — the price of not having a plain per-email lockout).
 */
export const LIMITS = {
  loginIp: { limit: 20, windowSec: 15 * 60 },
  loginEmailIp: { limit: 8, windowSec: 15 * 60 },
  loginEmailAll: { limit: 50, windowSec: 15 * 60 },
  signupIp: { limit: 10, windowSec: 60 * 60 },
  // Google-only sign-in starts (no email is sent; Google itself checks the person). Loose, because a whole class behind one
  // school IP onboards at once: 120 / hour still stops a script filling auth_tokens with OAuth states.
  googleIp: { limit: 120, windowSec: 60 * 60 },
  resetEmail: { limit: 3, windowSec: 60 * 60 },
  resetIp: { limit: 10, windowSec: 60 * 60 },
  consentUser: { limit: 3, windowSec: 24 * 60 * 60 },
} as const satisfies Record<string, Limit>;

export type Bucket = keyof typeof LIMITS;

/** Count one attempt; ok = still within the limit. retryAfterSec = when this window ends. */
export async function hit(db: SqlDb, bucket: Bucket, id: string, now = Date.now()): Promise<{ ok: boolean; retryAfterSec: number }> {
  const { limit, windowSec } = LIMITS[bucket];
  const nowSec = Math.floor(now / 1000);
  const win = nowSec - (nowSec % windowSec);
  const key = await sha256(`${bucket}:${id}`);
  const row = await db
    .prepare(
      "INSERT INTO auth_throttle (key, window_start, n) VALUES (?, ?, 1) ON CONFLICT(key) DO UPDATE SET n = CASE WHEN auth_throttle.window_start = excluded.window_start THEN auth_throttle.n + 1 ELSE 1 END, window_start = excluded.window_start RETURNING n",
    )
    .bind(key, win)
    .first<{ n: number }>();
  const n = row?.n ?? 1;
  return { ok: n <= limit, retryAfterSec: win + windowSec - nowSec };
}

/** Check several buckets; all are counted (so one can't be probed without the other), the first refusal wins. */
export async function hitAll(db: SqlDb, checks: [Bucket, string][], now = Date.now()): Promise<{ ok: boolean; retryAfterSec: number }> {
  let out = { ok: true, retryAfterSec: 0 };
  for (const [b, id] of checks) {
    const r = await hit(db, b, id, now);
    if (!r.ok && out.ok) out = r;
  }
  return out;
}

/** The longest window above: a throttle row older than this is dead whatever its bucket (src/lib/auth/cleanup.ts). */
export const MAX_WINDOW_SEC = Math.max(...Object.values(LIMITS).map((l) => l.windowSec));

/** The id of the strict login counter. */
export const emailIpId = (email: string, ip: string) => `${email}|${ip}`;

/** Forget a bucket (e.g. the per-email login counter after a right password). */
export async function clearHits(db: SqlDb, bucket: Bucket, id: string): Promise<void> {
  await db.prepare("DELETE FROM auth_throttle WHERE key = ?").bind(await sha256(`${bucket}:${id}`)).run();
}
