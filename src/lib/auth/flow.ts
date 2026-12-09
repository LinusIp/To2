// Steps shared by the auth routes: rotate the session after sign-up / log-in (merging a guest's progress on log-in) and send
// the account emails. Server-only.
import type { SqlDb } from "@/lib/progress/server";
import { createSession, currentSession, destroySession } from "@/lib/server/session";
import { maskEmail } from "./crypto";
import { getAccount, type AccountRow } from "./accounts";
import { mergeGuestInto, type MergeSummary } from "./merge";
import { emailSender } from "./email/sender";
import { parentConsent, passwordReset, verifyEmail } from "./email/templates";

/**
 * Log this device into `userId`: a guest on the device (no account of its own) is merged into it first; the old session ends
 * and a new account session starts (no session fixation). Returns the Set-Cookie value and what was merged.
 */
export async function loginDevice(req: Request, db: SqlDb, userId: string): Promise<{ cookie: string; merged: MergeSummary | null }> {
  const cur = await currentSession(req);
  let merged: MergeSummary | null = null;
  if (cur && cur.userId !== userId && !(await getAccount(db, cur.userId))) {
    merged = await mergeGuestInto(db, cur.userId, userId);
  }
  if (cur) await destroySession(req);
  return { cookie: await createSession(userId, req, "account"), merged };
}

/** After sign-up the guest IS the account: just swap the guest session for an account session. */
export async function startAccountSession(req: Request, userId: string): Promise<string> {
  if (await currentSession(req)) await destroySession(req);
  return createSession(userId, req, "account");
}

export async function sendConsentEmail(o: { to: string; childName: string; age: number; token: string; origin: string }) {
  const link = `${o.origin}/ota-ona/rozilik?t=${encodeURIComponent(o.token)}`;
  return emailSender().send(parentConsent(o.to, o.childName, o.age, link, `${o.origin}/maxfiylik`));
}

export async function sendVerifyEmail(o: { to: string; name: string; token: string; origin: string }) {
  return emailSender().send(verifyEmail(o.to, o.name, `${o.origin}/email-tasdiqlash?t=${encodeURIComponent(o.token)}`));
}

export async function sendResetEmail(o: { to: string; name: string; token: string; origin: string }) {
  return emailSender().send(passwordReset(o.to, o.name, `${o.origin}/parolni-tiklash?t=${encodeURIComponent(o.token)}`));
}

export const maskedParent = (acc: Pick<AccountRow, "consent_status">, parentEmail: string | null) => (acc.consent_status === "pending" && parentEmail ? maskEmail(parentEmail) : null);
