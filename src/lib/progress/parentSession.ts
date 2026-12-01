// Parent panel session: after a right PIN the browser gets a short-lived HttpOnly cookie (to2_parent). The token maps
// to the learner id in the D1 store (src/lib/server/store.ts — never KV), and is only valid together with that
// learner's own session cookie. Server-only.
import { storeDelete, storeGetText, storePut } from "@/lib/server/store";

const COOKIE = "to2_parent";
export const PARENT_TTL_SEC = 15 * 60;

const readToken = (req: Request): string | null => {
  const m = (req.headers.get("cookie") ?? "").match(new RegExp(`(?:^|;\s*)${COOKIE}=([A-Za-z0-9-]{20,})`));
  return m ? m[1] : null;
};

const cookie = (req: Request, value: string, maxAge: number) => {
  const secure = new URL(req.url).protocol === "https:" ? "; Secure" : "";
  return `${COOKIE}=${value}; Path=/api/parent; HttpOnly; SameSite=Strict; Max-Age=${maxAge}${secure}`;
};

/** Open a parent session for this learner; returns the Set-Cookie value. */
export async function openParentSession(req: Request, userId: string): Promise<string> {
  const token = crypto.randomUUID();
  await storePut(`parent:${token}`, userId, { ttlSec: PARENT_TTL_SEC });
  return cookie(req, token, PARENT_TTL_SEC);
}

export async function parentUnlocked(req: Request, userId: string): Promise<boolean> {
  const t = readToken(req);
  return !!t && (await storeGetText(`parent:${t}`)) === userId;
}

export async function closeParentSession(req: Request): Promise<string> {
  const t = readToken(req);
  if (t) await storeDelete(`parent:${t}`);
  return cookie(req, "", 0);
}
