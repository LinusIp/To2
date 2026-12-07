# Plan — user registration and accounts for Buddy

Status: **plan only, waiting for the owner's OK.** No app code, migrations, deploys or VoiceLab calls were made.
Branch `plan/registration`, cut from `main` @ `5008386`. Companion plan: `docs/plan/business-model/plan.md` on `plan/business-model`
(freemium, owned by a sibling session). This plan owns **identity, accounts, sessions, parent links and consent**, and leaves a
hook for entitlements (§6.4).

> Not legal advice. Everything marked **⚖ lawyer** needs a lawyer in Uzbekistan before launch.

---

## 0. Summary

| Question | Recommendation |
|---|---|
| First login method | **Telegram bot confirmation, done by the parent** (deep link `t.me/<bot>?start=<token>` → the parent taps "Roziman" in Telegram). Free, works the same in the browser and in the Android WebView, and the same tap records parental consent. |
| Second login method | **Phone number + SMS code** (Eskiz.uz or Playmobile) for families without Telegram. Behind a daily SMS cap, Turnstile and durable rate limits. |
| Later | Google sign-in for parents on Android (needs a native plugin, not the WebView), email magic links for teachers, Telegram Mini App, passkeys. |
| Account model | **Family account.** A verified *parent account* (Telegram and/or phone) owns 1–N *learner profiles* (today's `users` rows). The child never needs a login of their own: devices are linked to a learner profile with a 6-digit code or QR from the parent. Teachers/classes are a later link type. Learners 16+ may hold a "self" account later. |
| Guest first | Unchanged: 3 taps to the tutor, no sign-up at onboarding. **Soft ask** on the finished-lesson screen (after the 1st lesson, then at most once a day, 3 times total) and at the daily limit. **Hard requirement** only before paying, for a second device, and for the parent dashboard on the parent's own phone. |
| Guest → account | **Automatic additive merge**: XP adds up, mastery keeps the best, streak days are re-counted from the union of active days, badges and review items are unioned. No question is asked of a 10-year-old; a toast says what was added. |
| Sessions | Opaque random token in an HttpOnly cookie; **only its SHA-256 is stored**, in a new D1 `sessions` table (not KV, not `kv_store`). Old `sess:<sid>` cookies keep working and are moved over lazily. Enables "log out all devices". |
| Data | No real names, no photos, no plain phone numbers: phones are stored **only as an HMAC** (the SMS is sent to what the user types, we never need to read it back). Telegram user id stored because the bot must message it. ⚖ lawyer: residency of these two. |

---

## 1. What exists today (mapped from the code, `main` @ `5008386`)

### 1.1 Anonymous user creation
- `POST /api/user` (`src/app/api/user/route.ts`) with `{nickname ≤ 24, grade 5–9, characterId}`. If the request already has a
  session it updates that user; otherwise `createUser()` inserts into `users` and `createSession()` sets the cookie.
- Onboarding (`src/components/screens/Onboarding.tsx`, steps `tutor → grade → placement/test → goal → reminder → profile → ready`,
  each a `?s=` URL) creates the guest **at the grade step** with the nickname `GUEST_NAME`, because the placement test needs a learner.
  The real nickname and avatar colour are saved at the profile step. A "with a parent" toggle (`progress_profile.with_parent`,
  default true) is the only consent-like signal today; it is not verified.
- The welcome screen mockup has a **"Menda hisob bor"** button that was never built (`src/components/screens/Start.tsx:6` says so;
  the copy exists as `sx.…haveAccount`). This plan gives it a meaning (§7).

### 1.2 Session cookie (`src/lib/server/session.ts`)
- Cookie `to2_sid` = `crypto.randomUUID()`, `Path=/; HttpOnly; SameSite=Lax; Max-Age=180 days; Secure` on https.
- Stored as `sess:<sid>` → `userId` through `storePut` (D1 `kv_store`, TTL 180 days). Reads try D1 then KV (pre-switch sessions).
- **The raw sid is the DB key** (a DB leak = live sessions). There is no index from a user to their sessions, so "log out all
  devices" is impossible today. `destroySession` deletes the one sid.
- `rateLimit()` is an **in-memory, per-isolate** fixed window (it used to write KV per request and hit the 1,000 writes/day cap).
  Good enough against a runaway client; **not good enough for OTP brute force or SMS pumping** (each isolate counts alone).

### 1.3 Where data lives
- All learner data in D1 keyed by `user_id`: `users`, `skill_mastery`, `attempts`, `lessons`, `roadmaps`, `progress_profile`,
  `daily_activity`, `achievements`, `parent_pins`, `review_items`, `answer_log`.
- User-scoped `kv_store` keys: `sess:<sid>`, `parent:<token>` (15-min parent panel), `diag:<userId>` (1 h), `town:<userId>:<town>`.
- Rule (HANDOFF §3): never `env.KV.put`; every write goes through `src/lib/server/store.ts` → D1. Prod D1 is capped at 500 MB and
  was filled by audio once (2026-12-03) — new tables here are tiny, but watch it.

### 1.4 Parent and teacher pages
- `/parent`: a 4-digit **PIN on the child's own device** (PBKDF2 hash in `parent_pins`, lockout 1/5/15/60 min), opening a 15-minute
  `to2_parent` cookie (`Path=/api/parent; SameSite=Strict`) that is valid only together with that learner's `to2_sid`.
  `GET /api/parent/summary` gives the week. There is **no parent identity**: the parent is "whoever knows the PIN on this phone".
- `/teacher`: sample data only (12 fake names, seeded mastery); `TODO(team): teacher accounts + class codes`.

### 1.5 Deleting data
- `DELETE /api/user` ("Boshidan boshlash" / `t.profile.reset`) → `deleteUser()` + clears the cookie.
- **Gaps found** (fix in Phase 0, independent of registration): `deleteUser` does not delete `answer_log` rows, the `kv_store` keys
  `town:<uid>:*` and `diag:<uid>`, or the user's **other devices'** `sess:*` entries (no index to find them).

### 1.6 Android (`mobile/`)
- Capacitor 6.2 WebView shell that loads the production URL (`server.url` from `production.json`, `androidScheme: https`). The site
  is first-party inside the WebView, so the HttpOnly cookie works as on the web. `appId uz.to2.app` (final appId is still open, HANDOFF P5).
- `AndroidManifest.xml` has only the LAUNCHER intent filter: **no deep links / App Links** yet.

---

## 2. Login methods for Uzbekistan

Facts that drive the choice: learners are 10–15 and most have no email; parents usually pay; Telegram is the default messenger in
Uzbekistan (TODO(team): a figure for the pitch); SMS costs money per message and attracts SMS-pumping fraud; Google refuses OAuth
inside embedded WebViews, which is what our Android app is.

| Method | Works for | Cost | Web | Android WebView | Kids | Verdict |
|---|---|---|---|---|---|---|
| **Telegram bot confirm** (deep link + inline button, webhook) | parents (most), older kids | free (Bot API) | ✅ opens t.me | ✅ opens the Telegram app, user comes back, the page polls | parent confirms → consent for free | **1st — recommended** |
| Telegram Login Widget (oauth.telegram.org popup) | same | free | ✅ | ⚠ popup/redirect flows are fragile in a WebView | same | alternative to the bot; skip |
| **Phone + SMS code** (Eskiz.uz / Playmobile) | everyone with a phone | TODO(team): price per SMS to +998, sender-name and template registration | ✅ | ✅ (Android can autofill the code) | the parent's phone confirms | **2nd — fallback** |
| Google sign-in | Android parents | free | ✅ | ❌ in a WebView (Google blocks it); needs a native plugin + Credential Manager, ties into the Capacitor 6→8 upgrade (HANDOFF P4) | under-13 Google accounts are Family Link supervised and often can't sign in to third-party apps (unverified) | later, parents only |
| Email magic link | teachers, some parents | ~free (needs a mail sender = a new service) | ✅ | ⚠ the link opens the browser, not the app, without App Links | most kids have no email | later, teachers |
| Passkeys | returning users on their own device | free | ✅ | ⚠ WebView WebAuthn support depends on Android/WebView version (unverified) | the device is often shared | later, as a "quick re-login" |
| Telegram Mini App | users who start inside Telegram | free | — (runs in Telegram) | — | — | later, as a growth channel (`initData` HMAC gives login for free) |

### 2.1 Recommended first method — the Telegram bot flow
1. The device calls `POST /api/auth/start {method:"telegram", purpose}`. The server creates a **challenge** (random 32-byte token,
   only its hash stored, TTL 10 min) and sets a short HttpOnly cookie `to2_ch` that binds the challenge to *this* browser.
   Response: `{ challengeId, link: "https://t.me/<Bot>?start=<token>" , qr }`.
2. The child's device shows the link as a **QR + "Havolani ulashish"** (share sheet) so a parent can scan it from their phone, or
   the person on the device taps it and Telegram opens.
3. Telegram sends `/start <token>` to our webhook `POST /api/telegram/webhook` (checked with `X-Telegram-Bot-Api-Secret-Token`).
   The bot replies in Uzbek with what is being confirmed (nickname, grade, what we store) and buttons **[Roziman]** / **[Yo'q]**.
   For purposes that need a phone (SMS fallback later, payments receipts), it can also offer Telegram's "share contact" button,
   which gives a verified phone number with no SMS cost.
4. **[Roziman]** → the challenge is marked confirmed with the Telegram user id; the identity and account are found or created;
   the consent row is written (§5).
5. The waiting device polls `GET /api/auth/challenge/:id` every 2 s (and immediately on `visibilitychange`, i.e. when the user
   comes back from Telegram). Only the browser holding `to2_ch` can claim it; the claim **rotates the session** (new cookie,
   old guest session deleted) and runs the merge (§3.3).

Why this is the right first method: no SMS cost, no OAuth redirect (so no deep link back is needed), works identically on web
and in the Capacitor WebView, and it puts the **parent** in the loop, which is what the law wants for under-16s anyway.
Deep-link `start` payloads allow up to 64 characters of `A-Za-z0-9_-` (unverified against today's Bot API docs; a 43-char
base64url token fits).

### 2.2 Second method — phone + SMS code
- `POST /api/auth/start {method:"sms", phone}` → normalise to E.164, **only `+998` numbers**, 6-digit code, TTL 5 min, 5 tries,
  constant-time compare, Cloudflare Turnstile token required (free; it is a Cloudflare product, but it is a new service → owner OK).
- Provider behind an adapter `src/lib/auth/sms/{eskiz,playmobile,mock}.ts` like the VoiceLab adapters, with `MOCK_AUTH=1` printing
  the code to the dev log only in dev builds.
- TODO(team): price per SMS, sender name ("Buddy"?) registration, template moderation rules, delivery-report webhooks, and which
  of the two providers has the better API for Workers (plain `fetch`).
- Budget guard: a `SMS_DAILY_CAP` var (e.g. 300/day, owner sets it) after which the SMS option hides and Telegram is offered.

---

## 3. Account model

### 3.1 Entities
```
 account (parent | teacher | self16)  ──< identity (telegram | phone | google | email | passkey)
     │
     └──< account_link (role: parent | self | teacher) >── learner profile = today's `users` row
                                                              │
                                                              └──< sessions (one per device; also parent-web sessions with no learner)
```
- **Learner profile** = the existing `users` row and everything keyed by `user_id`. Nothing about learning changes.
- **Account** = a verified adult (or 16+) who can log in. It never holds learning data itself.
- **Link** = which accounts may act for which learners. A learner is "registered" when it has at least one active link **with a
  consent** (§5). 1 parent → N children; a child may have 2 parents (both confirm separately); teachers later.

### 3.2 Devices and "one account across devices"
- The child's devices (web, Android app, a school tablet) each hold a **learner session**: cookie → `sessions` row → `user_id`.
- New device for an existing child: the parent opens the bot (or the parent page) → **"Qurilma qo'shish"** → a 6-digit code (TTL
  10 min, 5 tries) or QR → the child types it on the new device under "Menda hisob bor". No password for the child, ever.
- The parent's own phone holds a **parent session** (no `user_id`, an `account_id`) and sees all linked children (`/parent` grows a
  child switcher). The existing PIN stays for the parent area **on the child's device** (short 15-min unlock), unchanged.
- Shared family phone with 2 children: "Kim o'qiyapti?" picker after login, one learner session at a time.

### 3.3 Guest → account merge (the conflict case)
When a device with guest **G** logs into an account that already has learner **L** (made on another device), or the parent picks
L in "Kim o'qiyapti?", we merge G into L. If the account has no learner yet, G simply becomes the linked learner (no merge).
If G has no progress (0 XP, no attempts), G is deleted without merging.

Rules — implemented as a **pure function** `planMerge(guest, target) → { ops, summary }` in `src/lib/auth/merge.ts`, then applied in
one D1 `batch` (all-or-nothing):

| Data | Rule |
|---|---|
| `users.nickname, grade, character_id` | keep L's (the registered profile wins); the toast mentions it if G's grade differs |
| `users.xp` | **L + G** (XP was earned; tutor unlocks follow from XP/streak automatically) |
| `skill_mastery` | per skill: keep the row with **higher `p_mastery`**; `attempts` and `correct` are summed |
| `attempts`, `lessons`, `answer_log` | re-key `user_id` G → L (union) |
| `daily_activity` | per day: sum xp/active_ms/answers/correct/lessons; `goal_done_at` = earliest; `event_keys` = union (cap) |
| streak (`progress_profile.streak_*`) | **recomputed** from the merged active days (Tashkent days); `streak_best` = max(L, G, recomputed) |
| `progress_profile` other settings | keep L's |
| `achievements` | union; same badge → earliest `unlocked_at` |
| `review_items` | union by `item_key`; same key → keep the one updated later |
| `parent_pins` | keep L's; drop G's |
| `roadmaps` | delete; regenerated on next read |
| `kv_store` `town:<G>:*` | union into `town:<L>:*`; `diag:<G>` dropped |
| G itself | deleted after the merge; a `merges` row (G id hash, L id, at, summary) makes a retry a no-op |

Why automatic and additive: a 10–15-year-old should never face "which progress do you want to keep?" and nothing is lost. The
alternative ("replace this device's progress" or asking) is simpler but loses work, and kids will tap the wrong button.

---

## 4. When to ask for registration (keep "3 taps to the tutor")

| Moment | Ask | Kind |
|---|---|---|
| Onboarding | never (the welcome screen gets "Menda hisob bor" for returning users only) | — |
| **Finished-lesson screen**, after the 1st lesson | card under the result: "Yutuqlaringni saqlaymizmi?" → [Saqlash] / [Keyinroq] | soft; then at most once a day, 3 times total |
| **Daily limit reached** (business plan) | the limit screen offers "Ota-onangga ayt" (save + ask parent about Pro) | soft for Free; Pro needs an account |
| **Before paying** | must have a parent account | hard |
| Second device / lost phone | "Menda hisob bor" → code from parent | hard |
| Parent dashboard on the parent's phone | Telegram/SMS login | hard |
| 7-day streak or 100 XP reached | home card "Seriyangni yo'qotma — saqlab qo'y" | soft, once |

Never a modal during a lesson (CLAUDE.md §10 rule 7); the ask lives on the lesson-end screen and on home.
Guests keep the same Free limits as registered Free users (business plan); clearing cookies loses progress, which is the
natural deterrent against resetting limits. ⚖ lawyer: whether unverified guest mode may continue for under-16s (§5).

---

## 5. Kids and law

### 5.1 Parental consent (under 16 — today every learner, grades 5–9)
- The grade implies the age band (5–9 → 10–15), so **every registration needs a parent's confirmation**. A future 16+ (grade
  10–11) can confirm for themself (`role self`).
