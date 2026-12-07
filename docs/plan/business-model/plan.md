# Plan — Buddy business model (Free / Pro, limits, prices, payments, entitlements)

Branch `plan/business-model` (from `main` 5008386). **Planning only.** No app code, migrations, deploys or VoiceLab calls were made for this plan.
Sibling plan: `docs/plan/registration/plan.md` on `plan/registration` (accounts, login, parent/child, guest → account). Read
before pushing (2026-12-07); its §6.4 entitlements hook is adopted here, and §9 lists how the two plans fit together.

Every number is either measured in this repo (file named), from a public price list (marked), or an estimate marked **est.**
Anything we could not verify is marked `TODO(team)`. Exchange rate as in `docs/pitch/business.md`: 1 USD ≈ 12,000 so'm.

---

## 0. Summary

| | **Free** | **Pro** |
|---|---|---|
| Subjects | **1**, the learner picks it (default Matematika) | all (Matematika, Fizika, Ingliz tili, Istalgan mavzu) |
| Lessons with the voiced tutor | **2 new lessons a day** | unlimited |
| "Savol berish" (own questions to the tutor) | **3 a day**; always answered on screen; voiced when the answer is cached or the day's free voice pool lasts | unlimited, always voiced (fair use: see §1.3) |
| Practice, review, diagnostic, roadmap, progress | unlimited (in the chosen subject) | unlimited |
| Parent summary | yes (today's `/parent` summary) | + weekly report |
| Price | 0 | **49,000 so'm / 30 days**, **399,000 so'm / year** |

Plus **Oila** (Family, 1 parent + up to 3 children) **79,000 / month, 649,000 / year**, and **Maktab** (School, per seat)
**120,000 so'm / learner / school year** (volume price down to 80,000). A **7-day Pro trial** with no card, started by a parent.

**What it costs us** (§2): a cached lesson or answer costs ≈ 0. Money goes on **fresh questions** (LLM + new voice,
≈ 175 so'm each) and **fresh LLM lessons** (≈ 1,180 so'm, paid once per skill × tutor, then shared by everyone).
A typical Pro learner costs ≈ 5,600–7,000 so'm a month; a heavy one ≈ 30,000–40,000. **Break-even** for a typical Pro
learner is ≈ 7,100 so'm/month; at 49,000 we keep a healthy margin even through Google Play.

**The one trap:** if every Free question gets a fresh voice, the free tier costs ≈ 1,400 so'm per active free learner per
month, and at a 3 % conversion rate each payer would carry ≈ 44,000 so'm of free usage: almost the whole Pro price. So
Free voice for *fresh* answers comes from a **daily pool** sized from revenue (§1.2, decision D1).

**Before any limits ship** (§7 phase 0): Cloudflare Workers Paid, audio moved out of D1 (R2), and `/api/tts` closed to
arbitrary text (today anyone can make it voice any sentence for free; §5.4).

---

## 1. Tiers and limits

### 1.1 Free, in detail (recommended)

| Feature | Free limit | Why |
|---|---|---|
| **Subject** | 1 of the live subjects (Matematika or Fizika; Ingliz tili while in beta). "Istalgan mavzu" is Pro only. | Owner's base idea. Istalgan mavzu writes a fresh LLM lesson every time (≈ 1,230 credits) and cannot be cached. |
| **Choosing it** | Picked at onboarding (default Matematika, the most content). | |
| **Switching** | Free switching in the first 7 days, then **once every 30 days**. Progress in every subject is kept, so switching back loses nothing. | Kids pick wrongly at first; a monthly switch stops "one subject" from becoming "all subjects". |
| **Other subjects** | Visible on the map with a "Pro" chip. **One sample lesson per other subject, ever** (a taste, not a trap). | Shows what Pro is without a paywall in a lesson. |
| **Lessons** | **2 new lessons a day.** Re-opening a lesson already started today is free. A started lesson always finishes. | Lesson audio is shared and pre-voiced, so lessons are ≈ free; the limit is about Pro's value, not cost. |
| **Savol berish** (own questions, typed or spoken) | **3 a day.** Every answer appears as text on the board/caption. Voice: cached answers always voiced; a fresh answer is voiced while today's free voice pool lasts, otherwise captions plus the tutor's (cached) filler line. | Fresh answers are the real cost (§2). |
| **Voice input (STT)** | Part of the 3 questions; plus a guard of 3 minutes of audio a day. | STT is billed per second (rate `TODO(team)`). |
| **Practice, review (spaced), diagnostic, roadmap** | Unlimited, in the chosen subject. | mathjs-checked, generated problems: no AI cost. |
| **Tutors** | Unchanged: free tutors + XP unlocks (Pro does not buy tutors). | Unlocks are the game's reward loop; selling them to kids would feel pay-to-win. Alternative: Pro unlocks all at once. |
| **Parent** | Today's `/parent` summary (behind the PIN). | |

Guests (no account) get the same limits, but **counted per device and per IP as well** (§5.2). An optional variant is a
smaller guest allowance (1 lesson + 2 questions) to make registering worth it; registration's plan decides whether guests
exist long-term.

### 1.2 The free voice pool (the cost brake)
- One global number per Tashkent day: credits that **Free** learners may spend on **fresh** voice.
- Recommended size: **10 % of last month's Pro revenue, at least 10,000 credits/day** (≈ 9,600 so'm/day, ≈ 290,000 so'm/month).
- When it is used up, Free fresh answers are captions-only until midnight. Cached voice always plays. Pro is never affected.
- This replaces today's single `HARD_CAP` (60,000/day for everyone, `src/lib/server/credits.ts`) with two budgets:
  the Free pool and a total hard cap (kept as a safety net).

### 1.3 Pro
- Everything unlimited, all subjects, weekly parent report.
- **Fair use**, written plainly on the price page (not hidden): after **40 fresh voiced answers** or **3 Istalgan mavzu lessons**
  in one day, further answers that day are text-only. A child never meets this; it stops a script or a shared account from
  running up thousands of credits. Per-minute rate limits stay as today (`INTERRUPT_LIMIT_PER_HOUR` = 60, `src/lib/ai/answers.ts`).

### 1.4 What happens at a limit (no dark patterns)
Rules: never inside a lesson step, never a red error, never a countdown, never "your tutor is sad", never a streak threat,
**no price or pay button shown to the child**. The upsell is for the parent, behind the parent gate (PIN exists: `parent_pins`).

| Moment | What the learner sees |
|---|---|
| Opening a 3rd lesson | Before the lesson starts, a calm full screen: "Bugungi 2 ta dars tugadi — zo'r ishlading! Yangi darslar ertaga soat 00:00 da (Toshkent vaqti)." Primary button **[Mashq qilish]**, secondary **[Takrorlash]**, small link **[Ota-onamga yuborish]** (registration plan §7: sends the parent a link via Telegram / share sheet; the parent sees Pro there, the child sees no price; hidden in the Android app, §4.3). |
| 4th question in a lesson | The lesson does not stop. The tutor says a cached line: "Bugungi savollar tugadi. Savolingni saqlab qo'yaman — ertaga birinchi bo'lib javob beraman!" **[Savolni saqlash]** keeps it; tomorrow it is answered first (and counts for tomorrow). |
| Free voice pool empty | No message. The answer shows as captions (captions are always on, UX rule 3); the filler line is voiced. |
| Locked subject | The town shows "Pro" + the one sample lesson. No timer, no "only today" offers. |

### 1.5 Family, School, trial

| Plan | What | Price (§3) | Notes |
|---|---|---|---|
| **Pro** | 1 learner | 49,000 / 30 days · 399,000 / year | |
| **Oila** (Family) | 1 parent account, up to **3** learner profiles, each with full Pro | 79,000 / 30 days · 649,000 / year | 2 children already pay less than 2 × Pro. 4+ children: `TODO(team)` (Uzbek families are often larger; maybe +15,000 per extra child). |
| **Maktab** (School / learning centre) | Per-seat licence for a school year (Sept–June), teacher panel (`/teacher`: weak-point heatmap, practice sets), seats = Pro for those learners | 120,000 / seat / year list; 100,000 from 100 seats; 80,000 from 300 seats | Paid by invoice / bank transfer (no Payme needed); free pilot for one term in 3–5 schools. |
| **Trial** | 7 days of Pro, **once per parent account**, no card; ends by itself, back to Free, nothing charged | 0 | Needs a verified parent contact (registration), so guests can't farm trials. Alternative: an automatic 3-day "welcome Pro" for every new learner (bigger wow, ≈ 3 × a heavy day's cost per new user). |

