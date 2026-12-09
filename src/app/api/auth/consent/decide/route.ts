// POST /api/auth/consent/decide — { token, decision: "granted" | "denied" } from the parent's page.
// granted → recorded (+ the child's verification email, which was held back until now); denied → the account and all its
// data are deleted on every device. Both leave a hashed audit line.
import { z } from "zod";
import { json } from "@/lib/server/session";
import { authDb } from "@/lib/auth/db";
import { decideConsent, issueToken, VERIFY_TTL_MS } from "@/lib/auth/accounts";
import { fail, ipOf, originOf, readJson, refuseCrossSite, throttled } from "@/lib/auth/http";
import { sendVerifyEmail } from "@/lib/auth/flow";
import { ax } from "@/i18n/uz-auth";

const Body = z.object({ token: z.string(), decision: z.enum(["granted", "denied"]) });

export async function POST(req: Request) {
  const refused = refuseCrossSite(req);
  if (refused) return refused;
  const parsed = Body.safeParse(await readJson(req));
  if (!parsed.success) return fail("bad-body", ax.errors.generic);
  const limited = await throttled([["resetIp", ipOf(req)]]);
  if (limited) return limited;
  const db = await authDb();
  const r = await decideConsent(db, parsed.data.token, parsed.data.decision);
  if (r.state === "granted") {
    const a = r.account;
    if (a.email && !a.email_verified_at) {
      const token = await issueToken(db, "verify_email", { userId: a.user_id, email: a.email, ttlMs: VERIFY_TTL_MS });
      await sendVerifyEmail({ to: a.email, name: a.display_name, token, origin: originOf(req) });
    }
  }
  return json({ state: r.state });
}
