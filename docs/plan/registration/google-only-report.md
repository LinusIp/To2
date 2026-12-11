# Short first run + Google-only accounts — report

Branch `feat/google-onboarding`, from `main` at `ad9d398`. Owner decisions of 10–11 Dec 2026. No deploy, no keys, mock mode only.

## 1. What a new learner does now

| | Web (buddyapp.uz, Google on) | Android app, or Google off (no Client ID yet, workers.dev) |
|---|---|---|
| 1 | Welcome: **«Boshlash»** | Welcome: **«Boshlash»** |
| 2 | Tutor: pick a tutor (optional, Blokbek is preselected) → **«Davom etish»** | Tutor → **«Davom etish»** → first lesson |
| 3 | Sign-in screen: **«Keyinroq»** → first lesson, or **«Google bilan davom etish»** → Google's account chooser → first lesson | — |

**Tap count: 3 taps after Welcome is shown** (Boshlash → Davom etish → Keyinroq / Google). Picking a tutor other than Blokbek is a
choice, not a step. With Google there is one more tap on **Google's own** account chooser, which is not one of our screens. In the
app, and wherever Google is off, it is **2 taps**. The e2e spec counts them (`e2e/google-onboarding.spec.ts`).

`/qulaylik` comes before the first lesson only when an inclusive profile or hands-free mode is already on (then it adds one tap).
Otherwise it stays in Profil → Sozlamalar → «Boshqa imkoniyatlar».

Screenshots (412×915 and 360×640) are in `docs/plan/registration/shots/` (§8).

## 2. Changes

### Onboarding — `src/components/screens/Onboarding.tsx`
- `STEPS` is now `["tutor", "signin"]`. **«Davom etish»** on the tutor step does three things:
  - creates or updates the guest: nickname = guest name, grade **7**, the chosen tutor;
  - goes to `?s=signin` if Google is available on this device and the learner has no account yet;
  - otherwise goes straight to the first lesson.
- **Defaults instead of the removed screens:** grade 7 (`DEFAULT_GRADE`, `src/lib/client/onboarding.ts`). Goal "medium", reminder
  off at 19:00, colour "brand" and «with a parent» on are the progress profile's own column defaults
  (`drizzle/0002_progress_v4.sql`), so nothing extra is written. The e2e spec checks the saved values.
- **Nickname:** the guest name. When the learner signs in with Google, it becomes the Google first name (`given_name`).
- **First lesson:** `/lesson/<roadmap.currentId>` (else `/home`), via `firstLessonHref()` (unit-tested).
- Old `/onboarding?s=grade|placement|test|goal|reminder|profile|ready` fall back to the tutor step. `?s=signin` without a learner
  goes to the tutor step; with Google off or an account it goes to the lesson.
- The step bar shows 2 steps where sign-in follows. In the app and wherever Google is off there is no bar (one step).
- The phone's back button from the sign-in step returns to a working tutor step (e2e-tested).

### The sign-in screen — `src/components/auth/GoogleSignIn.tsx` (new, CSS `.w5g-*` in `welcome-v5.css`)
- v5 style, built on the tutor picker's frame (`docs/design/buddy-v5/Buddy-02`):
  - back circle and step bar;
  - the chosen tutor on their colour (Lola sand, Blokbek cyan, Ziyo mint);
  - h1 «Yutuqlaringni saqlab qo‘yamizmi?»;
  - one line: «Google bilan kirsang, yutuqlaring saqlanadi va istalgan qurilmada ochiladi.»;
  - the big black pill «Google bilan davom etish» with the multicolour G on white;
  - a small underlined «Keyinroq»;
  - a privacy-policy line.
- Used in three places:
  - onboarding step 2;
  - `/profil-yarat`, which the Profil save card and the lesson-end save card open;
  - `/kirish` (h1 «Hisobingga kir», no «Keyinroq»).

### Accounts on with Google only
- `src/config/auth.ts` (new) holds the switches:
  - `EMAIL_ACCOUNTS = false`;
  - `CONSENT_EMAIL = false`;
  - `GOOGLE_HOSTS = ["buddyapp.uz"]`;
  - `CANONICAL_REDIRECTS = { "www.buddyapp.uz": "buddyapp.uz" }`.
- `accountsOn()` (`src/lib/client/auth.ts`) = Google is real or mock and this is not the Android app, **or** email is on.
  `emailOn()` is new.
- `/api/auth/config` reports `email: "off"` while `EMAIL_ACCOUNTS` is false, on the dev server too. So the UI hides every email
  path:
  - email/password sign-up on `/profil-yarat` (the Google screen replaces the age → name → email steps);
  - the email form on `/kirish`, and on `/hisobni-ochirish`, which now shows only the Google button;
  - the «Parolni unutdim» link (only on the email form);
  - the verify-email row and the consent group on `/hisob`;
  - the second guest row on `/hisob` («Kirish»: both rows would open the same Google screen).
