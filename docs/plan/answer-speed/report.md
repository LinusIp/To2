# Answer speed: "the tutor thinks a lot", and the mic misses the first words

Branch `fix/answer-speed` (from `main` b62eaac). Production measured: https://to2.locallabs-io.workers.dev (deploy 1377a3c).
**Not deployed.** The orchestrator releases it with `scripts/release.mjs`. No migrations, no new dependencies, no KV writes.

## 1. Baseline (production, before this branch)

`scripts/bench-answers.mjs` → `bench-baseline.json`. 21 learner questions: 3 bundled maths lessons × 3 steps, tutors
rotating blokbek / lola / ziyo, sent exactly as the lesson runner sends them.

| What | median | p90 | notes |
|---|---|---|---|
| live answer (LLM): first step arrives | 5,809 ms | 9,234 ms | n = 19 (2 were pinned demo answers) |
| live answer (LLM): `done` | 8,185 ms | 10,965 ms | 2 steps, 24 words; the first line was 11 words |
| fresh answer voice (lison-v2 TTS) | 6,766 ms | 10,340 ms | 39/39 voiced; the time does **not** depend on line length |
| cached voice | 788 ms | 1,246 ms | |
| **from question to the tutor's voice** | **15,646 ms** | **18,236 ms** | max 19.7 s, with nothing said in between |
| the same question again | 767 ms | 1,080 ms | answer cache (exact text only) |
| the same question reworded | 6,887 ms | 7,783 ms | 16 of 21 went to the LLM again |
| STT round trip (4 s of speech) | 1,764 ms | 8,169 ms | n = 5; the p90 is one outlier |

Where the 15.6 s went:
1. The client waited for the **whole** answer (`done`) before speaking.
2. Only then did it ask for line 1's voice, which takes about 6.8 s fresh.
3. Line 2's voice was asked for only when line 2 started, which added another ~6.8 s gap mid-answer.
4. Nothing was said or shown in between. The caption said "gapirmoqda" (speaking) while the voice loaded.
5. Every LLM answer opened with "Hmm… yaxshi savol!", so 3–4 seconds of each first line carried no answer.

Mic problems in the old recorder:
- `getUserMedia` ran on every press, so the first 300–800 ms of speech were lost while the mic opened.
- "Gapiring" showed before recording had actually started.
- The first press after the permission prompt recorded nothing (the finger was already up).
- STT waited 700 ms after release.

## 2. What changed

### Live answers (commit 76d7ee3)
- **Answers stream into the runner.** Each answer step is played as soon as it arrives, and every line's voice is requested at once in parallel (`StepFeed`, `RunnerIO.interrupt` `onStep`). This removes the gap before line 2.
- **Instant filler line** per tutor, 4 lines each plus one "almost ready" line after 6.5 s (`src/lib/lesson/fillers.ts`):
  - voiced once with `keep=1` and the "thinking" emotion, so it plays from the cache in about 0.35 s;
  - skipped when the answer arrives within 400 ms (cached or pinned answers);
  - dropped if its voice hasn't started within 1.2 s.
