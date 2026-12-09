// POST /api/auth/login — email + password. A guest on this device is merged into the account (src/lib/auth/merge.ts).
// Durable limits per 15 min: 20 tries per IP, 8 per email+IP, 50 per email across all IPs (src/lib/auth/throttle.ts). The same answer for "no such email" and "wrong password".
import { z } from "zod";
import { json } from "@/lib/server/session";
import { authDb } from "@/lib/auth/db";
import { normalizeEmail } from "@/lib/auth/crypto";
import { liveAccount, loginWithPassword } from "@/lib/auth/accounts";
import { clearHits, emailIpId } from "@/lib/auth/throttle";
import { fail, ipOf, readJson, refuseCrossSite, throttled } from "@/lib/auth/http";
import { loginDevice } from "@/lib/auth/flow";
import { ax } from "@/i18n/uz-auth";

const Body = z.object({ email: z.string(), password: z.string() });

export async function POST(req: Request) {
  const refused = refuseCrossSite(req);
  if (refused) return refused;
  const parsed = Body.safeParse(await readJson(req));
  if (!parsed.success) return fail("bad-body", ax.errors.generic);
  const email = normalizeEmail(parsed.data.email);
  if (!email) return fail("login", ax.errors.login, 401);
  const ip = ipOf(req);
  const limited = await throttled([
    ["loginIp", ip],
    ["loginEmailIp", emailIpId(email, ip)],
    ["loginEmailAll", email],
  ]);
  if (limited) return limited;
  const db = await authDb();
  const acc = await loginWithPassword(db, email, parsed.data.password);
  if (!acc) return fail("login", ax.errors.login, 401);
  // a pending account past 30 days falls back to a guest (consent.ts): its login data is gone
  if (!(await liveAccount(db, acc.user_id))) return fail("login", ax.errors.login, 401);
  await clearHits(db, "loginEmailIp", emailIpId(email, ip));
  const { cookie, merged } = await loginDevice(req, db, acc.user_id);
  return json({ ok: true, name: acc.display_name, merged }, { cookie });
}