- **How it is captured:** the parent's own Telegram account taps [Roziman] under a message that says, in Uzbek, what is stored
  (nickname, grade, learning results; no real name, photo, voice or location), with a link to `/maxfiylik`. SMS variant: the code
  goes to the **parent's** phone and the screen says "Bu kodni ota-onangizning telefoniga yubordik".
- Stored as a `consents` row: learner, parent account, identity used, policy version, method, time. Withdrawal: in the bot
  ("Rozilikni bekor qilish") or on the parent page → the learner is unlinked and its data deleted (or the parent chooses to keep
  it as a local guest on the device — ⚖ lawyer).
- ⚖ lawyer: is a Telegram tap / SMS code a sufficient "verifiable" consent under ZRU-547; does guest mode (nickname + grade +
  anonymous cookie, no consent check) need consent at all; how long consent evidence must be kept after deletion.

### 5.2 Minimum data
- Learner: unchanged (nickname, grade, tutor, learning data). Still **no real names, photos, voice or location**.
- Parent account: **no name**. Identities: Telegram numeric user id (+ the chat id the bot needs; no username, no photo URL, no
  first/last name — Telegram sends them, we drop them); phone as **HMAC-SHA256(pepper, E.164)** plus the last 2 digits for display
  ("+998 •• ••• •• 67"). The pepper is a Worker secret (`AUTH_PEPPER`, set by a human).
