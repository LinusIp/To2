# Plan — user registration and accounts for Buddy (v2, owner decisions of 8 Dec 2026)

Status: **being built** on `claude/registration-13f111` (see `build-report.md` next to this file).
The first version of this plan (Telegram + family account, 7 Dec) is in git history (`git log -- docs/plan/registration/plan.md`).

> Not legal advice. Everything marked **⚖ lawyer** needs a lawyer in Uzbekistan before launch.

## 0. The owner's decisions (8 Dec 2026)

| # | Decision |
|---|---|
| 1 | **Duolingo-style flow.** Learn as a guest first, no sign-up wall: still 3 taps to the tutor. After the first finished lesson a soft, skippable card offers "Profil yarat" to save progress. Creating a profile asks **age → name → login**. |
| 2 | **Login methods:** "Google bilan davom etish" and **email + password** ("Parolni unutdim" included). |
| 3 | **Each child has their own account.** No family / parent account in this step (it replaces v1's family account). |
| 4 | **Under 16: parent email consent**, like Duolingo: the child types a parent's email, we send a consent link, the parent confirms. The account works at once with safe limits until then (§3). |
| 5 | **Accounts only.** No Free/Pro limits, prices or payments: those stay parked (`docs/plan/business-model/plan.md`). |

## 1. Account model

- **Learner = account.** The existing `users` row (and all learning data keyed by `user_id`) stays as it is; the guest keeps
  its id. An account is a 1:1 `accounts` row on that `user_id` holding the login data. A guest is a `users` row without an
  `accounts` row.
- **What an account stores** (minimum): email (lowercased, unique) or Google `sub`, a PBKDF2 password hash (email logins
  only), a display name (a nickname is fine: the UI says "Ismingni yoki taxallusingni yoz"), the **birth year** (from the age the
  child picks; only used for the under-16 rule), email-verified time, consent status. No phone, photo, address, school or IP.
- **Sessions:** opaque 32-byte token in the HttpOnly `to2_sid` cookie (same name as today); only `SHA-256(token)` is stored, in a
  D1 `sessions` table with an index on `user_id` (so "log out everywhere" and account deletion can revoke every device). Old
  guest cookies (`sess:<uuid>` in `kv_store`) keep working; sign-up / log-in rotates them into the new table.
- **Install id per device:** the client keeps a random id in `localStorage` (`to2-install`) and sends it on auth calls; it is
  stored on the session row only. It is the hook for later per-device limits and trials (business plan); not personal data
  on its own (⚖ lawyer: confirm).

## 2. Flows

| Flow | Steps |
|---|---|
| Guest | unchanged (onboarding → tutor). |
| Ask | after the **first finished lesson**, the lesson-end screen shows a card "Yutuqlaringni saqlaymizmi? Profil yarat" [Profil yarat] [Keyinroq]. "Keyinroq" hides it for 3 days; at most 3 asks in total; never inside a lesson. |
| Create profile (`/profil-yarat`) | 1. age (chips 8…17, 18+) → 2. name/nickname → 3. "Google bilan davom etish" or email + password → 4. **under 16:** parent's email → "Ota-onangga xat yubordik" → done. The guest **becomes** the account (same id, nothing to move). |
| Log in (`/kirish`, also "Menda hisob bor" on the welcome screen) | Google, or email + password. If the device has a guest with progress, it **merges** into the account (§4). |
| Forgot password | `/parolni-tiklash`: email → link (1 h, single use) → new password → all other sessions revoked. Same answer whether or not the email exists. |
| Verify email | link in an email (24 h). Under 16 it is sent only **after** the parent consents (§3). Google emails count as verified. |
| Parent consent | parent opens `/ota-ona/rozilik?t=…` (7 days, single use) → sees what is stored → **Roziman** or **Rad etaman**. |
| Account page (`/hisob`, from Sozlamalar) | name, login method, email status, consent status (+ resend / change parent email), log out, log out everywhere, delete account. |
| Delete account | in the app (`/hisob` → confirm) **and** on the web page `/hisobni-ochirish` (Google Play requirement): log in there, confirm → everything is deleted at once (learning data, account, sessions, tokens, consent rows); only a hashed audit line stays (§5). |
| Android app | Google blocks OAuth in an embedded WebView, so **the app shows email + password only** at first (detected by the Capacitor bridge). Later: open Google sign-in in the system browser (Custom Tab) and come back by an App Link `https://<domain>/auth/done` → needs the final appId (HANDOFF P5), `assetlinks.json`, and a one-time code exchanged by the app. |

## 3. Under-16 consent and the limits until it is confirmed

- Age < 16 at sign-up ⇒ the parent's email is required; consent status `pending`; one email to the parent.
- **Until the parent confirms** (the safest reasonable limits, owner can change them):
  1. learning works as for a guest, on any device the child logs in on;
  2. **no email goes to the child's own address** (no verification, nothing else); the only exception is a password reset
     the child asks for;
  3. the parent email can be resent at most 3 times a day, or changed;
  4. **parent says no** ⇒ the account and all its data are deleted, every device is logged out;
  5. **no answer in 30 days** ⇒ the login data (email, password hash, Google id, name, birth year, parent email) is erased and
     the learner falls back to an anonymous guest on its devices (the progress stays, as for every guest). Done lazily on
     the next request of that learner (no cron yet).
- After consent: the verification email goes to the child (email logins), and nothing else changes.
- ⚖ lawyer: is an email click "verifiable" parental consent under ZRU-547; may an under-16 guest learn without consent at all;
  how long consent evidence must be kept; is the 30-day erase window acceptable.

## 4. Guest → account merge (log-in from a guest device)

One D1 batch (all-or-nothing), recorded in `merges` so a retry is a no-op:

| Data | Rule |
|---|---|
| XP (`users.xp`) | **added up** |
| `skill_mastery` | per skill: the **higher** `p_mastery`; attempts and correct summed |
| `attempts`, `lessons`, `answer_log` | moved to the account |
| `daily_activity` | per day summed; earliest `goal_done_at`; idempotency keys unioned (capped) |
| streak | **recounted** from the union of active days; best = max |
| tutor choice, grade, nickname, settings, parent PIN | the **account's** are kept (the PIN only moves if the account has none) |
| `achievements` | union, earliest date |
| `review_items` | union by key; on a clash the more recently updated wins |
| `kv_store` `town:<id>:*` | unioned; `diag:<id>` dropped |
| roadmap | dropped, regenerated |
| usage counters, chosen subject | **none exist on the server yet** (the subject is per-device UI state, kept as is). When the business plan adds daily counters, they are summed per day in the same batch (`mergeGuestInto`). |
| the guest | deleted, its sessions revoked |

Sign-up never merges: the guest row simply becomes the account. A guest with no progress is just dropped on log-in.

## 5. Security and data

- Passwords: PBKDF2-SHA256, 16-byte salt per user, **100,000 iterations** (the Workers WebCrypto maximum; stored per hash so it
  can be raised), constant-time compare, 8–128 characters.
- Tokens (email verify, reset, consent, OAuth state): 32 random bytes, only SHA-256 stored, expiring, single use.
- Rate limits in D1 (`auth_throttle`, keys are hashes, never raw IPs/emails): login per 15 min: 20 per IP, 8 per email+IP, 50 per email across all IPs (so nobody can lock a child out by email);
  sign-up 10/h per IP; reset 3/h per email and 10/h per IP; consent resend 3/day per learner. Dead rows are swept on ~1 in 50
  auth calls (bounded, after the response). No email provider in production → accounts are off (503, "tez orada").
- State-changing auth routes need `content-type: application/json` and a same-origin `Origin`.
- `auth_audit`: consent asked / granted / denied / expired, account created / deleted — with a **hash** of the user id and of the
  parent email, never the plain values, so evidence survives deletion without personal data. ⚖ lawyer: enough?
- Email sending behind an `EmailSender` adapter (mock logs the link in dev; Resend adapter ready; provider not chosen).
- Storage: Cloudflare D1, as all learner data today. ⚖ lawyer: whether emails / birth years must be stored in Uzbekistan now.
  All account SQL lives in `src/lib/auth/` so a move to a local database touches one folder.

## 6. Data model (migration `drizzle/0004_accounts.sql`, mirrored in `src/db/authDdl.ts`)

`accounts`, `sessions`, `parent_consents`, `auth_tokens`, `auth_audit`, `auth_throttle`, `merges` — see the migration file for
columns. No foreign keys (as in the rest of the schema); deletes are explicit batches.

## 7. Later (not in this step)

Telegram / SMS login, a parent account with several children, teacher accounts, Google sign-in inside the Android app (system
browser + App Links), passkeys, entitlements (Free/Pro), moving personal data to an Uzbek data centre.
