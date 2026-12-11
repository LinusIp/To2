// The /api/auth/* routes end to end on an in-memory SQLite (real migrations, real SQL), with D1 / env mocked and a capturing
// email sender: sign-up (guest becomes the account), consent email + parent decision, log-in with a guest merge, log-out
// (one / everywhere), forgot + reset, account deletion, Google (dev mock), cross-site refusal and rate limits.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { addUser, migratedDb, type TestDb } from "@/lib/auth/testkit";
import type { EmailMessage } from "@/lib/auth/email/templates";

let db: TestDb;
let extraEnv: Record<string, string> = {};
vi.mock("@/lib/env", () => ({ getEnv: () => ({ DB: db, KV: { get: async () => null, delete: async () => {} }, ...extraEnv }), isMock: () => true }));
vi.mock("@/lib/auth/db", () => ({ authDb: async () => db }));
vi.mock("@/lib/server/store", () => ({ storeGetText: async () => null, storeDelete: async () => {} }));
// a production build or the dev server (decides email/google "off" vs "mock")
let production = false;
vi.mock("@/lib/server/devKey", async (orig) => ({ ...(await orig<typeof import("@/lib/server/devKey")>()), isProductionBuild: () => production }));
// the random cleanup must not touch rows mid-test (it has its own tests in src/lib/auth/cleanup.test.ts)
vi.mock("@/lib/auth/cleanup", () => ({ maybeSweep: () => null }));
// the account switches (src/config/auth.ts): Google-only now; the consent-email flow is kept for later and tested with it on
let consentEmail = false;
let emailAccounts = false;
vi.mock("@/config/auth", async (orig) => {
  const real = await orig<typeof import("@/config/auth")>();
  return {
    ...real,
    get CONSENT_EMAIL() {
      return consentEmail;
    },
    get EMAIL_ACCOUNTS() {
      return emailAccounts;
    },
  };
});

const { setEmailSender } = await import("@/lib/auth/email/sender");
const { createSessionRow } = await import("@/lib/auth/sessions");
const { getAccount } = await import("@/lib/auth/accounts");
const signupRoute = await import("./signup/route");
const loginRoute = await import("./login/route");
const logoutRoute = await import("./logout/route");
const forgotRoute = await import("./forgot/route");
const resetRoute = await import("./reset/route");
const infoRoute = await import("./consent/info/route");
const decideRoute = await import("./consent/decide/route");
const resendRoute = await import("./consent/resend/route");
const accountRoute = await import("./account/route");
const gStart = await import("./google/start/route");
const gCallback = await import("./google/callback/route");
const configRoute = await import("./config/route");

const sent: EmailMessage[] = [];
const ORIGIN = "http://localhost:5190";
let ipN = 0;

function req(path: string, body?: unknown, o: { cookie?: string; method?: string; origin?: string | null; ip?: string; base?: string } = {}) {
  const base = o.base ?? ORIGIN;
  const headers: Record<string, string> = { "content-type": "application/json", "cf-connecting-ip": o.ip ?? `10.0.0.${ipN}` };
  if (o.origin !== null) headers.origin = o.origin ?? base;
  if (o.cookie) headers.cookie = o.cookie;
  return new Request(`${base}${path}`, { method: o.method ?? "POST", headers, body: body === undefined ? undefined : JSON.stringify(body) });
}
/** the to2_sid value a response sets ("" = cleared) */
const sid = (r: Response) => {
  const c = r.headers.getSetCookie().find((x) => x.startsWith("to2_sid="));
  return c ? c.slice(8, c.indexOf(";")) : null;
};
const cookieOf = (r: Response) => `to2_sid=${sid(r)}`;
const tokenOf = (m: EmailMessage) => new URL(m.link).searchParams.get("t")!;
const count = (sql: string) => (db.raw.prepare(sql).get() as { n: number }).n;

async function guest(id: string, xp = 0) {
  addUser(db, id, { xp });
  return `to2_sid=${await createSessionRow(db, id, "guest", null)}`;
}