- Sessions: hashed token, created/last-seen day, a coarse device label from the user agent ("Android ilova", "Chrome · Windows").
  **No IP addresses stored** (IP is used in memory/throttle keys only, hashed, short TTL).

### 5.3 Where it is stored (Uzbek personal-data law)
- `docs/pitch/legal.md`: Art. 27¹ (2021) required Uzbek citizens' personal data on servers in Uzbekistan; a 2026 amendment
  reportedly narrows *mandatory* localisation to biometric/genetic data, with conditions for the rest. We follow the stricter rule.
- New personal data from this plan: Telegram user ids, phone HMACs, consents, links. Phase 1 keeps them in Cloudflare D1 (as all
  learner data is today) **minimised** as above. Production: identity + learner tables move to an Uzbek data centre (e.g. a Postgres
  reached from the Worker via Cloudflare Hyperdrive — unverified option); all access goes through `src/lib/auth/repo.ts` so only that
  file changes. ⚖ lawyer: is a phone HMAC / a Telegram id "personal data" that must be localised now; registration as a personal-data
  operator; a data-processing agreement with the SMS provider (who sees plain numbers) and Telegram.

### 5.4 `/maxfiylik` updates (Uzbek copy, ⚖ lawyer review)
Add sections: "Hisob" (what an account stores: Telegram id or a hashed phone, no name), "Ota-ona roziligi" (how it's captured and
withdrawn), "Qurilmalar" (sessions list, log out all), "Hisobni o'chirish" (what is deleted, how fast, what is kept and why — consent
evidence, payment records per the business plan), "Uchinchi tomonlar" (Telegram, the SMS provider, VoiceLab; Payme/Click/Google
Play from the business plan), and a policy **version number** (stored in `consents.policy_version`).

