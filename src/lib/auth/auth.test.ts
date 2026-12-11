// Accounts: hashing, tokens, throttle, consent rules + consent flow, sign-up, log-in, reset, deletion, the 30-day fall-back,
// and that migration 0004 and the bootstrap DDL (src/db/authDdl.ts) build the same tables. Real SQL on in-memory SQLite.
import { DatabaseSync } from "node:sqlite";
import { beforeEach, describe, expect, it } from "vitest";
import { AUTH_DDL } from "@/db/authDdl";
import { constantTimeEqual, hashPassword, maskEmail, normalizeEmail, passwordProblem, randomToken, sha256, verifyPassword, PW_ITERATIONS } from "./crypto";
import { hit, hitAll, clearHits, emailIpId, LIMITS } from "./throttle";
import { ageFromBirthYear, birthYearFromAge, consentExpired, consentLinkState, mayEmailChild, needsConsent, pendingDaysLeft, validAge, PENDING_MAX_DAYS } from "./consent";
import {
  accountView,
  consentForToken,
  decideConsent,
  deleteAccount,
  getAccount,
  issueToken,
  latestConsent,
  liveAccount,
  loginWithPassword,
  requestConsent,
  requestPasswordReset,
  resetPassword,
  signup,
  useToken,
  verifyEmail,
  userHash,
} from "./accounts";
import { createSessionRow, revokeAllSessions, sessionUser } from "./sessions";
import { googleMode, identityFromIdToken, pkceChallenge } from "./google";
import { addUser, migratedDb, migration, type TestDb } from "./testkit";

const DAY = 86_400_000;
const NOW = Date.parse("2026-12-08T10:00:00Z");
const ITER = 1_000; // fast hashes in tests (the real count is checked separately)

let db: TestDb;
beforeEach(() => {
  db = migratedDb();
});

