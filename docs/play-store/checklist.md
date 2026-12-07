# Buddy on Google Play — launch checklist

Written 2026-12-07 on branch `feat/play-store-prep`. Who does each step:
**👤 Console** = the owner in Play Console (agents never create accounts or accept terms) ·
**🔑 Secrets** = the owner on their own PC / GitHub (agents never see keys) · **💻 Code** = an agent on a branch, merged and
released by the orchestrator.

Companion files: `listing.md` (title/descriptions uz-ru-en), `graphics.md`, `data-safety.md`, `families.md` (target audience,
Families, content rating), `privacy-policy.md` (gaps in `/maxfiylik`), `signing.md` (keys, versions).

## Play rules checked for this plan (2026-12-07)

| Rule | What it says | Source |
|---|---|---|
| Target API level | New apps **and** updates must target **Android 16 / API 36** since **31 Aug 2026** (extension window to 1 Nov 2026 is over). Existing apps below API 35 are hidden from new users on newer Android. | Play Console Help, *Target API level requirements* (support.google.com/googleplay/android-developer/answer/11926878), read 2026-12-07 |
| New personal developer accounts | Accounts created after 13 Nov 2023 must run a **closed test with ≥ 12 testers opted in continuously for ≥ 14 days** before production access; then apply (review usually ≤ 7 days). Opting out and back in restarts that tester's 14 days. The page doesn't say whether organisation accounts are covered (third-party guides say they are exempt: unverified). | answer/14151465, read 2026-12-07 |
| Families (ages 10–15 ⇒ under-13s in the audience) | The whole Families policy applies: no ads (or only self-certified ads SDKs), no AAID/device ids, no location, approved SDKs only, privacy policy, COPPA/GDPR compliance, and **"must not merely provide a webview of a website"**. | answer/9893335 + answer/9867159, read 2026-12-07 |
| Data safety | Every app fills it in. "Collected" = leaves the device (incl. what the WebView site sends). Transfers to service providers that process on our behalf are not "sharing". Ephemeral processing may be left out (we declare voice anyway). Includes the deletion questions. | answer/10787469, read 2026-12-07 (page partly summarised: the tool truncated it) |
| Account deletion | If an account can be created in the app: an in-app delete path **and** a web link to request deletion; delete all the data declared in Data safety (keeping some for legal/security reasons is allowed if disclosed). | answer/13327111, read 2026-12-07 |
| Payments | Digital goods and **subscriptions (education included) bought in the app must use Play Billing**. A consumption-only app (nothing bought in it) may say purchases are available elsewhere but must not link or steer to another payment method. Alternative/user-choice billing exists for India, South Korea, the EEA, the US (court order) and a few listed markets; **I found no source listing Uzbekistan** → treat it as unavailable; the owner confirms in Console. | answer/10281818 (Payments), answer/13821247 + answer/11174377 (billing choice), read 2026-12-07 |
| Webview apps (Spam policy) | No apps whose main purpose is a webview of a site *without the owner's permission* (ours is our own site: OK under Spam; the Families rule above is the stricter one). Minimum functionality: no apps with very little functionality. | answer/9899034, answer/9898783, read 2026-12-07 |
| Capacitor | 8.x targets API 36 (minSdk 24, AGP 8.13, Gradle 8.14.3, JDK 21, Node 22). 9.0 came out on 30 Nov 2026; this branch uses **8.6.3** (a year of patches) and leaves 9 for next year's API bump. | capacitorjs.com/docs/updating/7-0 and /8-0, npm registry, read 2026-12-07 |
| Android 16 for apps targeting 36 | Edge-to-edge can't be opted out; `onBackPressed` isn't called (OnBackPressedCallback is: we use it); orientation lock is ignored on large screens. | developer.android.com/about/versions/16/behavior-changes-16, read 2026-12-07 |

## What this branch already did (💻 done)
- Capacitor 6.2.0 → **8.6.3**; compile/target SDK 34 → **36**, minSdk 22 → **24** (Android 7.0+), AGP 8.2.1 → 8.13.0,
  Gradle 8.2.1 → 8.14.3, Java 17 → **21**, Node 20 → 22 in CI. Breaking changes handled: Gradle `=` syntax, `configChanges`
  + `navigation|density`, Android 15+ edge-to-edge (status-bar colour is ignored there → MainActivity paints the bar strips),
  minSdk 24 drops Android 5–6 phones (≈ <1 % of devices).
- Kept: mic permission flow (`RECORD_AUDIO` asked on the first voice question), offline page (`errorPath`), back button
  (and fixed a bug: after leaving from home and coming back, back skipped the in-app history).
- CI (`.github/workflows/android.yml`): debug APK + **release AAB** (signed with the upload key when the secrets exist,
  unsigned otherwise), versionCode = run number + 100, versionName from `mobile/package.json`; emulator smoke on API 30 + 36.
- New icon + splash from Blokbek's new look; Play icon 512 and feature graphic (`graphics/`). Old "To2"-wordmark art removed.

## Launch steps, in order

