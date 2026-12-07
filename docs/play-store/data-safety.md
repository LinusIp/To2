# Data safety form — draft answers

Play Console → Policy → App content → **Data safety**. Draft 2026-12-07, from the code on `main` @ `5008386` (what the
production site really stores). The app is a WebView of the site, so **everything the site collects counts** (Play: "collect"
= data sent off the device, by the app or anything inside it).

Re-check this form whenever the registration plan (accounts, Telegram, phone) or the business plan (payments) ships: both add
data types (marked ➕ below).

## What the code stores today (evidence)

| Data | Where | Linked to the learner | Kept |
|---|---|---|---|
| Nickname (optional; empty → "Mehmon"), grade, chosen tutor, XP, streak | D1 `users` | yes (random id) | until deleted |
| Random user id in an HttpOnly cookie → session row | cookie `to2_sid`, D1 `kv_store` `sess:*` | is the id | session lifetime |
| Answers, mastery per skill, lessons, learning path, goals, badges, review | D1 `attempts`, `skill_mastery`, `lessons`, `roadmaps`, v4 progress tables | yes | until deleted |
| **Text** of questions asked to the tutor (typed, or transcribed from voice), normalised, ≤ 300 chars, + answer source and timing | D1 `answer_log` (`src/lib/server/answerLog.ts`) | yes (`user_id`) | **no retention limit today** |
| Voice of a question | sent to `/api/stt` → VoiceLab STT → text; the audio is never written anywhere (`src/app/api/stt/route.ts`: "transcribed and dropped") | — | not stored (ephemeral) |
| Reports on a wrong AI answer (reason, optional comment; phones/e-mails scrubbed) | D1 `ai_reports` | **no** user id column | until deleted by the team |
| Parent PIN | PBKDF2 hash, `parent_pins` | yes | until deleted |
| IP address | Cloudflare (hosting) sees it; used as a rate-limit key only when there is no user id (`clientKey()` in `src/lib/server/session.ts`), short-lived `kv_store` rows | no | minutes |
| UI preferences (calm mode, text size …) | `localStorage` on the device | — | on device only → **not** declared |

Processors (service providers acting on our instructions → **not "shared"** in Play's terms): **Cloudflare** (hosting, D1
database) and **VoiceLab** (speech-to-text, text-to-speech, LLM: receives the question audio/text and the tutor's lines).
`TODO(owner)`: confirm in VoiceLab's terms/DPA that it does not keep or train on our audio and text. If it does, the answers
"not shared" and "voice not stored" below become wrong.
Not used: ads SDKs, analytics/crash SDKs, Firebase, Google Play services, advertising ID, location, contacts, camera, photos,
files. (`grep` for gtag/analytics/posthog/sentry/plausible/umami/clarity in `src/`: nothing.)

## Answers, section by section

**Data collection and security**
| Question | Answer |
|---|---|
| Does your app collect or share any of the required user data types? | **Yes** |
| Is all of the user data collected by your app encrypted in transit? | **Yes** (HTTPS only; the WebView loads `https://`) |
| Which account creation methods does your app support? | **Recommended: "Other"** — the app creates an anonymous learner profile (nickname + grade) in-app, without a password. Conservative reading of Play's account-deletion policy: treat it as an account, so give the deletion URL below. (Alternative "My app does not allow users to create an account" is defensible today but becomes wrong as soon as `plan/registration` phase 1 ships.) ➕ Registration adds "OAuth / phone number". |
| Delete account URL | `https://to2.locallabs-io.workers.dev/maxfiylik#ochirish` — **must exist before upload** (see `privacy-policy.md`, gap 5) |
| Do you provide a way for users to request that their data is deleted? | **Yes** — in the app: Profil → "Hisobni yangidan boshlash"; on the web: the same URL. ⚠ fix `deleteUser` first (checklist C3: it misses `answer_log`, `town:`/`diag:` keys and other devices' sessions). |
| Independent security review | No |
| Families policy / target audience includes children | Yes (declared in Target audience; see `families.md`) |

**Data types** (everything not listed = not collected)

| Category → type | Collected | Shared | Processed ephemerally | Required or optional | Purposes |
|---|---|---|---|---|---|
| Personal info → **Name** (nickname) | Yes | No | No | Optional | App functionality, Personalization |
| Personal info → **Other info** (school grade) | Yes | No | No | Required | App functionality, Personalization |
| Audio → **Voice or sound recordings** (question by voice) | Yes | No | **Yes** | Optional (typing works too) | App functionality |
| App activity → **App interactions** (lessons, answers, XP, streak, mastery) | Yes | No | No | Required | App functionality, Personalization, Analytics |
| App activity → **Other user-generated content** (question text, report comments) | Yes | No | No | Optional | App functionality, Analytics |
| App info and performance → **Diagnostics** (answer source + response time per question) | Yes | No | No | Required | Analytics |
| Device or other IDs → **Device or other IDs** (random app user id in a cookie) | Yes | No | No | Required | App functionality, Fraud prevention, security, and compliance (rate limits) |

Why "Voice" is declared although nothing is stored: the audio does leave the device (our server + VoiceLab). Play lets
ephemeral data be left out, but for a children's app declaring it with "processed ephemerally" is the honest, low-risk answer
and matches the mic permission users see.

➕ Later updates must add: Personal info → Phone number / User IDs (Telegram) from `plan/registration`; Financial info →
Purchase history from `plan/business-model` (even consumption-only, if Pro status is shown in the app).

## Before submitting
- `answer_log` needs a retention rule (suggest 90 days, a daily delete) and a line in `/maxfiylik`, or stop linking it to
  `user_id`. Today the form above is true, but "kept forever" is hard to defend for children's questions.
- The form, the privacy policy and the in-app behaviour must say the same thing; Play compares them.
