// Accounts on D1: sign-up, password log-in, Google identities, single-use tokens (email verification, password reset, OAuth
// state), under-16 parent consent, account deletion and the 30-day fall-back to a guest. Every function takes the database as
// `db` (production: src/lib/auth/db.ts; tests: in-memory SQLite built from the migrations), like src/lib/progress/server.ts.
//
// Each child has their own account: the account is a 1:1 `accounts` row on the learner's `users` row, so the guest keeps its
// id and all its progress when it signs up.
import type { SqlDb } from "@/lib/progress/server";
import { GUEST_NAME } from "@/config/brand";
import { burnPasswordTime, hashPassword, randomToken, sha256, verifyPassword, PW_ITERATIONS } from "./crypto";
import {
  ageFromBirthYear,
  birthYearFromAge,
  consentExpired,
  consentLinkState,
  needsConsent,
  pendingDaysLeft,
  CONSENT_LINK_DAYS,
  NO_BIRTH_YEAR,
  POLICY_VERSION,
  type ConsentStatus,
} from "./consent";
import { deleteLearnerStmts } from "./merge";

const HOUR = 3_600_000;
export const VERIFY_TTL_MS = 24 * HOUR;
export const RESET_TTL_MS = 1 * HOUR;
export const OAUTH_TTL_MS = 10 * 60_000;

export interface AccountRow {
  user_id: string;
  email: string | null;
  email_verified_at: number | null;
  pw_hash: string | null;
  pw_salt: string | null;
  pw_iter: number | null;
  google_sub: string | null;
  display_name: string;
  birth_year: number;
  consent_status: ConsentStatus;
  created_at: number;
  updated_at: number;
  last_login_at: number | null;
}

export const getAccount = (db: SqlDb, userId: string) => db.prepare("SELECT * FROM accounts WHERE user_id = ?").bind(userId).first<AccountRow>();
export const accountByEmail = (db: SqlDb, email: string) => db.prepare("SELECT * FROM accounts WHERE email = ?").bind(email).first<AccountRow>();
export const accountByGoogle = (db: SqlDb, sub: string) => db.prepare("SELECT * FROM accounts WHERE google_sub = ?").bind(sub).first<AccountRow>();

/** Audit rows carry a hash of the user id, never the id itself (they outlive the account). */
export const userHash = (userId: string) => sha256(`user:${userId}`);

async function audit(db: SqlDb, userId: string, event: string, detail: Record<string, unknown> | null, now: number) {
  return db.prepare("INSERT INTO auth_audit (at, user_hash, event, detail) VALUES (?, ?, ?, ?)").bind(now, await userHash(userId), event, detail ? JSON.stringify(detail) : null);
}

// ── tokens ───────────────────────────────────────────────────────────────────────────────────────────────────────
export type TokenPurpose = "verify_email" | "reset_password" | "oauth_state";

export interface TokenRow {
  id: string;
  user_id: string | null;
  purpose: TokenPurpose;
  email: string | null;
  data: string | null;
  created_at: number;
  expires_at: number;
  used_at: number | null;
}

/** Issue a single-use token; returns the raw token (only its hash is stored). */
export async function issueToken(db: SqlDb, purpose: TokenPurpose, o: { userId?: string | null; email?: string | null; data?: unknown; ttlMs: number }, now = Date.now()): Promise<string> {
  const token = randomToken();
  await db
    .prepare("INSERT INTO auth_tokens (id, user_id, purpose, email, data, created_at, expires_at) VALUES (?, ?, ?, ?, ?, ?, ?)")
    .bind(await sha256(token), o.userId ?? null, purpose, o.email ?? null, o.data == null ? null : JSON.stringify(o.data), now, now + o.ttlMs)
    .run();
  return token;
}

/** Use a token once: marks it used and returns it, or null when unknown / used / expired / for another purpose. */
export async function useToken(db: SqlDb, purpose: TokenPurpose, raw: unknown, now = Date.now()): Promise<TokenRow | null> {
  if (typeof raw !== "string" || raw.length < 20 || raw.length > 100) return null;
  return db
    .prepare("UPDATE auth_tokens SET used_at = ? WHERE id = ? AND purpose = ? AND used_at IS NULL AND expires_at > ? RETURNING *")
    .bind(now, await sha256(raw), purpose, now)
    .first<TokenRow>();
}

// ── sign-up ──────────────────────────────────────────────────────────────────────────────────────────────────────
export interface SignupInput {
  /** the device's guest, which becomes the account (null = a fresh device: a new learner is created) */
  guestId: string | null;
  displayName: string;
  /** the nickname shown in the app (default: displayName); at most 24 characters are kept */
  nickname?: string;
  /** null = not asked (Google-only sign-up while CONSENT_EMAIL is off): consent "not_asked", no birth year, the default grade */
  age: number | null;
  email: string | null;
  password?: string;
  googleSub?: string;
  emailVerified?: boolean;
  /** required when age < 16 */
  parentEmail?: string | null;
}

