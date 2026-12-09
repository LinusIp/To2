# Build report — accounts and registration (8 Dec 2026)

Branch `claude/registration-13f111` (not merged to main, not deployed). The plan with every decision is in
[plan.md](plan.md); this file says what was built, what the owner has to set up, and what is still open.

## 1. What is built

**Owner decisions, as built:** guest first (no sign-up wall, still 3 taps to the tutor). One account per child. No family
account. No Free/Pro. Under 16 → the parent's email + a consent link.

| Area | What | Where |
|---|---|---|
| Database | 7 new tables: `accounts`, `sessions`, `parent_consents`, `auth_tokens`, `auth_audit`, `auth_throttle`, `merges`. The guest's `users.id` becomes the account (1:1), so sign-up moves nothing. | `drizzle/0004_accounts.sql`, `src/db/schema.ts`, `src/db/authDdl.ts` (the same DDL for the self-bootstrapping dev DB) |
| Passwords | PBKDF2-SHA256 via WebCrypto, 100,000 iterations (the Workers maximum), 16-byte salt per user. Old hashes are re-hashed at login when the count goes up. Constant-time compares. An unknown email still spends the same hashing time. | `src/lib/auth/crypto.ts` |
| Tokens | 32 random bytes, base64url. Only the SHA-256 is stored. Single use (`UPDATE … RETURNING`). Lifetimes: verify 24 h, reset 1 h, parent consent 7 days, Google state 10 min. | `src/lib/auth/accounts.ts` |
| Sessions | A D1 row (id = sha256 of the cookie). HttpOnly `to2_sid`, SameSite=Lax, 180 days. The old KV-style guest cookies still work and are moved to D1 at the next login. "Barcha qurilmalardan chiqish" revokes the others. | `src/lib/auth/sessions.ts`, `src/lib/server/session.ts` |
| Rate limits | In D1 (`auth_throttle`), never KV. Keys are hashed. Login per 15 min: 20 per IP, **8 per email + IP** (strict), **50 per email across all IPs** (loose). So a stranger can't lock a child out with 8 wrong passwords, and spread-out guessing still stops. Sign-up: 10/h per IP. Reset: 3/h per email, 10/h per IP. Consent emails: 3/day per child. | `src/lib/auth/throttle.ts` |
| Cleanup | On about 1 in 50 accepted auth POSTs, a bounded delete (at most 200 rows per table) removes expired or revoked sessions, used or expired tokens, and throttle rows whose window has ended. It runs after the response via `after()` (the Worker's `waitUntil`). No cron, no KV. | `src/lib/auth/cleanup.ts` |
| Redirects | `?next=` only accepts a path on our own site. It refuses backslashes (`/\evil.com`), control characters and `//`, and the parsed URL must keep our origin. | `src/lib/auth/next.ts` |
| CSRF | JSON-only bodies + a same-origin `Origin` check on every auth POST. | `src/lib/auth/http.ts` |
| Guest merge | When someone logs in on a device that has guest progress: XP adds up, mastery keeps the best, attempts/answers/lessons move, achievements union, the streak is recounted from the merged days, and the account's tutor is kept. It runs as one D1 batch. A `merges` row makes it idempotent: two parallel logins merge once. | `src/lib/auth/merge.ts` |
| Consent | States `not_needed`, `pending` and `granted`. The parent's page (`/ota-ona/rozilik`) says what is and isn't stored and has «Roziman» / «Rad etaman». If the parent refuses, everything is deleted. With no answer in 30 days, the login data is erased and the learner falls back to a guest on that device. Every consent event is audited. | `src/lib/auth/consent.ts`, `accounts.ts` |
| Google | Authorization code + PKCE. The state is single-use and tied to the browser by a cookie. ID-token claims (iss, aud, exp, email_verified) are checked after the server-side code exchange. In dev, with no client id, a mock screen (`/kirish/google-mock`) stands in. In a production build without a client id, the button is hidden. | `src/lib/auth/google.ts`, `src/app/api/auth/google/*` |
| Email | `EmailSender` adapter. The **mock** logs the link only on the dev server and lists it at `/dev/mail` (404 in production). **Resend** is the real adapter (plain `fetch`, no SDK). Uzbek templates (verify, parent consent, reset): text + escaped HTML. | `src/lib/auth/email/*` |
| Email mode | `/api/auth/config` → `email: real \| mock \| off`. **`off`** = a production build with no provider. Then accounts are switched off as a whole: the save card, «Menda hisob bor» and the Settings "Profil yarat" row are hidden; `/profil-yarat` and `/kirish` show a short "tez orada" screen; `signup`, `forgot`, `consent/resend` and Google sign-up answer **503** with an Uzbek message. Log-in keeps working, since it sends nothing. A real send that fails is never reported as sent: signup returns `emailSent: false` (the child sees «Xat yuborilmadi» + «Qayta yuborish»), resend and forgot return **502**, and a Google sign-up lands on `?s=sent&mail=failed`. The production mock now returns `ok: false`. | `src/lib/auth/email/sender.ts`, `http.ts`, `CreateProfile.tsx` |
| API | `POST /api/auth/{signup,login,logout,forgot,reset,verify}`, `GET /api/auth/config`, `DELETE /api/auth/account`, `/api/auth/consent/{info,decide,resend}`, `/api/auth/google/{start,callback}`. `GET /api/user` now returns `account`. `DELETE /api/user` deletes the account for an account holder. | `src/app/api/auth/` |
| UI (Uzbek, `src/i18n/uz-auth.ts`) | The save card on the lesson-end screen. `/profil-yarat` (age → name → Google or email+password → parent email → «Ota-onangga xat yubordik»). `/kirish`. `/parolni-tiklash`. `/email-tasdiqlash`. `/ota-ona/rozilik`. `/hisob` (consent status, resend / change parent email, log out, log out everywhere, delete). `/hisobni-ochirish` (the web delete page for Google Play). «Menda hisob bor» on Welcome. A Hisob row in Settings. `/maxfiylik` updated (version 2026-12-08). | `src/components/auth/`, `src/app/*` |

**The save card:** shown to a guest on the lesson-end screen (both lesson players), at most 3 times, never again within
3 days of «Keyinroq», never inside a lesson. Its button is blue, so the screen's one green main button stays the lesson's.

**Android app:** Google blocks its sign-in inside WebViews (`disallowed_useragent`). So inside the Capacitor app
(`window.Capacitor.isNativePlatform()`) the Google button is hidden and a line says to use email. Google works in the
browser. Later: open Google in a Custom Tab and come back through an App Link once the final app id and domain exist
(plan.md §2).

### Migration
`drizzle/0004_accounts.sql` is only additive (new tables + indexes; no existing table changes). It was **not** applied
remotely. Locally:

```powershell
pnpm wrangler d1 migrations apply to2 --local
```

The dev server also creates the tables on its own (`src/db/client.ts` BOOTSTRAP). Before a release the main session
applies it remotely with `--remote`, through `scripts/release.mjs`, as usual.

### Tests
- **vitest, 92 tests:**
  - `src/lib/auth/auth.test.ts` (38): hashing, tokens, throttle including the email+IP rule, consent rules, sign-up/login/reset/consent/delete/fallback;
  - `merge.test.ts` (13): XP, best mastery, moved attempts, streak recount, tutor kept, idempotent, parallel;
  - `cleanup.test.ts` (4): what is deleted and kept, the 200-row bound, the odds, errors only logged;
  - `next.test.ts` (3): redirect tricks;
  - `email/email.test.ts` (8): templates, senders, email mode;
  - `src/app/api/auth/routes.test.ts` (26): every route with D1 in memory, the Origin check, 429 per email+IP and per email, cookies, the Google mock round trip, 503 with no provider, 502 / `emailSent: false` on a failed send.
- **Neighbouring tests, still green:** report, progress server and server helpers (32) after the review fixes. The TTS, tutor and dev-reports routes (48) were green on 30e9c74 and don't touch the changed files.
- `node scripts/tsc-ci.mjs`: no new type errors.
- **Browser, mock mode, own port 5231, no `.dev.vars`:** Welcome («Menda hisob bor») → a guest finishes a lesson → save card → «Profil yarat» → age 12 → name → email+password → parent email → «Ota-onangga xat yubordik». Then the consent link from `/dev/mail` → «Roziman» (the child's verify email is sent on consent) → `/hisob` shows «Berilgan» → verify link → log out → Welcome → «Menda hisob bor» → log in → `/home`. Settings shows the Hisob row (and no «Boshidan boshlash» for an account). `/hisobni-ochirish` → confirm → deleted, and a new login is refused. No server errors.
- **Screenshots:** `docs/screenshots/registration/` (`m*` = phone 390×844, `d*` = desktop 1280×800). `m8-account-page.jpg` was taken just before one fix: the consent status is now shown once, not twice.
- **Not run:** `pnpm build` and the e2e suite (heat rule). Nothing was added to `e2e/` yet. The review fixes (email off / «Qayta yuborish» screens) were checked with unit and route tests only, with no browser run.

## 2. What the owner has to set up (exact clicks, no values here)

### Google sign-in (optional; without it the button is hidden in production)
1. Go to https://console.cloud.google.com → project picker → **New project** → name it "Buddy" → **Create**.
2. **APIs & Services → OAuth consent screen** (now "Google Auth Platform"):
   - **Get started**; app name "Buddy"; your support email; Audience **External**; contact email; **Create**.
   - **Branding:** add the logo, the home page `https://<domain>/`, the privacy policy `https://<domain>/maxfiylik`, and the authorized domain `<domain>`.
   - **Data access:** scopes `openid`, `email` and `profile` only.
   - **Audience → Publish app.** These are non-sensitive scopes, so no review is needed. Until you publish, only test users can sign in.
3. **Clients → Create client** → type **Web application**, name "Buddy web".
   - **Authorized redirect URIs:** `https://<domain>/api/auth/google/callback`. Add `http://localhost:5173/api/auth/google/callback` too if you want the real Google on the dev server.
   - **Create.** Copy the client id and the secret; the secret is shown once.
4. In the repo:
   - In `cloudflare.config.ts` → `env`, add `GOOGLE_CLIENT_ID: bindings.text("<client id>")`. The client id is public.
   - Set the secret with `pnpm wrangler secret put GOOGLE_CLIENT_SECRET` and paste it when asked. Never put it in git.
   - Local, optional: put both in `.dev.vars` (see `.dev.vars.example`).
5. Deploy (main session, `scripts/release.mjs`). `/api/auth/config` should then say `{"google":"real"}`.

### Email provider (without it, accounts stay switched off in production: the app works guest-only and shows "tez orada")
Choose one. Each has a free tier; **check the current limits on their pricing page.** No account was created.

| Provider | Free tier (as I know it — verify) | Notes |
|---|---|---|
| **Resend** (adapter built) | ~3,000 emails/month, 100/day, 1 domain | Simple REST, works from Workers with `fetch`. US-hosted. |
| **Cloudflare Email Service** | In beta; pricing to be confirmed | Same account as the app and no extra key. Needs a new adapter (small: same `EmailSender` interface). |
| **Brevo** | ~300 emails/day | EU-hosted. Needs a small adapter (REST `POST /v3/smtp/email`). |

Steps for Resend:
1. Sign up at https://resend.com → **Domains → Add domain** → pick a domain you own (e.g. `mail.<domain>`).
2. Add the DNS records it shows (SPF `TXT`, DKIM `TXT`/`CNAME`, optional DMARC) in Cloudflare DNS → wait for **Verified**.
3. **API Keys → Create** → permission "Sending access" → this domain only. Copy it.
4. In `cloudflare.config.ts` → `env`, add `EMAIL_PROVIDER: bindings.text("resend")` and `EMAIL_FROM: bindings.text("Buddy <no-reply@mail.<domain>>")`.
5. Set the key with `pnpm wrangler secret put RESEND_API_KEY`.
6. After the deploy, `/api/auth/config` should say `"email":"real"`. Test it: create a profile with age 12 and your own email as the parent's.

### Other
- **Workers Paid** is already on (since 8 Dec). PBKDF2 at 100k iterations uses about 50–100 ms of CPU per login. That is fine on Paid; on Free it would hit the 10 ms limit.
- **D1 writes per action:**
  - sign-up: about 6 (account, session, token, audit, throttle);
  - login: about 4, plus the merge batch when there was a guest;
  - very small against the Paid budget.

## 3. Consent limits I chose (please confirm)
Until a parent confirms, a child under 16:
1. learns normally, exactly like a guest does today;
2. gets no email from us, except a password reset they ask for themselves;
3. can resend the parent email 3 times a day, or change the address;
4. if the parent refuses, the account and all its data are deleted at once;
5. if there is no answer in 30 days, the login data (email, birth year, parent email, password) is erased and the progress stays on the device as a guest. This is done lazily, the next time that account is touched; there is no cron yet.

## 4. Questions for a lawyer (not decided here)
1. Is an email link clicked by "the parent" enough as verifiable consent under ZRU-547 (personal data law), or does it need more (e.g. a parent's ID, a signed form, a phone check)?
2. Can a child under 16 keep using the app as an anonymous guest (nickname + grade, no email) without consent, as today?
3. How long may we keep the consent evidence (the hashed audit: who, when, which policy version) after an account is deleted?
4. Is 30 days a reasonable window before we erase an unconfirmed account?
5. Data localisation: account emails, birth years and parent emails are personal data of Uzbek citizens. Do they have to be in Uzbekistan from day one, or is a later move acceptable for a pilot? (The app's D1 is on Cloudflare.)
6. Do we need to register as a personal-data operator before collecting emails?
7. Is the per-device install id (a random number in localStorage) personal data?
8. Is the minimum age 6 or 8 (the age picker starts at 8)? Is 16 the right consent age for this app?
9. Do we need a Russian version of the privacy policy and the consent email?
10. **Self-approval:** a child can type a second email address of their own as the "parent's" and approve themselves. Is the email link still acceptable, or is a stronger check needed?
11. **Data before consent:** while consent is pending, the account (email, birth year, parent email) already exists and the child keeps learning. Is storing that before the parent says yes allowed, or must the account wait?
12. **Shared devices:** logging in on a device merges that device's guest progress into the account. On a shared family or school device, another child's guest progress could end up in this account. Is that acceptable, or should the merge ask first?

## 5. What is left (not built)
- **A real email provider** (§2). Until then, accounts are switched off in production (a "tez orada" screen; the API answers 503).
- **Google inside the Android app** (Custom Tab + App Links).
- **Expired pending consents** still fall back lazily, when the account is next touched. Dead sessions, tokens and throttle rows are swept opportunistically (about 1 in 50 auth calls). There is no cron.
- **Loose per-email login cap:** a large botnet could fill the 50/15 min cap and block that email for 15 minutes. That is the trade-off for not having a plain per-email lockout.
- **`/qulaylik?next=`:** this page predates accounts and also follows `?next=` without the new same-site check. It is a small follow-up, outside this branch's scope.
- **E2E spec** for the browser path above, plus a run in CI.
- **"Email hali tasdiqlanmagan":** no "resend verify email" button yet.
- **Login screen:** a merge toast with XP shows only when the guest had XP; I couldn't produce guest XP quickly in the browser check (unit-tested).
- **Not in scope (owner):** Free/Pro entitlements, a parent/family account, Telegram/SMS login, and moving the subject choice and usage counters to the server (they are per device today, so there is nothing to merge yet).

## Test data used in the browser check
Local dev DB only (deleted at the end): `aziz.test@misol.uz` with the parent `ota.test@misol.uz`. The account was deleted at the end of the check.
