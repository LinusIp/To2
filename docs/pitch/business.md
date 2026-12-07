# Business — Ilmobod

> **Ilmobod** = *ilm* (knowledge) + *-obod* (Uzbek town suffix): "the town of knowledge". *Har bir fan — bir shahar. Har bir topshiriq — bir bino.* Story and core loop: `story.md`.

> Numbers below are public figures (sources at the bottom) or our own estimates, marked **est.** Prices are hypotheses to validate in a pilot.
> Exchange rate used: **1 USD ≈ 12,000 so'm** (Central Bank of Uzbekistan, 12 Nov 2026: 11,964–12,014).

## B1 · The problem
- **The gap is measurable.** In PISA 2022 (Uzbekistan's first PISA), 15-year-olds scored **364 in mathematics** (OECD average 472). Only **19 %** reached the basic Level 2 in maths (OECD: 69 %), and almost no students were top performers (OECD: 9 %). PISA 2025 (published Sep 2026) did not report Uzbekistan's maths score because of data inconsistencies, so 2022 is the latest published maths result.
- **Math builds on itself:** a gap in fractions in grades 5–6 breaks algebra in grades 7–8, and most learners don't know *which* foundation is missing. This is exactly the ministry's task #3: *bilimdagi bo'shliqlarni aniqlab, individual o'quv trayektoriyasi*.
- **A private tutor is expensive.** Advertised math tutor rates in Tashkent and online are **50,000–100,000 so'm per hour** (typical ≈ 85,000). Monthly packages start at **≈ 500,000 so'm** and go up to **1,300,000+ so'm**. Tutoring prices rose **5.7 %** in the first 11 months of 2025. Two lessons a week (8/month) ≈ **680,000 so'm/month**. TODO(team): ask 2–3 tutors in the regions for their rates (we found no public data outside Tashkent and online).
- **Video lessons** are not personal and can't answer questions. **Global AI tutors** don't speak Uzbek by voice and follow foreign curricula.

**Market size (est.):** **6.87 million** pupils in general schools in 2025/26 (11,118 schools). Grades 5–9 are 5 of 11 grades, so that is **≈ 3.1 million** learners (est., assuming equal cohorts), plus their parents, schools and learning centres.

## B2 · Business model
Full plan, costs and open decisions: `docs/plan/business-model/plan.md` (a proposal; not built yet).

| Segment | Offer | Price hypothesis |
|---|---|---|
| B2C Free | **one subject** (the learner picks it), **2 voiced lessons + 3 own questions a day** (reset at 00:00 Tashkent), unlimited practice, review, diagnostic and roadmap (no AI cost). Fresh answers are voiced from a daily free voice budget; cached answers are always voiced. | free |
| B2C Pro | all subjects, unlimited lessons and voiced answers (plain fair-use rule against abuse), weekly parent report | **49,000 so'm / 30 days** (≈ $4, about **1/14 of a tutor**), **399,000 so'm / year**; paid by the parent via Payme / Click on the web; 7-day trial, no card |
| B2C Oila (family) | Pro for up to 3 children, one parent account | **79,000 so'm / month**, 649,000 / year |
| B2B schools & learning centres | per-seat licence, teacher panel (class weak-point heatmap, one-click practice sets), printable worksheets | **120,000 so'm / student / school year** (≈ $10), 80,000 from 300 seats |
| B2G | pilots with regional education departments | grant / tender |

The child never sees a price: offers are on the parent page behind the parent PIN. Plans start as prepaid passes (nothing renews by itself).

**What one school is worth (est.):** an average school has ≈ 620 pupils (6.87 M / 11,118), so about **280 in grades 5–9 → ≈ 33.6 M so'm/year** at the B2B price.

**Illustrative revenue (est.):** if 1 % of grade 5–9 learners (≈ 31,000) pay Premium for a 10-month school year, that is **≈ 15.2 bn so'm (≈ $1.27 M) per year**. Adding 100 schools on B2B brings **≈ 3.4 bn so'm** more.

## B3 · Competitive advantage
| | Ilmobod | YouTube lessons | Offline tutor | Global AI tutors |
|---|---|---|---|---|
| Uzbek voice in & out | yes | listen only | yes | no / weak |
| Finds *your* gaps, builds a path | yes | no | sometimes | partly |
| Draws step by step while talking | yes | pre-recorded | yes | no |
| Local curriculum + terms (EKUK, EKUB, maxraj) | yes | varies | yes | no |
| Price | 49k so'm / month | free | 500k–1.3M so'm / month | subscription in USD |
| Fun (characters, XP, streaks) | yes | no | no | some |
| Game world: subject = town, task = building | yes | no | no | no |
| Inklyuziv rejim (voice-first, captions, hands-free, calm/dyslexia) | yes | captions only | depends | partly |
| Courses | Matematika, Fizika, Ingliz tili | any | one subject | many |

**vs. "all-subjects lab" competitors** (one menu with every subject):
1. **A reason to come back:** each subject is a town that grows; buildings open in the order *your* placement test decided, tutors unlock. A menu has no "tomorrow".
2. **Accessibility:** voice-first lessons, live captions, hands-free voice commands, calm/dyslexia mode. It reaches learners who can't read well, type or watch busy screens.
3. **Native Uzbek voice:** Lola, Ziyo, Blokbek speak on Uzbek VoiceLab voices with school terminology; English words are pronounced by Gemini, explained in Uzbek.

**Moat over time:**
1. A skill graph and problem bank aligned to the national curriculum (47 skills today).
2. Anonymised learning data: which gaps are common and which explanations work.
3. A growing cache of reviewed lessons and voice. Every cached lesson makes the next learner cheaper to serve.

## B4 · Unit economics (why it is sustainable)

**Prices we pay (VoiceLab, Nov 2026)**
- **LLM** `aisha-gemma-4` (list price from `/v1/models`): 45 ¢ per 1M input tokens, 70 ¢ per 1M output tokens. One generated lesson ≈ 3k input + 1.5k output tokens ≈ **0.24 ¢**. One interruption answer ≈ 2k + 0.4k ≈ **0.12 ¢**.
- **Credits:** VoiceLab's price table lists $0.65 per 1M tokens = 8,125 credits, so **1 USD ≈ 12,500 credits** and **1 credit ≈ 0.96 so'm** (derived; the official conversion is in the API).
- **TTS:** `lison-v2` (expressive voice) ≈ **1.5 credits per character**. That is the rate our credit log (`/dev/credits`) applies; VoiceLab's public docs state 1 credit/char for the base `lison` voice, so these numbers err on the expensive side. Measured: a re-warm voiced 13 answer lines for **1,263 credits** (≈ 97 per line). A fresh answer (1–2 lines, ≤ 30 words) ≈ **180 credits ≈ 175 so'm** with its LLM call; a fresh lesson (≈ 8 lines) ≈ **1,230 credits**. Every clip is cached by `sha256(voice+text)`, so a line is paid for once, not once per learner.
- **STT:** billed per second of audio. TODO(team): read the rate from the VoiceLab Billing panel; it isn't on the public pricing page. Usage is small: ≈ 4 s per question.
- **Hosting:** Cloudflare Workers + D1, pay per request, near-zero idle cost. Before paid plans launch we move to Workers Paid ($5/month) and keep audio in R2 (D1's 500 MB free limit is too small for voice).

**What a learner costs us per month** (**est.**; cache hit rate on own questions 50 % early → 70 % at scale, TODO(team): measure)
| | Early | At scale |
|---|---|---|
| Lessons | ≈ 0 per learner: one-time warm-up of all lessons for the 3 production voices ≈ 260,000 credits ≈ **250,000 so'm in total** | ≈ 0 |
| Typical Pro (20 lessons, 40 own questions, 3 "any topic" lessons) | ≈ **7,000 so'm** | ≈ **5,600 so'm** |
| Heavy Pro (75 lessons, 300 questions, 12 "any topic" lessons) | ≈ 40,100 so'm | ≈ 29,700 so'm |
| **Pro price** | 49,000 so'm | 49,000 so'm |
| **Gross margin, typical Pro** (after ≈ 2 % payment fee, TODO(team)) | **≈ 84 %** | **≈ 87 %** |

- **Break-even** for a typical Pro learner is ≈ 7,100 so'm/month; even a heavy learner breaks even below 49,000 (also after Google Play's 15 %).
- **The free tier is the real risk:** if every fresh free question got a new voice, a typical free learner would cost ≈ 1,400 so'm/month, and at a 3 % conversion rate each payer would carry ≈ 44,000 so'm of free usage. So fresh free answers are voiced from a **daily free voice budget** (≈ 10 % of Pro revenue, at least ≈ 10,000 so'm/day), and shown as text when it runs out. Cached answers and lessons are always voiced.
- **B2B:** a heavy student at scale costs ≈ 10 months × 5,600 ≈ 56,000 so'm/year, against 80,000–120,000 so'm/year paid. Lighter classroom use is cheaper.
- **Budget guards in the product:** per-learner daily limits counted on the server, a free voice budget, a total daily hard cap (captions only above it), and a fair-use rule for Pro. A demo or a viral spike can't run up an unbounded bill.

## B5 · Growth
- More towns on the same engine: Matematika, Fizika and Ingliz tili today; chemistry and informatics next. Each new subject is a new town, not a new app.
- Russian and Karakalpak UI (all strings are in `src/i18n/uz.ts`, ready for `ru`).
- Central Asia: Kazakh, Kyrgyz, Tajik (VoiceLab already lists `kk`, `ky`, `tg`).
- Channels: school partnerships (teacher panel), Telegram mini-app, parents' word of mouth (weekly report), Android app (APK already built with Capacitor).

## Sources
- OECD, *PISA 2022 Results — Country Note: Uzbekistan*: https://www.oecd.org/en/publications/pisa-2022-results-volume-i-and-ii-country-notes_ed6fbcc5-en/uzbekistan_2bb94bf1-en.html
- PISA 2025, Uzbekistan maths not reported: https://timesca.com/new-oecd-assessment-reveals-central-asias-student-performance/
- Pupils and schools 2025/26 (National Statistics Committee via UzDaily): https://uzdaily.ru/en/number-of-schools-in-uzbekistan-rises-to-11118-students-to-687-million/
- Tutor rates (advertised): https://repet.uz/uz/repetitory/matematika/ · https://education.ustabor.uz/uz/catalog/mathematics · https://darslinker.uz/repetitorlar
- Tutoring price growth 2025: https://talimxabarlari.uz/59522/
- Exchange rate: https://cbu.uz/uz/statistics/dks/4900641/ · https://daryo.uz/2026/11/11/ozbekistonda-dollar-kursi-yana-tushdi-3/
- VoiceLab prices: https://voicelab.uz/pricing · https://docs.voicelab.uz/api/tts · https://docs.voicelab.uz/api/stt