export type SignupResult =
  | { ok: true; userId: string; consentToken: string | null; verifyToken: string | null }
  | { ok: false; reason: "email-taken" | "google-taken" | "already-account" | "parent-email-needed" | "parent-email-same" };

/** the default grade (the onboarding's default) when the age is not known */
export const DEFAULT_GRADE = 5;
const gradeFromAge = (age: number | null) => (age == null ? DEFAULT_GRADE : Math.min(9, Math.max(5, age - 6)));

export async function signup(db: SqlDb, input: SignupInput, now = Date.now()): Promise<SignupResult> {
  const asked = input.age != null;
  const under16 = asked && needsConsent(input.age!);
  if (under16 && !input.parentEmail) return { ok: false, reason: "parent-email-needed" };
  if (under16 && input.parentEmail && input.parentEmail === input.email) return { ok: false, reason: "parent-email-same" };
  if (input.email && (await accountByEmail(db, input.email))) return { ok: false, reason: "email-taken" };
  if (input.googleSub && (await accountByGoogle(db, input.googleSub))) return { ok: false, reason: "google-taken" };

  let userId = input.guestId;
  if (userId) {
    if (await getAccount(db, userId)) return { ok: false, reason: "already-account" };
    const exists = await db.prepare("SELECT 1 AS x FROM users WHERE id = ?").bind(userId).first();
    if (!exists) userId = null;
  }
  const stmts = [];
  const nickname = (input.nickname || input.displayName).slice(0, 24);
  if (!userId) {
    userId = crypto.randomUUID();
    stmts.push(db.prepare("INSERT INTO users (id, nickname, grade, character_id, xp, streak_days, last_active_at, created_at) VALUES (?, ?, ?, 'blokbek', 0, 1, ?, ?)").bind(userId, nickname, gradeFromAge(input.age), now, now));
  } else {
    stmts.push(db.prepare("UPDATE users SET nickname = ? WHERE id = ?").bind(nickname, userId));
  }
  const pw = input.password ? await hashPassword(input.password) : null;
  const consent: ConsentStatus = !asked ? "not_asked" : under16 ? "pending" : "not_needed";
  stmts.push(
    db
      .prepare(
        "INSERT INTO accounts (user_id, email, email_verified_at, pw_hash, pw_salt, pw_iter, google_sub, display_name, birth_year, consent_status, created_at, updated_at, last_login_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
      )
      .bind(userId, input.email, input.emailVerified ? now : null, pw?.hash ?? null, pw?.salt ?? null, pw?.iterations ?? null, input.googleSub ?? null, input.displayName, asked ? birthYearFromAge(input.age!, now) : NO_BIRTH_YEAR, consent, now, now, now),
  );
  stmts.push(await audit(db, userId, "account_created", { method: input.googleSub ? "google" : "password", under16, ...(asked ? {} : { consent: "not_asked" }) }, now));
  try {
    await db.batch(stmts);
  } catch (e) {
    // a parallel sign-up took the email / Google id between the check and the insert (unique index)
    if (/UNIQUE/i.test((e as Error).message)) return { ok: false, reason: input.googleSub ? "google-taken" : "email-taken" };
    throw e;
  }
  const consentToken = under16 && input.parentEmail ? await requestConsent(db, userId, input.parentEmail, now) : null;
  // the child's own address gets a verification link only when no consent is pending (consent.ts limit 2)
  const verifyToken = input.email && !input.emailVerified && !under16 ? await issueToken(db, "verify_email", { userId, email: input.email, ttlMs: VERIFY_TTL_MS }, now) : null;
  return { ok: true, userId, consentToken, verifyToken };
}

// ── log-in ───────────────────────────────────────────────────────────────────────────────────────────────────────
/** Email + password. Unknown emails cost the same time as wrong passwords. */
export async function loginWithPassword(db: SqlDb, email: string, password: string, now = Date.now()): Promise<AccountRow | null> {
  const acc = await accountByEmail(db, email);
  if (!acc?.pw_hash || !acc.pw_salt || !acc.pw_iter) {
    await burnPasswordTime(password);
    return null;
  }
  const v = await verifyPassword(password, { hash: acc.pw_hash, salt: acc.pw_salt, iterations: acc.pw_iter });
  if (!v.ok) return null;
  if (v.stale) {
    const h = await hashPassword(password, PW_ITERATIONS);
    await db.prepare("UPDATE accounts SET pw_hash = ?, pw_salt = ?, pw_iter = ? WHERE user_id = ?").bind(h.hash, h.salt, h.iterations, acc.user_id).run();
  }
  await touchLogin(db, acc.user_id, now);
  return acc;
}