beforeEach(() => {
  db = migratedDb();
  production = false;
  consentEmail = false;
  emailAccounts = false;
  extraEnv = {};
  sent.length = 0;
  ipN++;
  setEmailSender({ name: "test", send: async (m) => (sent.push(m), { ok: true }) });
});

const adult = { age: 17, displayName: "Aziz", email: "Aziz@Gmail.com", password: "parol-12345" };
const kid = { age: 12, displayName: "Lola", email: "lola@mail.uz", password: "parol-12345", parentEmail: "ona@mail.uz" };

describe("POST /api/auth/signup", () => {
  it("the guest becomes the account; a new account session replaces the guest cookie; the child gets a verify email", async () => {
    const g = await guest("g1", 80);
    const r = await signupRoute.POST(req("/api/auth/signup", adult, { cookie: g }));
    expect(r.status).toBe(200);
    expect(await r.json()).toEqual({ ok: true, consent: "not_needed", parentEmail: null, emailSent: true });
    expect(sid(r)).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(await getAccount(db, "g1")).toMatchObject({ email: "aziz@gmail.com", display_name: "Aziz" });
    expect(db.raw.prepare("SELECT kind FROM sessions WHERE user_id = 'g1'").all()).toEqual([{ kind: "account" }]);
    expect(sent.map((m) => [m.kind, m.to])).toEqual([["verify", "aziz@gmail.com"]]);
    expect(sent[0].link).toMatch(/^http:\/\/localhost:5190\/email-tasdiqlash\?t=/);
  });

  it("under 16: the parent gets the consent email, the child gets nothing", async () => {
    const r = await signupRoute.POST(req("/api/auth/signup", kid, { cookie: await guest("g1") }));
    expect(await r.json()).toEqual({ ok: true, consent: "pending", parentEmail: "o•••@mail.uz", emailSent: true });
    expect(sent.map((m) => [m.kind, m.to])).toEqual([["consent", "ona@mail.uz"]]);
    expect(sent[0].text).toContain("Lola");
    expect(sent[0].link).toMatch(/\/ota-ona\/rozilik\?t=/);
  });

  it("validates input in Uzbek and refuses cross-site / non-JSON requests", async () => {
    const bad = async (b: unknown) => (await (await signupRoute.POST(req("/api/auth/signup", b))).json()) as { code: string };
    expect((await bad({ ...adult, email: "nope" })).code).toBe("email");
    expect((await bad({ ...adult, password: "short" })).code).toBe("password-short");
    expect((await bad({ ...adult, age: 3 })).code).toBe("age");
    expect((await bad({ ...adult, displayName: " " })).code).toBe("name");
    expect((await bad({ ...kid, parentEmail: undefined })).code).toBe("parent-email-needed");
    expect((await bad({ ...kid, parentEmail: "lola@mail.uz" })).code).toBe("parent-email-same");
    expect((await signupRoute.POST(req("/api/auth/signup", adult, { origin: "https://evil.example" }))).status).toBe(403);
    const form = new Request(`${ORIGIN}/api/auth/signup`, { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: "a=1" });
    expect((await signupRoute.POST(form)).status).toBe(415);
    expect(count("SELECT count(*) AS n FROM accounts")).toBe(0);
  });

  it("a taken email is a 409; 10 sign-ups an hour per IP, then 429", async () => {
    await signupRoute.POST(req("/api/auth/signup", adult, { cookie: await guest("g1") }));
    expect((await signupRoute.POST(req("/api/auth/signup", { ...adult, email: "aziz@gmail.com" }, { cookie: await guest("g2") }))).status).toBe(409);
    let last = 0;
    for (let i = 0; i < 9; i++) last = (await signupRoute.POST(req("/api/auth/signup", { ...adult, email: `x${i}@b.uz` }))).status;
    expect(last).toBe(429);
  });
});

