# Note — business model + user registration (parked, 7 Dec 2026)

**Status: saved as a note. Nothing is built.** The owner read the review and said "it is good, but for now save it as a note".
Before building anything here, the owner must confirm the decisions below.

Full plans:
- Registration and accounts: [`docs/plan/registration/plan.md`](registration/plan.md)
- Business model (Free / Pro, costs, prices, payments): [`docs/plan/business-model/plan.md`](business-model/plan.md)
  (it also updated `docs/pitch/business.md` B2/B4)

## The plan in short

**Sign-up**
- Kids start as guests, as today (3 taps to the tutor).
- After the 1st lesson a soft card asks "Yutuqlaringni saqlaymizmi?".
- Saving = a **parent confirms in our Telegram bot** ("Roziman"). That tap creates the account and records parental
  consent (under 16). It is free and works on the web and in the Android WebView. **SMS code** comes later as a fallback.
- **Family account:** the parent's Telegram/phone is the account; children are profiles under it; a new device links with a
  6-digit code from the parent. Kids never have a password.
- On sign-in, guest progress **merges automatically**: XP adds up, mastery keeps the best, the streak is recounted.

**Free vs Pro**

| | Free | Pro |
|---|---|---|
| Subjects | 1 (switch once a month after a free first week; one sample lesson in each other subject) | all |
| Lessons | 2 new a day | unlimited |
| Own questions ("Savol berish") | 3 a day | unlimited (fair use: 40 fresh voiced answers a day) |
| Practice, review, roadmap | unlimited | unlimited |
| Price | 0 | 49,000 so'm / 30 days · 399,000 / year |

Other plans:
- Oila (up to 3 children): 79,000 / 30 days · 649,000 / year.
- Maktab: 120,000 per learner per school year.
- 7-day trial, started by a parent.

The child never sees a price. A limit shows a calm "come back tomorrow" screen, never mid-lesson.

**Costs:**
- Lessons are nearly free per user: they are voiced once, then the audio is shared.
- The marginal cost is **brand-new questions**, about 175 so'm each (LLM + new voice).
- A typical Pro user costs ≈ 7,000 so'm a month.
- The trap: if every Free question gets a fresh voice, free users cost about the whole Pro price per payer. So Free fresh
  answers are voiced from a **daily budget**, and are text once it is used up.

## Decisions waiting for the owner (recommendation first)

| # | Decision | Recommendation | Alternative |
|---|---|---|---|
| 1 | First login method | Parent confirms in Telegram; SMS later | SMS first, or both at once |
| 2 | Account model | Family account, kids as profiles linked by code | Each child has their own login |
| 3 | Free limits | 1 subject, 2 lessons + 3 questions a day | 3 lessons / 5 questions; maths-only Free |
| 4 | Fresh voice for Free questions | Daily budget, text when used up | Always voiced (costly) / never voiced |
| 5 | Prices | Pro 49,000 / 399,000 · Oila 79,000 / 649,000 · Maktab 120,000 · 7-day trial | 39,000 / 349,000; school-year pass |
| 6 | How parents pay | Prepaid 30-day / 1-year passes; auto-renew opt-in later | Auto-renew from day 1 |
| 7 | Buying inside the Android app | No: Pro is bought on the web and works in the app | Google Play Billing now (15 % fee) |
| 8 | Cloudflare | Workers Paid ($5/month) + audio to R2 before limits ship | Stay free until the first payments |

## Needed outside the code
- A legal entity (MChJ or YaTT) with an Uzbek bank account; check IT Park residency.
- Payme and Click merchant accounts, plus a fiscal MXIK code for receipts.
- A lawyer:
  - is a Telegram tap valid parental consent;
  - must personal data be stored in Uzbekistan;
  - refund rules for passes;
  - registering as a personal-data operator.
- VoiceLab's real price per credit in so'm (from the invoice). All the cost maths depends on it.

## Worth doing even before the plan starts
`/api/tts` voices **any text anyone sends** at our cost. Today only the global daily cap (60,000 credits, `src/lib/server/credits.ts`)
limits it. The fix: only lines `/api/tutor` actually sent get a fresh voice (signed "voice tickets"); cached audio still plays.
It is phase 0 of the business plan (§5.4).