describe("migration 0004 + bootstrap", () => {
  it("drizzle/0004_accounts.sql and src/db/authDdl.ts create the same tables, columns and indexes", () => {
    const a = new DatabaseSync(":memory:");
    a.exec(migration("0004_accounts.sql"));
    const b = new DatabaseSync(":memory:");
    for (const s of AUTH_DDL) b.exec(s);
    const shape = (d: DatabaseSync) => {
      const tables = (d.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name").all() as { name: string }[]).map((t) => t.name);
      return tables.map((t) => ({
        t,
        cols: (d.prepare(`PRAGMA table_info(${t})`).all() as { name: string; type: string; notnull: number; dflt_value: unknown; pk: number }[]).map((c) => `${c.name}:${c.type}:${c.notnull}:${c.dflt_value}:${c.pk}`),
        idx: (d.prepare(`PRAGMA index_list(${t})`).all() as { name: string; unique: number }[]).filter((i) => !i.name.startsWith("sqlite_")).map((i) => `${i.name}:${i.unique}`).sort(),
      }));
    };
    expect(shape(b)).toEqual(shape(a));
    expect(shape(a).map((x) => x.t)).toEqual(["accounts", "auth_audit", "auth_throttle", "auth_tokens", "merges", "parent_consents", "sessions"]);
  });

  it("the bootstrap DDL is idempotent (runs twice on the same database)", () => {
    const d = new DatabaseSync(":memory:");
    for (const s of [...AUTH_DDL, ...AUTH_DDL]) d.exec(s);
  });
});

describe("passwords", () => {
  it("hash + verify; wrong passwords fail; every hash has its own salt", async () => {
    const h1 = await hashPassword("kasr-1/2+1/3", ITER);
    const h2 = await hashPassword("kasr-1/2+1/3", ITER);
    expect(h1.salt).not.toBe(h2.salt);
    expect(h1.hash).not.toBe(h2.hash);
    expect(h1.hash).toMatch(/^[0-9a-f]{64}$/);
    expect((await verifyPassword("kasr-1/2+1/3", h1)).ok).toBe(true);
    expect((await verifyPassword("kasr-1/2+1/4", h1)).ok).toBe(false);
    expect((await verifyPassword("", h1)).ok).toBe(false);
  });

  it("uses the Workers maximum of 100,000 iterations by default and flags older hashes as stale", async () => {
    expect(PW_ITERATIONS).toBe(100_000);
    const h = await hashPassword("parol-12345", ITER);
    expect(await verifyPassword("parol-12345", h)).toEqual({ ok: true, stale: true });
    expect(h.iterations).toBe(ITER);
  });

  it("length rules: 8–128 characters", () => {
    expect(passwordProblem("1234567")).toBe("short");
    expect(passwordProblem("12345678")).toBeNull();
    expect(passwordProblem("x".repeat(129))).toBe("long");
    expect(passwordProblem(undefined)).toBe("short");
  });

  it("constant-time compare is a plain equality", () => {
    expect(constantTimeEqual("abc", "abc")).toBe(true);
    expect(constantTimeEqual("abc", "abd")).toBe(false);
    expect(constantTimeEqual("abc", "abcd")).toBe(false);
    expect(constantTimeEqual("", "")).toBe(true);
  });
});

describe("emails and tokens", () => {
  it("normalizes emails (trim + lowercase) and rejects junk", () => {
    expect(normalizeEmail("  Aziz.K@Gmail.COM ")).toBe("aziz.k@gmail.com");
    for (const bad of ["", "aziz", "a@b", "a b@c.uz", "<a>@c.uz", 5, null]) expect(normalizeEmail(bad)).toBeNull();
    expect(maskEmail("aziz@gmail.com")).toBe("a•••@gmail.com");
  });

  it("tokens are 43 url-safe characters; only their SHA-256 is stored", async () => {
    const t = randomToken();
    expect(t).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(await sha256(t)).not.toBe(t);
    const raw = await issueToken(db, "verify_email", { userId: "u1", email: "a@b.uz", ttlMs: DAY }, NOW);
    const rows = db.raw.prepare("SELECT id FROM auth_tokens").all() as { id: string }[];
    expect(rows).toEqual([{ id: await sha256(raw) }]);
    expect(JSON.stringify(rows)).not.toContain(raw);
  });

  it("a token works once, only for its purpose, only before it expires", async () => {
    const raw = await issueToken(db, "reset_password", { userId: "u1", email: "a@b.uz", ttlMs: 60_000 }, NOW);
    expect(await useToken(db, "verify_email", raw, NOW)).toBeNull();
    expect(await useToken(db, "reset_password", raw, NOW + 61_000)).toBeNull();
    expect((await useToken(db, "reset_password", raw, NOW + 1_000))?.user_id).toBe("u1");
    expect(await useToken(db, "reset_password", raw, NOW + 2_000)).toBeNull();
    expect(await useToken(db, "reset_password", "short", NOW)).toBeNull();
    expect(await useToken(db, "reset_password", 42, NOW)).toBeNull();
  });
});

describe("throttle (durable, D1)", () => {
  it("allows the limit, refuses the next, resets in the next window", async () => {
    const { limit, windowSec } = LIMITS.loginEmailIp;
    for (let i = 0; i < limit; i++) expect((await hit(db, "loginEmailIp", "a@b.uz", NOW)).ok).toBe(true);
    const over = await hit(db, "loginEmailIp", "a@b.uz", NOW);
    expect(over.ok).toBe(false);
    expect(over.retryAfterSec).toBeGreaterThan(0);
    expect(over.retryAfterSec).toBeLessThanOrEqual(windowSec);
    expect((await hit(db, "loginEmailIp", "other@b.uz", NOW)).ok).toBe(true); // other keys are separate
    expect((await hit(db, "loginEmailIp", "a@b.uz", NOW + windowSec * 1000)).ok).toBe(true);
  });

  it("stores hashed keys only (no IP or email)", async () => {
    await hit(db, "loginIp", "203.0.113.7", NOW);
    await hit(db, "resetEmail", "aziz@gmail.com", NOW);
    const dump = JSON.stringify(db.raw.prepare("SELECT * FROM auth_throttle").all());
    expect(dump).not.toContain("203.0.113.7");
    expect(dump).not.toContain("aziz");
  });

  it("hitAll counts every bucket; clearHits forgets one", async () => {
    for (let i = 0; i < LIMITS.loginEmailIp.limit; i++) await hitAll(db, [["loginIp", "ip"], ["loginEmailIp", "e@x.uz"]], NOW);
    expect((await hitAll(db, [["loginIp", "ip"], ["loginEmailIp", "e@x.uz"]], NOW)).ok).toBe(false);
    await clearHits(db, "loginEmailIp", "e@x.uz");
    expect((await hit(db, "loginEmailIp", "e@x.uz", NOW)).ok).toBe(true);
  });

  it("login: wrong passwords from one IP don't lock the email on another IP; the per-email cap stops spread guessing", async () => {
    const login = (ip: string) => hitAll(db, [["loginIp", ip], ["loginEmailIp", emailIpId("kid@x.uz", ip)], ["loginEmailAll", "kid@x.uz"]], NOW);
    for (let i = 0; i < LIMITS.loginEmailIp.limit; i++) expect((await login("attacker")).ok).toBe(true);
    expect((await login("attacker")).ok).toBe(false); // the stranger is stopped …
    expect((await login("home")).ok).toBe(true); // … the child at home is not
    // many IPs, a few tries each: the loose cap across IPs ends it
    let refused = false;
    for (let ip = 0; ip < 20 && !refused; ip++) for (let i = 0; i < 4; i++) if (!(await login(`bot${ip}`)).ok) refused = true;
    expect(refused).toBe(true);
    expect(LIMITS.loginEmailAll.limit).toBeGreaterThan(LIMITS.loginEmailIp.limit * 3);
  });
});

describe("consent rules (pure)", () => {
  it("under 16 needs a parent; ages 6–99 are valid", () => {
    expect(needsConsent(15)).toBe(true);
    expect(needsConsent(16)).toBe(false);
    expect(validAge(10)).toBe(true);
    for (const a of [5, 100, 10.5, "12", null]) expect(validAge(a)).toBe(false);
  });

  it("keeps only a birth year, and reads the age back", () => {
    expect(birthYearFromAge(13, NOW)).toBe(2013);
    expect(ageFromBirthYear(2013, NOW)).toBe(13);
  });

  it("pending expires after 30 days; days left count down", () => {
    const a = { consentStatus: "pending", createdAt: NOW };
    expect(consentExpired(a, NOW + 29 * DAY)).toBe(false);
    expect(consentExpired(a, NOW + PENDING_MAX_DAYS * DAY + 1)).toBe(true);
    expect(consentExpired({ ...a, consentStatus: "granted" }, NOW + 99 * DAY)).toBe(false);
    expect(pendingDaysLeft(a, NOW)).toBe(30);
    expect(pendingDaysLeft(a, NOW + 29.5 * DAY)).toBe(1);
  });

  it("no email to the child while pending, except a reset", () => {
    expect(mayEmailChild({ consentStatus: "pending", createdAt: NOW }, "verify")).toBe(false);
    expect(mayEmailChild({ consentStatus: "pending", createdAt: NOW }, "reset")).toBe(true);
    expect(mayEmailChild({ consentStatus: "granted", createdAt: NOW }, "verify")).toBe(true);
  });

  it("a link is ok / used / expired / missing", () => {
    expect(consentLinkState(null, NOW)).toBe("missing");
    expect(consentLinkState({ status: "granted", expiresAt: NOW + DAY }, NOW)).toBe("used");
    expect(consentLinkState({ status: "pending", expiresAt: NOW - 1 }, NOW)).toBe("expired");
    expect(consentLinkState({ status: "pending", expiresAt: NOW + DAY }, NOW)).toBe("ok");
  });
});

describe("sign-up", () => {
  it("the guest becomes the account: same id, its XP stays, nickname = the typed name", async () => {
    addUser(db, "g1", { xp: 120 });
    const r = await signup(db, { guestId: "g1", displayName: "Aziz", age: 17, email: "aziz@gmail.com", password: "parol-12345" }, NOW);
    expect(r).toMatchObject({ ok: true, userId: "g1", consentToken: null });
    if (!r.ok) throw new Error();
    expect(r.verifyToken).toBeTruthy();
    expect(db.raw.prepare("SELECT xp, nickname FROM users WHERE id = 'g1'").get()).toEqual({ xp: 120, nickname: "Aziz" });
    const acc = await getAccount(db, "g1");
    expect(acc).toMatchObject({ email: "aziz@gmail.com", display_name: "Aziz", birth_year: 2009, consent_status: "not_needed", email_verified_at: null });
    expect(acc?.pw_hash).toMatch(/^[0-9a-f]{64}$/);
    expect(JSON.stringify(acc)).not.toContain("parol-12345");
  });

  it("under 16: needs a parent email, makes a pending consent, and sends the child no verification link", async () => {
    addUser(db, "g1");
    expect(await signup(db, { guestId: "g1", displayName: "Lola", age: 12, email: "lola@mail.uz", password: "parol-12345" }, NOW)).toEqual({ ok: false, reason: "parent-email-needed" });
    expect(await signup(db, { guestId: "g1", displayName: "Lola", age: 12, email: "lola@mail.uz", password: "parol-12345", parentEmail: "lola@mail.uz" }, NOW)).toEqual({ ok: false, reason: "parent-email-same" });
    const r = await signup(db, { guestId: "g1", displayName: "Lola", age: 12, email: "lola@mail.uz", password: "parol-12345", parentEmail: "ona@mail.uz" }, NOW);
    if (!r.ok) throw new Error(r.reason);
    expect(r.consentToken).toBeTruthy();
    expect(r.verifyToken).toBeNull();
    expect((await getAccount(db, "g1"))?.consent_status).toBe("pending");
    expect(await latestConsent(db, "g1")).toMatchObject({ parent_email: "ona@mail.uz", status: "pending", token_hash: await sha256(r.consentToken!) });
  });

  it("refuses a taken email, a taken Google id, and a second account on the same learner", async () => {
    addUser(db, "g1");
    addUser(db, "g2");
    await signup(db, { guestId: "g1", displayName: "A", age: 20, email: "a@b.uz", password: "parol-12345" }, NOW);
    expect(await signup(db, { guestId: "g2", displayName: "B", age: 20, email: "a@b.uz", password: "parol-12345" }, NOW)).toEqual({ ok: false, reason: "email-taken" });
    expect(await signup(db, { guestId: "g1", displayName: "A", age: 20, email: "c@b.uz", password: "parol-12345" }, NOW)).toEqual({ ok: false, reason: "already-account" });
    await signup(db, { guestId: "g2", displayName: "G", age: 20, email: null, googleSub: "sub-1", emailVerified: false }, NOW);
    expect(await signup(db, { guestId: null, displayName: "G", age: 20, email: null, googleSub: "sub-1" }, NOW)).toEqual({ ok: false, reason: "google-taken" });
  });

  it("a fresh device (no guest) gets a new learner with a grade from the age", async () => {
    const r = await signup(db, { guestId: null, displayName: "Sardor", age: 13, email: "s@b.uz", password: "parol-12345", parentEmail: "ota@b.uz" }, NOW);
    if (!r.ok) throw new Error();
    expect(db.raw.prepare("SELECT nickname, grade, xp FROM users WHERE id = ?").get(r.userId)).toEqual({ nickname: "Sardor", grade: 7, xp: 0 });
  });

  it("Google sign-up stores the verified email and the sub, no password", async () => {
    addUser(db, "g1");
    const r = await signup(db, { guestId: "g1", displayName: "Ziyo", age: 16, email: "ziyo@gmail.com", googleSub: "g-123", emailVerified: true }, NOW);
    expect(r.ok).toBe(true);
    expect(await getAccount(db, "g1")).toMatchObject({ google_sub: "g-123", pw_hash: null, email_verified_at: NOW });
  });

  it("writes an audit line with a hash, never the id or email", async () => {
    addUser(db, "g1");
    await signup(db, { guestId: "g1", displayName: "A", age: 12, email: "a@b.uz", password: "parol-12345", parentEmail: "p@b.uz" }, NOW);
    const audit = db.raw.prepare("SELECT user_hash, event, detail FROM auth_audit ORDER BY id").all() as { user_hash: string; event: string; detail: string }[];
    expect(audit.map((a) => a.event)).toEqual(["account_created", "consent_requested"]);
    expect(audit[0].user_hash).toBe(await userHash("g1"));
    const dump = JSON.stringify(audit);
    for (const s of ["g1", "a@b.uz", "p@b.uz"]) expect(dump).not.toContain(s);
  });
});

describe("log-in, reset, verification", () => {
  beforeEach(async () => {
    addUser(db, "u1");
    await signup(db, { guestId: "u1", displayName: "Aziz", age: 17, email: "aziz@gmail.com", password: "parol-12345" }, NOW);
  });

  it("right password logs in; wrong password and unknown email don't", async () => {
    expect((await loginWithPassword(db, "aziz@gmail.com", "parol-12345", NOW))?.user_id).toBe("u1");
    expect(await loginWithPassword(db, "aziz@gmail.com", "parol-00000", NOW)).toBeNull();
    expect(await loginWithPassword(db, "nobody@gmail.com", "parol-12345", NOW)).toBeNull();
  });

  it("a stale (low-iteration) hash is upgraded on a right log-in", async () => {
    const old = await hashPassword("parol-12345", ITER);
    db.raw.prepare("UPDATE accounts SET pw_hash = ?, pw_salt = ?, pw_iter = ? WHERE user_id = 'u1'").run(old.hash, old.salt, old.iterations);
    await loginWithPassword(db, "aziz@gmail.com", "parol-12345", NOW);
    expect((await getAccount(db, "u1"))?.pw_iter).toBe(PW_ITERATIONS);
  }, 20_000);

  it("reset: new password works, old doesn't, every device is logged out, the link works once", async () => {
    await createSessionRow(db, "u1", "account", null, NOW);
    await createSessionRow(db, "u1", "account", null, NOW);
    const r = await requestPasswordReset(db, "aziz@gmail.com", NOW);
    expect(await requestPasswordReset(db, "nobody@gmail.com", NOW)).toBeNull();
    expect(await resetPassword(db, r!.token, "yangi-parol-1", NOW + 1000)).toBe("u1");
    expect(await resetPassword(db, r!.token, "yangi-parol-2", NOW + 2000)).toBeNull();
    expect(db.raw.prepare("SELECT count(*) AS n FROM sessions WHERE user_id = 'u1'").get()).toEqual({ n: 0 });
    expect(await loginWithPassword(db, "aziz@gmail.com", "parol-12345", NOW)).toBeNull();
    expect((await loginWithPassword(db, "aziz@gmail.com", "yangi-parol-1", NOW))?.user_id).toBe("u1");
    expect((await getAccount(db, "u1"))?.email_verified_at).toBe(NOW + 1000); // the link proved the address
  });

  it("an expired reset link is refused", async () => {
    const r = await requestPasswordReset(db, "aziz@gmail.com", NOW);
    expect(await resetPassword(db, r!.token, "yangi-parol-1", NOW + 2 * 3_600_000)).toBeNull();
  });

  it("email verification marks the address once", async () => {
    const raw = await issueToken(db, "verify_email", { userId: "u1", email: "aziz@gmail.com", ttlMs: DAY }, NOW);
    expect(await verifyEmail(db, raw, NOW)).toBe("ok");
    expect((await getAccount(db, "u1"))?.email_verified_at).toBe(NOW);
    expect(await verifyEmail(db, raw, NOW)).toBe("invalid");
  });
});

describe("parent consent flow", () => {
  let token = "";
  beforeEach(async () => {
    addUser(db, "kid", { xp: 50 });
    const r = await signup(db, { guestId: "kid", displayName: "Lola", age: 11, email: "lola@mail.uz", password: "parol-12345", parentEmail: "ona@mail.uz" }, NOW);
    if (!r.ok) throw new Error();
    token = r.consentToken!;
  });

  it("the parent's page sees the child's name; granted is recorded and audited", async () => {
    const info = await consentForToken(db, token, NOW);
    expect(info.state).toBe("ok");
    expect(info.account?.display_name).toBe("Lola");
    const r = await decideConsent(db, token, "granted", NOW + 1000);
    expect(r.state).toBe("granted");
    expect((await getAccount(db, "kid"))?.consent_status).toBe("granted");
    expect(await decideConsent(db, token, "denied", NOW + 2000)).toEqual({ state: "used" }); // single use
    expect((db.raw.prepare("SELECT event FROM auth_audit ORDER BY id").all() as { event: string }[]).map((x) => x.event)).toContain("consent_granted");
  });

  it("denied deletes the account and all its data on every device", async () => {
    await createSessionRow(db, "kid", "account", null, NOW);
    expect(await decideConsent(db, token, "denied", NOW + 1000)).toEqual({ state: "denied" });
    expect(await getAccount(db, "kid")).toBeNull();
    expect(db.raw.prepare("SELECT count(*) AS n FROM users WHERE id = 'kid'").get()).toEqual({ n: 0 });
    expect(db.raw.prepare("SELECT count(*) AS n FROM sessions").get()).toEqual({ n: 0 });
    expect(db.raw.prepare("SELECT count(*) AS n FROM parent_consents").get()).toEqual({ n: 0 });
    const events = (db.raw.prepare("SELECT event FROM auth_audit ORDER BY id").all() as { event: string }[]).map((x) => x.event);
    expect(events.slice(-2)).toEqual(["consent_denied", "account_deleted"]);
  });

  it("a link expires after 7 days; a resent link replaces the old one", async () => {
    expect(await decideConsent(db, token, "granted", NOW + 8 * DAY)).toEqual({ state: "expired" });
    const t2 = await requestConsent(db, "kid", "ota@mail.uz", NOW + DAY);
    expect(await decideConsent(db, token, "granted", NOW + DAY)).toEqual({ state: "used" });
    expect((await decideConsent(db, t2, "granted", NOW + DAY)).state).toBe("granted");
    expect(await decideConsent(db, "no-such-token-xxxxxxxxxxxxxxxxxxxxxx", "granted", NOW)).toEqual({ state: "missing" });
  });

  it("no answer in 30 days: the login data is erased, the learner stays as a guest with its progress", async () => {
    await createSessionRow(db, "kid", "account", null, NOW);
    expect(await liveAccount(db, "kid", NOW + 10 * DAY)).not.toBeNull();
    expect(await liveAccount(db, "kid", NOW + 31 * DAY)).toBeNull();
    expect(await getAccount(db, "kid")).toBeNull();
    expect(db.raw.prepare("SELECT xp, nickname FROM users WHERE id = 'kid'").get()).toEqual({ xp: 50, nickname: "Mehmon" });
    expect(db.raw.prepare("SELECT kind FROM sessions WHERE user_id = 'kid'").get()).toEqual({ kind: "guest" });
    expect(db.raw.prepare("SELECT count(*) AS n FROM parent_consents").get()).toEqual({ n: 0 });
  });

  it("the account view shows the pending status, the parent email and days left", async () => {
    const v = await accountView(db, (await getAccount(db, "kid"))!, NOW + 2 * DAY);
    expect(v).toMatchObject({ displayName: "Lola", method: "password", emailVerified: false, age: 11, consent: { status: "pending", parentEmail: "ona@mail.uz", daysLeft: 28 } });
  });
});

describe("sessions + deletion", () => {
  it("sessions: hashed ids, expiry, revoke all but this one", async () => {
    addUser(db, "u1");
    const a = await createSessionRow(db, "u1", "account", "inst-123456", NOW);
    const b = await createSessionRow(db, "u1", "account", null, NOW);
    expect(await sessionUser(db, a, NOW)).toEqual({ userId: "u1", kind: "account" });
    expect(JSON.stringify(db.raw.prepare("SELECT * FROM sessions").all())).not.toContain(a);
    expect(await sessionUser(db, a, NOW + 181 * DAY)).toBeNull();
    expect(await revokeAllSessions(db, "u1", a)).toBe(1);
    expect(await sessionUser(db, b, NOW)).toBeNull();
    expect(await sessionUser(db, a, NOW)).not.toBeNull();
  });

  it("deleteAccount removes learning data, account, tokens, consent, sessions, town keys; keeps a hashed audit line", async () => {
    addUser(db, "u1", { xp: 10 });
    await signup(db, { guestId: "u1", displayName: "A", age: 12, email: "a@b.uz", password: "parol-12345", parentEmail: "p@b.uz" }, NOW);
    db.raw.exec(`INSERT INTO attempts (id, user_id, skill_id, problem_json, answer, is_correct, created_at) VALUES ('at1', 'u1', 's', '{}', '1', 1, 0);
      INSERT INTO skill_mastery (user_id, skill_id, p_mastery, updated_at) VALUES ('u1', 's', 0.5, 0);
      INSERT INTO kv_store (key, value) VALUES ('town:u1:kasr', '[1]'), ('diag:u1', '{}'), ('town:u2:kasr', '[2]');`);
    await createSessionRow(db, "u1", "account", null, NOW);
    await deleteAccount(db, "u1", "web", NOW);
    for (const t of ["users", "accounts", "attempts", "skill_mastery", "sessions", "parent_consents", "auth_tokens"]) {
      expect(db.raw.prepare(`SELECT count(*) AS n FROM ${t}`).get(), t).toEqual({ n: 0 });
    }
    expect(db.raw.prepare("SELECT key FROM kv_store").all()).toEqual([{ key: "town:u2:kasr" }]);
    const last = db.raw.prepare("SELECT user_hash, event, detail FROM auth_audit ORDER BY id DESC LIMIT 1").get();
    expect(last).toEqual({ user_hash: await userHash("u1"), event: "account_deleted", detail: '{"reason":"web"}' });
  });
});

describe("Google", () => {
  const jwt = (claims: Record<string, unknown>) => `x.${Buffer.from(JSON.stringify(claims)).toString("base64url")}.sig`;
  it("checks iss, aud, exp and reads sub + verified email", () => {
    const ok = { iss: "https://accounts.google.com", aud: "cid", exp: NOW / 1000 + 60, sub: "123", email: "A@Gmail.com", email_verified: true };
    expect(identityFromIdToken(jwt(ok), "cid", NOW)).toEqual({ sub: "123", email: "a@gmail.com", emailVerified: true, name: null, givenName: null });
    // the profile scope's name claims (cleaned: trimmed, spaces collapsed, ≤ 40 characters); the picture is never read
    const named = { ...ok, name: "  Aziz   Karimov ", given_name: "Aziz", picture: "https://lh3.example/p.jpg" };
    expect(identityFromIdToken(jwt(named), "cid", NOW)).toMatchObject({ name: "Aziz Karimov", givenName: "Aziz" });
    expect(identityFromIdToken(jwt({ ...ok, given_name: "Lola" }), "cid", NOW)).toMatchObject({ name: "Lola", givenName: "Lola" });
    expect(identityFromIdToken(jwt(named), "cid", NOW)).not.toHaveProperty("picture");
    expect(identityFromIdToken(jwt({ ...ok, aud: "other" }), "cid", NOW)).toBeNull();
    expect(identityFromIdToken(jwt({ ...ok, iss: "https://evil.example" }), "cid", NOW)).toBeNull();
    expect(identityFromIdToken(jwt({ ...ok, exp: NOW / 1000 - 3600 }), "cid", NOW)).toBeNull();
    expect(identityFromIdToken(jwt({ ...ok, sub: "" }), "cid", NOW)).toBeNull();
    expect(identityFromIdToken("garbage", "cid", NOW)).toBeNull();
  });

  it("googleMode: real only with id + secret; in production only on GOOGLE_HOSTS (buddyapp.uz)", () => {
    const env = { GOOGLE_CLIENT_ID: "cid", GOOGLE_CLIENT_SECRET: "s" };
    expect(googleMode({}, false, "localhost")).toBe("mock");
    expect(googleMode(env, false, "localhost")).toBe("real");
    expect(googleMode({}, true, "buddyapp.uz")).toBe("off");
    expect(googleMode(env, true, "buddyapp.uz")).toBe("real");
    expect(googleMode(env, true, "to2.locallabs-io.workers.dev")).toBe("off");
    expect(googleMode(env, true, "www.buddyapp.uz")).toBe("off"); // redirected to buddyapp.uz before it gets here
  });

  it("PKCE S256 matches the RFC 7636 example", async () => {
    expect(await pkceChallenge("dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk")).toBe("E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM");
  });
});