describe("POST /api/auth/login", () => {
  beforeEach(async () => {
    await signupRoute.POST(req("/api/auth/signup", adult, { cookie: await guest("acc", 300), ip: "1.1.1.1" }));
  });

  it("wrong password and unknown email get the same 401", async () => {
    const a = await loginRoute.POST(req("/api/auth/login", { email: "aziz@gmail.com", password: "wrong-pass" }));
    const b = await loginRoute.POST(req("/api/auth/login", { email: "nobody@gmail.com", password: "wrong-pass" }));
    expect([a.status, b.status]).toEqual([401, 401]);
    expect(await a.json()).toEqual(await b.json());
  });

  it("logs in from a guest device and merges its XP into the account", async () => {
    const g = await guest("dev2", 120);
    const r = await loginRoute.POST(req("/api/auth/login", { email: "AZIZ@gmail.com", password: "parol-12345" }, { cookie: g }));
    expect(r.status).toBe(200);
    const j = (await r.json()) as { name: string; merged: { xp: number } };
    expect(j.name).toBe("Aziz");
    expect(j.merged.xp).toBe(120);
    expect(db.raw.prepare("SELECT xp FROM users WHERE id = 'acc'").get()).toEqual({ xp: 420 });
    expect(count("SELECT count(*) AS n FROM users WHERE id = 'dev2'")).toBe(0);
    const s = sid(r)!;
    expect(s).not.toBe(g.slice(8));
    // the new cookie opens the account
    const { currentSession } = await import("@/lib/server/session");
    expect(await currentSession(new Request(`${ORIGIN}/x`, { headers: { cookie: `to2_sid=${s}` } }))).toMatchObject({ userId: "acc", kind: "account" });
  });

  it("8 wrong tries from one IP → 429 there (even with the right password), but the owner on another IP still gets in", async () => {
    for (let i = 0; i < 8; i++) await loginRoute.POST(req("/api/auth/login", { email: "aziz@gmail.com", password: `wrong-${i}-pass` }, { ip: "9.9.9.9" }));
    const r = await loginRoute.POST(req("/api/auth/login", { email: "aziz@gmail.com", password: "parol-12345" }, { ip: "9.9.9.9" }));
    expect(r.status).toBe(429);
    expect(r.headers.get("retry-after")).toBeTruthy();
    const home = await loginRoute.POST(req("/api/auth/login", { email: "aziz@gmail.com", password: "parol-12345" }, { ip: "7.7.7.7" }));
    expect(home.status).toBe(200);
  });

  it("guessing spread over many IPs hits the per-email cap (50 / 15 min)", async () => {
    let last = 0;
    for (let i = 0; i < 51; i++) last = (await loginRoute.POST(req("/api/auth/login", { email: "aziz@gmail.com", password: `wrong-${i}-pass` }, { ip: `8.8.${i}.1` }))).status;
    expect(last).toBe(429);
  });
});

describe("log-out, delete", () => {
  it("log-out clears this device; a guest can't log out (it would lose its progress)", async () => {
    const r = await signupRoute.POST(req("/api/auth/signup", adult, { cookie: await guest("acc") }));
    const out = await logoutRoute.POST(req("/api/auth/logout", {}, { cookie: cookieOf(r) }));
    expect(sid(out)).toBe("");
    expect(count("SELECT count(*) AS n FROM sessions")).toBe(0);
    expect((await logoutRoute.POST(req("/api/auth/logout", {}, { cookie: await guest("g2") }))).status).toBe(401);
  });

  it("log-out everywhere ends the other devices and keeps this one", async () => {
    const r = await signupRoute.POST(req("/api/auth/signup", adult, { cookie: await guest("acc") }));
    await createSessionRow(db, "acc", "account", null);
    await createSessionRow(db, "acc", "account", null);
    const out = await logoutRoute.POST(req("/api/auth/logout", { everywhere: true }, { cookie: cookieOf(r) }));
    expect(await out.json()).toEqual({ ok: true, ended: 2 });
    expect(count("SELECT count(*) AS n FROM sessions WHERE user_id = 'acc'")).toBe(1);
  });

  it("DELETE /api/auth/account needs confirm and a logged-in account; deletes everything", async () => {
    const r = await signupRoute.POST(req("/api/auth/signup", adult, { cookie: await guest("acc", 50) }));
    expect((await accountRoute.DELETE(req("/api/auth/account", {}, { cookie: cookieOf(r), method: "DELETE" }))).status).toBe(400);
    expect((await accountRoute.DELETE(req("/api/auth/account", { confirm: true }, { method: "DELETE" }))).status).toBe(401);
    const del = await accountRoute.DELETE(req("/api/auth/account", { confirm: true, from: "web" }, { cookie: cookieOf(r), method: "DELETE" }));
    expect(del.status).toBe(200);
    expect(sid(del)).toBe("");
    expect(count("SELECT count(*) AS n FROM users")).toBe(0);
    expect(count("SELECT count(*) AS n FROM accounts")).toBe(0);
    expect(db.raw.prepare("SELECT event, detail FROM auth_audit ORDER BY id DESC LIMIT 1").get()).toEqual({ event: "account_deleted", detail: '{"reason":"web"}' });
  });
});