---

## 6. Data model + API sketch

### 6.1 New tables (migration `drizzle/0004_accounts.sql`, mirrored in `src/db/client.ts` BOOTSTRAP)
```sql
accounts        (id text PK, role text NOT NULL,            -- parent | teacher | self
                 created_at int, last_login_day text, deleted_at int, delete_after int)
identities      (id text PK, account_id text NOT NULL, provider text NOT NULL,   -- telegram | phone | google | email | passkey
                 subject text NOT NULL,                      -- telegram user id | HMAC(phone) | google sub | …
                 display_hint text,                          -- "•• 67" for phones, never the full value
                 tg_chat_id text, verified_at int, created_at int,
                 UNIQUE(provider, subject))
account_links   (account_id text, user_id text, role text NOT NULL,  -- parent | self | teacher
                 consent_id text, created_at int, revoked_at int,
                 PRIMARY KEY(account_id, user_id))            + INDEX(user_id)
consents        (id text PK, user_id text NOT NULL, account_id text NOT NULL, identity_id text,
                 kind text NOT NULL,                          -- parental | terms
                 policy_version text NOT NULL, method text NOT NULL,   -- telegram | sms
                 granted_at int NOT NULL, revoked_at int)
sessions        (id text PK,                                  -- SHA-256(cookie token), base64url
                 user_id text, account_id text,               -- learner session, parent session, or both
                 kind text NOT NULL,                          -- learner | parent
                 device text, created_at int, last_seen_day text, expires_at int NOT NULL, revoked_at int)
                 + INDEX(user_id), INDEX(account_id)
auth_challenges (id text PK, token_hash text UNIQUE, device_hash text,  -- hash of the to2_ch cookie
                 method text, purpose text,                   -- login | register | link_device | consent | add_parent
                 user_id text, account_id text, phone_hmac text,
                 code_hash text, tries int DEFAULT 0, expires_at int,
                 confirmed_at int, confirmed_identity_id text, claimed_at int)
auth_throttle   (key text PK, window_start int, n int)        -- durable rate limits (hashed keys), swept daily
merges          (guest_hash text PK, user_id text, at int, summary text)
users           + registered_at int NULL                      -- cheap "is registered" check, set when the first consented link appears
```
No foreign keys (matches the existing schema; D1 deletes are done explicitly in batches).

