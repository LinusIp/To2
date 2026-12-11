// "Google bilan davom etish": OAuth 2.0 authorization-code flow with PKCE, server side. The client id and secret are created by
// the owner (google-only-report.md has the values) and live in GOOGLE_CLIENT_ID (var) and GOOGLE_CLIENT_SECRET (secret). We ask
// for `openid email profile`: the Google id, the email and the name (the learner's nickname). The photo URL in the profile
// claims is never read or stored; no contacts, no Drive.
//
// Host: in production Google is offered only on GOOGLE_HOSTS (src/config/auth.ts, buddyapp.uz), the address registered with
// Google; on any other host (the workers.dev address the Android app loads) it is "off".
//
// The ID token comes straight from Google's token endpoint over TLS, in exchange for our client secret, so (OpenID Connect
// Core §3.1.3.7) its signature need not be checked again; we do check iss, aud, exp and email_verified.
//
// Dev mock: with no GOOGLE_CLIENT_ID on the dev server (never in a production build), "Google" is a local page
// (/kirish/google-mock) that returns a code `mock:<email>`, so the whole flow can be clicked through without Google.
import { isProductionBuild } from "@/lib/server/devKey";
import { GOOGLE_HOSTS } from "@/config/auth";
import { b64url, sha256 } from "./crypto";

export const GOOGLE_AUTH = "https://accounts.google.com/o/oauth2/v2/auth";
export const GOOGLE_TOKEN = "https://oauth2.googleapis.com/token";
const ISSUERS = ["https://accounts.google.com", "accounts.google.com"];

export interface GoogleEnv {
  GOOGLE_CLIENT_ID?: string;
  GOOGLE_CLIENT_SECRET?: string;
}

export type GoogleMode = "real" | "mock" | "off";

/**
 * real = configured; mock = dev server without config; off = production without config, or a production host that is not
 * in GOOGLE_HOSTS (the button is hidden). `host` = the request's hostname (omitted only by callers that check it themselves).
 */
export function googleMode(env: GoogleEnv, production = isProductionBuild(), host?: string | null): GoogleMode {
  if (production && host != null && !GOOGLE_HOSTS.includes(host.toLowerCase())) return "off";
  if (env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET) return "real";
  return production ? "off" : "mock";
}

/** googleMode for this request's host. */
export const googleModeFor = (env: GoogleEnv, req: Request, production = isProductionBuild()) => googleMode(env, production, new URL(req.url).hostname);

export const redirectUri = (origin: string) => `${origin}/api/auth/google/callback`;

/** PKCE S256 challenge for a verifier. */
export async function pkceChallenge(verifier: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier));
  return b64url(new Uint8Array(digest));
}

export async function authorizeUrl(o: { clientId: string; origin: string; state: string; verifier: string }): Promise<string> {
  const u = new URL(GOOGLE_AUTH);
  u.searchParams.set("client_id", o.clientId);
  u.searchParams.set("redirect_uri", redirectUri(o.origin));
  u.searchParams.set("response_type", "code");
  u.searchParams.set("scope", "openid email profile");
  u.searchParams.set("state", o.state);
  u.searchParams.set("code_challenge", await pkceChallenge(o.verifier));
  u.searchParams.set("code_challenge_method", "S256");
  u.searchParams.set("prompt", "select_account");
  return u.toString();
}

export interface GoogleIdentity {
  sub: string;
  email: string | null;
  emailVerified: boolean;
  /** Google's display name ("name", else "given_name"); null when the account has none */
  name: string | null;
  /** the first name ("given_name"), for the nickname */
  givenName: string | null;
}

/** a name claim as plain text: trimmed, spaces collapsed, at most 40 characters; null when empty */
export function cleanName(v: unknown): string | null {
  if (typeof v !== "string") return null;
  const s = v.replace(/[\x00-\x1f\x7f]/g, "").trim().replace(/\s+/g, " ").slice(0, 40).trim();
  return s || null;
}

function decodeJwtPayload(jwt: string): Record<string, unknown> | null {
  const part = jwt.split(".")[1];
  if (!part) return null;
  try {
    const b64 = part.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(part.length / 4) * 4, "=");
    const bin = atob(b64);
    const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
    return JSON.parse(new TextDecoder().decode(bytes)) as Record<string, unknown>;
  } catch {
    return null;
  }
}

/** Checks the ID token's claims (see the header for why not its signature). */
export function identityFromIdToken(idToken: string, clientId: string, now = Date.now()): GoogleIdentity | null {
  const c = decodeJwtPayload(idToken);
  if (!c) return null;
  const aud = Array.isArray(c.aud) ? c.aud : [c.aud];
  if (!ISSUERS.includes(String(c.iss)) || !aud.includes(clientId)) return null;
  if (typeof c.exp !== "number" || c.exp * 1000 < now - 60_000) return null;
  if (typeof c.sub !== "string" || !c.sub) return null;
  const email = typeof c.email === "string" ? c.email.toLowerCase() : null;
  const givenName = cleanName(c.given_name);
  return { sub: c.sub, email, emailVerified: c.email_verified === true || c.email_verified === "true", name: cleanName(c.name) ?? givenName, givenName };
}

/** Exchange the code for tokens and return who signed in. */
export async function exchangeCode(o: { env: GoogleEnv; origin: string; code: string; verifier: string; fetchFn?: typeof fetch }, now = Date.now()): Promise<GoogleIdentity | null> {
  const mode = googleMode(o.env, isProductionBuild(), new URL(o.origin).hostname);
  if (mode === "mock") {
    // dev only: "mock:<email>" or "mock:<email>|<name>" from /kirish/google-mock
    if (!o.code.startsWith("mock:")) return null;
    const [rawEmail, rawName] = o.code.slice(5).split("|");
    const email = rawEmail.trim().toLowerCase();
    if (!email.includes("@")) return null;
    const name = cleanName(rawName);
    return { sub: `mock-${(await sha256(email)).slice(0, 16)}`, email, emailVerified: true, name, givenName: name?.split(" ")[0] ?? null };
  }
  if (mode !== "real") return null;
  const r = await (o.fetchFn ?? fetch)(GOOGLE_TOKEN, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code: o.code,
      client_id: o.env.GOOGLE_CLIENT_ID!,
      client_secret: o.env.GOOGLE_CLIENT_SECRET!,
      redirect_uri: redirectUri(o.origin),
      grant_type: "authorization_code",
      code_verifier: o.verifier,
    }),
  }).catch(() => null);
  if (!r?.ok) return null;
  const j = (await r.json().catch(() => null)) as { id_token?: string } | null;
  return j?.id_token ? identityFromIdToken(j.id_token, o.env.GOOGLE_CLIENT_ID!, now) : null;
}