describe("forgot + reset", () => {
  it("the same answer for known and unknown emails; the link sets a new password once", async () => {
    await signupRoute.POST(req("/api/auth/signup", adult, { cookie: await guest("acc") }));
    sent.length = 0;
    const a = await forgotRoute.POST(req("/api/auth/forgot", { email: "aziz@gmail.com" }));
    const b = await forgotRoute.POST(req("/api/auth/forgot", { email: "nobody@gmail.com" }));
    expect([await a.json(), await b.json()]).toEqual([{ ok: true }, { ok: true }]);
    expect(sent.map((m) => m.kind)).toEqual(["reset"]);
    const token = tokenOf(sent[0]);
    expect((await resetRoute.POST(req("/api/auth/reset", { token, password: "short" }))).status).toBe(400);
    expect((await resetRoute.POST(req("/api/auth/reset", { token, password: "yangi-parol-1" }))).status).toBe(200);
    expect((await resetRoute.POST(req("/api/auth/reset", { token, password: "yangi-parol-2" }))).status).toBe(400);
    expect((await loginRoute.POST(req("/api/auth/login", { email: "aziz@gmail.com", password: "yangi-parol-1" }))).status).toBe(200);
  });

  it("3 reset emails an hour per address", async () => {
    await signupRoute.POST(req("/api/auth/signup", adult, { cookie: await guest("acc") }));
    const codes = [];
    for (let i = 0; i < 4; i++) codes.push((await forgotRoute.POST(req("/api/auth/forgot", { email: "aziz@gmail.com" }, { ip: `7.7.7.${i}` }))).status);
    expect(codes).toEqual([200, 200, 200, 429]);
  });
});

describe("parent consent routes", () => {
  it("info → granted: the child's verification email goes out only now", async () => {
    await signupRoute.POST(req("/api/auth/signup", kid, { cookie: await guest("kid") }));
    const token = tokenOf(sent[0]);
    sent.length = 0;
    expect(await (await infoRoute.POST(req("/api/auth/consent/info", { token }))).json()).toEqual({ state: "ok", child: { name: "Lola", age: 12 } });
    expect(await (await decideRoute.POST(req("/api/auth/consent/decide", { token, decision: "granted" }))).json()).toEqual({ state: "granted" });
    expect(sent.map((m) => [m.kind, m.to])).toEqual([["verify", "lola@mail.uz"]]);
    expect(await (await infoRoute.POST(req("/api/auth/consent/info", { token }))).json()).toEqual({ state: "used" });
  });

  it("denied deletes the child's account", async () => {
    await signupRoute.POST(req("/api/auth/signup", kid, { cookie: await guest("kid") }));
    expect(await (await decideRoute.POST(req("/api/auth/consent/decide", { token: tokenOf(sent[0]), decision: "denied" }))).json()).toEqual({ state: "denied" });
    expect(count("SELECT count(*) AS n FROM users")).toBe(0);
  });

  it("resend: a new link to a new parent email, 3 a day", async () => {
    const r = await signupRoute.POST(req("/api/auth/signup", kid, { cookie: await guest("kid") }));
    const c = cookieOf(r);
    const one = await resendRoute.POST(req("/api/auth/consent/resend", { parentEmail: "ota@mail.uz" }, { cookie: c }));
    expect(await one.json()).toEqual({ ok: true, status: "pending", parentEmail: "o•••@mail.uz" });
    expect(sent.at(-1)?.to).toBe("ota@mail.uz");
    // the first link no longer works
    expect(await (await infoRoute.POST(req("/api/auth/consent/info", { token: tokenOf(sent[0]) }))).json()).toEqual({ state: "used" });
    await resendRoute.POST(req("/api/auth/consent/resend", {}, { cookie: c }));
    await resendRoute.POST(req("/api/auth/consent/resend", {}, { cookie: c }));
    expect((await resendRoute.POST(req("/api/auth/consent/resend", {}, { cookie: c }))).status).toBe(429);
  });
});