### 6.2 Routes (`src/app/api/auth/*`, zod on every body, Uzbek errors)
| Route | Does |
|---|---|
| `POST /api/auth/start` `{method, purpose, phone?, turnstile?}` | creates a challenge; Telegram → link + QR; SMS → sends the code |
| `GET  /api/auth/challenge/:id` | poll: pending / confirmed → claims it (only with the `to2_ch` cookie), rotates the session, runs the merge, returns `{ me, merged }` |
| `POST /api/auth/verify` `{challengeId, code}` | SMS code check (5 tries) → same claim as above |
| `POST /api/telegram/webhook` | bot updates: `/start <token>`, button callbacks (confirm / cancel / add device / revoke consent) |
| `POST /api/auth/link-code` | parent session → a 6-digit device code for one learner |
| `POST /api/auth/redeem` `{code}` | child device → learner session for that learner (+ merge of the device's guest) |
| `GET  /api/auth/me` | `{ guest | learner | parent, account?, links, sessions }` (extends today's `/api/user` GET, which stays) |
| `GET  /api/auth/sessions` · `DELETE /api/auth/sessions/:id` · `POST /api/auth/logout` · `POST /api/auth/logout-all` | device list and logouts |
| `DELETE /api/account` | needs a fresh confirm challenge (purpose `delete`) → soft-delete, hard delete after 7 days (§6.5) |
| `GET  /api/entitlements` | **owned by the business plan**; reads `account_links` to find the payer (§6.4) |

`src/lib/server/session.ts` keeps its exports (`userIdFor`, `createSession`, `destroySession`) so the ~30 routes that call them don't
change; `userIdFor` reads the new table and falls back to `kv_store` `sess:` (and KV) for old cookies.

### 6.3 Session and security design
- **Token:** 32 random bytes, base64url, in `to2_sid` (same name, so old and new cookies share one slot). DB key = SHA-256(token).
  `HttpOnly; Secure; SameSite=Lax; Path=/`. (`__Host-` prefix considered: it breaks `http://localhost` dev; optional later.)
- **Lifetimes:** learner device 180 days rolling (as today); parent session 30 days rolling; parent-panel unlock on the child's
  device 15 min (as today). `last_seen_day` updated at most once a day per session (write budget).
- **Rotation:** every login, code redeem or merge issues a new token and revokes the old one (no session fixation).
- **Old cookies:** on the first request with an old `sess:<sid>`, insert a `sessions` row for SHA-256(sid) and delete the
  `kv_store` key — one write per active guest, ever. Nothing forces old guests to do anything.
- **Logout:** this device → revoke the row + clear the cookie. **All devices** → `UPDATE sessions SET revoked_at WHERE account_id = ?
  OR user_id IN (linked learners)`. On a child's device, logging out means the child needs a new code from the parent to get back
  in — the button says so.
- **CSRF:** state-changing auth routes require `content-type: application/json` + an `Origin` check (same origin or the app's).
- **Rate limits** (durable, `auth_throttle`, keys = HMAC of phone / IP / challenge):
  - SMS send: per phone 3 / 15 min and 5 / day; per IP 10 / hour; global `SMS_DAILY_CAP`; only `+998`; Turnstile required.
  - Code verify: 5 tries per challenge, then the challenge is dead; per IP 30 / hour.
  - Telegram start: per IP 20 / hour; per device cookie 5 / 10 min.
  - Link codes: 6 digits, 10-min TTL, 5 tries, then a new one is needed.
  - The existing in-memory `rateLimit()` stays in front as a cheap first filter.
- **Recovery:** the account *is* the parent's Telegram/phone, so recovery = log in again with it. Lost Telegram → SMS; lost phone
  number and Telegram → support (TODO(team): a support contact; manual, rare). A child never has anything to recover: the parent
  issues a new device code.

### 6.4 Entitlements hook (for the business-model plan)
- Pro is attached to the **payer account** (`entitlements.account_id`), and covers **learners linked to it** (`account_links`, role
  parent or self). One function is the contract: `entitlementFor(userId) → { plan: "free" | "pro", source, until }`, which checks
  the learner's links. Guests (no link) are always Free.
- Paying requires a parent account (Payme/Click checkout from the parent page or the bot; Google Play Billing in the app passes
  `obfuscatedAccountId = account_id` so the purchase lands on the right account).
- Unlinking a learner or deleting an account ends that learner's coverage; a family plan's seat count (if any) is the business
  plan's call.
- To agree with `plan/business-model` (not pushed when this plan was written — see §10): table name, whether the child or the parent
  is the subject of daily limits (this plan assumes **limits count per learner**, Pro per payer), and who sees the paywall copy.

### 6.5 Deleting an account and its data
- **Learner** ("Boshidan boshlash", as today, and from the parent page per child): hard delete at once — the existing `deleteUser`
  **plus** the Phase-0 gaps (`answer_log`, `town:`/`diag:` keys, all of that learner's sessions) plus its links and the `merges` row.
- **Parent account**: confirm via Telegram/SMS → `deleted_at` now, sessions revoked at once, hard delete after **7 days** (undo
  window, lets an active subscription be handled). The screen lists the children: each is deleted unless another parent is
  linked. Kept after deletion: consent evidence and payment records only if a lawyer/tax rule requires it (⚖ lawyer), stripped
  of anything not needed.

### 6.6 Android WebView
- Cookies: the site is first-party in the WebView, so HttpOnly cookies work. Risk: Android's `CookieManager` writes cookies to disk
  on its own schedule, so a cookie set seconds before the app is killed can be lost (unverified for Capacitor 6). Mitigation: call
  `CookieManager.flush()` from a tiny native hook on pause, or accept a re-login via code. Test on a real phone.
- Telegram: `t.me` links open the Telegram app via an external intent (use `@capacitor/app-launcher` or `window.open(url, "_system")`;
  check which works on Capacitor 6/8). Coming back is a manual switch; the poll fires on `visibilitychange`. No deep link needed.
- Optional (Phase 3): Android App Links for `https://<domain>/auth/done` (needs `/.well-known/assetlinks.json` + an `autoVerify`
  intent filter + the final appId from HANDOFF P5) so the bot's "Ilovaga qaytish" button jumps straight back.
- Google sign-in, if ever: native Credential Manager plugin after the Capacitor 8 upgrade; the WebView can't do it.

### 6.7 D1 write budget (rows written; D1 limit 100,000/day on our plan per HANDOFF §3 — re-check current limits)
| Event | ~rows written |
|---|---|
| Telegram registration (challenge 2, account 1, identity 1, link 1, consent 1, session 1, users.registered_at 1, revoke guest session 1) | ~9 (+ indexes) |
| SMS registration | ~10 + throttle upserts (~3) |
| Merge | 1 per re-keyed row: typically 50–500 (attempts dominate), once per device |
| Device link code + redeem | ~4 |
| Session `last_seen_day` | ≤ 1 per active session per day |
| Old-cookie migration | 1–2 per active guest, once |
At 1,000 daily active learners and 100 registrations/day: ≈ 1,000 + 100 × 300 (worst-case merges) ≈ **31k rows/day**, plus today's
traffic. The merge is the only large item; cap a single merge at 2,000 re-keyed rows (older attempts beyond that are dropped,
they only feed "recent mistakes").

---

## 7. UX in Uzbek (one primary action per screen, 44 px+ targets, no modals in a lesson)

| Screen | Copy (one line) | Primary action |
|---|---|---|
| Lesson-end card | "Yutuqlaringni saqlab qo'yamizmi? Ota-onang Telegramda bir marta tasdiqlaydi." | **Saqlash** (+ "Keyinroq" text button) |
| Choose how | "Ota-onang qaysi biridan foydalanadi?" | **Telegram orqali** (+ "SMS kod orqali") |
| Show to parent (child's device) | "Bu QR kodni ota-onangga ko'rsat yoki havolani yubor." | **Havolani ulashish** (QR shown, "Telegramni shu yerda ochish" link) |
| Waiting | "Ota-onang tasdiqlashini kutyapmiz…" (tutor in the thinking pose) | — ("Bekor qilish" text button) |
| Bot message to parent | "Assalomu alaykum! Farzandingiz «{nickname}» ({grade}-sinf) Buddy'da yutuqlarini saqlamoqchi. Biz faqat taxallus, sinf va o'quv natijalarini saqlaymiz. Rozimisiz?" | **[Roziman]** · [Yo'q] |
| SMS phone entry | "Ota-onangizning telefon raqamini kiriting." (+998 prefilled) | **Kod yuborish** |
| SMS code entry | "+998 •• ••• •• 67 raqamiga 6 xonali kod yubordik." (resend after 0:60) | **Tasdiqlash** |
| Done | "Tayyor! Endi yutuqlaring istalgan qurilmada saqlanadi." | **Davom etish** |
| Merge toast | "Bu qurilmadagi 120 XP hisobingga qo'shildi." | — |
| Welcome "Menda hisob bor" | "Ota-onangdan 6 xonali kodni so'ra va shu yerga yoz." | **Kirish** |
| Parent: add device | "Farzandingiz qurilmasida «Menda hisob bor»ni bosib, shu kodni yozsin: 482 913" | **Yangi kod** |
| Who is learning | "Kim o'qiyapti?" (child cards + "Yangi o'quvchi") | the child card |
| Account page (Sozlamalar → Hisob) | "Hisob: ota-onang Telegrami orqali ulangan." | **Qurilmalar** list; "Barcha qurilmalardan chiqish"; "Hisobni o'chirish" (amber, never red — existing rule) |
| Logout on child device | "Chiqsang, qaytib kirish uchun ota-onangdan yangi kod kerak bo'ladi." | **Chiqish** (confirm sheet, as for "Boshidan boshlash") |
| Daily-limit wall (business plan) | "Bugungi bepul darslar tugadi. Ota-onangga ayt — ular Pro'ni yoqishi mumkin." | **Ota-onamga yuborish** |
All copy goes in `src/i18n/uz-screens.ts`; captions always visible; the QR has a text alternative (the link and the code).

---

## 8. Rollout phases and tests

| Phase | Scope | Flag | Done when |
|---|---|---|---|
| **0 — groundwork** (no visible change) | `sessions` table + hashed tokens + lazy move of old `sess:` cookies; fix `deleteUser` gaps; `auth_throttle`; `src/lib/auth/` skeleton; `MOCK_AUTH` | — | all existing e2e pass; old cookies still log in |
| **1 — Telegram + family** | bot webhook, challenge flow, accounts/identities/links/consents, merge, lesson-end card, "Menda hisob bor" + device codes, account page, logout / logout all, `/maxfiylik` v2 | `AUTH_ENABLED` (off → today's app) | demo: guest → lesson → Saqlash → bot [Roziman] → second device via code shows the same XP |
| **2 — SMS fallback** | provider adapter, Turnstile, SMS caps | `SMS_ENABLED` + `SMS_DAILY_CAP` | owner picked a provider and budget; pumping limits tested |
| **3 — parent everywhere** | parent session on the parent's phone, multi-child dashboard, revoke consent, account deletion with grace, App Links | — | parent sees 2 children from their own phone |
| **4 — later** | teacher accounts + class codes (`account_links.role = teacher`), Google for parents (after Capacitor 8), Telegram Mini App, passkeys, data move to an Uzbek DC | — | — |
Entitlements (business plan) can start right after Phase 1: they only need `accounts` + `account_links`.

**Tests**
- vitest (pure logic): `planMerge` (empty guest, XP sum, mastery max + summed attempts, streak recompute across Tashkent days incl.
  overlapping days, badge earliest date, review-item conflict, idempotent retry); phone normalisation (`+998`, spaces, 8-…
  prefix, reject others); token hashing + cookie parsing (old UUID sid vs new token); challenge state machine (pending → confirmed →
  claimed once; expired; wrong device cookie; 5 tries); throttle windows; consent required for every link.
- One e2e (mock, own port, `MOCK_AUTH=1`): guest finishes the demo lesson → "Saqlash" → a dev-only `/dev/auth/confirm?c=…` stands in
  for the Telegram button → device A shows "Tayyor"; a second browser context redeems a parent link code → home shows the same XP.
  Light: the owner's laptop overheats, so CI runs it (`release.yml` dry run), not the laptop.

---

## 9. Decisions for the owner (each with my recommendation)

1. **First login method** — Telegram bot with the parent confirming (rec.) · or SMS first (costs per message, works without Telegram) ·
   or both at once in Phase 1.
2. **Account model** — family: the parent's Telegram/phone is the account, children are profiles linked by code (rec.) · or each
   child has their own login (their own Telegram/phone; harder consent, many kids have neither).
3. **When to ask** — soft card after the first lesson + required only before paying / second device (rec.) · or required at onboarding
   (breaks "3 taps to the tutor", fewer guests convert).
4. **Merge policy** — automatic additive merge with a toast (rec.) · or "this device's progress is replaced" (simpler, loses work).
5. **SMS** — provider (Eskiz.uz vs Playmobile), a daily cap, and the bot's name in Telegram (ties to the Buddy rename, HANDOFF P5).
   Rec.: decide after Phase 1 ships; start with Telegram only and a cap of ~300 SMS/day when SMS is added.
Plus for a lawyer (⚖): verifiable consent form, guest mode without consent, residency of Telegram ids / phone hashes, retention of
consent evidence and payment records after deletion, operator registration.

## 10. What I could not verify
- Eskiz.uz / Playmobile prices, sender-name and template rules, and their APIs on Workers.
- Telegram's minimum user age and today's Bot API limits for `start` payloads (64 chars assumed).
- Google sign-in for Family Link (under-13) accounts; WebAuthn/passkey support in Android WebView; Capacitor cookie persistence on kill.
- The enacted 2026 text of the personal-data law (press reports only, see `docs/pitch/legal.md`).
- D1's current daily write limit on our plan and where the D1 database is located.
- The business-model plan: `plan/business-model` was **not pushed** when this was written (checked twice), so §6.4 is this plan's
  proposal for the contract, to be reconciled by the orchestrator.
