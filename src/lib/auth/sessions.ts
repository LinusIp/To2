// Device sessions in D1 (table `sessions`). The cookie holds a random 32-byte token; the row id is SHA-256(token), so the
// table alone opens nothing. Indexed by user_id, so "log out everywhere", a password reset and account deletion can end every
// device at once (impossible with the old `sess:<uuid>` kv_store keys, which src/lib/server/session.ts still reads).
import type { SqlDb } from "@/lib/progress/server";
import { randomToken, sha256 } from "./crypto";

export const SESSION_TTL_SEC = 60 * 60 * 24 * 180; // 180 days, as before

export type SessionKind = "guest" | "account";

const INSTALL_RE = /^[A-Za-z0-9_-]{8,64}$/;
export const cleanInstallId = (v: unknown): string | null => (typeof v === "string" && INSTALL_RE.test(v) ? v : null);

/** New session row; returns the raw token for the cookie. */
export async function createSessionRow(db: SqlDb, userId: string, kind: SessionKind, installId: string | null, now = Date.now()): Promise<string> {
  const token = randomToken();
  await db
    .prepare("INSERT INTO sessions (id, user_id, kind, install_id, created_at, expires_at) VALUES (?, ?, ?, ?, ?, ?)")
    .bind(await sha256(token), userId, kind, installId, now, now + SESSION_TTL_SEC * 1000)
    .run();
  return token;
}

export async function sessionUser(db: SqlDb, token: string, now = Date.now()): Promise<{ userId: string; kind: SessionKind } | null> {
  const r = await db
    .prepare("SELECT user_id, kind FROM sessions WHERE id = ? AND revoked_at IS NULL AND expires_at > ?")
    .bind(await sha256(token), now)
    .first<{ user_id: string; kind: SessionKind }>();
  return r ? { userId: r.user_id, kind: r.kind } : null;
}

export async function deleteSessionRow(db: SqlDb, token: string): Promise<void> {
  await db.prepare("DELETE FROM sessions WHERE id = ?").bind(await sha256(token)).run();
}

/** End every device of a learner (optionally keeping the current one). Returns how many were ended. */
export async function revokeAllSessions(db: SqlDb, userId: string, keepToken?: string | null): Promise<number> {
  const keep = keepToken ? await sha256(keepToken) : "";
  const r = await db.prepare("DELETE FROM sessions WHERE user_id = ? AND id <> ?").bind(userId, keep).run();
  return r.meta.changes ?? 0;
}
