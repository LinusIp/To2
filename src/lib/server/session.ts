// Sessions: a random token in the HttpOnly cookie `to2_sid` → D1 `sessions` row (id = SHA-256(token)) → user id.
// Guests and accounts share the cookie; the row's `kind` says which (src/lib/auth/sessions.ts).
// Old guest cookies (a UUID, stored as `sess:<uuid>` in kv_store / KV before Dec 2026) still work: they are read as before and
// replaced by a new-style session when the learner signs up or logs in.
import { getEnv } from "@/lib/env";
import { authDb } from "@/lib/auth/db";
import { cleanInstallId, createSessionRow, deleteSessionRow, sessionUser, SESSION_TTL_SEC, type SessionKind } from "@/lib/auth/sessions";
import { storeDelete, storeGetText } from "./store";

const COOKIE = "to2_sid";
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function readSid(req: Request): string | null {
  const c = req.headers.get("cookie") ?? "";
  const m = c.match(new RegExp(`(?:^|;\\s*)${COOKIE}=([A-Za-z0-9_-]{20,100})`));
  return m ? m[1] : null;
}

export interface CurrentSession {
  userId: string;
  kind: SessionKind;
  /** the raw cookie value (to keep this device when logging out the others) */
  token: string;
  /** an old `sess:<uuid>` guest cookie */
  legacy: boolean;
}

export async function currentSession(req: Request): Promise<CurrentSession | null> {
  const sid = readSid(req);
  if (!sid) return null;
  try {
    const s = await sessionUser(await authDb(), sid);
    if (s) return { ...s, token: sid, legacy: false };
  } catch (e) {
    console.warn("[session] read failed", (e as Error).message);
  }
  if (!UUID_RE.test(sid)) return null;
  const userId = await storeGetText(`sess:${sid}`); // D1 kv_store, then KV (sessions created before the switch)
  return userId ? { userId, kind: "guest", token: sid, legacy: true } : null;
}

export async function userIdFor(req: Request): Promise<string | null> {
  return (await currentSession(req))?.userId ?? null;
}

export const installIdOf = (req: Request) => cleanInstallId(req.headers.get("x-install-id"));

const cookieFor = (token: string, req: Request) => {
  const secure = new URL(req.url).protocol === "https:" ? "; Secure" : "";
  return `${COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${SESSION_TTL_SEC}${secure}`;
};

/** Create a session for a user; returns the Set-Cookie header value. */
export async function createSession(userId: string, req: Request, kind: SessionKind = "guest"): Promise<string> {
  const token = await createSessionRow(await authDb(), userId, kind, installIdOf(req));
  return cookieFor(token, req);
}

/** End this device's session (row or old kv entry); returns the clearing Set-Cookie value. */
export async function destroySession(req: Request): Promise<string> {
  const sid = readSid(req);
  if (sid) {
    if (UUID_RE.test(sid)) {
      await storeDelete(`sess:${sid}`);
      await getEnv().KV.delete(`sess:${sid}`).catch(() => {});
    } else {
      await deleteSessionRow(await authDb(), sid).catch((e) => console.warn("[session] delete failed", (e as Error).message));
    }
  }
  return `${COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`;
}

export const json = (data: unknown, init: ResponseInit & { cookie?: string } = {}) => {
  const headers = new Headers(init.headers);
  headers.set("content-type", "application/json; charset=utf-8");
  headers.set("cache-control", "no-store");
  if (init.cookie) headers.append("set-cookie", init.cookie);
  return new Response(JSON.stringify(data), { ...init, headers });
};

export const bad = (message: string, status = 400) => json({ error: message }, { status });

/**
 * Very small fixed-window rate limit (per user/ip + bucket), in memory per Worker isolate.
 * It used to write a KV counter on EVERY request, which used up KV's 1,000 writes/day. Per-isolate
 * counting is looser (each isolate counts on its own) but enough to stop a runaway client.
 * Login / sign-up / reset use the durable D1 limits in src/lib/auth/throttle.ts instead.
 */
const buckets = new Map<string, { win: number; n: number }>();
export async function rateLimit(key: string, limit: number, windowSec = 60): Promise<boolean> {
  const win = Math.floor(Date.now() / 1000 / windowSec);
  const b = buckets.get(key);
  if (!b || b.win !== win) {
    if (buckets.size > 5000) buckets.clear();
    buckets.set(key, { win, n: 1 });
    return true;
  }
  if (b.n >= limit) return false;
  b.n++;
  return true;
}

export function clientKey(req: Request, userId: string | null) {
  return userId ?? req.headers.get("cf-connecting-ip") ?? "anon";
}