- The code is all kept. The email routes still work behind `emailMode` (503 in production without a provider), so email
  returns by flipping the flag once a provider is set.
- «Parolni o‘zgartirish» did not exist on `/hisob`, so there was nothing to hide.
- `/hisob` for a Google account shows:
  - the name, with «Google orqali kiriladi»;
  - the Google email (its own row);
  - «Chiqish»;
  - «Barcha qurilmalardan chiqish», which I kept: it is not an email feature;
  - «Hisobni o‘chirish».
- Welcome «Menda hisob bor»: while accounts are Google-only it **starts Google straight away** (one tap).
  - A known account → `/home` with its progress (a guest on the device is merged).
  - An unknown Google account on a fresh device → the account is created and the learner goes on to pick a tutor (`/onboarding`).
  - With email back, the link goes to `/kirish` as before.

### No parent-consent email for now
- `google/start`:
  - asks no age, name or parent email while `CONSENT_EMAIL` is false;
  - carries `next` (same-site only, `safeNext`) in the single-use OAuth state.
- `google/callback`, unknown Google id:
  - `signup()` with `age: null`;
  - the guest on the device becomes the account, so all progress stays;
  - `display_name` = Google `name`, nickname = `given_name`;
  - `consent_status = "not_asked"` (a new value), `birth_year = 0` (`NO_BIRTH_YEAR`; the column is NOT NULL);
  - no consent token, no email;
  - it lands on `/kirish/tayyor?new=1&next=…`, which toasts «Profil tayyor, Aziz!» and goes on to `next` with no extra tap.
- `not_asked` never expires: only `pending` does. So the consent can be required later, when email exists.
- The old consent flow (age/profile in the state, under-16 → consent email → `/profil-yarat?s=sent`) is unchanged behind
  `CONSENT_EMAIL`. Route tests cover both.
- Scope is now `openid email profile`, because the owner wants the Google name as the nickname. The photo URL in the profile
  claims is never read or stored.
- `/maxfiylik` now says, for Google:
  - we store the Google name, email and Google id, plus learning progress;
  - no photo, contacts, files, password, phone or age;
  - no consent email for now, with a note that it will come and will then be asked for existing accounts too.
- `POLICY_VERSION` / the page version are now `2026-12-11`. **For the lawyer: §6.**

### Web only, one host
- Google is `real` only when `GOOGLE_CLIENT_ID` + `GOOGLE_CLIENT_SECRET` are set **and** the production host is `buddyapp.uz`
  (`googleMode(env, production, host)`).