---

## 2. Cost per user

### 2.1 Unit costs (from the repo)

| Unit | Credits | so'm | Source |
|---|---|---|---|
| 1 VoiceLab credit | 1 | **≈ 0.96** | derived in `docs/pitch/business.md` B4 (price table $0.65 per 1M tokens = 8,125 credits). `TODO(team)`: real so'm per credit from the invoice of the 250,000-credit plan (REPORT.md, Block 6). |
| One fresh voiced line (lison-v2, ≈ 65 chars) | **≈ 97** | ≈ 93 | measured: re-warm voiced 13 lines + 6 LLM answers for **1,263 credits** (`docs/plan/answer-speed/warm-prod-2.json`, summary). Rate 1.5 credits/char (`credits.ts`). |
| LLM, one live answer (≈ 2k in + 0.4k out tokens) | ≈ 15 | ≈ 14 | `business.md` B4: 0.12 ¢ (aisha-gemma-4 list price). LLM spend is **not** in `credits_log` (answer-speed report §4). |
| **Fresh voiced answer** (1–2 lines, ≤ 30 words since the answer-speed prompt) | **≈ 180** (worst ≈ 300) | **≈ 175** | 1.7 lines × 97 + 15. |
| Fresh answer, text only | ≈ 15 | ≈ 14 | LLM only. |
| Cached answer (exact, canonical or lesson-wide key) | 0 | 0 | D1 read. The answer-speed bench: 0 credits after warming. |
| Fresh LLM lesson (≈ 8 lines × 100 chars) | ≈ 1,230 | ≈ 1,180 | REPORT.md Block 6 (1,200–1,800) + LLM 0.24 ¢. **Paid once per skill × tutor**, then cached for every learner (steps in `kv_store`, voice by `sha256(voice+text)`). |
| Authored lesson script (26 in `src/data/lessons/`) once voiced | 0 | 0 | |
| STT, 4 s question | `TODO(team)` | `TODO(team)` | billed per second; rate only in the VoiceLab billing panel (`business.md` B4). |
| Storage of a fresh voiced answer | — | ≈ 0 on R2 | ≈ 1.7 lines × 65 chars × ≈ 1.3 KB/char (compact µ-law, base64; `src/lib/ai/audioCompact.ts`) ≈ **145 KB**, kept 60 days. **est.**, `TODO(team)` measure. |