### Before the first upload (blocking)
| # | Who | Step |
|---|---|---|
| 0 | 👤 + 💻 | **Decide the package name** (HANDOFF P5). Today `uz.to2.app`. It is permanent after the first upload, even to internal testing. If it changes (e.g. `uz.buddy.app`): one 💻 PR renames `appId` (capacitor.config.ts), `namespace`/`applicationId` (app/build.gradle), the Java package folder, and the emulator script in android.yml. |
| 1 | 👤 | **Developer account** at play.google.com/console: personal or organisation. Organisation = a D-U-N-S number (can take weeks), shows a company as developer (good for a kids' app and needed anyway as Payme/Click merchant), and per third-party guides skips the 12-tester rule (unverified). Personal = faster, but closed test required. One-time US$25 fee, identity verification (days). |
| 2 | 🔑 | **Upload key + 4 GitHub secrets** — `signing.md` steps 1–3 (`ANDROID_KEYSTORE_BASE64`, `KEYSTORE_PASSWORD`, `KEY_ALIAS`, `KEY_PASSWORD`). |
| 3 | 💻 | **Merge `feat/play-store-prep`** to main (orchestrator) and run "Android APK" on main → signed `Buddy-release.aab`. No website deploy needed. |
| 4 | 💻 | **Fix `deleteUser`** (registration plan phase 0): also delete `answer_log` rows, `town:<uid>:*` / `diag:<uid>` keys and the learner's other sessions. Needed for an honest "Yes, users can delete their data". |
| 5 | 💻 | **`/maxfiylik` must-fix list** (`privacy-policy.md` 1–9): operator + contact e-mail, question-text log + retention, VoiceLab/Cloudflare as processors, AI + report, `#ochirish` deletion section, date/version. Plus a retention job for `answer_log` (e.g. 90 days). This one needs a website release (orchestrator). |
| 6 | 👤 | Confirm with VoiceLab (terms/DPA) that audio/text are not kept or used for training (`data-safety.md`). |
| 7 | 👤 | **Create the app** in Console: name "Buddy", default language Uzbek, App, Free. Accept the declarations (Developer Program Policies, US export laws) — owner only. |
| 8 | 👤 | **App content**: privacy policy URL, App access (no login), Ads = none, Content rating (`families.md` §2), Target audience 9–12 + 13–15 and Families (`families.md` §1), Data safety (`data-safety.md`), Government/health/financial = no. |
| 9 | 👤 | **Store listing**: paste `listing.md` (uz default + ru + en), upload `graphics/icon-512.png`, `graphics/feature-graphic.png`, 4–6 phone screenshots (💻 can capture them at 9:16, `graphics.md`), category Education, support e-mail. |

### Testing (personal account: ≥ 14 days)
| # | Who | Step |
|---|---|---|
| 10 | 👤 | **Internal testing**: upload the signed AAB; keep *Play App Signing* on (`signing.md` step 5). Install on 2–3 real phones (one mid-range Android 15/16, one old Android 8–11): mic question, offline page (airplane mode), back button, status bar, a full lesson with sound. First real-device check ever (AGENTS.md open item). |
| 11 | 👤 | **Closed testing** track: a Google Group or e-mail list with **15–20 adult testers** (parents, teachers, team; buffer over 12 because a tester who opts out restarts their 14 days). Share the opt-in link. Testers must install and keep it installed. |
| 12 | 💻 + 👤 | During the 14 days: ship at least one update (versionCode grows by itself), collect feedback; the production-access form asks what testers found and what changed. |
| 13 | 👤 | After 14 days with ≥ 12 continuously opted-in testers: **Apply for production access** (Dashboard). Review ≈ ≤ 7 days. |

### Production
| # | Who | Step |
|---|---|---|
| 14 | 👤 | Promote the tested release to **Production**, countries: Uzbekistan first (others later). Staged rollout 20 % → 100 %. |
| 15 | 👤 | First production review: Families apps often take longer (allow 1–2 weeks); answer reviewer questions fast. |

### Later updates (not blocking the first release)
| When | Who | What |
|---|---|---|
| strongly recommended before step 14 | 💻 | **Native features** that make it more than a webview (risk R1): local streak reminder + haptics (options below). |
| `plan/registration` phase 1 (Telegram family accounts) | 💻 + 👤 | Data safety: add user ids / phone (phase 2); account deletion with grace period in the app + web (phase 3); App access: tell reviewers how to use guest mode; App Links need the app-signing SHA-256 (`signing.md` step 6). Google sign-in (phase 4) needs a native plugin, possible now that Capacitor is 8. |
| `plan/business-model` phases 1–3 | 💻 | **Consumption-only app** (decision D3): every price, pay button, trial button and "Ota-onamga yuborish" purchase link hidden when `window.Capacitor?.isNativePlatform()` (and refused server-side for the app). No in-app purchase = no Play Billing needed. Data safety: Purchase history only if the app shows Pro status tied to a purchase. |
| business phase 4 (if Android dominates) | 💻 + 👤 | **Play Billing** (subscriptions; 15 % fee) + parent gate before purchase (Families) + content rating "digital purchases: yes" + Data safety "Purchase history". Check first that an Uzbek entity can be a Play merchant (`TODO(team)`). |
| Aug 2027 (expected) | 💻 | Next target-API bump (API 37): Capacitor 9+. |

## Options: native features (planned here, not built)

| Option | What | Effort | Notes |
|---|---|---|---|
| **A. Local streak reminder** (recommended) | `@capacitor/local-notifications` 8.x. Opt-in toggle in Sozlamalar ("Kunlik eslatma", default off); daily at a chosen time (default 18:00 Tashkent), only if today's lesson isn't done; cancelled/rescheduled when a lesson ends; kind text ("Blokbek seni kutyapti — 5 daqiqalik dars?"), no streak-loss pressure. Android 13+ asks `POST_NOTIFICATIONS` when the toggle is switched on (never at launch). | ~1–1.5 days: plugin + sync (2 h), web toggle + scheduling through the Capacitor bridge the remote page already gets (½ day), lesson-end hook + calm mode/reduced motion (2 h), CI emulator check + real phone. | On-device only: no new Data safety types. Respects Families (no marketing pushes). Verify on a phone that the remote page sees `Capacitor.Plugins.LocalNotifications` (it should with `server.url`). |
| B. Native-only daily reminder | WorkManager job in Java, same time every day, no knowledge of the streak | ~½ day | Nags even after a lesson: not recommended. |
| C. Server push (FCM) | Firebase Cloud Messaging + server keys + topic per learner | 3–4 days | Adds Google Play services/Firebase, device tokens (Data safety) and consent questions for children. Not for v1. |
| D. Haptics | `@capacitor/haptics`: light tap on a right answer, soft double on a hint; off in calm mode | ~½ day | HANDOFF P3 candidate; cheap native feel. |

## Timeline (personal account; organisation account: skip 11–13 if exempt)

| Week | What |
|---|---|
| 0 (now) | 0 package name decision · 1 account + identity check · 2 key + secrets · 3 merge + signed AAB · 4–5 code fixes start |
| 1 | 4–5 released on the website · 6 VoiceLab check · 7–9 Console forms + listing · 10 internal test on real phones · 11 closed test starts (day 0) |
| 1–3 | closed test runs 14 days (option A/D can ship inside it as an update) |
| 3 | 13 apply for production (review ≤ 7 days) |
| 4–5 | 14–15 production review + staged rollout. **Realistic public launch: 4–5 weeks from today**, ~1–2 weeks with an exempt organisation account. |

## Risks

| # | Risk | Likelihood / impact | Mitigation |
|---|---|---|---|
| R1 | **Rejected as a webview wrapper.** Families policy: an app for children "must not merely provide a webview of a website"; the app loads the live site. | Medium / high (blocks launch) | Ship native value before production: offline screen (done), mic permission flow (done), back handling (done), splash/icon (done), plus option A (notifications) and D (haptics). In the review notes, explain the native parts and that the site is ours. Long-term fallback: bundle the web UI in the app (`webDir` build) and call the API remotely — big work, only if rejected. |
| R2 | **Families compliance gaps**: privacy policy (`privacy-policy.md`), the question-text log with no retention, delete that misses tables, AI free chat ("Istalgan mavzu") answering children. | Medium / high | Steps 4–6 before upload; keep the LLM's kid-safe prompt + safety redirects; the "Xabar berish" report covers Play's AI-content reporting rule. |
| R3 | **Billing**: selling Pro inside the app without Play Billing = policy strike; Play Billing needs a merchant account (Uzbek entity eligibility unknown); no user-choice billing found for Uzbekistan. | High if ignored / high | Consumption-only app (D3) until phase 4; hide every purchase surface in the app, client + server. |
| R4 | **Closed test stalls** (fewer than 12 testers stay opted in for 14 days). | Medium / delay | Recruit 15–20 adults, remind them not to leave the test, restart costs 14 days. |
| R5 | **Production site down or slow during review** (the app is the site): D1 500 MB cap, free-plan CPU limits (HANDOFF/memory). A broken app = rejection for minimum functionality. | Medium / high | Don't submit during risky releases; check `/version` + key routes before submitting; offline page already retries. Business plan D5 (Workers Paid + R2) lowers it. |
| R6 | **Package name** locked forever on the first upload. | Low / permanent | Step 0 before anything is uploaded. |
| R7 | **Microphone permission in a kids' app** questioned by reviewers. | Low | Asked only when the child taps the voice question; typing works without it; explained in listing + policy; audio not stored. |
| R8 | **Edge-to-edge / status bar** looks wrong on some phones (Android 15/16 enforce edge-to-edge; verified only on CI emulators). | Low / cosmetic | Step 10 real-phone check; fix in MainActivity `BarsBackground`. |
| R9 | **Upload key lost/leaked.** | Low | Play App Signing lets support reset the upload key; keep two backups (`signing.md`). |
| R10 | **Yearly target-API deadline** (Aug each year). | Certain / blocks updates | Calendar reminder each June: Capacitor major upgrade. |