/** start → (the dev mock picker) → callback, as the browser would; `code` defaults to "mock:<email>" */
async function google(intent: "signup" | "login", body: Record<string, unknown>, cookie: string | undefined, email: string, code = `mock:${email}`) {
  const s = await gStart.POST(req("/api/auth/google/start", { intent, ...body }, { cookie }));
  expect(s.status).toBe(200);
  const { url } = (await s.json()) as { url: string };
  expect(url).toMatch(/\/kirish\/google-mock\?state=/);
  const state = new URL(url).searchParams.get("state")!;
  const oauth = s.headers.getSetCookie().find((x) => x.startsWith("to2_oauth="))!;
  const cookies = [cookie, oauth.slice(0, oauth.indexOf(";"))].filter(Boolean).join("; ");
  return gCallback.GET(new Request(`${ORIGIN}/api/auth/google/callback?state=${state}&code=${encodeURIComponent(code)}`, { headers: { cookie: cookies } }));
}

describe("Google-only accounts (now: CONSENT_EMAIL and EMAIL_ACCOUNTS off)", () => {
  it("sign-up: no age or parent email asked; the guest becomes the account with Google's name, consent not_asked; → next", async () => {
    const g = await guest("g1", 40);
    const r = await google("signup", { next: "/lesson/frac-add-unlike" }, g, "aziz@gmail.com", "mock:aziz@gmail.com|Aziz Karimov");
    expect(r.status).toBe(302);
    expect(r.headers.get("location")).toBe(`${ORIGIN}/kirish/tayyor?new=1&next=%2Flesson%2Ffrac-add-unlike`);
    expect(await getAccount(db, "g1")).toMatchObject({ email: "aziz@gmail.com", display_name: "Aziz Karimov", consent_status: "not_asked", birth_year: 0, pw_hash: null });
    expect(db.raw.prepare("SELECT nickname, xp FROM users WHERE id = 'g1'").get()).toEqual({ nickname: "Aziz", xp: 40 }); // progress kept
    expect(db.raw.prepare("SELECT kind FROM sessions WHERE user_id = 'g1'").all()).toEqual([{ kind: "account" }]);
    expect(sent).toEqual([]); // no consent / verify email
    expect(count("SELECT count(*) AS n FROM parent_consents")).toBe(0);
  });

  it("the account view: Google, email, no age, consent not_asked", async () => {
    const { accountView } = await import("@/lib/auth/accounts");
    await google("signup", {}, await guest("g1"), "lola@gmail.com", "mock:lola@gmail.com|Lola");
    expect(await accountView(db, (await getAccount(db, "g1"))!)).toMatchObject({ displayName: "Lola", email: "lola@gmail.com", method: "google", age: null, consent: { status: "not_asked" } });
  });

  it("«Menda hisob bor» on a fresh device with an unknown Google account: the account is created (grade 7) → pick a tutor", async () => {
    const r = await google("login", {}, undefined, "new@gmail.com", "mock:new@gmail.com|Yangi Bola");
    expect(r.headers.get("location")).toBe(`${ORIGIN}/onboarding`);
    expect(db.raw.prepare("SELECT u.nickname, u.grade FROM users u JOIN accounts a ON a.user_id = u.id WHERE a.email = 'new@gmail.com'").get()).toEqual({ nickname: "Yangi", grade: 7 });
  });

  it("a known Google account logs in from another guest device (merging it) and lands on next", async () => {
    await google("signup", {}, await guest("g1", 40), "ziyo@gmail.com");
    const r = await google("login", { next: "/profile" }, await guest("g2", 15), "ziyo@gmail.com");
    expect(r.headers.get("location")).toBe(`${ORIGIN}/kirish/tayyor?xp=15&next=%2Fprofile`);
    expect(db.raw.prepare("SELECT xp FROM users WHERE id = 'g1'").get()).toEqual({ xp: 55 });
  });

  it("next is same-site only; a name-less Google account gets the guest name", async () => {
    const r = await google("signup", { next: "//evil.example/x" }, await guest("g1"), "anon@gmail.com");
    expect(r.headers.get("location")).toBe(`${ORIGIN}/kirish/tayyor?new=1&next=%2Fhome`);
    expect((await getAccount(db, "g1"))?.display_name).toBeTruthy();
  });

  it("an error goes back to the screen with next kept", async () => {
    const s = await gStart.POST(req("/api/auth/google/start", { intent: "signup", next: "/profile" }));
    const state = new URL(((await s.json()) as { url: string }).url).searchParams.get("state")!;
    const r = await gCallback.GET(new Request(`${ORIGIN}/api/auth/google/callback?state=${state}&code=mock:a@b.uz`)); // no binding cookie
    expect(r.headers.get("location")).toBe(`${ORIGIN}/profil-yarat?next=%2Fprofile&e=google`);
  });

  it("a class behind one school IP can all start Google; a script is stopped after 120 an hour", async () => {
    const start = () => gStart.POST(req("/api/auth/google/start", { intent: "signup" }, { ip: "203.0.113.7" }));
    for (let i = 0; i < 120; i++) expect((await start()).status).toBe(200);
    const r = await start();
    expect(r.status).toBe(429);
    expect(await r.json()).toMatchObject({ code: "too-many" });
  });

  it("config: email is off (EMAIL_ACCOUNTS), Google is the mock on the dev server", async () => {
    expect(await (await configRoute.GET(req("/api/auth/config", undefined, { method: "GET" }))).json()).toEqual({ google: "mock", email: "off" });
  });

  it("production: Google only on buddyapp.uz with the client id; off on workers.dev and without the id", async () => {
    production = true;
    const cfg = async (base: string) => (await (await configRoute.GET(req("/api/auth/config", undefined, { method: "GET", base }))).json()) as { google: string };
    expect((await cfg("https://buddyapp.uz")).google).toBe("off"); // no client id yet
    extraEnv = { GOOGLE_CLIENT_ID: "test-client.apps.googleusercontent.com", GOOGLE_CLIENT_SECRET: "test-secret" };
    expect((await cfg("https://buddyapp.uz")).google).toBe("real");
    expect((await cfg("https://to2.locallabs-io.workers.dev")).google).toBe("off");
    const off = await gStart.POST(req("/api/auth/google/start", { intent: "signup" }, { base: "https://to2.locallabs-io.workers.dev" }));
    expect(off.status).toBe(404);
    const on = await gStart.POST(req("/api/auth/google/start", { intent: "signup", next: "/home" }, { base: "https://buddyapp.uz" }));
    expect(on.status).toBe(200);
    const u = new URL(((await on.json()) as { url: string }).url);
    expect(u.origin + u.pathname).toBe("https://accounts.google.com/o/oauth2/v2/auth");
    expect(u.searchParams.get("redirect_uri")).toBe("https://buddyapp.uz/api/auth/google/callback");
    expect(u.searchParams.get("scope")).toBe("openid email profile");
    expect(u.searchParams.get("client_id")).toBe("test-client.apps.googleusercontent.com");
    expect(on.headers.getSetCookie().find((c) => c.startsWith("to2_oauth="))).toMatch(/; Secure/);
  });
});