Two facts drive everything:
1. **Lessons are a fixed cost, not a per-user cost.** Voicing every maths + physics lesson for the 3 production voices is
   one-time: ≈ 70 skills × 3 tutors × 1,230 ≈ **260,000 credits ≈ 250,000 so'm** (**est.**; skill count from
   `skills.uz.json` = 47 maths + physics `TODO(team)` exact). After that a lesson costs ≈ 0 per learner.
2. **Fresh questions are the marginal cost.** The answer cache hit rate `h` decides the bill. Measured on predicted
   questions: 21/21 from cache after warming (answer-speed §3); on real, unpredicted questions it is unknown. We assume
   **h = 50 % early, 70 % at scale** — `TODO(team)`: measure from `answer_log` sources (`/dev/answers`) for 2 weeks.

### 2.2 Cost table

| Profile | Assumptions | Credits | so'm |
|---|---|---|---|
| **Free learner, one day at the limit** | 2 lessons (warmed) + 3 questions | | |
| — pool on, nothing cached (worst) | 3 × 180 | 540 | **≈ 520** + STT 12 s |
| — pool on, h = 50 % | 1.5 × 180 | 270 | ≈ 260 |
| — pool empty | 3 × 15 | 45 | ≈ 43 |
| **Free learner, typical month** | 8 active days × 2 questions, h = 50 %, all voiced | 1,440 | **≈ 1,380** |
| — same, fresh answers text-only | 8 × 2 × 0.5 × 15 | 120 | ≈ 115 |
| **Pro, typical month** | 20 lessons (warmed) + 40 questions + 3 Istalgan mavzu lessons; h = 50 % / 70 % | 7,290 / 5,850 | **≈ 7,000 / 5,600** + STT 160 s |
| **Pro, heavy month** | 25 days × (3 lessons + 12 questions) + 12 Istalgan mavzu lessons; h = 50 % / 70 % | 41,760 / 30,960 | **≈ 40,100 / 29,700** + STT 20 min |
| **Pro, fair-use ceiling** (abuse) | 30 days × (40 fresh answers + 3 Istalgan mavzu) | ≈ 326,700 | ≈ 314,000 → per-account alert at 3× heavy |
| One-time lesson warm-up | ≈ 70 skills × 3 voices | ≈ 260,000 | ≈ 250,000 once |
| Cloudflare Workers Paid | fixed | — | $5 ≈ 60,000 / month + usage (§2.3) |

### 2.3 Break-even and margin