## Launch estimate: 10,000 free users (7 Dec 2026)

**VoiceLab prices** (owner's billing page, 7 Dec 2026):

| Plan | Price / month | Credits / month | so'm per credit |
|---|---|---|---|
| Starter | 60,000 so'm | 60,000 | 1.00 |
| Creator (current, renews 17 Dec) | 240,000 so'm | 250,000 | 0.96 |
| Pro | 1,080,000 so'm | 1,200,000 | 0.90 |
| Startup | ≈ 3,555,000 so'm | 4,000,000 | ≈ 0.89 |
| Scale | ≈ 10,788,000 so'm | 13,000,000 | ≈ 0.83 |

All services share one balance. Voice costs ≈ 16.5 credits per second of speech; transcription ≈ 1.65 credits per second.
On 7 Dec, 215,000 of 250,000 credits were already used.

**Cost per action** (from the business plan):

| Action | Credits |
|---|---|
| Lesson or answer already in our cache | 0 |
| Brand-new answer, voiced | ≈ 180 |
| Brand-new answer, text only (AI only) | ≈ 15 |
| A 4-second spoken question (speech-to-text) | ≈ 7 |

**Per month for 10,000 free users.** Assumptions (the business plan's typical free user): 8 active days a month, 2 questions a
day, half of the questions already cached.

| | All 10,000 active each month | ≈ 3,000 active (realistic, month 1) |
|---|---|---|
| Every new answer voiced | ≈ 15M credits → beyond Scale, ≈ 12.5M so'm | ≈ 4.5M → Startup + top-up, ≈ 4M so'm |
| New answers as text + a daily voice budget of 10,000 credits | ≈ 2.1M → Startup, ≈ 3.55M so'm | ≈ 0.85M → Pro, 1.08M so'm |

Plus:
- **One time:** ≈ 260,000 credits (≈ 250,000 so'm) to voice the AI-generated lessons ahead.
- **Cloudflare Workers Paid:** $5 ≈ 60,000 so'm a month. The free plan allows 100,000 requests a day and a 500 MB D1
  database, which ≈ 3,000 daily users outgrow. Audio moves from D1 to R2.

**Recommendation for the launch month:**
- VoiceLab **Pro (1.08M so'm)** + Cloudflare Workers Paid (≈ 60,000 so'm).
- New free answers are text-only with a small daily voice budget; cached answers stay voiced.
- Move up to Startup only if real usage passes ≈ 3,000 monthly active users.
- Voicing every new answer for free users costs 4–12× more.

**Before a launch, check:**
1. Credits: only ≈ 35,000 were left on 7 Dec until the renewal on 17 Dec. Don't launch before the renewal or an upgrade.
2. Today's code has no per-user limits and no free voice budget. The only brake is the global voice cap of 60,000 credits a
   day (`HARD_CAP` in `src/lib/server/credits.ts`). It caps voice at ≈ 1.8M credits a month, but when it runs out everyone
   gets captions only until midnight. AI answers are not capped. Building the limits takes a few days.
3. Google Play: a *new personal* developer account must run a closed test (12+ testers, 14 days) before a public release.
   An organisation account or an older account can skip it. Check the current rule (the Play Store session reports it).

All volumes are estimates. Re-check against real usage after the first week (`/dev/answers`, `credits_log`).

### Launch budget (free launch, no payments yet)

| Item | Cost | When |
|---|---|---|
| VoiceLab **Pro** (1.2M credits) | 1,080,000 so'm | monthly |
| Cloudflare Workers Paid | ≈ 60,000 so'm ($5) | monthly |
| Google Play developer account | ≈ 300,000 so'm ($25) | once |
| **First month** | **≈ 1,440,000 so'm (≈ $120)** | |
| **Each month after** | **≈ 1,140,000 so'm** | |

Pro covers ≈ 3,000 active users a month plus the one-time voicing of the AI-generated lessons (≈ 260,000 credits).

**This budget assumes two changes before launch:**
1. New free answers are text-only with a small daily voice budget; cached answers keep their voice (a few days of work).
2. The global daily voice cap (`HARD_CAP` in `src/lib/server/credits.ts`) goes from 60,000 to ≈ 35,000 credits (a one-line
   change). At 60,000 a day the cap alone could spend 1.8M credits a month, more than Pro has.

**More headroom:**
- **Safe budget:** if all 10,000 users are active, take VoiceLab **Startup** instead. The first month is ≈ 3,900,000 so'm (≈ $325).
- **Every new answer voiced for everyone:** ≈ 12,500,000 so'm a month or more. Not recommended for free users.

**Not included:**
- A legal entity, Payme/Click and a lawyer (needed only once we charge).
- Advertising and marketing.
- An iPhone app (Apple $99/year; iPhone users use the website for now).

**Timing:** upgrade VoiceLab right before launch. The Creator plan renews on 17 Dec, so switching then avoids paying for two plans
in one month.

## Is $500 enough for the first 100 paid users? (7 Dec 2026)

Short answer: **not from ads alone.** It is possible if about half of the 100 come from free channels. **First blocker:**
nobody can pay yet. Payments are not built, and Payme/Click need a legal entity.

**Rough maths** (estimates, not measured):

| Step | Estimate |
|---|---|
| Free users who become paying (new app, parents pay) | 1–3 % in the first months |
| Active free users needed for 100 payers | ≈ 3,000–10,000 |
| Installs needed (≈ half stay active) | ≈ 5,000–15,000 |
| Cost per install from ads in Uzbekistan (Android) | ≈ $0.15–0.50 (guess, test it) |
| Ad budget for 100 payers from ads only | ≈ $750 to several thousand |

**$500 split:**
- ≈ $120 is month 1's running cost (VoiceLab Pro + Cloudflare + the Play account).
- ≈ $380 is left for marketing. From ads alone that realistically gives 20–60 payers.

**How to reach 100 with $500:**
1. **Schools and teachers (free):** a free term for 3–5 classes. Teachers recommend the app to parents.
2. **Telegram:** parent and school chats (free); paid posts in Uzbek education channels (≈ $20–100 per post, est.).
3. **Short videos:** the tutor drawing and talking in Uzbek, on Reels, TikTok and YouTube Shorts, plus 1–2 Uzbek education
   bloggers.
4. **Referrals:** "invite a friend, you both get 7 days of Pro" (needs the trial feature).
5. **Ads as a test:** ≈ $150 first across Telegram posts, Instagram and Google App campaigns. Measure the cost per install
   and per paying parent, then spend the rest on the best channel.

**At 100 payers:** ≈ 4,900,000 so'm (≈ $410) a month at 49,000 so'm, which covers the ≈ 1,140,000 so'm running cost.

**Before anyone can pay:**
- A legal entity (YaTT or MChJ) with an Uzbek bank account.
- A Payme/Click merchant account.
- The simple version of the payment build: prepaid 30-day passes on the website (≈ 1–2 weeks of work).
- Until then: a free launch plus a "Pro tez orada" parent waitlist. The waitlist becomes the first payers when payments open.

**Order:**
1. Free launch.
2. ≈ $150 channel test.
3. The rest on the best channel + school pilots, while the entity and payments are set up.

## Agreed between the two plans (to apply when building)
- Pro is attached to the payer account and covers its linked learners: `entitlementFor(userId)` and `GET /api/entitlements`.
- Daily limits count per learner. Guests get the same Free limits, plus a per-device and per-IP guard.
- Still to fold into the registration plan when building:
  - seats (Pro 1, Oila 3, Maktab N);
  - the merge keeps today's usage counters and the chosen subject;
  - one trial per verified Telegram id or phone;
  - an install id per device;
  - account deletion on a web page too (a Google Play requirement).

> **Update 8 Dec 2026:** accounts were decided (guest first, one account per child, parent consent under 16, no Free/Pro) and built on branch `claude/registration-13f111` — see `docs/plan/registration/plan.md` and `build-report.md`. The business model is still parked.