export async function touchLogin(db: SqlDb, userId: string, now = Date.now()) {
  await db.prepare("UPDATE accounts SET last_login_at = ? WHERE user_id = ?").bind(now, userId).run();
}

// ── email verification + password reset ─────────────────────────────────────────────────────────────────────────
export async function verifyEmail(db: SqlDb, raw: unknown, now = Date.now()): Promise<"ok" | "invalid"> {
  const t = await useToken(db, "verify_email", raw, now);
  if (!t?.user_id) return "invalid";
  // only if the account still has that address (it may have changed since the link was sent)
  const r = await db.prepare("UPDATE accounts SET email_verified_at = ?, updated_at = ? WHERE user_id = ? AND email = ? AND email_verified_at IS NULL").bind(now, now, t.user_id, t.email).run();
  const acc = await getAccount(db, t.user_id);
  return (r.meta.changes ?? 0) > 0 || (acc?.email === t.email && acc.email_verified_at) ? "ok" : "invalid";
}

/** A reset link for this email, or null when there is no password account (the route answers the same either way). */
export async function requestPasswordReset(db: SqlDb, email: string, now = Date.now()): Promise<{ token: string; account: AccountRow } | null> {
  const acc = await accountByEmail(db, email);
  if (!acc) return null;
  return { token: await issueToken(db, "reset_password", { userId: acc.user_id, email, ttlMs: RESET_TTL_MS }, now), account: acc };
}

/** Set a new password from a reset link: every device is logged out, the email counts as verified (the link proved it). */
export async function resetPassword(db: SqlDb, raw: unknown, password: string, now = Date.now()): Promise<string | null> {
  const t = await useToken(db, "reset_password", raw, now);
  if (!t?.user_id) return null;
  const acc = await getAccount(db, t.user_id);
  if (!acc || acc.email !== t.email) return null;
  const h = await hashPassword(password);
  await db.batch([
    db.prepare("UPDATE accounts SET pw_hash = ?, pw_salt = ?, pw_iter = ?, email_verified_at = coalesce(email_verified_at, ?), updated_at = ? WHERE user_id = ?").bind(h.hash, h.salt, h.iterations, now, now, acc.user_id),
    db.prepare("DELETE FROM sessions WHERE user_id = ?").bind(acc.user_id),
    // other open reset links for this account die too
    db.prepare("UPDATE auth_tokens SET used_at = ? WHERE user_id = ? AND purpose = 'reset_password' AND used_at IS NULL").bind(now, acc.user_id),
  ]);
  return acc.user_id;
}

// ── parent consent ───────────────────────────────────────────────────────────────────────────────────────────────
export interface ConsentRow {
  id: string;
  user_id: string;
  parent_email: string;
  token_hash: string;
  status: string;
  policy_version: string;
  created_at: number;
  expires_at: number;
  decided_at: number | null;
}

export const latestConsent = (db: SqlDb, userId: string) => db.prepare("SELECT * FROM parent_consents WHERE user_id = ? ORDER BY created_at DESC, rowid DESC LIMIT 1").bind(userId).first<ConsentRow>();

/** A new consent link for this parent email (an older pending link stops working). Returns the raw token for the email. */
export async function requestConsent(db: SqlDb, userId: string, parentEmail: string, now = Date.now()): Promise<string> {
  const token = randomToken();
  await db.batch([
    db.prepare("UPDATE parent_consents SET status = 'replaced', decided_at = ? WHERE user_id = ? AND status = 'pending'").bind(now, userId),
    db
      .prepare("INSERT INTO parent_consents (id, user_id, parent_email, token_hash, status, policy_version, created_at, expires_at) VALUES (?, ?, ?, ?, 'pending', ?, ?, ?)")
      .bind(crypto.randomUUID(), userId, parentEmail, await sha256(token), POLICY_VERSION, now, now + CONSENT_LINK_DAYS * 86_400_000),
    await audit(db, userId, "consent_requested", { policy: POLICY_VERSION, parent: await sha256(`email:${parentEmail}`) }, now),
  ]);
  return token;
}

/** What the parent's page shows before deciding. */
export async function consentForToken(db: SqlDb, raw: unknown, now = Date.now()) {
  if (typeof raw !== "string" || raw.length < 20 || raw.length > 100) return { state: "missing" as const, request: null, account: null };
  const request = await db.prepare("SELECT * FROM parent_consents WHERE token_hash = ?").bind(await sha256(raw)).first<ConsentRow>();
  const state = consentLinkState(request ? { status: request.status, expiresAt: request.expires_at } : null, now);
  const account = request ? await getAccount(db, request.user_id) : null;
  return { state: account || state !== "ok" ? state : ("missing" as const), request, account };
}

export type DecideResult = { state: "granted"; userId: string; account: AccountRow } | { state: "denied" } | { state: "used" | "expired" | "missing" };

