// POST /api/auth/consent/resend — { parentEmail? } by the logged-in child while consent is pending: a new link (the old one
// stops working), to the same or a new parent email. At most 3 a day per learner. 503 without an email provider (production),
// 502 when the send itself failed.
import { z } from "zod";
import { currentSession, json } from "@/lib/server/session";
import { authDb } from "@/lib/auth/db";
import { maskEmail, normalizeEmail } from "@/lib/auth/crypto";
import { latestConsent, liveAccount, requestConsent } from "@/lib/auth/accounts";
import { ageFromBirthYear } from "@/lib/auth/consent";
import { emailFailed, fail, originOf, readJson, refuseCrossSite, refuseWithoutEmail, throttled } from "@/lib/auth/http";
import { sendConsentEmail } from "@/lib/auth/flow";
import { ax } from "@/i18n/uz-auth";

const Body = z.object({ parentEmail: z.string().optional() }).nullable();

export async function POST(req: Request) {
  const refused = refuseCrossSite(req) ?? refuseWithoutEmail();
  if (refused) return refused;
  const parsed = Body.safeParse(await readJson(req));
  if (!parsed.success) return fail("bad-body", ax.errors.generic);
  const cur = await currentSession(req);
  const db = await authDb();
  const acc = cur ? await liveAccount(db, cur.userId) : null;
  if (!acc) return fail("not-logged-in", ax.errors.notLoggedIn, 401);
  if (acc.consent_status !== "pending") return json({ ok: true, status: acc.consent_status });
  const given = parsed.data?.parentEmail;
  const to = given ? normalizeEmail(given) : ((await latestConsent(db, acc.user_id))?.parent_email ?? null);
  if (!to) return fail("parent-email", ax.errors.parentEmail);
  if (to === acc.email) return fail("parent-email-same", ax.errors.parentSame);
  const limited = await throttled([["consentUser", acc.user_id]]);
  if (limited) return limited;
  const token = await requestConsent(db, acc.user_id, to);
  const sent = await sendConsentEmail({ to, childName: acc.display_name, age: ageFromBirthYear(acc.birth_year), token, origin: originOf(req) });
  if (!sent.ok) return emailFailed();
  return json({ ok: true, status: "pending", parentEmail: maskEmail(to) });
}
