// Under-16 parent consent: the pure rules (no D1). docs/plan/registration/plan.md §3.
//
// Uzbek law asks for a parent's (or legal guardian's) consent to process the personal data of children under 16. A child
// under 16 who creates an account types a parent's email; we send a link; the parent confirms or refuses.
//
// Until the parent confirms ("pending"), the account works with these limits (owner can change them):
//   1. learning works as for a guest, on any device the child logs in on;
//   2. no email goes to the child's own address, except a password reset the child asks for;
//   3. the consent email can be resent at most 3 times a day (src/lib/auth/throttle.ts), or the parent email changed;
//   4. the parent refuses → the account and all its data are deleted, every device logged out;
//   5. no answer within PENDING_MAX_DAYS → the login data is erased and the learner falls back to an anonymous guest.

export const CONSENT_AGE = 16;
export const MIN_AGE = 6;
export const MAX_AGE = 99;
/** a consent link works this long */
export const CONSENT_LINK_DAYS = 7;
/** after this, an unanswered account loses its login data (limit 5) */
export const PENDING_MAX_DAYS = 30;
/** bump when /maxfiylik changes in a way parents must re-read; stored with every consent */
export const POLICY_VERSION = "2026-12-11";

const DAY = 86_400_000;

/**
 * not_asked = signed up while the consent email is switched off (CONSENT_EMAIL, src/config/auth.ts): no age and no parent
 * email were asked, so consent can be required later, once email works. Never expires (only "pending" does).
 */
export type ConsentStatus = "not_needed" | "pending" | "granted" | "not_asked";

/** birth_year for an account whose age was never asked (the column is NOT NULL) */
export const NO_BIRTH_YEAR = 0;

export const needsConsent = (age: number) => age < CONSENT_AGE;

/** The child picks an age; we keep only the (approximate) birth year. */
export const birthYearFromAge = (age: number, now = Date.now()) => new Date(now).getUTCFullYear() - age;

/** Age from the stored birth year (approximate: the age the child typed, growing by one each 1 January). */
export const ageFromBirthYear = (birthYear: number, now = Date.now()) => new Date(now).getUTCFullYear() - birthYear;

export const validAge = (age: unknown): age is number => Number.isInteger(age) && (age as number) >= MIN_AGE && (age as number) <= MAX_AGE;

export interface ConsentAccount {
  consentStatus: string;
  createdAt: number;
}

/** pending past PENDING_MAX_DAYS → the account must fall back to a guest */
export function consentExpired(a: ConsentAccount, now: number): boolean {
  return a.consentStatus === "pending" && now - a.createdAt > PENDING_MAX_DAYS * DAY;
}

/** Days left before the pending account loses its login data (for the settings card). */
export function pendingDaysLeft(a: ConsentAccount, now: number): number {
  return Math.max(0, Math.ceil((a.createdAt + PENDING_MAX_DAYS * DAY - now) / DAY));
}

/** May we email the child's own address? (limit 2; resets are asked for by the child and always allowed) */
export function mayEmailChild(a: ConsentAccount, purpose: "verify" | "reset"): boolean {
  if (purpose === "reset") return true;
  return a.consentStatus !== "pending";
}

export type ConsentDecision = "granted" | "denied";

export interface ConsentRequest {
  status: string;
  expiresAt: number;
}

/** What a parent's click on a consent link may do. */
export function consentLinkState(r: ConsentRequest | null, now: number): "ok" | "used" | "expired" | "missing" {
  if (!r) return "missing";
  if (r.status !== "pending") return "used";
  if (now > r.expiresAt) return "expired";
  return "ok";
}