Break-even price = cost ÷ (1 − payment fee). Payme/Click fee **≈ 2 %** (`TODO(team)`: real merchant rate; it is negotiated),
Google Play **15 %** on subscriptions (Google's published rate for subscriptions).

| | Cost / month | Break-even via Payme/Click | via Google Play | Margin at 49,000 (Payme/Click) |
|---|---|---|---|---|
| Typical Pro, early | 7,000 | **≈ 7,100** | ≈ 8,200 | ≈ 85 % |
| Heavy Pro, early | 40,100 | **≈ 40,900** | ≈ 47,200 | ≈ 16 % |
| Heavy Pro, at scale | 29,700 | ≈ 30,300 | ≈ 34,900 | ≈ 38 % |
| Free subsidy per payer, 3 % conversion, fresh Free answers all voiced | 32 × 1,380 ≈ **44,000** | — | — | **eats the margin** |
| Same with the free voice pool (fixed ≈ 290,000/month) | 290,000 ÷ payers (≈ 2,900 at 100 payers, ≈ 290 at 1,000) | — | — | fine |

Plus fixed costs per month: Workers Paid ≈ 60,000 so'm, VoiceLab plan minimum `TODO(team)`, payment-provider fees if any
`TODO(team)`, accounting / fiscal service `TODO(team)`, data centre in Uzbekistan for personal data (§6) `TODO(team)`.

### 2.4 Cloudflare limits that the business model hits

| Limit | Free plan today | What breaks | Workers Paid ($5/month) |
|---|---|---|---|
| CPU per request | ~10 ms | `/api/tts` already works around it (base64 audio, `store.ts`); every extra D1 query for counters adds CPU | 30 s default; 30M CPU-ms/month included |
| D1 storage | **500 MB per database**; today ≈ 108 MB; audio filled it on 2026-12-03 and paid clips were silently lost (memory note) | 1,000 fresh answers a day ≈ 145 MB a day of audio → full in days | 10 GB per database, 5 GB included. Audio belongs in **R2** anyway (10 GB free, then $0.015/GB-month, no egress fee) |
| D1 writes | 100,000 rows/day (all writes: sessions, progress, caches) | usage counters add ~1 write per counted action → ≈ 5,000–10,000 DAU fills the day | 50M rows/month included |
| KV writes | 1,000/day | already avoided: everything writes to D1 `kv_store` | 1M/month |
| Requests | 100,000/day | | 10M/month included |

Prices are from Cloudflare's public pricing as we know it (2026) — `TODO(team)`: confirm on the pricing page before
upgrading. **Recommendation: Workers Paid + R2 before limits ship** (decision D5).

---

## 3. Pricing in so'm

| Plan | Monthly (30-day pass) | Yearly | Per month on yearly |
|---|---|---|---|
| Pro | **49,000** | **399,000** (≈ 8 months' price) | ≈ 33,300 |
| Oila (≤ 3 children) | **79,000** | **649,000** | ≈ 54,100 |
| Maktab | — | **120,000 / seat / school year**; 100,000 (100+ seats); 80,000 (300+) | — |
| Trial | 7 days free, once per parent | | |

Sanity check:
- **Private tutor:** 50,000–100,000 so'm per hour, packages 500,000–1,300,000 a month (`business.md` B1, sources there).
  Pro is ≈ 1/10–1/25 of that, and ≈ the price of one tutor hour.
- **Household budget:** average monthly wage `TODO(team)` (Statistics Agency; we believe ≈ 5–6 million so'm in 2025,
  much lower in the regions); 49,000 ≈ 1 % of it. Mobile internet packages and other apps' prices in Uzbekistan
  (e.g. Duolingo Super's local price, local edtech courses) `TODO(team)`: collect 3–5 real prices before launch.
- **Alternative price points to test** (§7): 39,000 (cheaper than most phone plans) or 59,000 with the yearly at 449,000.
  A "school year" pass (9 months, Sept–May, 349,000) fits how families think about school spending.
- Margin check: even through Google Play (15 %), 49,000 covers a heavy early learner (break-even ≈ 47,200), barely.
  Below ≈ 40,000 a heavy learner loses money until the cache matures.

---

## 4. Payments

### 4.1 Providers
| Provider | How it works (to verify against their docs) | Use |
|---|---|---|
| **Payme** (Paycom) | Merchant API: Payme calls **our** JSON-RPC endpoint (`CheckPerformTransaction`, `CreateTransaction`, `PerformTransaction`, `CancelTransaction`, `CheckTransaction`, `GetStatement`), Basic auth with the merchant key; amounts in **tiyin** (1 so'm = 100). Receipts carry fiscal data (MXIK/IKPU product code + package code). Subscribe API = card tokens, for auto-renew later. | Web checkout, phase 2 |
| **Click** | SHOP-API: two callbacks to us (`Prepare`, `Complete`) signed with an MD5 `sign_string` over the secret key; Merchant API for card tokens. | Web checkout, phase 2 |
| Uzum (Uzum Bank / Pay) | similar; a third option if the audience asks | later |
| **Google Play Billing** | Required for digital subscriptions sold **inside** a Play app; 15 % fee for subscriptions; server checks with the Play Developer API (`purchases.subscriptionsv2.get`) + Real-time developer notifications (Pub/Sub). | phase 4, only if Android needs in-app buying |
| Bank transfer + invoice | Schools and learning centres | phase 3 |

Both Payme and Click need a **legal entity** (MChJ or individual entrepreneur) with an Uzbek bank account, a public offer
(ommaviy oferta) on the site and a fiscal product code for receipts. `TODO(team)`: entity, IT Park residency (tax benefits),
MXIK code for "educational software subscription", each provider's fee.

### 4.2 Prepaid passes first, auto-renew later (decision D2)
- **Phase 2 sells passes:** a parent pays once for 30 days or 1 year. Nothing renews by itself. 3 days before the end the parent
  gets a reminder (contact from registration), and the learner simply returns to Free at the end.
- Why: no card storage, no "forgot to cancel" complaints from parents, the simplest consumer-law position, and it matches how many
  Uzbek families pay for services (top-ups). Buying again before the end adds the days (no overlap lost).
- Auto-renew (Payme/Click card tokens) only later, as an **opt-in** box (never pre-ticked), with one-tap cancel in the parent area.

### 4.3 Google Play rules and the Android app (decision D3)
- The Android app is a Capacitor WebView of the live site (`mobile/`, HANDOFF P4). Play's Payments policy: digital goods
  sold in the app must use Play Billing, and the app must not steer users to another payment method (links, buttons, prices,
  "buy on our website") — apart from regional programmes (user-choice / alternative billing) whose country list we must
  check for Uzbekistan `TODO(team)`.
- What is allowed: a **consumption-only** app — Pro bought elsewhere works in the app when the parent signs in, as long as
  the app itself shows no purchase UI.
- **Recommendation:** in phases 1–3 the Android app is consumption-only.
  - Every purchase surface (prices, "[Ota-onam uchun]", pay buttons, trial button) is hidden when running in the app
    (detect Capacitor, e.g. `window.Capacitor?.isNativePlatform()`), **server-side too**: the payment pages refuse the app's
    user agent.
  - The limit screen in the app only says when it resets.
  - Parents buy on the web, reached outside the app (registration's parent contact, Telegram, the website).
- If Android turns out to be most of the audience, add Play Billing in phase 4 (same entitlements, source `google_play`; price
  the same or slightly higher to absorb 15 %).
- `TODO(team)`: can an Uzbek entity be a Google Payments merchant (Play's list of merchant countries)? If not, Play Billing needs
  a foreign entity, which is another reason to stay consumption-only.
- Families policy: purchases behind a parent gate, no ads, no third-party ad SDKs (already true).

### 4.4 Entitlements: server-side only
```
entitlements (id, account_id → the payer account (registration's `accounts.id`), tier 'pro'|'family'|'school'|'trial'|'promo',
              seats int (pro 1, family 3, school N), starts_at, ends_at,
              source 'payme'|'click'|'google_play'|'invoice'|'trial'|'promo', source_ref,
              status 'active'|'refunded'|'revoked', created_at)
entitlement_members (entitlement_id, user_id)   -- only when the payer has more linked learners than seats: which ones are
                                                -- covered; otherwise every learner in registration's `account_links` is
payments (id, provider, provider_txn_id UNIQUE, account_id, product 'pro_30'|'pro_365'|'family_30'|..., amount_tiyin,
          state 'created'|'performed'|'cancelled', created_at, performed_at, cancelled_at, cancel_reason)
```
- Only webhooks (Payme/Click/Play), the trial endpoint, and a team-only `/dev` page (promo / school / refund) write
  entitlements. The client never says "I am Pro".
- Webhook handling: verify the provider's auth or signature; check the amount against our price table; make each step
  idempotent on `provider_txn_id`; extend `ends_at = max(now, current ends_at) + period` on `PerformTransaction` /
  `Complete`; mark refunded on cancel.
- `entitlementFor(userId) → { plan: "free" | "pro", tier, source, until }` (the contract in registration's §6.4) = the best
  active entitlement whose payer account is linked to the learner (`account_links`, role parent or self) and that covers them
  (seats), else `free`. Guests (no link) are Free. Computed on the server for every counted request, cached 60 s in the isolate,
  never sent in from the client. `GET /api/entitlements` (the route name registration reserved) returns
  `{plan, tier, until, subject, today: {lessons, questions}, limits, resetsAt}` for the UI.
- No card data ever reaches us (the providers host the card page), so PCI scope is the providers'.

---

## 5. Enforcement design

### 5.1 Where counters live
- In **D1**, never KV (1,000 writes/day; memory note *KV write cap*). Recommended: a small dedicated table, because one
  `INSERT … ON CONFLICT DO UPDATE SET n = n + 1 … RETURNING` is a single atomic write (a JSON row in `kv_store` needs
  read-modify-write and can race between isolates):
  ```
  usage_daily (key text, day text, lessons int, questions int, voiced_fresh int, stt_ms int, fresh_credits int,
               updated_at, PRIMARY KEY (key, day))
  key = 'l:<learnerId>' | 'd:<deviceId>' | 'ip:<sha256(ip + daily salt)>'
  ```
  Alternative (no new table): rows in `kv_store` with key `use:<day>:<key>`, TTL 3 days. Acceptable for phase 1; same
  numbers, a small risk of a lost increment under races.
- Old rows: delete days older than 35 (the parent report needs ≈ 4 weeks) in a cron or lazily.
- The existing `credits_log` gets a `learner_key` column so spend is attributable per learner (it is per tutor/source today).

### 5.2 Per account, per device, per IP
- **Account / learner:** the real limit (§1). Registering or logging in on a new phone keeps today's counters (counted per
  learner, not per session). Guest → account migration must carry today's row (§9).
- **Device:** a random install id (Capacitor `Device.getId()` in the app; a random id in `localStorage` on the web), sent as
  a header. A client value, so only a speed bump: clearing storage resets it.
- **IP (guests only):** a generous ceiling per hashed IP per day, e.g. **15 lessons and 30 questions** for all guests behind
  one address. Uzbek mobile networks use carrier NAT and a school shares one IP, so it must stay high and must never apply
  to signed-in learners. A guest over the IP ceiling sees "Davom etish uchun hisob oching" (open an account) — the
  natural next step in registration's flow.
- **The free voice pool** (§1.2) bounds total cost whatever the above lets through.

### 5.3 Reset time
- **00:00 Asia/Tashkent** (UTC+5, no daylight saving) = 19:00 UTC. The day key already exists: `dayOf()` in
  `src/lib/server/credits.ts`. The UI shows "ertaga soat 00:00 da".

### 5.4 Which routes count (found in `src/app/api/*`, `src/lib/server/*`)
Today's guards are **per-isolate in-memory** fixed windows (`rateLimit()` in `src/lib/server/session.ts`: each Worker
isolate counts on its own, by design, to avoid KV writes) plus one **global** daily TTS cap (`HARD_CAP` 60,000 credits,
`credits.ts`). Nothing is per learner per day yet.

| Route | Today | Plan |
|---|---|---|
| `POST /api/tutor` `mode:"lesson"` (no `resume`) | `rateLimit llm:<user/ip>` 20/min → canned lesson | **Counts 1 lesson**, once per (learner, skillId, day). Checked **before** the stream starts; over the limit → SSE `limit` event, and the client shows the §1.4 screen (it should have asked `/api/entitlements` first, so this is a backstop). Subject gate for Free. `resume` / continuation never counts or blocks. |
| `POST /api/tutor` `mode:"interrupt"` | `rateLimit llm-int:` 60/hour → `RATE_LIMIT_LINE` | **Counts 1 question** once answered (cache, pinned or LLM). Safety redirects and failed answers don't count. Over the limit → the cached "savollar tugadi" line + save-for-tomorrow. Free + fresh + pool empty → answer sent as `display:"captions"` (no voice ticket). |
| `GET /api/tts` | `rateLimit tts:` 60/min; global `HARD_CAP`; **accepts any text** | **Not counted per call.** Fresh generation only with a **voice ticket**: `/api/tutor` signs each line it sends (HMAC of voice + text + learner + expiry, secret in a Worker secret). Cached audio plays without a ticket. No ticket and not cached → 204 (captions). This closes today's hole where anyone can make the Worker voice arbitrary text at our cost. Each fresh clip adds its credits to `usage_daily.fresh_credits` and the pool. |
| `POST /api/stt` | `rateLimit stt:` 20/min | Adds `stt_ms`; Free guard 3 min/day; no separate count (it feeds a question). |
| `GET /api/english/say` (Gemini voice) | `rateLimit ensay:` 30/min | Same ticket rule as `/api/tts`; Ingliz tili is subject-gated. |
| `/api/practice`, `/api/answer`, `/api/review/*`, `/api/diagnostic` | none / light | Not counted (no AI cost). Free: chosen subject only. |
| `POST /api/lesson` (finish) | — | Not counted (the lesson was counted at start). |
| `/api/parent/*` | PIN rate limit | Where the parent sees the plan and the "Pro" page. |
| new `GET /api/entitlements` | — | Plan, usage, limits, reset time; read-only. |
| new `POST /api/pay/payme`, `/api/pay/click` | — | Provider webhooks (§4.4). |

Free tier enforcement adds ≈ 1 D1 write per counted action plus 1 read per request (plan + usage). Cheap, but it is CPU on the
10 ms free plan: another reason for Workers Paid (§2.4).

---

## 6. Legal (not legal advice; every item here needs a lawyer in Uzbekistan — `TODO(team)`)
- **Who contracts and pays:** the **parent** (an adult) buys; the child uses. Payment pages sit behind the parent gate and
  address the parent. Under the Civil Code a child under 14 can't enter such a contract and 14–17-year-olds need consent, so
  a child-initiated purchase must not be possible. `TODO(lawyer)`: confirm.
- **Parental consent under 16:** already stated in onboarding and `/maxfiylik` (`docs/pitch/legal.md`). For any paid or
  trial account: a **verified parent contact** (phone OTP or similar; registration's plan) and an explicit consent tick.
- **Personal data:** paying adds the parent's phone and payment records (provider transaction ids, amounts; never card data).
  `legal.md` follows the stricter localisation rule (store citizens' personal data in Uzbekistan). So **before phase 2**
  either (a) accounts + payments live in a database in an Uzbek data centre, reached from the Worker, or (b) a lawyer
  confirms that the March 2026 amendment lets non-biometric data stay on Cloudflare under conditions. `TODO(lawyer)`.
  Minimum data: phone, no real names required, no birth date beyond grade.
- **Consumer rules for subscriptions:** a public offer (ommaviy oferta) with the price, period, what Free / Pro include,
  the fair-use rule, how to get a refund; the consumer-protection law and the e-commerce law apply `TODO(lawyer)`: exact
  duties (cooling-off period, refund of unused days).
  - Our policy proposal: **full refund within 7 days of the first purchase on request**; afterwards, refund of unused whole
    months on a yearly pass.
  - With passes there is nothing to cancel; with later auto-renew: opt-in, a reminder before each charge, one-tap cancel.
- **Fiscal receipts:** each payment needs an online fiscal receipt with the MXIK code (Payme/Click fiscal modules)
  `TODO(accountant)`.
- **Advertising and children:** upsell is never shown to the child (no prices, no "ask your parents to buy" pressure in
  lessons). `TODO(lawyer)`: Uzbek advertising rules on marketing to minors.
- **Play Families policy:** no ads SDKs, a parent gate before purchases, Data safety form updated with "purchase history".
- **Retention:** payment records kept for the legal accounting period even after an account is deleted (`TODO(accountant)`:
  how long), but unlinked from learning data.

---

## 7. Rollout

| Phase | Ships | Done when |
|---|---|---|
| **0 — Groundwork** (no visible change) | Workers Paid; audio to R2 (or compact audio on paid D1); voice tickets on `/api/tts` + `/api/english/say`; `usage_daily` + per-learner `credits_log`; `/dev/usage` page (spend per learner, h rate, pool); measure 2 weeks with **no limits** | we know p50/p90 lessons and questions per active learner per day, and the real cache hit rate |
| **1 — Free limits + "Pro tez orada"** | subject choice + switching rule; daily limits + reset screens; free voice pool; `/api/entitlements`; parent page "Pro tez orada — xabar beramiz" (waitlist on the parent account); promo/pilot entitlements by hand (`/dev`), so entitlement code runs before money does | limits stable for 2 weeks, retention not down vs phase 0 |
| **2 — Web payments** | Payme + Click 30-day and yearly passes, trial, receipts, refund flow (manual via `/dev`), public offer, reminders | first 50 paid parents, 0 lost payments (daily reconciliation of `payments` vs provider statements: Payme `GetStatement`) |
| **3 — Family + School** | Oila plan, school seats by invoice, teacher panel, class codes | 3–5 pilot schools |
| **4 — Optional** | Auto-renew (opt-in); Play Billing if Android dominates | |

**Metrics to watch**
- Learning first: lesson completion, mastery gain per week, and D1/D7/D30 retention — limits must not hurt these (compare
  with phase 0).
- Limits: % of Free learners who hit the lesson limit / question limit on a day; saved-for-tomorrow questions; subject switches.
- Cost: credits per active Free / Pro learner per day; answer cache hit rate; the hour the free pool runs out; D1/R2 size.
- Money: parent page visits → trial starts → paid; payer churn at the end of each pass; refund rate; family share; ARPPU.
- Trust: support complaints, refund reasons, "Xabar berish" reports.

**A/B ideas** (by cohort of new accounts; never test anything manipulative on children)
- 2 vs 3 lessons a day; 3 vs 5 questions.
- Sample lesson in another subject: on vs off.
- Trial 7 days by the parent vs automatic 3-day welcome Pro.
- Yearly at 399,000 vs a 9-month school-year pass at 349,000.
- Price 39,000 vs 49,000 (by region or launch cohort; `TODO(lawyer)`: whether different prices for the same product are OK).
- Limit-screen copy (all variants calm; no urgency).

---

## 8. Decisions for the owner (recommendation first)

| # | Decision | Recommendation | Alternatives |
|---|---|---|---|
| **D1** | Do Free questions get a **fresh** voice? | **Yes, from a daily free voice pool** (10 % of last month's Pro revenue, ≥ 10,000 credits/day); cached answers always voiced; text when the pool is empty | (a) always voiced: best demo, but ≈ 44,000 so'm of free cost per payer at 3 % conversion; (b) fresh answers always text-only: cheapest, loses the "talking tutor" wow |
| **D2** | Prepaid passes or auto-renewing subscription? | **Prepaid 30-day / yearly passes first**, auto-renew opt-in later | auto-renew from day 1 (more revenue retention, card tokens, cancel/refund duties, complaints from parents) |
| **D3** | Android app: sell in-app? | **Consumption-only** (no buying in the app, Pro bought on the web works when signed in) | Play Billing now (15 % fee, needs a Google merchant entity, more work) |
| **D4** | Prices | **Pro 49,000 / 399,000 · Oila 79,000 / 649,000 (≤ 3 children) · Maktab 120,000 per seat per school year · 7-day trial** | 39,000 / 349,000; school-year pass |
| **D5** | Pay for Cloudflare before limits ship? | **Yes: Workers Paid ($5/month) + R2**, in phase 0. Memory notes the owner chose not to upgrade on 2026-12-03; a business model with fresh voice per learner can't run on 500 MB of D1 | stay free until the first payments (risk: audio fills D1 again, CPU 1102 errors) |
| also | Free limits and subject rule | 2 lessons + 3 questions a day; 1 subject, switch once per 30 days after a free first week; one sample lesson per other subject | 3 lessons; 5 questions; maths-only Free |

---

## 9. How this fits the registration plan (`plan/registration`, read 2026-12-07)

**Already agreed** (their plan says it, this plan uses it):
- Family account: a verified parent account (Telegram confirm first, SMS fallback) owns 1–N learner profiles (today's `users`
  rows) through `account_links`. Paying requires a parent account.
- Pro sits on the payer `accounts.id` and covers linked learners; `entitlementFor(userId) → {plan, source, until}`; guests are
  Free; `GET /api/entitlements` is this plan's route.
- Daily limits count **per learner**; guests get the same Free limits as registered Free learners.
- The daily-limit screen offers the child "Ota-onamga yuborish"; the parent sees Pro, the child sees no price.
- Personal data stays minimised in D1 in their phase 1 and moves to an Uzbek data centre for production (§6 here).
- Entitlements can start right after their phase 1 (they need only `accounts` + `account_links`).

**Added by this plan, for the orchestrator to confirm with registration:**
1. **Seats:** Pro covers 1 learner, Oila 3, a school N. When a parent has more linked children than seats, the parent picks
   which (`entitlement_members`); otherwise all linked learners are covered.
2. **Merge keeps today's usage:** their guest → account merge (§3.3 there) should also sum today's `usage_daily` rows and keep
   the chosen subject + last switch date, so registering or merging never resets a limit.
3. **One trial per verified identity** (Telegram id / phone HMAC), not only per account, so a second account can't farm trials.
4. **An install id** per device (sent as a header, stored on the session row) for the guest guard (§5.2).
5. **Google Play:** their §6.4 assumes Play Billing with `obfuscatedAccountId = account_id`. That stays the right hook, but this
   plan recommends no in-app buying until phase 4 (§4.3, D3).
6. **Reminders and receipts** go to the parent through their Telegram bot (pass ending in 3 days, payment received, refund).
7. **Deletion:** deleting a parent account ends its entitlements after their 7-day undo window; payment records are kept for the
   accounting period, unlinked from learning data.
8. **Write budget:** both plans add D1 writes (their sessions/consents, our counters), another reason for Workers Paid (D5).

## 10. What we could not verify (`TODO(team)`)
- VoiceLab: so'm per credit (invoice of the 250,000-credit plan), the STT rate per second, LLM credits per answer as billed
  (our 15 credits is derived from token list prices), volume discounts.
- The real answer cache hit rate on unpredicted questions (assumed 50 % → 70 %).
- Exact physics skill count for the warm-up estimate.
- Payme / Click merchant fees, onboarding needs, fiscal MXIK code; whether Uzum is worth adding.
- Google Play: alternative/user-choice billing for Uzbekistan; whether an Uzbek entity can be a Play merchant.
- Cloudflare paid prices and limits (from memory of the 2026 pricing page).
- Average wages and comparable app prices in Uzbekistan; tutor prices outside Tashkent.
- All legal points in §6.
