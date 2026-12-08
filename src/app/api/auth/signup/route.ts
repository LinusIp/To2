// POST /api/auth/signup — "Profil yaratish" with email + password (Google sign-ups go through /api/auth/google/*).
// Body: { age, displayName, email, password, parentEmail? }. The device's guest becomes the account (same id, all progress).
// Under 16: parentEmail is required; the parent gets a consent link and the account works at once (src/lib/auth/consent.ts).
// 503 when production has no email provider. emailSent=false when a real send failed (the account exists; the UI offers
// «Qayta yuborish» → /api/auth/consent/resend).
import { z } from "zod";
import { currentSession, json } from "@/lib/server/session";
import { authDb } from "@/lib/auth/db";
import { normalizeEmail, passwordProblem, maskEmail } from "@/lib/auth/crypto";
import { signup } from "@/lib/auth/accounts";
import { checkProfile } from "@/lib/auth/profile";
import { fail, ipOf, originOf, readJson, refuseCrossSite, refuseWithoutEmail, throttled } from "@/lib/auth/http";
import { sendConsentEmail, sendVerifyEmail, startAccountSession } from "@/lib/auth/flow";
import { ax } from "@/i18n/uz-auth";

const Body = z.object({
  age: z.number(),
  displayName: z.string(),
  email: z.string(),
  password: z.string(),
  parentEmail: z.string().optional().nullable(),
});

export async function POST(req: Request) {
  const refused = refuseCrossSite(req) ?? refuseWithoutEmail();
  if (refused) return refused;
  const parsed = Body.safeParse(await readJson(req));
  if (!parsed.success) return fail("bad-body", ax.errors.generic);
  const b = parsed.data;
  const email = normalizeEmail(b.email);
  if (!email) return fail("email", ax.errors.email);
  const pw = passwordProblem(b.password);
  if (pw) return fail(`password-${pw}`, pw === "short" ? ax.errors.passwordShort : ax.errors.passwordLong);
  const p = checkProfile(b, email);
  if (p.error) return p.error;
  const limited = await throttled([["signupIp", ipOf(req)]]);
  if (limited) return limited;

  const db = await authDb();
  const cur = await currentSession(req);
  const r = await signup(db, { guestId: cur?.userId ?? null, displayName: p.name!, age: p.age!, email, password: b.password, parentEmail: p.parentEmail });
  if (!r.ok) {
    if (r.reason === "email-taken") return fail("email-taken", ax.errors.emailTaken, 409);
    if (r.reason === "already-account") return fail("already-account", ax.errors.already, 409);
    if (r.reason === "parent-email-same") return fail("parent-email-same", ax.errors.parentSame);
    return fail(r.reason, ax.errors.generic);
  }
  const origin = originOf(req);
  let emailSent = true;
  if (r.consentToken && p.parentEmail) emailSent = (await sendConsentEmail({ to: p.parentEmail, childName: p.name!, age: p.age!, token: r.consentToken, origin })).ok;
  if (r.verifyToken) emailSent = (await sendVerifyEmail({ to: email, name: p.name!, token: r.verifyToken, origin })).ok;
  const cookie = await startAccountSession(req, r.userId);
  return json({ ok: true, consent: r.consentToken ? "pending" : "not_needed", parentEmail: p.parentEmail ? maskEmail(p.parentEmail) : null, emailSent }, { cookie });
}
