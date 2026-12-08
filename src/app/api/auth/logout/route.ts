// POST /api/auth/logout — { everywhere?: boolean }. This device: the session ends, the cookie is cleared (the app goes back to
// the welcome screen; progress stays in the account). everywhere: every OTHER device is logged out too, this one stays.
import { z } from "zod";
import { currentSession, destroySession, json } from "@/lib/server/session";
import { authDb } from "@/lib/auth/db";
import { getAccount } from "@/lib/auth/accounts";
import { revokeAllSessions } from "@/lib/auth/sessions";
import { fail, readJson, refuseCrossSite } from "@/lib/auth/http";
import { ax } from "@/i18n/uz-auth";

const Body = z.object({ everywhere: z.boolean().optional() }).nullable();

export async function POST(req: Request) {
  const refused = refuseCrossSite(req);
  if (refused) return refused;
  const b = Body.safeParse(await readJson(req));
  const cur = await currentSession(req);
  if (!cur) return json({ ok: true });
  const db = await authDb();
  // a guest has nothing to log back into: logging out would lose its progress, so only accounts may
  if (!(await getAccount(db, cur.userId))) return fail("not-logged-in", ax.errors.notLoggedIn, 401);
  if (b.success && b.data?.everywhere) {
    const ended = await revokeAllSessions(db, cur.userId, cur.token);
    return json({ ok: true, ended });
  }
  return json({ ok: true }, { cookie: await destroySession(req) });
}