describe("Google with the consent email on (CONSENT_EMAIL, once email is back)", () => {
  beforeEach(() => {
    consentEmail = true;
  });

  it("sign-up with Google: the guest becomes the account, email verified; under 16 → parent email", async () => {
    const r = await google("signup", { age: 13, displayName: "Ziyo", parentEmail: "ota@mail.uz" }, await guest("g1", 40), "ziyo@gmail.com");
    expect(r.status).toBe(302);
    expect(r.headers.get("location")).toBe(`${ORIGIN}/profil-yarat?s=sent`);
    expect(await getAccount(db, "g1")).toMatchObject({ email: "ziyo@gmail.com", consent_status: "pending", pw_hash: null });
    expect((await getAccount(db, "g1"))?.email_verified_at).toBeTruthy();
    expect(sent.map((m) => [m.kind, m.to])).toEqual([["consent", "ota@mail.uz"]]);
  });

  it("log in with Google from another guest device merges it; an unknown Google login is refused", async () => {
    await google("signup", { age: 20, displayName: "Ziyo" }, await guest("g1", 40), "ziyo@gmail.com");
    const r = await google("login", {}, await guest("g2", 15), "ziyo@gmail.com");
    expect(r.headers.get("location")).toBe(`${ORIGIN}/kirish/tayyor?xp=15`);
    expect(db.raw.prepare("SELECT xp FROM users WHERE id = 'g1'").get()).toEqual({ xp: 55 });
    const none = await google("login", {}, undefined, "stranger@gmail.com");
    expect(none.headers.get("location")).toBe(`${ORIGIN}/kirish?e=google-none`);
  });

  it("a callback without the browser-binding cookie, or a reused state, is refused", async () => {
    const s = await gStart.POST(req("/api/auth/google/start", { intent: "login" }));
    const state = new URL(((await s.json()) as { url: string }).url).searchParams.get("state")!;
    const r = await gCallback.GET(new Request(`${ORIGIN}/api/auth/google/callback?state=${state}&code=mock:a@b.uz`));
    expect(r.headers.get("location")).toBe(`${ORIGIN}/kirish?e=google`);
    const again = await gCallback.GET(new Request(`${ORIGIN}/api/auth/google/callback?state=${state}&code=mock:a@b.uz`));
    expect(again.headers.get("location")).toBe(`${ORIGIN}/kirish?e=google`);
  });

  it("a Google email that already has a password account is sent to log in with the password", async () => {
    await signupRoute.POST(req("/api/auth/signup", adult, { cookie: await guest("acc") }));
    const r = await google("signup", { age: 20, displayName: "Aziz" }, await guest("g2"), "aziz@gmail.com");
    expect(r.headers.get("location")).toBe(`${ORIGIN}/profil-yarat?e=google-email`);
  });
});

