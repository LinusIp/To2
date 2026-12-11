// GET /api/auth/google/callback?code&state — Google (or the dev mock) sends the browser back here.
//   known Google id → log in (a guest on this device is merged) → /kirish/tayyor?xp&next
//   unknown → create the account: the guest on this device becomes it (its progress stays), named from Google →
//             /kirish/tayyor?new=1&next. A "Menda hisob bor" sign-in from a fresh device (no guest, no `next`) goes on to
//             /onboarding to pick a tutor.
//   anything wrong → back to the screen it came from with ?e=<code> (shown in Uzbek there)
// With the consent email on (CONSENT_EMAIL, src/config/auth.ts) a sign-up instead carries the typed profile (age, name,
// parent email) and an under-16 sign-up sends the parent's consent email → /profil-yarat?s=sent (the earlier flow).
import { currentSession } from "@/lib/server/session";
import { authDb } from "@/lib/auth/db";
import { constantTimeEqual, sha256 } from "@/lib/auth/crypto";
import { accountByEmail, accountByGoogle, liveAccount, signup, touchLogin, useToken } from "@/lib/auth/accounts";
import { exchangeCode } from "@/lib/auth/google";
import { authEnv, originOf } from "@/lib/auth/http";
import { emailMode } from "@/lib/auth/email/sender";
import { loginDevice, sendConsentEmail, startAccountSession } from "@/lib/auth/flow";
import { safeNext } from "@/lib/auth/next";
import { CONSENT_EMAIL } from "@/config/auth";
import { GUEST_NAME } from "@/config/brand";

const OAUTH_COOKIE = "to2_oauth";

interface StateData {
  intent: "signup" | "login";
  profile: { age: number; name: string; parentEmail: string | null } | null;
  next?: string | null;
  binding: string;
  verifier: string;
}

function redirect(origin: string, path: string, cookies: string[] = []) {
  const h = new Headers({ location: `${origin}${path}`, "cache-control": "no-store" });
  h.append("set-cookie", `${OAUTH_COOKIE}=; Path=/api/auth/google; HttpOnly; SameSite=Lax; Max-Age=0`);
  for (const c of cookies) h.append("set-cookie", c);
  return new Response(null, { status: 302, headers: h });
}

const readCookie = (req: Request, name: string) => (req.headers.get("cookie") ?? "").match(new RegExp(`(?:^|;\\s*)${name}=([A-Za-z0-9_-]{20,100})`))?.[1] ?? null;

/** "/kirish/tayyor?…": the page that refreshes the learner, says hello and goes on to `next` */
function ready(q: Record<string, string | number | null | undefined>) {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(q)) if (v != null && v !== "") p.set(k, String(v));
  return `/kirish/tayyor?${p.toString()}`;
}

export async function GET(req: Request) {
  const url = new URL(req.url);
  const origin = originOf(req);
  const db = await authDb();
  const t = await useToken(db, "oauth_state", url.searchParams.get("state"));
  if (!t?.data) return redirect(origin, "/kirish?e=google");
  const data = JSON.parse(t.data) as StateData;
  const next = data.next ? safeNext(data.next) : null;
  const back = `${data.intent === "signup" ? "/profil-yarat" : "/kirish"}?${next ? `next=${encodeURIComponent(next)}&` : ""}e=`;
  const nonce = readCookie(req, OAUTH_COOKIE);
  if (!nonce || !constantTimeEqual(await sha256(nonce), data.binding)) return redirect(origin, `${back}google`);
  if (url.searchParams.get("error")) return redirect(origin, `${back}google-cancel`);
  const code = url.searchParams.get("code");
  const id = code ? await exchangeCode({ env: authEnv(), origin, code, verifier: data.verifier }) : null;
  if (!id) return redirect(origin, `${back}google`);

  const existing = await accountByGoogle(db, id.sub);
  if (existing) {
    if (!(await liveAccount(db, existing.user_id))) return redirect(origin, `${back}google-none`);
    await touchLogin(db, existing.user_id);
    const { cookie, merged } = await loginDevice(req, db, existing.user_id);
    return redirect(origin, ready({ xp: merged?.xp ?? 0, next }), [cookie]);
  }

  const email = id.email && id.emailVerified ? id.email : null;
  // an older email + password account with this address: log in with the password instead (none exist while email is off)
  if (email && (await accountByEmail(db, email))) return redirect(origin, `${back}google-email`);
  const cur = await currentSession(req);

  if (!CONSENT_EMAIL) {
    const name = id.name ?? GUEST_NAME;
    const hadLearner = !!cur && !!(await db.prepare("SELECT 1 AS x FROM users WHERE id = ?").bind(cur.userId).first());
    const r = await signup(db, { guestId: cur?.userId ?? null, displayName: name, nickname: id.givenName ?? name, age: null, email, googleSub: id.sub, emailVerified: !!email });
    if (!r.ok) return redirect(origin, `${back}${r.reason}`);
    const cookie = await startAccountSession(req, r.userId);
    // a fresh device signing in from Welcome has no tutor yet: pick one first (the account is already there)
    const fresh = !hadLearner && !next;
    return redirect(origin, fresh ? "/onboarding" : ready({ new: 1, next }), [cookie]);
  }

  // ── the consent-email flow (CONSENT_EMAIL on) ──────────────────────────────────────────────────────────────────
  if (data.intent !== "signup" || !data.profile) return redirect(origin, "/kirish?e=google-none");
  if (emailMode(authEnv()) === "off") return redirect(origin, "/profil-yarat?e=email-off");
  if (email && data.profile.parentEmail === email) return redirect(origin, "/profil-yarat?e=parent-email-same");
  const r = await signup(db, { guestId: cur?.userId ?? null, displayName: data.profile.name, age: data.profile.age, email, googleSub: id.sub, emailVerified: !!email, parentEmail: data.profile.parentEmail });
  if (!r.ok) return redirect(origin, `/profil-yarat?e=${r.reason}`);
  let sent = true;
  if (r.consentToken && data.profile.parentEmail) sent = (await sendConsentEmail({ to: data.profile.parentEmail, childName: data.profile.name, age: data.profile.age, token: r.consentToken, origin })).ok;
  const cookie = await startAccountSession(req, r.userId);
  return redirect(origin, r.consentToken ? `/profil-yarat?s=sent${sent ? "" : "&mail=failed"}` : "/profil-yarat?s=done", [cookie]);
}
