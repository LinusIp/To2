// Passwords, tokens and hashes for accounts. WebCrypto only (Workers have no bcrypt / scrypt / argon2). Pure, no D1.
//
// Passwords: PBKDF2-SHA256 with a 16-byte random salt per user. 100,000 iterations is the most Cloudflare Workers' WebCrypto
// allows (it throws above that); OWASP asks for more, so the count is stored with every hash and verifyPassword reports when
// a hash should be upgraded (`stale`). One hash ≈ tens of ms of CPU: fine on Workers Paid (since 2026-12-08), too much for the
// free plan's 10 ms. Comparisons are constant-time.
//
// Tokens (cookies, email links): 32 random bytes, base64url. Only SHA-256(token) is ever stored, so a database leak gives no
// working session or link.

export const PW_ITERATIONS = 100_000;
export const PW_MIN = 8;
export const PW_MAX = 128;

export interface PasswordHash {
  hash: string; // hex, 32 bytes
  salt: string; // hex, 16 bytes
  iterations: number;
}

const enc = new TextEncoder();
const hex = (b: ArrayBuffer | Uint8Array) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
const unhex = (h: string) => new Uint8Array((h.match(/../g) ?? []).map((x) => parseInt(x, 16)));

export function b64url(bytes: Uint8Array): string {
  let s = "";
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/** 32 random bytes as base64url (43 characters). */
export function randomToken(bytes = 32): string {
  return b64url(crypto.getRandomValues(new Uint8Array(bytes)));
}

/** SHA-256 as base64url: the stored form of every token. */
export async function sha256(text: string): Promise<string> {
  return b64url(new Uint8Array(await crypto.subtle.digest("SHA-256", enc.encode(text))));
}

/** Equal strings, compared without an early exit. */
export function constantTimeEqual(a: string, b: string): boolean {
  let diff = a.length ^ b.length;
  const n = Math.max(a.length, b.length);
  for (let i = 0; i < n; i++) diff |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  return diff === 0;
}

async function derive(password: string, salt: Uint8Array, iterations: number): Promise<string> {
  const key = await crypto.subtle.importKey("raw", enc.encode(password.normalize("NFKC")), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: salt as BufferSource, iterations }, key, 256);
  return hex(bits);
}

export function passwordProblem(pw: unknown): "short" | "long" | null {
  if (typeof pw !== "string" || pw.length < PW_MIN) return "short";
  if (pw.length > PW_MAX) return "long";
  return null;
}

export async function hashPassword(password: string, iterations = PW_ITERATIONS): Promise<PasswordHash> {
  if (passwordProblem(password)) throw new Error("bad password length");
  const salt = crypto.getRandomValues(new Uint8Array(16));
  return { hash: await derive(password, salt, iterations), salt: hex(salt), iterations };
}

/** ok = right password; stale = right, but hashed with fewer iterations than today's (re-hash it). */
export async function verifyPassword(password: string, h: PasswordHash): Promise<{ ok: boolean; stale: boolean }> {
  if (typeof password !== "string" || password.length > PW_MAX || !h.hash || !h.salt || !h.iterations) return { ok: false, stale: false };
  const got = await derive(password, unhex(h.salt), h.iterations);
  const ok = constantTimeEqual(got, h.hash);
  return { ok, stale: ok && h.iterations < PW_ITERATIONS };
}

/**
 * A dummy hash for unknown emails, so "no such email" costs the same time as "wrong password" (no account probing by timing).
 * Computed once per isolate.
 */
let dummy: Promise<PasswordHash> | null = null;
export async function burnPasswordTime(password: string): Promise<void> {
  dummy ??= hashPassword("dummy-password-0000");
  await verifyPassword(typeof password === "string" ? password.slice(0, PW_MAX) : "", await dummy);
}

// ── emails ───────────────────────────────────────────────────────────────────────────────────────────────────────
const EMAIL_RE = /^[^\s@<>()",;:]{1,64}@[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?)+$/;

/** Trimmed + lowercased email, or null when it doesn't look like one. */
export function normalizeEmail(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const e = raw.trim().toLowerCase();
  if (e.length > 254 || !EMAIL_RE.test(e)) return null;
  return e;
}

/** "a•••@gmail.com" for screens and logs: never the full address. */
export function maskEmail(email: string): string {
  const [user, domain] = email.split("@");
  if (!domain) return "•••";
  return `${user.slice(0, 1)}•••@${domain}`;
}
