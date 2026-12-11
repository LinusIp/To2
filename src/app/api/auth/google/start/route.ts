// POST /api/auth/google/start — { intent: "signup" | "login", next?, age?, displayName?, parentEmail? } → { url } to open.
// The PKCE verifier, where to go afterwards (`next`, a same-site path) and — only while the consent email is on — the typed
// profile stay on the server, in a single-use oauth_state token (10 min); a short HttpOnly cookie binds that state to this
// browser, so a callback started elsewhere is refused. No personal data in URLs.
// Google-only accounts (CONSENT_EMAIL false, src/config/auth.ts): no age, name or parent email is asked; the name comes
// from Google in the callback.
import { z } from "zod";
import { json } from "@/lib/server/session";
import { authDb } from "@/lib/auth/db";
import { randomToken, sha256 } from "@/lib/auth/crypto";
import { issueToken, OAUTH_TTL_MS } from "@/lib/auth/accounts";
import { authorizeUrl, googleModeFor } from "@/lib/auth/google";
import { authEnv, fail, ipOf, originOf, readJson, refuseCrossSite, refuseWithoutEmail, throttled } from "@/lib/auth/http";
import { checkProfile } from "@/lib/auth/profile";
import { safeNext } from "@/lib/auth/next";
import { CONSENT_EMAIL } from "@/config/auth";
import { ax } from "@/i18n/uz-auth";

const Body = z.object({
  intent: z.enum(["signup", "login"]),
  next: z.string().max(512).optional().nullable(),
  age: z.number().optional(),
  displayName: z.string().optional(),
  parentEmail: z.string().optional().nullable(),
});

const OAUTH_COOKIE = "to2_oauth";

export async function POST(req: Request) {
  const refused = refuseCrossSite(req);
  if (refused) return refused;
  const env = authEnv();
  const mode = googleModeFor(env, req);
  if (mode === "off") return fail("google-off", ax.errors.googleOff, 404);
  const parsed = Body.safeParse(await readJson(req));
  if (!parsed.success) return fail("bad-body", ax.errors.generic);
  const b = parsed.data;
  let profile: { age: number; name: string; parentEmail: string | null } | null = null;
  if (CONSENT_EMAIL && b.intent === "signup") {
    const off = refuseWithoutEmail(); // with the consent email on, sign-up needs an email provider (production)
    if (off) return off;
    const p = checkProfile(b, null);
    if (p.error) return p.error;
    profile = { age: p.age!, name: p.name!, parentEmail: p.parentEmail ?? null };
    const limited = await throttled([["signupIp", ipOf(req)]]); // strict: each of these may send a consent email
    if (limited) return limited;
  } else {
    // Google-only: no email goes out, so a looser per-IP cap (a class behind one school IP signs in at once)
    const limited = await throttled([["googleIp", ipOf(req)]]);
    if (limited) return limited;
  }
  const next = b.next ? safeNext(b.next) : null;
  const nonce = randomToken();
  const verifier = randomToken();
  const state = await issueToken(await authDb(), "oauth_state", { data: { intent: b.intent, profile, next, binding: await sha256(nonce), verifier }, ttlMs: OAUTH_TTL_MS });
  const origin = originOf(req);
  const url = mode === "real" ? await authorizeUrl({ clientId: env.GOOGLE_CLIENT_ID!, origin, state, verifier }) : `${origin}/kirish/google-mock?state=${encodeURIComponent(state)}`;
  const secure = origin.startsWith("https:") ? "; Secure" : "";
  return json({ url }, { cookie: `${OAUTH_COOKIE}=${nonce}; Path=/api/auth/google; HttpOnly; SameSite=Lax; Max-Age=600${secure}` });
}