describe("no email provider / a failed send", () => {
  it("config (EMAIL_ACCOUNTS on): email mock on the dev server, off in a production build without a provider", async () => {
    emailAccounts = true;
    const get = async () => (await configRoute.GET(req("/api/auth/config", undefined, { method: "GET", base: "https://buddyapp.uz" }))).json();
    expect(await get()).toEqual({ google: "mock", email: "mock" });
    production = true;
    expect(await get()).toEqual({ google: "off", email: "off" });
  });

  it("production without a provider: sign-up, forgot, consent resend and Google sign-up answer 503 in Uzbek, nothing is created", async () => {
    production = true;
    setEmailSender(null); // the real choice: no provider → mock → would claim nothing; the routes must refuse first
    const g = await guest("g1");
    for (const r of [
      await signupRoute.POST(req("/api/auth/signup", kid, { cookie: g })),
      await forgotRoute.POST(req("/api/auth/forgot", { email: "a@b.uz" })),
      await resendRoute.POST(req("/api/auth/consent/resend", {}, { cookie: g })),
    ]) {
      expect(r.status).toBe(503);
      expect(await r.json()).toMatchObject({ code: "email-off", error: expect.stringContaining("tez orada") });
    }
    expect(count("SELECT count(*) AS n FROM accounts")).toBe(0);
    expect(count("SELECT count(*) AS n FROM parent_consents")).toBe(0);
    // Google set up but no email provider: with the consent email on, a Google sign-up is refused too; a log-in may start.
    // Google-only (consent email off, now): the sign-up starts, it needs no email.
    extraEnv = { GOOGLE_CLIENT_ID: "test-client", GOOGLE_CLIENT_SECRET: "test-secret" };
    const base = "https://buddyapp.uz";
    consentEmail = true;
    const gs = await gStart.POST(req("/api/auth/google/start", { intent: "signup", age: 12, displayName: "Lola", parentEmail: "ona@mail.uz" }, { base }));
    expect(gs.status).toBe(503);
    expect((await gStart.POST(req("/api/auth/google/start", { intent: "login" }, { base }))).status).toBe(200);
    consentEmail = false;
    expect((await gStart.POST(req("/api/auth/google/start", { intent: "signup" }, { base }))).status).toBe(200);
  });

  it("log-in still works without a provider (it sends nothing)", async () => {
    await signupRoute.POST(req("/api/auth/signup", adult, { cookie: await guest("acc") }));
    production = true;
    setEmailSender(null);
    expect((await loginRoute.POST(req("/api/auth/login", { email: adult.email, password: adult.password }))).status).toBe(200);
  });

  it("a failed consent email: the account exists, the answer says emailSent: false; resend then reports 502 or succeeds", async () => {
    setEmailSender({ name: "down", send: async () => ({ ok: false }) });
    const r = await signupRoute.POST(req("/api/auth/signup", kid, { cookie: await guest("g1") }));
    expect(r.status).toBe(200);
    expect(await r.json()).toMatchObject({ consent: "pending", emailSent: false });
    const cookie = cookieOf(r);
    const again = await resendRoute.POST(req("/api/auth/consent/resend", {}, { cookie }));
    expect(again.status).toBe(502);
    expect(await again.json()).toMatchObject({ code: "email-failed" });
    setEmailSender({ name: "back", send: async (m) => (sent.push(m), { ok: true }) });
    const ok = await resendRoute.POST(req("/api/auth/consent/resend", {}, { cookie }));
    expect(ok.status).toBe(200);
    expect(sent.map((m) => m.kind)).toEqual(["consent"]);
  });

  it("a failed reset email says so (502) instead of the usual 'sent'", async () => {
    await signupRoute.POST(req("/api/auth/signup", adult, { cookie: await guest("acc") }));
    setEmailSender({ name: "down", send: async () => ({ ok: false }) });
    const r = await forgotRoute.POST(req("/api/auth/forgot", { email: adult.email }));
    expect(r.status).toBe(502);
    // an unknown email sends nothing, so nothing can fail: the usual answer
    expect((await forgotRoute.POST(req("/api/auth/forgot", { email: "nobody@x.uz" }))).status).toBe(200);
  });

  it("Google sign-up whose consent email fails lands on the «Qayta yuborish» screen", async () => {
    consentEmail = true;
    setEmailSender({ name: "down", send: async () => ({ ok: false }) });
    const g = await guest("g1");
    const start = await gStart.POST(req("/api/auth/google/start", { intent: "signup", age: 12, displayName: "Lola", parentEmail: "ona@mail.uz" }, { cookie: g }));
    const { url } = (await start.json()) as { url: string };
    const state = new URL(url).searchParams.get("state")!;
    const oauth = start.headers.getSetCookie().find((c) => c.startsWith("to2_oauth="))!.split(";")[0];
    const cb = await gCallback.GET(new Request(`${ORIGIN}/api/auth/google/callback?state=${encodeURIComponent(state)}&code=${encodeURIComponent("mock:lola@gmail.com")}`, { headers: { cookie: `${g}; ${oauth}` } }));
    expect(cb.status).toBe(302);
    expect(cb.headers.get("location")).toBe(`${ORIGIN}/profil-yarat?s=sent&mail=failed`);
  });
});