/** The parent's answer. granted → consent recorded; denied → the account and all its data are deleted. */
export async function decideConsent(db: SqlDb, raw: unknown, decision: "granted" | "denied", now = Date.now()): Promise<DecideResult> {
  const { state, request, account } = await consentForToken(db, raw, now);
  if (state !== "ok" || !request || !account) return { state: state === "ok" ? "missing" : state };
  // single use even under a double click: only the update that flips `pending` wins
  const r = await db.prepare("UPDATE parent_consents SET status = ?, decided_at = ? WHERE id = ? AND status = 'pending'").bind(decision, now, request.id).run();
  if ((r.meta.changes ?? 0) === 0) return { state: "used" };
  const detail = { policy: request.policy_version, parent: await sha256(`email:${request.parent_email}`) };
  if (decision === "granted") {
    await db.batch([
      db.prepare("UPDATE accounts SET consent_status = 'granted', updated_at = ? WHERE user_id = ?").bind(now, account.user_id),
      await audit(db, account.user_id, "consent_granted", detail, now),
    ]);
    return { state: "granted", userId: account.user_id, account: { ...account, consent_status: "granted" } };
  }
  await db.batch([await audit(db, account.user_id, "consent_denied", detail, now)]);
  await deleteAccount(db, account.user_id, "consent_denied", now);
  return { state: "denied" };
}

// ── deletion + fall-back to a guest ──────────────────────────────────────────────────────────────────────────────
/** Delete the learner and everything about them, on every device. Only a hashed audit line stays. */
export async function deleteAccount(db: SqlDb, userId: string, reason: "user" | "web" | "consent_denied", now = Date.now()): Promise<void> {
  await db.batch([
    ...deleteLearnerStmts(db, userId),
    db.prepare("DELETE FROM accounts WHERE user_id = ?").bind(userId),
    db.prepare("DELETE FROM parent_consents WHERE user_id = ?").bind(userId),
    db.prepare("DELETE FROM auth_tokens WHERE user_id = ?").bind(userId),
    db.prepare("DELETE FROM merges WHERE user_id = ?").bind(userId),
    await audit(db, userId, "account_deleted", { reason }, now),
  ]);
}

/**
 * No parent answered within 30 days (consent.ts limit 5): erase the login data (email, password, Google id, name, birth year,
 * parent email) and keep the learner as an anonymous guest on its devices. Progress stays, as for every guest.
 */
export async function fallBackToGuest(db: SqlDb, userId: string, now = Date.now()): Promise<void> {
  await db.batch([
    db.prepare("DELETE FROM accounts WHERE user_id = ?").bind(userId),
    db.prepare("DELETE FROM parent_consents WHERE user_id = ?").bind(userId),
    db.prepare("DELETE FROM auth_tokens WHERE user_id = ?").bind(userId),
    db.prepare("UPDATE sessions SET kind = 'guest' WHERE user_id = ?").bind(userId),
    db.prepare("UPDATE users SET nickname = ? WHERE id = ?").bind(GUEST_NAME, userId),
    await audit(db, userId, "consent_expired", null, now),
  ]);
}

/** The account of this learner, after applying the 30-day rule. null = a guest. */
export async function liveAccount(db: SqlDb, userId: string, now = Date.now()): Promise<AccountRow | null> {
  const acc = await getAccount(db, userId);
  if (acc && consentExpired({ consentStatus: acc.consent_status, createdAt: acc.created_at }, now)) {
    await fallBackToGuest(db, userId, now);
    return null;
  }
  return acc;
}

// ── what the app shows ───────────────────────────────────────────────────────────────────────────────────────────
export interface AccountView {
  displayName: string;
  email: string | null;
  emailVerified: boolean;
  method: "google" | "password";
  hasPassword: boolean;
  /** null = never asked (consent "not_asked") */
  age: number | null;
  consent: { status: ConsentStatus; parentEmail: string | null; daysLeft: number | null };
}

export async function accountView(db: SqlDb, acc: AccountRow, now = Date.now()): Promise<AccountView> {
  const c = acc.consent_status === "pending" ? await latestConsent(db, acc.user_id) : null;
  return {
    displayName: acc.display_name,
    email: acc.email,
    emailVerified: !!acc.email_verified_at,
    method: acc.google_sub ? "google" : "password",
    hasPassword: !!acc.pw_hash,
    age: acc.birth_year === NO_BIRTH_YEAR ? null : ageFromBirthYear(acc.birth_year, now),
    consent: {
      status: acc.consent_status,
      parentEmail: c?.parent_email ?? null,
      daysLeft: acc.consent_status === "pending" ? pendingDaysLeft({ consentStatus: acc.consent_status, createdAt: acc.created_at }, now) : null,
    },
  };
}
