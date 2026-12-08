// Small request helpers for the /api/auth/* routes.
import { getEnv } from "@/lib/env";
import { bad, json } from "@/lib/server/session";
import { ax } from "@/i18n/uz-auth";
import { authDb } from "./db";
import { hitAll, type Bucket } from "./throttle";
import { maybeSweep } from "./cleanup";
import { emailMode } from "./email/sender";

/**
 * State-changing auth calls must be JSON from our own origin (a cross-site form can't send JSON, and a cross-site fetch
 * carries its Origin). A missing Origin (non-browser client) is allowed; a foreign one is refused.
 */
export function refuseCrossSite(req: Request): Response | null {
  const ct = req.headers.get("content-type") ?? "";
  if (!ct.toLowerCase().startsWith("application/json")) return bad(ax.errors.origin, 415);
  const origin = req.headers.get("origin");
  if (origin && origin !== new URL(req.url).origin) return bad(ax.errors.origin, 403);
  maybeSweep(authDb); // ~1 in 50 accepted auth calls also clears out dead rows, after the response (src/lib/auth/cleanup.ts)
  return null;
}

/**
 * 503 when a production build has no email provider: sign-up, "Parolni unutdim" and consent emails would claim to send
 * and send nothing (an under-16 account would then quietly fall back after 30 days). The UI hides these entry points too.
 */
export function refuseWithoutEmail(): Response | null {
  return emailMode(authEnv()) === "off" ? fail("email-off", ax.errors.emailOff, 503) : null;
}

/** A real send failed: say so (the UI then offers «Qayta yuborish» instead of "we sent it"). */
export const emailFailed = () => fail("email-failed", ax.errors.emailFailed, 502);

/** The caller's IP, only ever used hashed inside throttle keys. */
export const ipOf = (req: Request) => req.headers.get("cf-connecting-ip") ?? req.headers.get("x-real-ip") ?? "local";

export const originOf = (req: Request) => new URL(req.url).origin;

export async function readJson(req: Request): Promise<unknown> {
  return req.json().catch(() => null);
}

/** Count the attempt in every bucket; a 429 with an Uzbek message when one is over its limit. */
export async function throttled(checks: [Bucket, string][]): Promise<Response | null> {
  const r = await hitAll(await authDb(), checks);
  if (r.ok) return null;
  return json({ error: ax.errors.tooMany(Math.max(1, Math.ceil(r.retryAfterSec / 60))), code: "too-many" }, { status: 429, headers: { "retry-after": String(r.retryAfterSec) } });
}

export const fail = (code: string, message: string, status = 400) => json({ error: message, code }, { status });

/** Google / email settings the routes need (see build-report.md for how the owner sets them). */
export function authEnv() {
  return getEnv() as unknown as { GOOGLE_CLIENT_ID?: string; GOOGLE_CLIENT_SECRET?: string; EMAIL_PROVIDER?: string; EMAIL_FROM?: string; RESEND_API_KEY?: string };
}