- On `to2.locallabs-io.workers.dev` (the Android app's address) and on any other host it is `off`. `google/start` then answers 404,
  so nobody can start a sign-in that would come back to another address.
- The dev server keeps the mock on any host.
- The redirect URI is still built from the request origin: `https://buddyapp.uz/api/auth/google/callback`.
- `www.buddyapp.uz` → `https://buddyapp.uz` with a 301, same path and query: `src/proxy.ts` (vinext supports Next 16's
  `proxy.ts`) and `src/lib/server/canonical.ts` (unit-tested).
- The Android app keeps the guest path: `googleModeNow()` is `off` there, so tutor → lesson with no sign-in screen and no
  «Keyinroq». There is also no save card and no «Menda hisob bor», because `accountsOn()` is false in the app. The e2e spec
  emulates the app with `window.Capacitor`.

### Config
- `cloudflare.config.ts`: `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` are added as **commented** lines.
- Until the main session sets them, production keeps Google `off`. The sign-in screen is then skipped automatically, and the flow
  is tutor → lesson.

### Settings — goal row added
- Grade was already editable: Sozlamalar → HISOB → «Sinf», 5–9.
- The daily goal had **no** place outside the removed onboarding step, so Sozlamalar → HISOB now has «Kunlik maqsad». It opens a
  sheet with the four goals and saves to the server.
- The reminder («Kunlik eslatma») and «Qulaylik» rows were already there.

### Dev mock
- `/kirish/google-mock` now also takes a name (`mock:<email>|<name>`).
- It sets `data-ready` once hydrated, so the e2e tests wait for it.

## 3. What was removed
- Onboarding steps and their code: `grade`, `placement`, `test`, `goal`, `reminder`, `profile`, `ready`. That covers the `Ready`
  component, `ensureGuest` / `finishProfile`, and the automatic `/qulaylik?next=…` before the first lesson (`Onboarding.tsx` ~324).
- Their strings in `sx.onb` (`src/i18n/uz-screens.ts`): grade/age, placement, goal note, reminder texts, name/colour, «yo‘ling
  tayyor».
  - Kept: `next`, `goals`, `goalMeta` (Settings), `remindNo` (Settings) and `error`.
- `PlacementQuiz.tsx` is **kept**: `/diagnostic` («Qayta tekshiruv» in Settings) uses it.
- `StepFrame` / `TutorSays` are kept: the email sign-up steps use them.
- `scripts/v4-axe.mjs` and `scripts/v4-compare.mjs` no longer shoot the removed steps. `v4-axe` adds `OnbSignin`.
- The `e2e/progress-screens.spec.ts` test for the onboarding goal/reminder steps is replaced by the same check in Sozlamalar.

## 4. Google Cloud — exact values for the owner
In Google Cloud Console (a project for Buddy):

1. **Google Auth Platform → Branding** (OAuth consent screen):
   - App name: `Buddy`
   - User support email: the owner's email
   - App logo: optional. A logo means Google must verify the brand before it is shown.
   - **Application home page:** `https://buddyapp.uz`
   - **Privacy policy link:** `https://buddyapp.uz/maxfiylik`
   - Terms of service link: leave empty (we have none yet)
   - **Authorized domains:** `buddyapp.uz`
   - Developer contact email: the owner's email
2. **Audience:** User type **External**. Publishing status **In production**. In "Testing", only listed test users can sign in.
3. **Data access (scopes):**
   - `openid`
   - `.../auth/userinfo.email`
   - `.../auth/userinfo.profile`
   - All three are non-sensitive, so no Google security review.
4. **Clients → Create client:**
   - Application type: **Web application**, name e.g. `Buddy web`.
   - **Authorized JavaScript origins:** `https://buddyapp.uz`
   - **Authorized redirect URIs:** `https://buddyapp.uz/api/auth/google/callback`
   - Do **not** add `www.buddyapp.uz` (it redirects) or the workers.dev address (Google is off there).
5. Send the **Client ID** (`….apps.googleusercontent.com`) to the main session. It is not a secret.

The main session then does three things:
1. Uncomments `GOOGLE_CLIENT_ID` in `cloudflare.config.ts` with that value.
2. Runs `pnpm wrangler secret put GOOGLE_CLIENT_SECRET` (the owner pastes the secret; it is never in the repo).
3. Deploys.

After the deploy, `https://buddyapp.uz/api/auth/config` must say `"google":"real"`, and the workers.dev address must say
`"google":"off"`.

Also check the accounts tables before switching Google on. They are bootstrapped idempotently by `src/db/client.ts` (`AUTH_DDL`,
`CREATE TABLE IF NOT EXISTS`), so production should already have them. If not, apply `drizzle/0004_accounts.sql` remotely, which
needs the owner's OK. No new migration was needed: `not_asked` is just a new value in an existing text column.

## 5. Checks
| Check | Result |
|---|---|
| `pnpm vitest run` | **pass**. New: Google-only route tests (sign-up without age, `not_asked`, Google name, `next`, fresh-device login → `/onboarding`, the host gate + exact authorize URL), the `googleMode` host rules, name claims, `canonicalRedirect`, `firstLessonHref`. The old consent-email Google tests still run with `CONSENT_EMAIL` mocked on. |
| `node scripts/tsc-ci.mjs` | **pass** (no new type errors; the 9 known worker-type ones are unchanged) |
| `pnpm build` | **pass** |
| e2e `google-onboarding` (new, 10 tests) | **pass** |
| e2e `welcome-v5`, `app-feel`, `progress-screens`, `tabbar` | **pass** (27; with the new spec, 37 in one run) |
| e2e `learn-screens`, `a11y` | **pass** (25) |
| Built worker (`wrangler dev --local` on the build output) | `www.buddyapp.uz/lesson/x?y` → **301** `https://buddyapp.uz/lesson/x?y`. With a fake client id, `/api/auth/config` is `google: real` on `buddyapp.uz` and `off` on `to2.locallabs-io.workers.dev`, and `google/start` there answers `google-off`. The authorize URL has `scope=openid email profile` and the `/api/auth/google/callback` redirect. |

The new spec `e2e/google-onboarding.spec.ts` (dev server, Google mock) covers:
- new learner → tutor → Google mock → lesson, in ≤ 3 taps; checks the account (Google name, `not_asked`), grade 7 and the default settings, then `/hisob`;
- tutor → «Keyinroq» → lesson in 3 taps, including the phone's back button between the steps;
- guest with XP → Profil save card → Google mock → back on Profil with the same XP, grade and tutor;
- «Menda hisob bor» on a fresh device → Google → `/home` with the account's progress;
- the Android app (emulated): tutor → lesson, no sign-in, no save card;
- old `?s=` URLs → the tutor step;
- a hands-free mode on → `/qulaylik` before the lesson;
- axe on the three Google screens.

## 6. Legal notes for the owner's lawyer
1. **Children's accounts without parental consent.**
   - Today a child of any age can create a Google-based account with no parent involved. We record `consent_status = "not_asked"`,
     so consent can be asked later.
   - Uzbek law (ZRU-547) asks for a parent's consent to process an under-16's personal data. Is an account without it acceptable
     until email exists?
   - Or must sign-in be limited (e.g. an "I am 16+ or my parent agrees" checkbox), or wait?
2. **Real names.**
   - The Google `name` is usually the real full name. We store it as `display_name` and show the first name in the app.
   - Earlier we deliberately avoided real names ("taxallus").
   - Is storing the full name OK, or should we keep only the first name? That is a one-line change in the callback.
3. **What we store from Google:** the name, the email, the Google account id (`sub`), plus login times and devices (sessions) and
   all learning progress. No photo, contacts or files. This is written on `/maxfiylik` (version 2026-12-11). Please review the
   Uzbek text.
4. **Data localisation.** The name, email and Google id of Uzbek citizens now sit in Cloudflare D1, outside Uzbekistan. Same open
   question as before (`build-report.md` §4.5), now with real names.
5. **Google accounts of under-13s** are supervised (Family Link). Whether they can use "Sign in with Google" on a third-party site
   depends on the parent's Family Link settings. Is that parental control enough evidence of consent for that group? We can't tell
   from our side.
6. **Google API Services User Data Policy:** we use Google data only to sign in and show the name. Nothing goes to ads or third
   parties. The privacy policy link and the authorized domain must match `buddyapp.uz`.
7. **Retro-consent.** When the consent email returns, existing `not_asked` accounts of under-16s will need consent. We don't know
   their age (it was not asked). The lawyer should say whether to ask every account holder.
8. **Shared devices** (unchanged from `build-report.md` §4.12): signing in merges the device's guest progress into the account.
9. Account deletion works on the web without the app (`/hisobni-ochirish`, Google sign-in there). Google Play needs this.

## 7. Notes from this run
- **e2e on this machine:** `PW_CHROMIUM=/opt/pw-browsers/chromium`, because the project pins Playwright 1.56, whose own browser is
  not installed here. The specs ran against `pnpm dev` (mock AI, no `.dev.vars`, Google mock).
- **One flaky unit test:** `src/app/api/tutor/route.steps.test.ts` ("a stalled LLM is cut at the server budget") failed once in
  the full run while the dev server and e2e were busy on the same machine. It passes on its own (23/23). It is a timing test and
  does not touch this change.
- **Found and fixed while checking:**
  1. `/profil-yarat` and `/kirish` showed the Google screen unstyled. `welcome-v5.css` was only imported by the Welcome and
     onboarding modules; now `GoogleSignIn` imports it too.
  2. A per-IP throttle. The old `signupIp` cap was 10 per hour, there because each sign-up could send a consent email. Google-only
     starts now use their own `googleIp` cap of 120 per hour, so a whole class behind one school IP can sign in. The strict cap
     stays for the consent-email flow.
  3. Plain `http://buddyapp.uz` now also redirects to https. Otherwise the redirect URI would be `http://…` and would not match the
     one registered with Google.
- **Not done (out of scope or the owner's):**
  - Google inside the Android app (Custom Tab + App Links).
  - Email/password and consent emails: they come back by flipping `EMAIL_ACCOUNTS` / `CONSENT_EMAIL` once a provider is set.
  - Asking existing `not_asked` accounts for consent later (§6.7).
  - The deploy, and setting `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` (the main session's job, §4).

## 8. Screenshots
`docs/plan/registration/shots/`, made with `node scripts/google-only-shots.mjs` (dev server, Google mock) at 412×915 and
360×640, device scale 2:

| # | Screen | 412×915 | 360×640 |
|---|---|---|---|
| 1 | Welcome («Boshlash», «Menda hisob bor») | `1-welcome-412x915.webp` | `1-welcome-360x640.webp` |
| 2 | Tutor step (step 1 of 2) | `2-tutor-412x915.webp` | `2-tutor-360x640.webp` |
| 3 | Sign-in step (step 2 of 2): Google / Keyinroq | `3-signin-412x915.webp` | `3-signin-360x640.webp` |
| 4 | Profil with the guest save card | `4-profil-save-412x915.webp` | `4-profil-save-360x640.webp` |
| 5 | `/profil-yarat` (the save cards open it) | `5-profil-yarat-412x915.webp` | `5-profil-yarat-360x640.webp` |
| 6 | `/hisob` for a Google account | `6-hisob-google-412x915.webp` | `6-hisob-google-360x640.webp` |
| 7 | Sozlamalar → «Kunlik maqsad» sheet | `7-settings-goal-412x915.webp` | `7-settings-goal-360x640.webp` |

The tutor step's layout is unchanged by this branch; at 360×640 its «Davom etish» sits just below the fold (the page scrolls).
The sign-in screen fits without scrolling at both sizes.