- **Visible thinking for the whole wait:**
  - a held "ponder" pose (looped until the answer's voice plays, then a nod);
  - the caption "O‘ylayapman" with animated dots, static under reduced motion or calm mode;
  - a line whose voice is still loading now shows as thinking, not "gapirmoqda".
- Client timeouts: 34 s to the first step, then 20 s of silence. A slow LLM no longer shows the error screen.

### In-lesson answers (76d7ee3)
- The learner's answer is checked locally with mathjs and the tutor reacts at once. `/api/answer` is recorded in the background (`keepalive`). If the checker chunk fails to load, the server result is used.
- A stopped `talk()` never lets its next line start (generation token).
- Feedback for wrong choices (distractors) is prefetched when the question is asked.
- The walk to the front no longer delays the question.
- STT: "Tushunyapman…" shows at once, and the pause after release is 250 ms instead of 700 ms.

### Mic (76d7ee3, `src/lib/audio/recorder.ts`, 11 unit tests)
- State machine `off → opening → ready → starting → recording → stopping`.
- In a lesson the stream stays open after the first grant, so later presses record instantly. It is released on lesson exit or when the tab is hidden.
- `warm()` opens it in advance only if permission is already granted, so it never prompts.
- `start()` resolves on the recorder's real `onstart` (with a 1.5 s fallback). The panel shows "Mikrofon yoqilmoqda…" until then, then "Gapiring…".
- Every chunk is kept, the first one included.
- If the first press triggered the permission prompt, that recording switches to tap-to-stop, so it isn't lost when the finger is already up.
- A stop while the mic is still opening cancels cleanly. A new press while the last recording is closing starts right after it.

### Server (commit 8df5767)
- **Canonical question key** (`src/lib/ai/questionKey.ts`):
  - polite and filler words are dropped and synonyms mapped (nimaga → nega, x → iks);
  - light Uzbek suffix stemming; negation, numbers and their case endings are kept;
  - question words go first.
  - Variants meet in one key: "Kasr nima o'zi?" and "kasr degani nima"; "Nega maxrajlarni ko'paytirdik?" and "Maxrajlarni nega ko'paytiramiz?".
  - Different questions never share a key (tested): ko'paytirdik vs ko'paytirmadik, oltiga vs oltidan, surat vs maxraj.
- **Answer cache v5** (`interruptKey.ts`, `route.ts`) reads three keys at once:
  - the old v4 exact key, so everything cached or warmed before the release keeps hitting;
  - the canonical key for this step;
  - a lesson-wide key, only for a **self-contained** question ("Kasr nima?", not "Bu qanday chiqdi?" or "Nega?") whose answer points at nothing on the board (side slate, no highlight or erase).
  - A v4 hit is copied to the v5 keys.
- Pinned demo answers also match by canonical text (strict equality: negation and other numbers still go to the LLM).
- **Shorter answers:**
  - 1–2 segments, at most 30 words;
  - the first line is one 4–9-word sentence that answers directly;
  - no "Yaxshi savol / Hmm / Voy" opener (the filler says that now);
  - no check segment (the runner asks it);
  - the lesson board-layout rules are left out;
  - a shorter example.
  - The system prompt is 5,254 → 4,612 characters, and `max_tokens` is 900 → 600.
- **Server time budget:** an LLM answer is cut at 28 s, including a stream that stalls with no output at all (watchdog). The one retry runs only if it can start before 17 s. The client gives up at 34 s, so the learner gets an answer or the "couldn't answer" line, never the error screen.
- **Cache writes and the answer log run after `done`.** The client stops reading at `done`, so the D1 writes cost the learner nothing. Before, `logAnswer` and `storePut` delayed every answer.

### Pre-generated answers (production, through the public API; credits approved)
`scripts/warm-answers.mjs` → `warm-prod-1.json`:
- **Fillers:** all 15 lines voiced with `keep=1` (blokbek, lola, ziyo × 4 lines + 1 wait line each).
- **Likely questions:** 28 per lesson step across the 4 demo maths lessons (frac-add-unlike, eq-two-step, pct-of-number, geo-area-rect), asked as each of the 3 tutors:
  - definitions ("Kasr nima?", "Maxraj nima?", "Foiz nima?", "Perimetr nima?" …);
  - the "why" at the step where learners stop ("Nega oltiga keltirdik?", "Nega uchni ayiramiz?" …).
- Result: 78 answers (54 new from the LLM, 18 already cached, 6 pinned) and 105 new answer lines voiced.
- Stopped at its 15,000-credit cap, so the last 2 geometry questions are not warmed (`--budget` to continue).
- **After the release, run it once more** (`NODE_USE_ENV_PROXY=1 node scripts/warm-answers.mjs --only answers --label warm-prod-2`). Every question hits its v4 entry, and the route copies it to the v5 step and lesson-wide keys. That costs 0 LLM calls and 0 TTS credits.

## 3. Results and expected numbers

### Measured now on production (warmed cache + fillers; the client changes are not live yet) — `bench-after-warm.json`

| What | before | now |
|---|---|---|
| warmed question: first step | 5,809 ms (LLM) | **301 ms** (p90 317) |
| warmed question: until the tutor's voice | 15,646 ms | **837 ms** (p90 949) |
| same question reworded (bench paraphrases) | 6,887 ms | 449 ms (all 21 from the cache) |
| filler voice (15/15 cached) | — | **337 ms** (p90 374) |
| cached answer voice | 788 ms | 363 ms |
| credits for the bench run | 5,307 | 0 |

The bench questions are among the warmed ones, so this is the best case: a question we predicted.

### Hit rate for questions we did not predict word for word (offline, `questionKey.test.ts`)
- Of the 21 bench questions, the canonical key matches the quick spoken or typed variant ("kasr nima", "nega oltiga") for **17/21** (today's exact key: 3/21, plus 2 pinned).
- It matches a real rewording ("Bloklar nega teng bo'lishi kerak?") for **6/21**.
- Self-contained questions are shared across every step of a lesson after the post-release re-warm. So "Kasr nima?" asked at step 9 hits the answer warmed at step 2.

### Expected for an uncached question after the release (estimates; there is no API key here to measure the new prompt)

| moment | before | expected |
|---|---|---|
| the tutor reacts (pose + "O‘ylayapman…") | nothing until the voice | at once (< 100 ms) |
| first voice heard (filler) | 15.6 s | **~0.4–0.8 s** |
| first answer step arrives | 5.8 s | ~4.5–5 s (shorter prompt, short first line, no opener) |
| answer voice starts | 15.6 s | **~11–12 s** (first step + ~6.8 s fresh TTS, both lines in parallel) |
| gap before line 2 | ~6.8 s | ~0 (voiced in parallel) |
| tutor's reaction to a lesson answer | server round trip (0.4–1.5 s) | local, < 50 ms (first time: + mathjs chunk load) |
| mic: speech lost at the start of a press | 300–800 ms | 0 after the first grant (stream open) |
| STT: release → transcript shown | 0.7 s + round trip | 0.25 s + round trip, with "Tushunyapman…" at once |

The fresh lison-v2 voice (~6.8 s, independent of length) is now the largest cost for an uncached answer. It can only be hidden (filler, thinking state) or avoided (cache, warming); it cannot be shortened from our side.

## 4. Credits and storage

**VoiceLab TTS credits** (`/dev/credits`, production, 2026-12-05):

| Run | Credits | Notes |
|---|---|---|
| Baseline bench | 5,307 | |
| Warm run | 14,991 estimated | today's delta 17,205, which includes real users |
| After-warm bench | 0 | |
| **This work** | **≈ 20,300** | |

Today's total is ≈ 27k against the 60k daily hard cap. The warn cap of 15k was passed; it only logs.

LLM credits are not counted by `/dev/credits`. This work made 19 (baseline) + 16 (paraphrases) + 54 (warm) ≈ 89 live-answer LLM calls.

**D1 storage added (estimate):** a voiced line is stored as WAV, about 1.8 KB per character of text (measured on 6 cached lines, about 172 KB each).

| Item | Size |
|---|---|
| 105 warm answer lines (8,927 characters) | ≈ 16.5 MB |
| 15 fillers | ≈ 1 MB |
| 39 baseline bench lines | ≈ 6 MB |
| Answer JSON and lip-sync envelopes | < 0.5 MB |
| **Total** | **≈ 24 MB** |

That takes D1 from ~78 MB to **~102 MB** of the 500 MB cap. The answers and their voices expire (7 and 60 days); the fillers are kept. The post-release re-warm adds only answer JSON (about 2 KB × 78 × 2 keys ≈ 0.3 MB).

## 5. Checks
- `tsc --noEmit`: only the 3 known errors (`src/lib/env.ts`, `src/db/client.ts`, `audioCache.ts` R2Bucket), none new.
- `vitest`: 85 files, 1,148 passed, 1 skipped (new: recorder, runner answer speed, questionKey, interruptKey v5, pinned canonical, route variant / lesson-wide / v4 back-fill / stall budget). Everything is green, including the offline tutor evals (`src/lib/ai/evals`).
- `pnpm build`: passes.
- e2e:
  - setup: full suite, 1 worker, on a mock dev server (port 5291, no `.dev.vars`), the 4 `/dev/*`-using specs included;
  - first run: 82 passed, 1 failed;
  - the failure: `answers.spec.ts` "bug 4" expected the logged cache key to be v4;
  - fix: it is now v5, and the spec polls `/dev/answers`, because the log row is written just after `done`;
  - re-run of `answers.spec.ts`: 5/5 passed.
  - Playwright 1.56 is pinned, so the run used the preinstalled Chromium through an uncommitted local config override.

## 6. Risks and open points
- **The new prompt has not been tested live** (no API key here). Before relying on it, run the live evals once (`EVAL_BASE=… pnpm vitest run src/lib/ai/evals`) and the bench with `--set B` (questions it has not seen) to confirm:
  - first lines of 4–9 words;
  - no openers;
  - no answer cut off at 600 tokens. The stream parser keeps the complete segments, so a cut costs at most the last one.
- **Android mic kept open:** an open capture stream can put some Android phones into "communication" audio mode, where the tutor sounds quieter. It is released when the lesson ends and when the tab is hidden; check on a real phone. If it bothers testers, `keepOpen(false)` in `StageLesson.tsx` restores the old behaviour, minus the fixes to the start state and the first press.
- **No pre-roll buffer** (recording before the press). The kept-open stream plus "Gapiring" shown only once recording really starts covers it. A ring buffer would add complexity for little gain.
- **Lesson-wide answers** might mention the step where they were first generated. They are limited to self-contained questions with no board highlights. Watch `/dev/answers` (source `interrupt-cache`, reason `lesson`) and the "Xabar berish" reports.
- **Cached answers keep the old style** ("Hmm… yaxshi savol!" from the pre-release prompt) until they expire in 7 days. They play without a filler (answer within 400 ms), so nothing is said twice.
- The first in-lesson answer loads the mathjs checker chunk. It is preloaded when the question is asked, and the server answer is the fallback.
- Fillers exist only for blokbek, lola and ziyo (the tutors with production voices). Other tutors show the thinking state only.
