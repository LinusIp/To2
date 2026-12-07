# Target audience, Families policy and content rating — draft answers

Draft 2026-12-07. Sources (read that day): Play Console Help *Designing apps for children and families* (answer/9893335),
*Manage target audience and app content settings* (answer/9867159), *Payments* (answer/10281818), *Spam* (answer/9899034).

## 1. Target audience and content (Play Console → Policy → App content)

| Question | Answer | Why |
|---|---|---|
| Target age groups | **9–12** and **13–15** | Grades 5–9 in Uzbekistan = ages 10–15. Don't tick 16–17/18+ unless the product is meant for them; Play says pick only the ages the app is designed for. |
| Could the app unintentionally appeal to children? | (not asked: children are a declared target) | |
| Store listing appeals to children? | Yes, consistent with the declared ages | |
| Ads | **No, my app does not contain ads** | true: no ad SDKs |
| Families: apps designed for children must follow the Families policy | **Accept** (owner, in Console) | Under-13s are in the audience, so the whole Families policy applies. |
| Teacher Approved | Optional opt-in, later | Google reviews it; acceptance is not guaranteed. Worth trying after a few stable releases. |

### What the Families policy asks, and where Buddy stands

| Requirement (paraphrased) | Status |
|---|---|
| Only Families Self-Certified Ads SDKs, no personalised ads | ✅ no ads at all |
| No AAID, SIM serial, build serial, BSSID, MAC, SSID, IMEI, IMSI transmitted; don't request `AD_ID` | ✅ no Play services/ads libs; CI prints the merged permissions (`aapt2 dump badging` step): only INTERNET, RECORD_AUDIO, MODIFY_AUDIO_SETTINGS (+ Capacitor's own) |
| No location permission / precise location | ✅ none |
| No SDKs not approved for child-directed services | ✅ Capacitor core only |
| **"must not merely provide a webview of a website"** | ⚠ **Main risk.** The app loads the live site in a WebView. It is our own site (Spam policy allows webviews with the owner's permission), but the Families rule is stricter. Mitigations: see `checklist.md` → Risks R1. |
| Privacy policy linked in the listing and in the app; complies with COPPA/GDPR-style rules for children's data | ⚠ `/maxfiylik` exists and is linked in-app; gaps in `privacy-policy.md` |
| Social features: safety reminder + adult action before personal info is exchanged | ✅ no user-to-user features (the "Xabar berish" report goes only to the team, and its form says not to write a name or phone) |
| AI-generated content: users can report offensive/incorrect AI output in-app | ✅ "Xabar berish" on tutor answers (`src/components/report/`, `ai_reports`) |
| Purchases: behind a parent gate; no steering to other payment methods | ✅ v1 sells nothing. Business plan D3: consumption-only app, every price/pay surface hidden in the app. |
| Neutral age screen | not needed (no ads and no mixed-audience content) |

## 2. Content rating (IARC questionnaire — Play Console → App content → Content rating)

Category: **Reference, News, or Educational**. Contact e-mail: the owner's support address.

| Question | Answer | Note |
|---|---|---|
| Violence (any) | No | |
| Fear / horror | No | |
| Sexuality, nudity | No | |
| Language (profanity, crude humour) | No | the LLM is told to stay kid-safe; reports catch misses |
| Controlled substances (drugs, alcohol, tobacco) | No | |
| Gambling (real or simulated) | No | XP/streak/unlocks are earned, never bought or random |
| Users can interact or exchange content with each other | **No** | no chat between users, no public profiles |
| Shares the user's location with other users | No | |
| Allows users to purchase digital goods | **No** (v1) | ➕ Yes when Play Billing ships (phase 4) |
| Unrestricted internet access (a browser) | **No** | the WebView only loads our own site; the only outbound link is the Play listing of Android System WebView in the update dialog |
| Generated content (AI) the developer doesn't fully control | **Yes, if the questionnaire asks** | answers are LLM-generated; disclose and point to the report button |
| Is the app primarily a news / educational app | Educational | |

Expected outcome: the lowest rating in every region (e.g. PEGI 3 / ESRB Everyone / USK 0); the owner confirms the
certificate Play shows.

## 3. Other App content declarations

| Declaration | Answer |
|---|---|
| Privacy policy | `https://to2.locallabs-io.workers.dev/maxfiylik` |
| App access (are parts restricted?) | **All functionality is available without special access** — no login in v1. ➕ When registration ships: give reviewers a test path (the Telegram bot flow can't be done by a reviewer, so keep guest mode or provide demo credentials). Parent page: give the reviewer the PIN flow description (the PIN is created on the device). |
| Ads | No ads |
| News app | No |
| COVID-19, government, health, financial features | No / not applicable |
| Data safety | `data-safety.md` |
| Advertising ID | Does not use the advertising ID |
| Permissions: RECORD_AUDIO | Not a restricted permission; no declaration form. The listing and `/maxfiylik` explain it ("Savol berish" by voice). |
