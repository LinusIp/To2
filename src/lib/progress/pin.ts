// Parent PIN ("Ota-ona paneli", ParentPin). Hashing + lockout. No D1 here.
//
// Storage: only PBKDF2-SHA256(pin, 16-byte random salt) is stored, never the PIN. A 4-digit PIN has 10,000 values, so
// no hash makes an offline guess hard; what protects it is that the hash never leaves the server and the attempt
// limit below. The iteration count is kept modest on purpose: the Workers free plan allows ~10 ms CPU per request.
// Comparison is constant-time.
//
// Lockout: FREE_TRIES wrong PINs in a row → locked for LOCK_STEPS_MS[0]; each further wrong PIN after a lock locks
// again for the next (longer) step. A right PIN resets the counter.

export const PIN_RE = /^\d{4}$/;
export const PIN_ITERATIONS = 20_000;
export const FREE_TRIES = 5;
export const LOCK_STEPS_MS = [60_000, 5 * 60_000, 15 * 60_000, 60 * 60_000] as const;

export interface PinHash {
  hash: string; // hex
  salt: string; // hex
  iterations: number;
}

const hex = (b: ArrayBuffer | Uint8Array) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
const unhex = (h: string) => new Uint8Array((h.match(/../g) ?? []).map((x) => parseInt(x, 16)));

async function derive(pin: string, salt: Uint8Array, iterations: number): Promise<string> {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(pin), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: salt as BufferSource, iterations }, key, 256);
  return hex(bits);
}

export async function hashPin(pin: string, iterations = PIN_ITERATIONS): Promise<PinHash> {
  if (!PIN_RE.test(pin)) throw new Error("PIN must be 4 digits");
  const salt = crypto.getRandomValues(new Uint8Array(16));
  return { hash: await derive(pin, salt, iterations), salt: hex(salt), iterations };
}

export async function verifyPin(pin: string, h: PinHash): Promise<boolean> {
  if (!PIN_RE.test(pin)) return false;
  const got = await derive(pin, unhex(h.salt), h.iterations);
  if (got.length !== h.hash.length) return false;
  let diff = 0;
  for (let i = 0; i < got.length; i++) diff |= got.charCodeAt(i) ^ h.hash.charCodeAt(i);
  return diff === 0;
}

export interface LockState {
  failed: number;
  lockedUntil: number | null;
}

export const isLocked = (s: LockState, now: number) => s.lockedUntil != null && now < s.lockedUntil;

/** Wrong tries left before the next lock (0 while locked). */
export const triesLeft = (s: LockState, now: number) => (isLocked(s, now) ? 0 : Math.max(0, FREE_TRIES - s.failed) || 1);

export type PinOutcome = { result: "ok"; state: LockState } | { result: "wrong"; state: LockState; triesLeft: number; lockedUntil: number | null } | { result: "locked"; state: LockState; lockedUntil: number };

/**
 * Apply one PIN attempt. Call `checkLock` first: while locked the PIN is NOT verified at all
 * (so a locked attacker learns nothing), then `afterVerify` with the verification result.
 */
export function checkLock(s: LockState, now: number): PinOutcome | null {
  return isLocked(s, now) ? { result: "locked", state: s, lockedUntil: s.lockedUntil! } : null;
}

export function afterVerify(s: LockState, ok: boolean, now: number): PinOutcome {
  if (ok) return { result: "ok", state: { failed: 0, lockedUntil: null } };
  const failed = s.failed + 1;
  if (failed < FREE_TRIES) return { result: "wrong", state: { failed, lockedUntil: null }, triesLeft: FREE_TRIES - failed, lockedUntil: null };
  const step = Math.min(failed - FREE_TRIES, LOCK_STEPS_MS.length - 1);
  const lockedUntil = now + LOCK_STEPS_MS[step];
  return { result: "wrong", state: { failed, lockedUntil }, triesLeft: 0, lockedUntil };
}
