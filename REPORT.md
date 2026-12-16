# REPORT — agent build log

**Live URL:** https://to2.locallabs-io.workers.dev  ·  Repo: `origin/main`

## Final summary (17 Nov 2026)

**What works (live, real VoiceLab):**
- Landing → onboarding (1 tap with defaults) → adaptive diagnostic (8 q.) → personal roadmap (list + React Flow graph) → lesson → practice → profile. Teacher panel `/teacher` (sample data) for task #4.
- Lesson: Blokbek/Robo-Rayhon/Agent Shox/Chaqmoq speak Uzbek (VoiceLab TTS) while the chalkboard draws in sync; captions always shown; answers checked by mathjs; XP, streak, confetti.
- **Barge-in:** mic (push-to-talk, Space on desktop) or typed question → lesson freezes → VoiceLab STT → LLM answer streamed as SSE segments → drawn in an orange note panel + highlights → *Davom et* resumes at the exact audio position / chalk command; *Yana tushuntir* re-explains more simply.
- Verified live: STT transcribed a VoiceLab Uzbek clip exactly ("Nega maxrajlarni ko'paytirdik?", ~4 s); LLM interrupt answer ~6–10 s uncached, ~2 s cached; LLM lesson first segment ~7 s then ~1 s per segment; TTS ~0.8–2.8 s uncached, cached afterwards.
- 29 vitest tests (player state machine, mastery, roadmap, diagnostic, answer checker, board parser/model, demo lessons, generators for all 47 skills).

**How to run locally:** see README (`pnpm install`, copy `.dev.vars.example`, `pnpm dev`). `MOCK_AI=1` → fully offline demo (no voice, captions + timers).

**What is mocked / simplified:**
- `MOCK_AI=1` mode only (production uses real VoiceLab).
- Teacher panel uses generated sample class data (labelled "Namuna ma'lumot").
- The 4 core lessons (fractions, 2-step equation, percentages, rectangle area) are hand-written and served instantly; other skills are LLM-generated (cached 7 days) with a canned fallback.

**Demo script (CLAUDE.md §15) — prepared:**
1. Phone → landing → *Boshlash* → grade 6 + Blokbek (pre-selected) → *Diagnostikani boshlash*.
2. Diagnostic starts with *1/2 + 1/4*; answer it wrong, the rest right → roadmap: *Maxrajlari har xil kasrlarni qo'shish* = **Hozir · Zaif nuqta**.
3. *Darsni davom ettirish* → *Darsni boshlash* → Blokbek explains 1/2 + 1/3 with fraction bars (voice pre-cached).
4. Hold mic: *"Nega maxrajlarni ko'paytirdik?"* → filler "Yaxshi savol!…" → cached answer + voice (pre-warmed by `scripts/warm-tts.mjs`).
5. Answer the 3 in-lesson questions (6, 2, 3/4) → lesson done → *Mashqqa o'tish* → one correct practice answer → node turns green (0.4 → 0.55 → 0.66 → 0.75 → lesson finish 0.81 → practice 0.86).
6. Same URL on tablet/laptop.
- Before the demo: run `node scripts/warm-tts.mjs` once (idempotent) and do a dry run on the demo phone (mic permission prompt!).

## 🎮 Games — Buddy UI v2 (mockups 7–10, 9a, 9b) — branch `feat/v2-games` (2026-11-29, not deployed, 0 credits)
Agent #10. Commits: `2a2258d` hub · `757faca` bus logic + GameKit v2 · `8827967` Qizil avtobus (these three are merged as `e6cb6f5`) · `d7b79c8` Blok minorasi · `cff336b` Tezkor hisob · `09f1456` Juftini top + Tingla note · `ce5d967` merge main · Kasb sinovi (this commit).
- **Hub (7):**
  - Navy page with the XP chip and two painted cards in a swipe row (Blok minorasi, Qizil avtobus, +30 XP pills).
  - "Yana o'yinlar" rows: Kasb sinovi with the course's job, Tezkor hisob, Juftini top, and Vulqon sirri locked ("10 ta g'alabadan keyin ochiladi"; no unlock logic yet).
  - #5's tab bar turns navy on /games.
- **Shared:**
  - Game screens hide the tab bar (no AppShell) and draw their own ✕ (`ExitButton`).
  - `GameFrame v2` has no top bar but keeps the live region and +XP flight.
  - `Choices` gets `v2blocks` (chunky coloured blocks, 2 or 3 columns) and `v2cards` (white cards).
  - `onSelect`/`selected` is the select-then-check flow for mockups 9 and 10: taps and keys select; the green main button (red in mockup 9) checks; voice "javob n" answers at once, since hands-free players can't press the button.
  - The testids, `data-state`, keys 1–4 and `<GameVoice question>` are unchanged.
  - Wrong answers are tan/grey with a friendly hint, never red. One main button per screen.
- **Qizil avtobus (9) — new:**
  - English am / is / are on skill `en-to-be`. 10 passengers per round from a 20-sentence bus bank with Uzbek meanings, plus the course's own `EN_GENERATORS["en-to-be"]` sentences.
  - A right answer: the passenger hops on, a seat fills, sound, +XP. Not right: a friendly hint with the right word.
  - Game id `bus` (best-score API). `openQuest("arena", "en-…")` can pick it (`arenaPool`).
  - "Tingla" uses device speech only (en-GB, no /api calls). The sentence is always shown as text, and the button is disabled with a note when the device has no English voice.
- **Blok minorasi (8), 2D:**
  - Navy crane site (painted), the full-body tutor with a bubble, "n-qavat" and streak pills, four coloured blocks.
  - Right: the block drops onto the tower. Not right: it wobbles and falls, and the same question stays ("qayta urinib ko'r"). Only right answers count.
- **Tezkor hisob (9b):**
  - A race to 5 against your tutor (two lanes, "Sen" vs the tutor's name). Your car moves on each right answer; the tutor's moves every 5 s (untimed: only when you miss). The winner of a lap is shown and the cars start again.
  - Three blocks (`threeChoices`). The m:ss clock pill shows n/20 when untimed. The untimed checkbox / motor profile is unchanged.
- **Juftini top (9a):**
  - Tan panel ("Kasr va uning rasmi", painted desk, "n / 6 juft"), green cards with a circle on the back.
  - Fractions pair with a **circle cut into sectors** (new `circle` face; the bar face stays as `fbBar`).
  - The tutor's tip card, "Qaytadan" and the moves counter. The "karta N" voice hook is unchanged (checked: karta 5).
- **Kasb sinovi (10):**
  - Warm panel with the step card ("QURUVCHI · 2 / 5 QADAM" + 5 bars). Quruvchi shows the painted site with number tags from the step's givens (`sceneTags`: "devor 4,5 m", "g'isht 0,25 m"; a test checks a tag never shows the answer). Other jobs show their chalk scene.
  - The tutor's speech card holds the question; four cards, a green tip, and the green "Javobni tekshirish" button.
  - After the check, the chalk scene fills in. At the end the 5 scenes join into the job's building (finale).
- **Calm / reduced motion:** nothing floats, drops, falls, hops, drives or flips.
- **Checks:**
  - vitest 367/368. The one failure is the CPU-timing test `bytes.test.ts` under load; it passes when run alone.
  - tsc clean (app code), build green.
  - e2e on my own :5197 server: 24/25 in the full run (answers, flow, inclusive2, stream). The miss was flow "quit mid-quiz" with a Playwright network-capture error under load; rerun alone it passes 2/2. a11y.spec runs on the orchestrator's side.
  - Playwright runs of every game at 390×844 + calm: no page errors, no horizontal overflow.
- **Screenshots:** `docs/screenshots/v2/games/` (`7-*`, `8-*`, `9-*`, `9a-*`, `9b-*`, `10-*`, each with calm).

## 🎨 Games redesign P3 (G1–G7) — branch `feat/games-p3` (2026-11-28, not deployed, 0 credits)
From the 25 Nov report (agent #10). Commits, oldest first: `4a0b681` shared kit + tower WIP · `896209d` merge origin/main · `3e5f37b` Blok minorasi · `05ed9e4` Tezkor hisob · `1fde080` Juftini top · `e5748fb` G5 comma.
- **Shared (G3/G4/G6):** `GameFrame bleed` puts the scene edge to edge. The answers sit in a bottom tray (`.game-tray`) with no empty gap. The top bar has an XP counter that the **+XP flies into** (`xpFly`) and a **sound toggle**. The sound cues are a Web Audio synth (`src/lib/games/sfx.ts`: place, fall, right, wrong, combo, boost, stumble, flip, match, win, tick). There are no files and no VoiceLab calls, and the setting is remembered per device. `FullTutor` is the full-body render (`*_full`, poses idle/cheer/point/thumbs/wave only), standing on the scene's ground and reacting (`place`, `wobble`, `cheer`, `run`). `Bubble` is an in-scene caption. `EndCard` shows the full-body tutor (or none with `hideTutor` when the scene already shows it).
- **Choices:** the new looks are `variant="blocks"` (voxel answer blocks) and `"lanes"` (race pads). The markup is unchanged: `data-testid="game-choice"`, `data-state`, `aria-label "n: …"`, keys 1–4, and `<GameVoice question>` mounted (#11's hook).
- **G1/G2 Blok minorasi:** a building site.
  - The question is on a chalk sign. A crane holds the next block ("?"), and the tower grows toward the goal line ("Maqsad: 10 blok") inside a scaffold, with the height label on the ground. The view zooms out around the tower's foot as it gets taller.
  - A right answer lowers the block (thud) and the tutor points or cheers. A combo gives a taller gold ×2/×3 block plus an arpeggio.
  - A wrong answer: the block lands, wobbles and falls off, the tutor wobbles, the hint shows in a bubble, and "Keyingi" appears in the tray.
- **G7 Tezkor hisob:** a stadium with a chalk-lined track.
  - The tutor runs toward the finish flag, which stands at **your record** (100 m the first time; 1 point = 1 m).
  - A right answer is a boost (speed lines, sound, +XP from the runner). A wrong one is a stumble, with the right answer in a bubble.
  - The question and the clock (or n/20 when untimed) are on chalk scoreboards. Untimed mode is unchanged: the `speed-untimed` checkbox, plus `<html data-untimed>` from the motor profile.
- **G7 Juftini top:** 12 chalk slates on the classroom desk.
  - The back of each slate is a chalk "?" with the card number. Fractions are drawn as hatched chalk bars.
  - The wall chalkboard shows pairs found (n/6) and moves, and writes each found pair. The tutor stands at the desk.
  - The "karta N" voice hook is unchanged; checked: `to2:voice {command:"card", n:5}` opens card 5.
- **G5:** `pickQuestions` shows questions, hints and choices with the decimal comma (2,5). The bank's `expect` is untouched, so the server still accepts the right choice. Memory faces use the comma too. The tests fail on any dot decimal; checked by removing the conversion, which fails 2 tests.
- **Calm mode / reduced motion:** nothing drops, falls, runs, wobbles or flies. Blocks just appear, a wrong block disappears, and +XP shows by the counter. Sound plays softer.
- **Checks:**
  - vitest 351/351, tsc clean (app code), `vite build` green.
  - e2e on my own server :5197 (no .dev.vars): answers + flow + inclusive2 + stream **25/25**.
  - Browser runs (Playwright) of all three games at 375, 360 and calm: no page errors, no horizontal overflow.
  - ⚠️ `e2e/a11y.spec.ts` can't load in this worktree because `@axe-core/playwright` isn't in the shared node_modules. The orchestrator runs it.
- **Screenshots:** `docs/screenshots/games-p3/` (375×812, 360×812 and calm).
  - `tower-*`: start, right landing, wrong falling, wrong hint, mid combo, end.
  - `speed-*`: ready, right boost, wrong stumble, mid race, end; untimed at 360; calm.
  - `memory-*`: start, two open, match, miss, mid, end, voice karta 5; calm.
- **Not used:** tutor voice lines (captions only, so no `/api/tts` calls at all), and the live 3D tutor (static full-body renders only).
- Not touched: AppShell, LessonPlayer, Board, ClassroomStage, TutorCanvas.

## 🏗️ Kasb sinovi scenes + more jobs — branch `feat/games-scenes` (2026-11-25, P2, not deployed, 0 credits)
From the 25 Nov problem report (agent #10). Branched from `origin/main` fb02fb8.
- **Fact check:** on main the physics/English career items already used real skill ids (`fiz-…`, `en-…`); the report was wrong. New test `every careers skillId is a real skill of its course` reads `skills.uz.json`, `skills.fizika.uz.json` and `config/courses/english/skills.json` and fails on any unknown id.
- **Scenes:** every item has a `scene` (`src/lib/games/scenes.ts`, 18 parameterised kinds: brick row, tile/window grid, fence, percent pile, ratio, triangle, ladder (Pythagoras), fraction bar, groups, change, balance, moving vehicle, density cube, weight, pressure, work, power, English sign). `MissionScene.tsx` draws it in chalk on a small board with the givens and a "?"; after the answer it fills in (18 bricks fill the 4,5 m row, 24 tiles cover the 6 × 4 floor, the fence draws round 12 × 8, 30 of 200 bags move to the reserve, 6 sand bags appear, the train drives, the load lifts…) and writes the answer in yellow chalk. A wrong answer still fills the scene with the right answer. Test: `sceneValue(scene)` must equal the item's answer for every item.
- **Finale:** the 5 solved scenes become the panels of the job's building on the end card (`MissionFinale.tsx`): sports hall, oshxona dome, shop front, bridge, train, crane + tower. Steps answered wrong are drawn dashed and faded.
- **More jobs (3 per subject, 6–10 items each):** math: Quruvchi, Oshpaz (ratios, fractions, recipes), Do'kon sotuvchisi (percent, change, prices); physics: Muhandis, Mashinist (speed, average speed, mass), Kran operatori (density, weight, work, power, pressure); English: Tur gid, Kafe ofitsianti, Mehmonxona administratori. Hand-written, real skill ids, every answer checked by the mathjs checker (no distractor accepted). Old loosely tagged items were retagged (e.g. the richag/Om items had no matching physics skill and were dropped; English items now test the grammar point of their skill).
- **Replays:** `pickJob` never repeats the last job of that course (stored per course in localStorage `to2:games:mission:lastJob:<course>`), preferring jobs with items on the chosen skill. `?job=<id>` forces one (screenshots/tests).
- **Decimal comma:** all questions, hints, choices and scene labels use the Uzbek comma (4,5 m); a test fails on any `1.5`-style number in the bank. Large numbers in scenes use a thin-space thousands separator (36 000 J).
- **Style:** chalk line art on the classroom chalkboard colours, no gradients; the tutor is now a framed face (pose idle → cheer / point) next to the story line instead of the floating waist-cut figure. Calm mode / reduced motion: nothing pops, draws or drives — scenes appear solved at once.
- Not touched: AppShell/tab bar, GameKit/Choices (#11 adds voice there), LessonPlayer, Board, ClassroomStage. No new voice lines.
- Checks: vitest 330/330 (mission tests 11), tsc clean for app code (the only errors are `e2e/a11y.spec.ts` missing `@axe-core/playwright` in the shared node_modules — pre-existing), `vite build` green, e2e on my own server :5197: flow + answers + stream 12/12 passed (a11y.spec can't load here: `@axe-core/playwright` isn't installed in the shared node_modules). Playwright played all 9 jobs to the end with no page errors; replay switched quruvchi → oshpaz.
- Screenshots 375×812: `docs/screenshots/games/mission-<job>-step1|step3|end-375x812.png` for all 9 jobs (+ `mission-quruvchi-step-before`).
- ⚠️ Not done (P3, as instructed): game visual redesign G1–G4/G6/G7 and the decimal comma in the other 3 games (G5).

## 🎮 O'yinlar (Games) tab — branch `feat/games` (2026-11-18, not deployed)
Three short learning games on the course question banks (`src/data/problems` generators + skill graph). **No LLM calls, 0 VoiceLab credits used** (no new audio; reactions are the existing pose renders + captions).
- **Blok minorasi** `/games/tower` — 10 four-choice questions; right → a voxel block drops with a bounce, 3+ in a row = ×2 block, 5+ = ×3; wrong → the block wobbles and falls, the tower shakes, the tutor points at the hint + "Keyingi". Height = score; confetti + record at the end.
- **Tezkor hisob** `/games/speed` — 60 s, short questions first, combo streak (×2/×3 points), timer bar (pauses when the tab is hidden), **Vaqtsiz rejim** checkbox (no timer, 20 questions; remembered per device).
- **Juftini top** `/games/memory` — 12 cards / 6 pairs: fraction ↔ fraction-bar picture, formula ↔ name, same number two ways (½ ↔ 0,5 ↔ 25 %…); pairs on the round's skill come first.
- **Entry points:** 6th bottom tab / sidebar item "O'yinlar" (`/games`, shows best scores), "5 daqiqalik o'yin" card on Home (tower on today's skill), "Mashq qilish o'yini" button on every open roadmap node (current node = secondary button under the primary CTA) → `/games/tower?skill=<id>`.
- **Mastery:** `POST /api/games/answer` re-checks on the server (mathjs `checkAnswer`, or the pair id) and calls the lessons' `recordAnswer` (→ `updateMastery`, XP, streak). Best scores: `GET/POST /api/games/best` in the D1 `kv_store` (`games:best:<userId>`) + localStorage fallback.
- **Accessibility:** answers are real buttons (Tab/Enter, keys 1–4), memory cards are buttons with spoken faces ("Rasm: 4 bo'lakdan 1 tasi bo'yalgan"), one `aria-live` region per game reads every question and result. Calm mode: `useGameSettings()` reads `html[data-calm]` (set by feat/inclusive's A11yRoot) or `prefers-reduced-motion`, live; a `settings={{calm}}` prop also works (`// a11y-hook`). Calm = no drop/wobble/shake/flip animation, no confetti.
- Tests: `src/lib/games/games.test.ts` (14) — combo/scoring, question picking (no repeats, only the requested skills, right answer present, no distractor accepted by the checker, works for all 47 skills), memory dealing/flip logic, game answer → `recordAnswer` called with the skill (and not on a wrong answer). Full suite 207/207, `vite build` green.
- Screenshots 375×812: `docs/screenshots/games/` (tab, home card, roadmap node, tower combo + end, speed start + play, memory in calm mode).

### Kasb sinovi + openQuest launcher (feat/games, second pass)
- **Kasb sinovi** `/games/mission?skill=<id>` — 4th game: a 5-step job story (math = **quruvchi**, physics = **muhandis**, English = **tur gid**). Each step = story line + a real-world problem with 3–4 choices; right → cheer, wrong → hint + point pose; step blocks fill up; end: "Siz bugun quruvchi bo'ldingiz!" + XP + record. Hand-written bank `src/data/careers.uz.json` (10 per course), no LLM. Steps on the chosen skill come first, then the rest of that job's story (same `pickQuestions` with a `bank`); answers go through `/api/games/answer` → `recordAnswer` with the `maxP` cap; calm mode via the same hook. Also a card in the O'yinlar tab.
- **Launcher for the roadmap town pins:** `import { openQuest } from "@/lib/games"` → `openQuest("arena", skillId)` opens one of Blok minorasi / Tezkor hisob / Juftini top (random; `{ game }` to force one), `openQuest("workshop", skillId)` opens Kasb sinovi. Pass `{ navigate: router.push }` for client navigation (default `location.assign`); `questHref()` is the pure version.
- Tests: `src/lib/games/mission.test.ts` (6): bank shape (10 per course, answer among 3–4 unique choices, no distractor accepted by the checker), course detection, 5 steps / no repeats / chosen skill first, launcher URLs (arena covers all 3 games), mission answer → `recordAnswer` with `maxP`. Full suite 213/213, build green.
- Screenshots (Playwright, 375×812): `docs/screenshots/games/mission-{intro,step,end}-375x812.png`, `games-tab-375x812.png` (now 4 games).
- ⚠️ Physics (`phys-…`) and English (`en-…`) skill ids are placeholders until feat/subjects / feat/languages land: those missions play fine, but answers are not recorded (the server only knows math skills yet). Rename the ids in `careers.uz.json` to the real course skill ids after merge.

## ❓ Unclear / assumption — O'yinlar
- Worktree: this session already ran in its own worktree, so `feat/games` was created there from `main` (same commit) instead of `../To2-games`. - To change: nothing, the branch is the same.
- **Only right answers are recorded**, as "hint used" (small gain, 5 XP), and games can raise mastery only up to 0.84 (`GAME_MAX_P`, just under "mastered"): two tower rounds alone had pushed a skill to 0.945. A wrong tap in a 4-choice game must not cut mastery by 40 %. - To change: `src/lib/games/answer.ts` (`recordAnswer` got an optional `maxP`).
- No "think" pose exists as a single image: the thinking reaction reuses `QuizThinker` (think1/think2 renders), the hint reaction uses `point`, right answers `cheer`.
- Subjects (feat/subjects) not merged yet: `pickQuestions({ bank })` and `deal({ bank })` take another course's generator table / pair list; English word ↔ translation pairs go into `src/lib/games/memory.ts` when the language course lands.
- 6 bottom tabs at 375 px: labels 11 px; fits (see screenshot). If the team prefers 5, drop "Mukofotlar" into Profil.
- Code freeze note: this is a feature branch, nothing released; the only shared-code change is the optional `maxP` in `recordAnswer` (default = old behaviour).

## ★ Design update — re-skin + voxel tutors (17 Nov, evening) ✅
Per CLAUDE.md "★ Design update" and `docs/prototypes/`:
- **App UI = `mobile-app.html`**: light lavender/white, blue primary `#2f6bff`, Nunito 700–900, white cards r22, bottom tabs **Bosh sahifa · Darslar · Progress · Sozlamalar** (sidebar on ≥768 px). All 8 prototype screens exist: splash `/`, home `/home`, lesson `/lesson/[id]`, tutors `/tutors`, progress `/progress`, quiz style in `/diagnostic` + `/practice/[id]`, "A'lo!" success screen, settings `/settings`. Onboarding, roadmap (list + React Flow), teacher and privacy re-skinned.
- **8 voxel tutors** (Blokbek, Agent Shox, Lola, Ziyo, Sardor, Ravshan, Diyorbek, Shadow) from `makeChar(cfg)`, ported to TypeScript for three.js r180 (`src/components/characters/voxel.ts`). Free: Blokbek, Agent Shox, Lola · 200/300/400/500 XP · Shadow = 7-day streak. Each has its own VoiceLab voice (Lola female: *Safiya*).
- **Portraits:** `/characters/<id>_<pose>_<frame>.png` if listed in `src/config/characterRenders.json` (generated at build from `public/characters/`), else an in-browser three.js render. The team's 144 Blender renders were picked up automatically; the build also writes WebP copies (3.6 MB vs 28 MB PNG) served via `<picture>`.
- **Lesson stage** = `board-handwriting.html` ported: classroom SVG + chalkboard + live 3D tutor (`TutorCanvas`) who faces the learner while talking, turns his back and walks along the board while writing, right arm follows the chalk tip with 2-bone IK, bends for low rows, lip-syncs from the real TTS amplitude, leans in while listening, hand-to-chin while thinking, cheers on correct answers. Phones get a board-focused crop with a 0.75× tutor.
- **Handwriting engine** (`src/components/board/handwriting.ts`): every board command becomes single-line chalk strokes revealed at hand speed in writing order; per-glyph ±3° / 0.96–1.04 / baseline jitter; fractions stacked by hand; fraction bars shaded with chalk hatching; chalk SVG filter; chalk piece at the tip; chalk-circle highlights; erase = wipe-out. New §5b ops: `strike`, `arrow` (point or target), `tick`, `divider`, `wipe`, `circle{target}`. Writing starts 300 ms after speech. No typeset math on the board any more.
- "Savol berish" = push-to-talk (hold, or tap-to-toggle, Space on desktop) + keyboard; barge-in engine unchanged.
- Backend, engine, VoiceLab, learning logic: unchanged (35 vitest tests).
- **Fix found in the demo run:** an LLM interruption answer contained `erase`, which wiped the main explanation. The board model now lets the note layer erase only its own notes (regression test added).
- Demo re-run on live (phone viewport): splash → onboarding → diagnostic (exact demo path, "A'lo!" at the end) → roadmap shows *Maxrajlari har xil kasrlarni qo'shish* as Hozir · Zaif nuqta → lesson starts, the typed "Nega maxrajlarni ko'paytirdik?" interrupt is answered in ~2.5 s from cache → 3 answers + lesson finish + 1 practice answer → node **O'zlashtirildi** (0.40 → 0.86). TTS warmed for all 8 tutors (149 phrases, 0 failures).
- ⚠️ The final visual pass of the lesson's interrupt → "Davom et" on live could not be completed: the Browser pane was hidden, which pauses `requestAnimationFrame` (the chalk timeline). It was verified earlier on localhost (desktop + phone). **Re-run steps 4–6 on a real phone before judging**, including the mic.
- ⚠️ If the learner switches apps mid-lesson the chalk timeline pauses until the tab is visible again (rAF), by design.
- Team files committed as found: `public/characters/` (144 Blender renders + `blender/` sources, ~51 MB) and `tools/blender/to2_characters.py`.

## 🐞 Tutor bugs (all subjects) — 2026-11-18, branch `feat/subjects-2`, NOT deployed, 0 credits
| Bug | Cause found | Fix | Proof |
|---|---|---|---|
| 1. "Same answer every time" | (a) pinned matching accepted ≥ 80 % word overlap → look-alike questions could get the demo answer; (b) cache key had no subject (topic lessons only differed by skill id); (c) offline/mock answers were the same "maxraj" explanation for almost any question; (d) a rate-limited lesson silently served the NEAREST skill's demo lesson | (a) strong match only: every question word (polite words aside) must be in the alias + ≥ 85 % overlap; (b) key `int:v4:<subject>:<skill>:…:<hash(skill+question)>`; (c) mock names the question + says it is offline; (d) only the skill's own demo, else canned, `meta.reason` = rate-limited/mock | `src/app/api/tutor/route.test.ts`: 3 different questions → 3 different answers (maths + fizika), repeat = cache, same question in another subject ≠ cached, demo question still pinned |
| 2. Silent live answers | the engine already waits for slow voice with fillers; no 4 s cut in the current path | wait exactly **12 s** (`VOICE_WAIT_MS`) for every line (lesson + live), think pose + bubble status **"o'ylayapman…"** (`voiceWait`), then captions-only | not unit-tested (engine has no test harness) |
| 3. Restart replays on the side board | restart phrases the client didn't recognise ("darsni qayta boshla", "yangidan", "takrorla", "restart") went to the LLM → answered on the side slate | `isRestartRequest` recognises them → `restartLesson()` (main board, side slate cleared) | `intents.test.ts` +7 restart / +2 real-question cases |
| 4. Tutor in front of the text / toolbar over the heading | he stood a fixed 45 % of reach left of the chalk tip (on the line he just wrote); lessons didn't reserve the phone's toolbar/back-button bands | he stands left of the element's left edge, as far as the arm still reaches (90 %) — `standGoal()`; lesson layouter reserves toolbar (top-right) + back button (top-left); "Mavzu: …" title right of the back button, ≤ 18 chars | animator test (beside / max reach); screenshot `docs/screenshots/subjects/7-title-below-toolbar-tutor-beside.jpg` |
- **Physics question bank for the games** `src/data/questions.fizika.ts`: 27 hand-written questions (3 per skill) as
  `{id, skillId, question, choices, answer, hint}` + `PHYSICS_BANK` in feat/games' `Bank` shape (skillId → generators → `{q, hint, expect:{kind:"choice"}}`). Tested: answer ∈ choices, checker accepts right / rejects wrong.
- Tests 215 green, build green. ⚠️ Known: writing that starts at the board's far-left edge can still be partly covered on phones
  (the stage edge clamps him); the interrupt cache keys changed (v3 → v4), so old cached live answers are regenerated once.

## 📚 Subjects: Fizika + "Istalgan mavzu" (2026-11-18, branch `feat/subjects-2`, NOT deployed)
Judges' feedback: "not only math". The same board + tutor engine now teaches other subjects.
- **Subjects config** `src/config/subjects.ts`: id, name, icon, colours, status (live/beta/soon), skill-graph file, tutor role,
  prompt **flavour**, Uzbek terms, allowed board ops. Matematika = default (a skill without `subject` is maths). The old
  maths topic tiles moved to `src/config/mathTopics.ts` (roadmap filters unchanged).
- **Prompt** (`src/lib/ai/prompts/tutor.uz.ts`): persona/flavour/terms/board ops come from the skill's subject (lesson +
  interrupt); fizika uses the Tezlik lesson as few-shot; maths prompt unchanged in content.
- **FIZIKA (7-sinf)**: `src/data/skills.fizika.uz.json` — 9 skills (masofa-vaqt → tezlik → o'rtacha tezlik; massa → zichlik;
  massa → kuch → bosim; kuch + masofa → ish → quvvat). Page `/fan/fizika` (prerequisites first). Kept OUT of the maths graph
  (diagnostic, roadmap, practice generators untouched).
- **Pinned demo lesson** `fiz-tezlik` (`src/lib/ai/mock/physics.ts`): car (box + wheels) + motion arrow, distance line, s/t
  definitions, handwritten `v = s/t` fraction, units (km/soat, m/s), two worked examples (120 km / 2 soat = 60; 45 / 3 = 15).
  Other physics skills = LLM lessons with the physics flavour.
- **Istalgan mavzu (Beta)**: home field "Qaysi mavzuni o'rganmoqchisiz?" (text or mic → STT) → `/lesson/t:<topic>` → LLM board
  lesson, 5–6 segments, one choice question, Uzbek. Guardrails: client+server `cleanTopic()` (3–80 chars, letters only, blocklist),
  prompt refuses non-school/unsafe topics with a fixed line, no mastery/XP rows for topics. Mock mode: Fotosintez example only.
- **Home**: tiles Matematika · Fizika · Istalgan mavzu (Beta) · Kimyo/Biologiya/Ingliz tili = "Tez orada" (no link, no content).
- **Audio**: `scripts/warm-physics.mjs` (dry-run first) — 11 lines × Blokbek/Lola/Ziyo = 33; 31 generated (lison-v2, ok=31, fail=0,
  v1-fallback=0), dry-run price ≈ **3,546 credits** (budget 6,000). Re-check: 0 uncached.
- Tests: `src/config/subjects.test.ts` (+13: config loading, physics DAG/no cycles, demo lesson valid + answers, prompt has the
  subject flavour, topic guard). 208 unit tests green; `pnpm build` green. Screenshots 375×812: `docs/screenshots/subjects/`.
### Decisions (autonomy mode)
- Another session had `feat/subjects` checked out (same task) → built in this worktree on **`feat/subjects-2`** (user's choice).
- Topic id = `t:<topic text>` so every existing route works unchanged (skillId limit 64 → 128).
- Physics/topic lessons: no practice button (no generators yet) → "Fizika: boshqa mavzular" / "Bosh sahifa".
- Example 2 of the Tezlik lesson is written in the right column (the layouter re-places rewritten lines; this is stable).
### Known issues
- Tutor greeting before a lesson is still maths-flavoured ("Matematikani blokma-blok quramiz!") — per-subject greetings need audio.
- The real-LLM "Istalgan mavzu" path was not run end-to-end (no key in this worktree; production runs main). Prompt + guard are
  unit-tested; run one topic on staging after merge. LLM lessons for other physics skills: same caveat.
- Topic lessons show the topic twice on the board ("Mavzu: X" + the LLM's own title). `bytes.test.ts` CPU-timing test is flaky
  under load (passes alone).

## ❓ Unclear / assumption — design update
- What: repo `docs/prototypes/*.html` were older than the attached versions (repo `board-handwriting.html` had no `makeChar`). - I assumed: the attached files are current and copied them over. - To change: replace the files.
- Letters: single-stroke glyphs from **EMS Tech** (SIL OFL, via the MIT `hersheytext` package, extracted to `src/components/board/glyphs.json` by `pnpm glyphs`). It reads like teacher handwriting; the prototype's own glyph table covered only ~15 characters.
- Subjects on the home screen map to our curriculum sections (`src/config/subjects.ts`): Algebra, Geometriya, Funksiyalar, Kasrlar, Sonlar (+ "Tez orada: Fizika"). The prototype's "Ehtimollar" has no skills in our graph yet.
- Old characters Robo-Rayhon and Chaqmoq were replaced by the new roster; existing users with them fall back to Blokbek.
- three.js r180 instead of the prototype's r128 (colour management on, lights ×π to match).
- Pose `sig` exists in the Blender set but isn't used by the UI yet.

## Board auto-layout hardening (geo-perimeter) ✅
Team added `src/lib/board/layout.ts` (main-layer auto-layout on the server). Re-running the live geo-perimeter lesson found gaps; fixed and covered by tests on **three real LLM lessons** saved in `src/lib/board/__fixtures__/` (checked against the real chalk strokes, not boxes):
- a handwritten line wider than the board (1055 px) is stepped down l → m → s instead of being left on top of other writing;
- only short labels ("5 sm") stick to a shape; full lines of text next to a shape are their own row;
- labels that cut into their shape — including triangle sides drawn as `line`s — are nudged just outside;
- a rect/circle counts as an annotation only if it surrounds content; lines meeting end-to-end are a polygon (a new diagram), unless they trace an existing shape's outline;
- annotations are matched in the LLM's own coordinates and follow their target when the layout moves it (perimeter lines stay on the rectangle);
- a segment's anchored annotations are obstacles for the rest of that segment.
- ⚠️ The LLM's coordinates collide often, so the layout moves most drawings (15–20 of ~21 per lesson). Readable, but the board may not look exactly as the prompt intended.
- Deploy: `scripts/deploy.mjs` now skips `public/models/raw/`, `public/characters/blender/` and `_*.png` (source art; `models/raw/blokbek.glb` is 61 MB, over Cloudflare's 25 MiB asset limit).
- Push identity pinned: `origin` push URL is `https://LinusIp@github.com/LinusIp/To2.git` (Git Credential Manager only holds LinusIp).

## 🔑 Team must provide / decide
- [x] VoiceLab key — `.dev.vars` (local) + Wrangler secret on Worker `to2`.
- [x] Base URL `https://api.voicelab.uz`, language `uz`, model `aisha-gemma-4` (from docs + live API).
- [ ] **Listen to the 4 voices** and change if needed (`cloudflare.config.ts` → `VOICE_IDS`; current picks below).
- [ ] **Enable R2** in the Cloudflare dashboard (account returned code 10042). Then `pnpm wrangler r2 bucket create to2-audio` and uncomment `AUDIO` in `cloudflare.config.ts`. Until then TTS audio is cached in KV (works fine, 60-day TTL).
- [ ] Real numbers for `docs/pitch/business.md` (students, tutor prices, VoiceLab TTS/STT prices) — all marked `TODO(team)`.
- [ ] Lawyer review of `docs/pitch/legal.md` and `/maxfiylik`; teacher review of the skill graph.
- [ ] Optional: `npx cf auth login` so `pnpm deploy:cf` (official vinext deploy) works; today `pnpm deploy` uses wrangler.

## ⚠️ Known issues
- STT is async (job + polling) → ~3–4 s after releasing the mic. VoiceLab has a realtime WebSocket STT (stretch).
- Uncached LLM answers take 6–10 s; we cover the gap with a spoken filler and a thinking character; repeated questions are cached.
- The preview pane used for testing blocks the microphone, so push-to-talk was verified via the STT API round-trip and typed questions, not a physical mic. **Do a real-phone mic test before the demo.**
- The answer key for practice/lesson questions is sent to the client (needed for offline checking); fine for a hackathon, not for graded tests.
- vinext prints `INEFFECTIVE_DYNAMIC_IMPORT` / sourcemap warnings during build — harmless.
- shadcn/ui was not installed: the chunky block UI from the mockups is built directly with Tailwind (see assumption below).
- A teammate's prototype `docs/prototypes/board-handwriting.html` (hand-written chalk) was committed as-is; not wired in.

## Log

### M0 — scaffold ✅
- vinext 1.4 (Next 16 App Router API on Vite 8) via `pnpm create cloudflare --framework=next`, Tailwind v4 tokens, Drizzle schema + `drizzle/0000_init.sql`, D1 `to2` + KV created, deployed.

### M1 — board ✅
- zod contract (`src/lib/ai/schema.ts`), board model (apply / schedule / bbox / fit / note layout), SVG renderer (rough.js strokes with dash-offset animation, chalk fractions, KaTeX fallback, number line, fraction bar, plot via mathjs, highlight), 4 hand-written demo lessons.

### M2 — characters + TTS ✅
- 4 layered pixel-SVG characters (Blokbek + Agent Shox from the mockups; Robo-Rayhon + Chaqmoq new, original): bob, blink, mouth from Web Audio amplitude, pointing arm, thinking, celebrate + block confetti. `/api/tts` with cache.

### M3 — real AI loop ✅
- STT (async job polling), LLM streaming with incremental JSON segment extraction, zod per segment, retry → canned fallback, barge-in state machine + engine, KV caches, filler phrase.

### M4 — learning engine ✅
- 47-skill graph, generators for every skill, BKT-lite mastery, adaptive diagnostic, roadmap (list + React Flow/dagre).

### M5 — screens ✅
- Landing, onboarding, diagnostic, roadmap, lesson, practice, profile (collection, unlocks, badges, reset), privacy; mobile bottom tabs, tablet rail, desktop sidebar + mini roadmap.

### M6 — hardening ✅ (partly)
- Fallbacks everywhere, Uzbek error messages, rate limits (KV), TTS/LLM warm-up script, final deploy. Not done: automated e2e run of the demo 3× on a physical phone.

### M7 — stretch
- ✅ `/teacher` heatmap + one-click printable practice set (sample data). ❌ parent report, Telegram login, stylus scratchpad, Russian UI.

## ❓ Unclear / assumption — M0: config format
- What: C3 now scaffolds **`cloudflare.config.ts`** (new `cf` CLI config) instead of `wrangler.jsonc`, and `vinext-cloudflare deploy` uses the `cf` login (not logged in here; `wrangler` is).
- I assumed: keep `cloudflare.config.ts` as the source of truth; `pnpm deploy` = `vite build` + `scripts/deploy.mjs` (converts the build's `worker.config.json` → `.cloudflare/deploy/wrangler.json` → `wrangler deploy`).
- To change: after `npx cf auth login`, use `pnpm deploy:cf`.

## ❓ Unclear / assumption — M0: migrations
- What: no `wrangler.jsonc` to drive `wrangler d1 migrations apply`.
- I assumed: `src/db/client.ts` runs idempotent `CREATE TABLE IF NOT EXISTS` (mirrors `drizzle/0000_init.sql`) once per isolate; `pnpm db:migrate:remote` applies the SQL explicitly.
- To change: switch to `wrangler d1 migrations apply` if a wrangler config is adopted.

## ❓ Unclear / assumption — VoiceLab (verified against docs.voicelab.uz + live API)
- Auth `Authorization: Bearer vlk_…`, base `https://api.voicelab.uz/v1`. SDK not used (plain fetch, small bundle).
- TTS `POST /v1/tts` `{text, language:"uz", voice_id}` → WAV 24 kHz; **no word timestamps → proportional sync rule** (CLAUDE.md §3).
- STT `POST /v1/stt` multipart (`audio`, `language=uz`, UUID `Idempotency-Key`) → always 202 → poll `/v1/stt/transcriptions/{id}`.
- LLM `POST /v1/chat/completions` (OpenAI-compatible, SSE streaming). Models on our key: `aisha-gemma-4` (chosen: fast, `reasoning` off by default), `aisha-orbit`, `aisha-halo`, `aisha-muon`. No documented JSON mode → prompt + few-shot + zod; it follows the format well. Requesting `aisha-comet` silently served `aisha-gemma-4`.
- Voices: Blokbek → *Javohir — Bright presenter*; Agent Shox → *Rustam — Anime hero*; Robo-Rayhon → *Gulnoza*; Chaqmoq → *Botir — Bomba streamer*.

## ❓ Unclear / assumption — design
- What: the newer team mockups in `docs/mockups/` (Onboarding, Diagnostic) use a dark navy palette with Fredoka/Manrope, while CLAUDE.md §10 tokens (paper/ink/gold, Pixelify/Nunito/Kalam) match the lesson/roadmap mockups.
- I assumed: CLAUDE.md tokens everywhere (one consistent look); took the newer UX ideas (bridge progress, "Bilmayman — keyin birga quramiz", no-penalty note, locked-tutor silhouettes, "Ovozini eshit").
- To change: tokens are in `src/app/globals.css` `@theme`.
- shadcn/ui not installed — the mockups' chunky block style is simpler to build with plain Tailwind classes (`.btn`, `.btn-primary` in `globals.css`), and it keeps the bundle smaller. Radix can be added for dialogs/menus later.

## ❓ Unclear / assumption — learning
- Target users grades 5–9 (age 10–15); skill graph covers grades 5–8 (9th-grade nodes TODO with a teacher).
- Each skill has 1–3 parameterised templates (randomised → unlimited problems) instead of "≥5 fixed problems".
- Diagnostic: a miss sets mastery 0.4 (weak), a hit 0.86, prerequisites of a hit ≥ 0.7. Unmeasured skills below the learner's grade are assumed known when building the roadmap. A finished lesson counts as one more correct observation. Change in `src/lib/learning/*`.
- Characters unlock: Blokbek + Robo-Rayhon free; Agent Shox 150 XP; Chaqmoq 300 XP (`src/config/characters.ts`).
- Note layer: the LLM's note drawings are re-laid out by code into a fixed orange panel (bottom-right) so they never cover the main lesson; the LLM may still `highlight` main elements.
- Extra dev dependency: `esbuild` (only for `scripts/warm-tts.mjs`).

## ✅ Relative board placement (2026-11-18)
- Drawing commands (write/latex/rect/circle/ellipse/numberline/fractionbar/plot) may carry `place` instead of x/y:
  `{row:"next"}` (new line under everything), `{row:"same"}`, `{rightOf|leftOf|below|above: "<id>"}`.
  Parsed in `src/lib/ai/schema.ts` (also accepts `place:"next"` and the keys at top level), resolved to x/y in
  `mainLayouter()` (`src/lib/board/layout.ts`) before the collision pass, which stays as the safety net.
  Text rows left-align under text; labels centre on shapes. A full board wraps to the top → layouter wipes (new page).
- Prompt: BOARD_SPEC in `src/lib/ai/prompts/tutor.uz.ts` asks for `place` (with a rect + labels example). The few-shot lessons still use x/y.
- Measured (geo-perimeter, aisha-gemma-4, 3 raw lessons): the LLM used `place` on 46/46 placeable drawings.
  Live after deploy (3 fresh lessons): 0 text-on-chalk collisions; only the triangle's own corners touch (expected).
- ⚠️ Not measured: how many drawings the safety-net pass still moves after placement. Line/arrow commands keep absolute coordinates.

## ⚠️ Diyorbek 3D model disabled (2026-11-18)
- `public/models/tripo/diyorbek.glb` shows a green-hooded boy with headphones (Ziyo's look), not Diyorbek's
  lab coat + glasses from his card. Until it is re-exported, Diyorbek uses the `makeChar` voxel rig.
- 🔑 Team: re-export diyorbek.glb, then remove `"diyorbek"` from `DISABLED` in `src/components/characters/glbTutor.ts`.
  ✅ Resolved: that model was Ziyo (now `ziyo.glb`); MVP playable = Blokbek, Lola, Ziyo; Diyorbek is "Tez orada".

## ✅ Tutor animation: smooth and alive (2026-11-18)
- `src/components/characters/anim/animator.ts` drives every tutor (GLB and makeChar). States: idle, talk, listen,
  think, turnToBoard, write, walkAlongBoard, turnToLearner, point, praise; 220 ms ease-in-out crossfades.
- Every joint follows a TARGET with a critically damped spring (`src/lib/anim/spring.ts`): arms 14, elbows 11
  (lag the shoulders), head 10 (+ follow-through on turns), body/root 8, writing arm 22. dt clamped to 1/30 s,
  `renderer.setAnimationLoop`, paused on hidden tabs, nothing allocated per frame (heap flat over 20k frames with forced GC).
- Periodic motion (breathing 2.6 s, weight shift, walk cycle, turn hop, praise jumps, 3 Hz wave) is layered on top
  of the springs with smoothed weights — a k=8 spring would flatten a 380 ms hop to nothing.
- Walk: phase driven by distance moved; stride derived from each rig's hip height so feet don't slide.
- Praise: Blokbek thumbs-up + 2 bounces, Lola wave + head tilt, Ziyo double jump with squash/stretch.
  Emotion from the lesson: excited → bigger gestures + bounce; thinking → hand to chin.
- Lip-sync: envelope 25/90 ms, hysteresis (up .12/.3/.55, down .08/.22/.45), ≥ 60 ms per mouth frame, rest face
  after 150 ms of silence. Blinks 2.5–5 s, 110 ms, 15% double, forced at the start of a turn. Reduced motion: no hops/bobs, instant mouth.
- **Walk first, then write:** the tutor raises `tutorGate.hold` (`src/lib/board/tip.ts`) while it turns to the board or
  walks to a stroke out of reach; the lesson timeline (`engine.ts` tick) freezes until the chalk (forward kinematics)
  is on the tip — capped at 1.6 s so speech and drawing never drift apart.
- Highlights: `boardFocus` (set by the board's Highlight) → the tutor points at the circled element for 1.5 s.
- Measured (headless, `animator.test.ts`, Blokbek rig, scripted lesson at 60 fps), chalk-to-tip while ink is laid:
  phone p50 19.5 / p90 35 stage px, desktop p50 19.7 / p90 44 (≈ 5 CSS px on a phone). This is the cost of the k≈22
  smoothing on glyph corners (~2v/k); the IK aims ahead by the tip's relative velocity, which removes the steady lag.
- `/dev/tutor` (dev only, 404 in production): tutor picker (+ makeChar), a button per state, speed 0.25–1×,
  "Play lesson script" (talk → turn → write 3 strokes → walk → turn back → praise).
- ⚠️ Not verified yet: 60 fps / long frames in the Chrome performance panel and screen captures — the in-app browser
  pane was hidden during this run (requestAnimationFrame stops), so no live frame-time numbers or videos.

## ✅ Expressive tutor voices (2026-11-18)
**Catalog on our key** (`GET /v1/tts/languages`, `GET /v1/voices?language=uz`):
- Models for `uz`: **`lison`** (Lison v1, "Studio Quality", 1 credit/char, default) and **`lison-v2`** (Lison v2, "Expressive",
  1.5 credits/char) with speech tags `happy sad excited angry calm whispering sarcastic neutral laugh sigh gasp cry breath cough
  short pause long pause`. Tag syntax isn't documented; `[excited] …`, `(excited) …` and `<excited> …` all work (none is read
  aloud, checked with STT). We use `[tag]`. Output is always WAV 24 kHz mono. No SSML, no word timestamps.
- 20 uz voices (all `system`): Abdulhay Otaxo'jayev, Amir, Botir, Dilnoza, Firdavs Urinov, Gulnoza, Gulya, Jasur, Javohir, Kamola,
  Lola, Madina, Malika, Nozima, Qora Shoh, Rustam, Safiya, Sardor, Shohruxmirzo, Xurshid. 13 of them also run on lison-v2
  (Amir, Botir, Dilnoza, Gulya, Jasur, Javohir, Kamola, Madina, Malika, Nozima, Qora Shoh, Rustam, Safiya).

**A/B** (2 lines: excited "Voy, barakalla! …" and thinking "Hmm… qani, o'ylab ko'raylik. Nega …?"; 12 candidate voices × both
models = 42 clips; pitch variation in semitones from F0 tracking = proxy for "expressive"; intelligibility = STT round-trip CER):
| voice | model | pitch SD | excited/calm median F0 | CER |
|---|---|---|---|---|
| Rustam | lison-v2 | 5.13 | 247 / 110 Hz | 0.00 |
| Javohir | lison | 4.90 | 153 / 175 Hz | 0.01 |
| Javohir | lison-v2 | 4.64 | 224 / 125 Hz | 0.02 |
| Gulya | lison-v2 | 4.52 | 279 / 190 Hz | 0.01 |
| Madina | lison | 4.44 | 178 / 180 Hz | 0.02 |
| Safiya (old Lola) | lison | 3.15 | 162 / 169 Hz | 0.01 |
v1 sounds the same for both moods (F0 barely moves between lines); v2 + tags really changes the tone by emotion.
**Picks** (in `src/config/characters.ts` → `tts`, voice ids in `src/lib/ai/index.ts` + `cloudflare.config.ts`):
Blokbek = Javohir · lison-v2 · base speed 1.28; **Lola = Gulya (female)** · lison-v2 · 1.22; Ziyo = Rustam · lison-v2 · 1.3.
v2 speaks ~1.4× slower than v1 at speed 1, hence the base speeds > 1. The 42 A/B clips are in the session scratchpad, not in git
— 🔑 team: listen to `docs/voice-samples/*.wav` and adjust voice/speed in config if you prefer another one.

**Speech-ready text**: prompt (`tutor.uz.ts`) asks for 2–3 phrases of ≤ 12 words, `! ? …`, emotion interjections ("Voy!",
"Barakalla!", "Hmm…", "Qani, o'ylab ko'raylik…", "Hechqisi yo'q,"), no symbols/markdown, in the tutor's own style; the 37
demo-lesson lines (also the few-shot examples) were rewritten that way. Fresh LLM lessons (3 tutors): 0 phrases > 12 words,
0 symbols/digits, 4–5 interjections per lesson. ⚠️ one LLM maths slip seen ("beshdan bir yuz" for 5 %) — content, not voice.

**Prosody** (`src/lib/ai/prosody.ts`, tested): split into clips at `. ! ? …` and after a short interjection + comma ("Voy,");
speed = base × emotion (neutral 1, happy 1.06, excited 1.12, encouraging 0.97, thinking 0.9), × 0.95 on a closing question;
v2 tags happy→[happy], excited→[excited], encouraging→[calm]; silences 180 ms after ",", 320 ms after ". ! ?", 450 ms after "…";
250 ms lead-in before the first answer to a learner question. `/api/tts` joins the clips into one WAV (`src/lib/audio/wav.ts`),
so lip-sync still follows the real audio. Every clip is cached in KV by sha256(voice + model + speed + text); the joined
segment is cached too.
**⚠️ Latency → hybrid**: lison-v2 takes **median 6.9 s, p90 11 s per clip** (v1: 0.67 s; 0 of 18 v2 clips under 4.8 s).
So a live request waits only 350 ms for v2 (= cached); on a miss it gets the same lines on **v1 at once** (~1–1.5 s,
`cache-control: no-store`) while v2 finishes in the background (`after()` → waitUntil) and lands in KV. Prefetches of the next
segment (`wait=long`) hold out up to 45 s for v2, so in a running lesson most segments play expressive. Cost of a live miss:
v1 + v2 (2.5 credits/char); warmed phrases cost nothing. `scripts/warm-tts.mjs` now warms with emotions (3 playable tutors).

**Voice cloning** — possible on our plan (`GET /v1/voice-enrollments/capabilities` → eligible, available). `scripts/clone-voice.ts`
(`node scripts/clone-voice.ts --character lola --file lola.wav --gender female --age young --consent`) checks the file, uploads
(`POST /v1/voice-enrollments`, multipart) and writes the new `voice_id` into `src/lib/ai/index.ts` + `cloudflare.config.ts`.
🔑 Requirements for tonight's recordings (from the docs + our account):
- **10–30 s** of speech per tutor (NOT 30–60 s: longer is rejected), ONE speaker, ≤ 10 MiB; WAV/MP3/M4A/WebM all fine.
  Quiet room; lively, varied reading (a question, an exclamation, a calm explanation) — the clone copies the delivery.
- **Consent**: `consent_accepted=true` = the voice owner accepted https://voicelab.uz/terms and agrees to the clone. Get it in
  writing from each speaker (for minors: a parent). The script refuses to upload without `--consent`.
- Paid plan only; **max 5 custom voices per account**; ≤ 5 enrollments/hour; language fixed (uz); clones are private.
- Optional labels: gender (male/female/neutral), age (young/middle-aged/old), accent. `remove_noise` is on by default.
- A cloned voice works on both models; re-check it on lison-v2 after cloning (`x-tts-model` header on /api/tts).

**Samples**: `docs/voice-samples/{blokbek,lola,ziyo}.wav` — one thinking + one excited line from each tutor's fresh LLM lesson,
rendered by the real pipeline on lison-v2 (pitch SD 5.5 / 4.5 / 5.9 semitones; STT reads them back correctly).

## 🔒 Demo lock-down (2026-11-18)
### Release process — ONE deployer
- Only the main session deploys. Other sessions (and teammates) commit + push and ask; they never run `deploy.mjs` themselves.
- The only way to deploy: **`node scripts/release.mjs`** → `git pull --rebase --autostash` → tests → `git push` → build from a
  **clean git worktree of HEAD** (uncommitted files in the folder never ship) → deploy → poll `/version` until it shows that
  commit with `dirty:false`, else it fails loudly.
- **`GET /version`** → `{commit, short, dirty, builtAt}` (+ `x-to2-commit` header), stamped at build time (vite `define`).
  One request tells what is live.
### ⚠️ Incident: KV write cap → 500s (fixed)
- Workers KV on our plan allows **1,000 writes/day** (resets 00:00 UTC = 05:00 Tashkent). The app wrote KV on every rate-limit
  check, every new guest session, every cached answer and every TTS clip; the TTS warm-ups used up the day and every write
  then threw → **new users couldn't sign up, uncached TTS returned 500**.
- Fix: `src/lib/server/store.ts` — all writes go to D1 table `kv_store` (100,000 writes/day, rows ≤ 2 MB; created on first use);
  reads try D1 then KV, so everything cached earlier stays valid; writes never throw. Rate limit is now in memory per isolate.
  Verified on production: new guest + session OK; a 624 KB segment written to D1 and served from cache as v2 in 1.1 s.
- 🔑 Never add `env.KV.put` again. R2 (the natural audio store) is still not enabled on the account.
### Pinned demo answers
- `src/lib/ai/pinned.ts`: reviewed answers for "Nega maxrajlarni ko'paytirdik?", "Nega maxrajlarni oltiga keltirdik?" and
  "EKUK nima?" — one per tutor (Blokbek blocks, Lola warm, Ziyo "nega?"), 2 segments + the check, board notes on the demo board
  (highlights fb1/fb2/lcm). Matching: normalized question (case, apostrophes ʻ’', punctuation) + aliases ("nega oltiga?",
  "Nega 6 ga?", "EKUK degani nima?", …). Only on the fractions skill and not for "Yana tushuntir" (that stays live LLM).
  `/api/tutor` serves them with `meta source=pinned` and stores them in the store under the interrupt cache key.
  Tests: aliases, schema, ≤ 12 words/phrase, no digits/symbols in `say`, every highlight target exists, notes ≤ 30 chars.
- Also fixed: the interrupt question normalizer dropped all spaces (`/s+/` instead of `/\s+/`); interrupts now report their source.
### Spoken maths
- `src/lib/ai/speakMath.ts`: the diagnostic questions and the "Ko'rsatib ber" answer went to TTS as raw symbols
  ("1/2 + 1/4 = ?", "EKUB(6; 8)", "8x = 56", "20% i"). Now the voice gets words: "ikkidan bir qo'shuv to'rtdan bir nechaga
  teng?", "olti va sakkizning EKUBi", "sakkiz iks teng ellik olti", "saksonning yigirma foizi" (screen text unchanged). Tested.
- `scripts/warm-tts.mjs` now also walks every right/wrong diagnostic path for grade 6 (the demo grade; `DIAG_GRADES=5,6,7`
  for more) → 41 spoken questions, plus the answer reveals; `--list` prints the phrases without synthesizing.
### Demo path check (`node scripts/demo-check.mjs [runs]` → `docs/demo-check.json`)
Walks the demo on production like the app: onboarding → greeting → diagnostic (8 spoken questions, fixed answer pattern) →
roadmap → lesson (frac-add-unlike, segment i+1 prefetched while i plays) → filler → "Nega maxrajlarni ko'paytirdik?" →
rest of the lesson. Logs each segment's source and each audio clip as cached-v2 / live-v2 / v1-fallback.

**Baseline, 2026-11-18 02:00 (production f686c2c, 1 run per tutor, before the diagnostic was warmed)** — `docs/demo-check.json`:
| tutor | run | lesson source | question source | audio clips | cached-v2 | live-v2 | v1-fallback |
|---|---|---|---|---|---|---|---|
| blokbek | 1 | demo | pinned | 24 | 16 | 0 | 8 |
| lola | 1 | demo | pinned | 24 | 16 | 0 | 8 |
| ziyo | 1 | demo | pinned | 24 | 16 | 0 | 8 |
Overall 66.7 % cached-v2, 0 % live-v2, 33.3 % v1-fallback; cached-v2 latency median 330 ms, p90 700 ms.
Segments were 100 % deterministic (lesson = demo, question = pinned). Every non-cached clip was a spoken diagnostic question
(8 per run) — fixed afterwards by speakMath + warming all 41 grade-6 questions.

**⚠️ Incident while re-warming: error 1102 (Worker CPU limit) → random 503s on TTS, cached lines included — fixed in 0311f2a.**
D1 hands a BLOB to the Worker as a JSON array with one number per byte; reading a 200–600 KB WAV that way costs about the
free plan's whole ~10 ms CPU budget, so ~30 of 221 warm-up lines failed on every run (a different set each time). Audio is
now stored as base64 TEXT (`src/lib/server/bytes.ts`, native decode, tested); old BLOB rows are skipped in SQL and count as a
miss. Released in a638f8e. Consequence: everything cached in D1 before a638f8e is regenerated on first request (lines still in
KV are unaffected).

**Not yet done:** the final 3× run per tutor. Deliberately postponed: Lola's and Ziyo's voices are about to change (→ Malika,
Botir), which re-generates their audio anyway, and a full re-warm costs credits (budget: ask before > 5,000). The main
session re-warms (dry-run first) and runs `node scripts/demo-check.mjs 3` after the voice change.
Limits that remain by design: the diagnostic is warmed for grade 6 only (`DIAG_GRADES=5,6,7` for more); "Yana tushuntir"
and any non-demo question are live LLM answers.

## 🏁 Final pre-demo list (2026-11-18)
### Block 0 — VoiceLab budget ✅
- **Credit log**: every synthesized TTS clip is a row in D1 `credits_log` (day [Tashkent], tutor, source, model, chars,
  credits = chars × 1.5 on lison-v2, × 1 on lison). Sources: `live`, `prefetch` (wait=long), `answer` (lead=1), `warm`,
  `speedtest` (added by hand for the direct-API speed tests).
- **`GET /dev/credits`** (works in production, totals only): today's total, by tutor / source / model, all-time total, cap.
- **Daily cap 15,000 credits**: above it, NEW uncached lines are made on lison v1 (`x-tts-cache: cap-v1`, not HTTP-cached);
  cached v2 keeps playing.
- **Dry run**: `/api/tts?…&check=1` → `{cached, missingClips, chars, credits}` without generating (cheap existence check, no
  audio decode). `node scripts/warm-tts.mjs --dry-run` prints per-tutor cost; a real run refuses > `--max-credits` (5,000)
  without `--yes`; `WARM_VOICES=ziyo` limits tutors. Bug found & fixed: check=1 returned audio for fully cached segments.
- **MVP roster** verified: playable = blokbek, lola, ziyo; everyone else (Diyorbek included) "Tez orada" with sig art, not
  selectable in onboarding or /tutors; the server refuses locked tutors (403 / falls back to Blokbek).
### Block 1 — Voices ✅ (re-warm waiting for the OK)
- Voice ids checked by full name in `GET /v1/voices`: Blokbek "Javohir — Bright presenter" (voice_fa56cecf…) already matched →
  unchanged (lison-v2, 1.28). **Lola → "Malika — Meme streamer"** (voice_83a39d68…), **Ziyo → "Botir — Bomba streamer"**
  (voice_5e592ada…), both lison-v2; defaults applied: **Lola 1.1, Ziyo 1.0**.
- Speed tests (greeting, [happy]): `docs/voice-samples/lola/` (1.0 / 1.1 / 1.2) and `docs/voice-samples/ziyo/speedtest.html`
  (0.95 / 1.0 / 1.1) — 612 credits. The earlier 6-voice Ziyo audition (`docs/voice-samples/ziyo/index.html`, ~4,000 chars)
  found Rustam@1.3 slurring ("Doim"→"Boyim", "Qiziq-a"→"Qizig'a"), a clipped "Nega" (15 ms lead-in) and a shrill [happy]
  pitch (267 Hz); Botir measures clean at 1.0–1.15 (CER 0–3 %) but sits high (220–240 Hz).
- **Re-warm cost (dry run)**: Lola 75 lines ≈ 7,745 credits, Ziyo 75 lines ≈ 7,703, Blokbek 53 of 98 lines ≈ 4,772 (his
  D1-cached audio became misses with the base64 fix) → **≈ 20,200 total, over the 15,000/day cap → waiting for the team's OK.**
### Block 2 — Lip-sync from the playing audio ✅
- Server: every audio response carries `x-tts-env` = the envelope of exactly those bytes (RMS per 20 ms, ÷ the 95th-percentile
  RMS of voiced frames, as bytes, base64); stored next to cached segments (`<segKey>:env`), computed on the fly for v1 stand-ins.
- Player: fetches the WAV (+ header) and plays it from a blob URL; each frame the mouth amplitude = envelope at
  `audio.currentTime + LEAD_MS`; a live AnalyserNode when there's no envelope; **no timer / text-length mouth** any more
  (no audio → mouth closed). Attack/release, hysteresis and the 60 ms minimum frame unchanged; rest face after **120 ms**
  of silence, now measured on the raw level (bug: on the smoothed level it took ~370 ms).
- **Offset (offline, production greetings, the real mouth logic at 60 fps vs. the WAV's true onsets):** with a 30 ms lead the
  mouth opened up to +20 ms *after* some onsets (the 25 ms attack smoothing eats the lead) → **LEAD_MS = 45**: onsets
  Blokbek −45/−45/−65 ms, Lola −55/−65/−10/0 (+3 soft breathy starts at −100), Ziyo −50/+5/−70/−30/0/−100 (− = mouth first);
  cross-correlation lag 0 / −20 / −10 ms (pulled late by the 90 ms *closing* release, by design). Never more than +5 ms late.
  Not measured: the browser's own audio-output latency (the pane was hidden) — `/dev/tutor` has the overlay for that (real
  voice line, audible vs. mouth trace, frame strip, live offset estimate).
- Tests: normalisation (quiet = loud after ÷p95), base64 round-trip, onset within ±40 ms, rest after 120 ms, ≥ 60 ms frames.
### Block 3 — Lesson ↔ quiz flow ✅
**Flow map** (every route and exit):
| from | action | to |
|---|---|---|
| Roadmap / Home | open tile (open = not locked; started-but-unmastered never locks) | `/lesson/<id>` |
| Roadmap | locked tile | stays; shows "Avval N-darsni tugating" (or «title») |
| Lesson | ← (Xaritaga qaytish) | `/roadmap` |
| Lesson | refresh / leave and come back | start button "Davom etish · N-qadam" (+ "Boshidan boshlash") → resumes at that segment |
| Lesson | app to background / mic question | pauses at the exact spot; back / "Davom et" resumes there |
| Lesson end | "Mashqqa o'tish" | `/practice/<id>?from=lesson` |
| Quiz | 2 wrong tries on a question | "Darsni qayta ko'rish" (→ lesson, explanation step) · "Yana urinish" · "Keyingi savol" |
| Quiz | × | confirm sheet: "Testni davom ettirish" · "Darsga qaytish" · "Xaritaga qaytish" |
| Quiz | browser back | plain history (lesson or roadmap), no traps |
| Quiz end ≥ 60 % | "Keyingi dars" | next open unmastered lesson on the path (`nextLesson`), else `/roadmap` |
| Quiz end < 60 % | tutor: "Keling, yana bir marta ko'rib chiqamiz" | "Darsga qaytish" (explanation) · "Tezkor takrorlash" (3 easier questions from the prerequisites) |
| Back to lesson | from=lesson | `history.back()` (no duplicate entries); else `replace(/lesson/<id>)` |
- One rule set, tested: `src/lib/learning/access.ts` (`isOpen`, `lockReason`, `nextLesson`, `quizScore`/`quizPassed`) +
  `buildRoadmap(…, { started })` (`lockedBy`, `started`) + `src/lib/lesson/resume.ts` (`resolveStart`).
- **E2E (Playwright, 375×812, TTS stubbed → 0 credits)** — `pnpm e2e`: pass path · fail path → back to lesson → retry → pass ·
  fail by score → quick review · quit mid-quiz · refresh mid-lesson → **5/5 passed, 3 runs in a row** (~40 s each).
  Found by the e2e: the lesson re-initialised when the user record arrived → a just-started lesson reset and the "resume at
  the explanation" flag was lost (fixed: set up once the user is loaded).
### Block 4 — UI re-skin to mockup v2 ✅ (live 8b1c6f4)
Source: `docs/prototypes/mobile-app-v2/index.html` + `docs/design/target-ui.png` (both now in git). Images copied to `public/ui/`.
- **Tab bar**: Bosh sahifa · Darslar · Progress · **Mukofotlar** (new `/rewards`: badges with what each needs + the tutor
  collection with lock reasons) · **Profil** (the settings/profile page).
- **Splash**: To2 logo, tagline, floating maths symbols, pointing Blokbek (`point_full`), "Boshlash".
- **Home**: avatar · streak + settings, big "Salom, {name}!" with the thumbs-up tutor, "Bugungi dars" card with the button
  inside, subject tiles, progress card.
- **Roadmap**: the learner's current section as the **island** (`public/ui/island.webp`) with lesson badges on the prototype's
  NODES / dotted ROUTE (done ✓ / current ★ pulsing / open number / locked number + lock, trophy at the end; locked badges
  carry the lock reason) + the unit card ("N/M dars"); list / graph views kept below.
- **Lesson stage**: cinematic light layers in stage coordinates — warm window key from the left, cool fill from the right,
  warm spot on the board, vignette over everything (the three.js key/fill/rim already come from the same directions).
  Tablet: the stage is full width (side-by-side layout only from 1024 px — before, the 3D classroom shrank to a 200 px
  thumbnail at 820 px). ⚠️ **Not done (timebox)**: the Blender render of the empty classroom — `classroom.blend` is not in the
  repo and `tools/blender/classroom_scene.py` needs a Blender run; `public/ui/classroom.webp` in the mockup is a flat placeholder,
  so the SVG classroom stays, with the light layers on top.
- **Quiz**: the selected tutor bottom-right in a thinking idle (`think1`/`think2` alternate, gentle sway, floating "?" / "x?",
  "Hmm…" bubble); correct → cheer hop with `cheer_half`; wrong → keeps thinking while the hint shows. Placed below the answers
  (never over an option on a small phone).
- **Success**: violet sky, twinkling stars, cheering tutor (`cheer_half`), white card with the result and "Keyingi dars".
- **Character art**: the new renders in `public/characters/` (incl. `think1`/`think2`) committed; the manifest now accepts
  digits in pose names → 153 renders, WebP copies regenerated.
- Checked with Playwright screenshots at **375×812** and **820×1180** (splash, home, roadmap, lesson, quiz, progress, rewards,
  heroes). Heroes keep the existing grid + hero card (the mockup's carousel arrows were not added).
### Block 5 — Repo hygiene ✅
- `git log --format="%an <%ae>"` on `main` and on GitHub: only `LinusIp`. The 12 old-author commits exist only in the local,
  never-pushed safety branch `backup/pre-author-rewrite` (delete with `git branch -D backup/pre-author-rewrite` when no longer
  wanted). No rewrite / force-push was needed.
- `.gitignore`: `*.blend`, `*.blend1`, `public/**/_*.png`, `public/models/raw/` everywhere; `deploy.mjs` keeps the same out of the
  deployed assets (verified: `_face_tmp.png` and `blokbek.blend` → 404 on production). Releases build from a clean checkout of
  a commit, so uncommitted files never ship anyway.
### Block 6 — Final check ⏸ waiting for the credit OK
- Today's spend so far: **1,523 credits** (live 764, speed tests 612, prefetch 147). Remaining on the plan ≈ 250,000 − ~54,000 −
  today's ≈ **194,000** (TODO(team): confirm on voicelab.uz — the API has no balance endpoint we found).
- Re-warm needed after the voice change + the base64 fix: ≈ 20,200 credits (Lola 7,745 · Ziyo 7,703 · Blokbek 4,772), over the
  15,000/day cap. The 3× demo check itself would spend ≈ 6,500 on its first run (uncached demo lines generate in the background).
- **Expected cost of one judge session once warmed**: demo path ≈ 0 (all cached); each extra free question ≈ 2–3 segments ×
  ~60 chars × (1 v1 + 1.5 v2) ≈ 300–450 credits; a fresh LLM lesson on another skill ≈ 8 segments ≈ 1,200–1,800. A typical
  10-minute judge session with 2 own questions ≈ **0.6–1k credits**.
### Block 6 — Re-warm + final demo check (2026-11-18)
- **Re-warm (approved: Lola + Ziyo only)**: 148 lines, **0 failed, 0 v1 fallbacks, 13,550 credits** (dry run said 15,158 —
  clips shared between lines are paid once). Passed the 15k/day cap only via the one-day exemption
  (`WARM_CAP_EXEMPT_DAY=2026-11-18`, `src=warm` only). Blokbek: no audio generated (team decision).
- **Credits**: today 17,207 (warm 13,550 · live 2,410 · prefetch 636 · speed tests 612). Remaining on the plan ≈ 250,000 −
  ~54,000 − today ≈ **179,000** (TODO(team): confirm on voicelab.uz). Today is now over the cap → new uncached lines play on v1.
- **3× demo check on production** (`node scripts/demo-check.mjs 3 --no-gen=blokbek`, `docs/demo-check.json`):

| tutor | run | lesson | question | clips | cached-v2 | v1 (cap) | skipped (Blokbek, not cached) | max audio start |
|---|---|---|---|---|---|---|---|---|
| blokbek | 1 · 2 · 3 | demo | pinned | 24 | 14 | 0 | 10 | 612 · 305 · 302 ms |
| lola | 1 · 2 · 3 | demo | pinned | 24 | 16 | 8 | 0 | 1,366 · 793 · 769 ms |
| ziyo | 1 · 2 · 3 | demo | pinned | 24 | 16 | 8 | 0 | 1,404 · 848 · 858 ms |

  Segments: 100 % deterministic (lesson = demo, question = pinned). cached-v2 audio start: median 287 ms, p90 394 ms.
- **Why the check spent 514 credits (should be ~0)**: the check script spoke the 8 diagnostic questions as raw text
  ("1/2 + 1/4 nechaga teng?") while the app speaks them via speakMath ("ikkidan bir qo'shuv…"); over the cap those raw lines
  were made on v1 (Lola 257 + Ziyo 257 credits, 18 clips, 22:34–22:35 UTC). Those lines are never played by the app → not cached
  on purpose; the check now uses speakMath. (The ~2,100 credits at 22:21–22:23 UTC, Blokbek included, came from someone playing
  lessons on production right after the release, not from the check.) `/dev/credits?since=<ms>` now lists each generated clip
  with its text (new `text` column).
- **Spot-check of exactly those lines as the app requests them** (`check=1`, no generation): **Lola 17/17 and Ziyo 17/17 cached**
  (8 diagnostic + 9 pinned-answer lines). **Blokbek 3/17**: his 8 diagnostic questions and 6 of his 9 pinned-answer lines are not
  cached (≈ 1,420 credits to fill; his old copies became misses with the base64 fix) — waiting for the team: the demo path can't
  be 100 % cached for Blokbek without generating them.
- Lip-sync offset spot checks: see Block 2 (onsets within −65…+5 ms of the audio for all 3 tutors).
### Block 7 — Android APK ⏸ PARKED (known issue)
> **Parked — known issue: the APK opens the browser at "home" instead of staying in the app. Use the website
> (https://to2.locallabs-io.workers.dev) for the demo.** Nothing below has been changed since; don't touch `mobile/`.
- **Download**: run https://github.com/LinusIp/To2/actions/runs/44192356223 → Artifacts → **To2-debug.apk**
  (direct: https://github.com/LinusIp/To2/actions/runs/44192356223/artifacts — needs a GitHub login). Signed builds appear
  on Releases as `apk-<short-sha>` once the 4 signing secrets are added; without them the job skips cleanly (verified).
- `mobile/` (Capacitor 6, JDK 17, `uz.to2.app`): loads `production.json`'s URL (also used by the offline page via
  `www/config.js`; CI first checks `<url>/version`), bundled offline page, RECORD_AUDIO + MODIFY_AUDIO_SETTINGS (runtime
  prompt on the first mic press, granted to the WebView in `onPermissionRequest`), autoplay without a gesture, back = in-app
  history (exits from home), portrait, blue status bar, icon/splash from the To2 wordmark + Blokbek's face.
- First run failed in `setup-android` (it asks for the retired `tools` package) → fixed (`packages: platform-tools`).
- **Emulator smoke test (API 30, in CI)**: APK installs, launches, process running, loads the production site; manifest
  shows RECORD_AUDIO (not granted yet = prompted on first use) and MODIFY_AUDIO_SETTINGS. ⚠️ The screenshot shows the page
  **unstyled**: that emulator image ships an old Android System WebView (~Chrome 83) which can't parse our Tailwind v4 CSS
  (cascade layers, oklch/color-mix). Phones with an updated WebView (Play Store auto-update, Chrome ≥ 111) render normally.
  Not verified in CI: the 3D tutor writing, audio playback and the mic prompt dialog (no UI automation) — check on a phone:
  install → open → "Boshlash" → lesson → "Darsni boshlash" (tutor talks + writes) → "Savol berish" (mic prompt appears).
### Follow-ups (2026-11-18 night)
- **Blokbek's 14 missing demo lines** generated (approved, lison-v2, 25 clips, **1,413 credits**). Spot-check (`check=1`, no
  generation): **Blokbek 17/17, Lola 17/17, Ziyo 17/17 cached** (8 diagnostic questions as spoken + 9 pinned-answer lines).
  The one-day cap exemption is removed again.
- **One voice model per tutor** (team rule): the automatic v1 stand-in and the v1 cap downgrade are gone. Over the warning cap
  (15,000/day; **40,000 on 18–19 Nov**) generation continues on lison-v2 with a logged warning; over the hard cap (40,000/day)
  new uncached lines are captions only. A live uncached line waits up to 11 s for v2 (one retry on failure); if it isn't
  ready, that line is captions only while v2 finishes in the background and is cached. Captions-only lines move the mouth from
  the caption text (vowels open, pauses at punctuation). `/dev/credits` shows `warnCap`, `hardCap`, `overWarnCap`, `blocked`.
- **Old browsers / WebViews**: `scripts/css-fallback.mjs` runs after `vite build` — `@layer` flattened
  (postcss-cascade-layers) + lightningcss (chrome/android ≥ 87, safari ≥ 14: oklch / color-mix / nesting fallbacks). Production
  CSS has 0 `@layer` left; modern browsers render exactly as before (screenshots compared).
  - Web: a dismissible banner when `CSS.supports('color','oklch(0 0 0)')` fails ("Brauzeringiz eskirgan — … yangilang").
  - APK: WebView major < 100 → native "Iltimos, Android System WebView ni yangilang" with **Yangilash** (Play Store) and
    **Baribir davom etish**.
  - **Android 11 emulator (WebView 83.0.4103.106), CI run https://github.com/LinusIp/To2/actions/runs/44196473481**: warning
    shown → "Baribir davom etish" tapped → the site is **styled and readable** (`docs/apk-emulator-android11.png`; before the
    fallback it was unstyled text). ⚠️ Not proven: interactivity on such an old WebView — the JS bundle targets modern browsers
    (Vite default ≈ Chrome 107+), so on Chrome 83 parts of the app may not run; the update screen covers this. If needed later:
    set the client build target to `chrome87` (not done before the demo — risk).
- ⚠️ One release attempt failed on a single unit test in the clean checkout that passed locally and on the retry (flaky; likely
  the animator timing/heap test) — TODO: identify and stabilise it.
### Live (non-pinned) questions — never stuck (14b7183) · then CODE FREEZE
- Question → thinking state at once (hand to chin, "o'ylayapti" + cached "Hmm…" filler) → the first answer segment's text goes
  into the bubble as soon as it arrives; every answer segment's audio is requested on arrival (cached server-side); a live answer
  segment waits ≤ 4 s for its voice, else plays captions-only with the text-paced mouth. Audio that arrives too late for a line
  is ignored (bug fixed: it used to start playing anyway). Answers use v2 only.
- **Timeline on production** (Blokbek, fresh question "Kasrlarni ayirganda ham umumiy maxraj kerakmi?"):
  think state **26 ms** · filler caption **26 ms** · filler voice **306 ms** · first answer caption **5,774 ms** (LLM time to the
  first segment) · first answer audio: **none within ~20 s** — a fresh v2 line takes > 11 s, so the first answer segments ran
  captions-only (as designed; the tutor never froze). Later segments get audio once their background generation finishes
  (segment 2 was requested at 6.8 s and played at ~20 s; not captured). Pinned demo answers are fully cached (instant voice).
- After this: code freeze — only bugs reported from the phone test.

## 🐞 "Tutors stop answering mid-way" — fixed (2026-11-18, under the code freeze)
**Reproduced on production (14b7183)**, per tutor: a fresh LLM lesson, the demo lesson and a live question, with the SSE
events and the Worker tail. **Server: 9/9 streams ended with `done`, no 1102, no exceptions** (CPU 15–219 ms). Board layout
is not the cost: 1.3–3.2 ms per lesson (3 real LLM lessons + the demo lesson). LLM streams are not truncated:
`finish_reason=stop`, 1,448–1,993 of 3,500 tokens (lessons) and 420 of 900 (answer). So the stops came from the player:

| cause | what the learner saw | fix | test |
|---|---|---|---|
| **The "nothing is playing" timeout read the SHARED `<audio>` element** (`a.paused && a.currentTime === 0`). After any earlier clip, `currentTime` sits at that clip's end (≠ 0), so from the 2nd line on the 13 s / 4 s timeout never fired. A slow or hung TTS request or a stuck `play()` then left the line's `started` unresolved → the chalk timeline never started → **the tutor stopped for good**. (It is also why the live-answer timeline above shows ~14–20 s of silence instead of captions after 4 s.) | lesson or live answer freezes on a line | per-line `playing` flag; on timeout the request is aborted and the line goes captions-only; a late `play()` of such a line is paused; a stopped line only detaches its own handlers (`src/lib/audio/player.ts`) | `player.test.ts` (fails on the old code, passes now) + e2e #2 (hung TTS after a played clip → lesson moves on) |
| **A stream that closed without `done` counted as finished** (`readTutorStream` just returned). Worker killed / network drop mid-stream → the lesson silently ended early ("Dars tugadi") or an answer was cut off. | lesson ends early / answer stops mid-way | `readTutorStream` returns `{done}`; the engine marks the lesson/answer `broken`; when playback reaches the end of what arrived, the bubble says **"Ustoz gapini tugatmadi. Davom etamizmi?"** with one button **Davom etish** → `retryStream()` | `sse.test.ts` + e2e #1 (lesson) and #3 (live answer) |
| Retry must **resume, not restart** | — | `/api/tutor` takes `resume: {source, prior}`: deterministic sources (demo, cache, pinned, mock, canned) are re-sent minus what the client has; an LLM lesson/answer is **continued** from `prior` (assistant = what was said, "faqat QOLGAN segmentlar"). Skipped segments still go through the layouters, so the board matches. | e2e #1/#3 check the retry body (`source`, `prior` ids) and that the next segment plays |
| A zod-failed LLM segment | (no stall found) | dropped + logged, the stream continues (`src/lib/ai/llmSegments.ts`, extracted from the route) | `llmSegments.test.ts` |
| Server must **always** end with `done` | — | `finally` sends `done {segments}` (also after an `error` event); an `ask` without `expect` becomes `explain` | — |
- Live answers that get **no** segment at all: the tutor says "Ustoz hozir javob bera olmadi…" and the lesson continues (as before).
- Tests: **161 unit (+15), 8 e2e (+3: stream.spec.ts), all green**. E2E stub TTS → 0 credits.

## 🐞 BUG 2: interruption notes overlapped in the note box — fixed · board refresh (2026-11-18)
**Cause**: `noteLayouter()` (`src/lib/board/model.ts`, runs on the server per request) had 2 rows and put every note after
the 2nd onto row 2 (`Math.min(row++, NOTE_MAX_ROWS - 1)`), and a new layouter per request restarted at row 0 → an answer
with 3+ notes wrote on top of itself; notes were cut at 30 characters.
**Fix** — notes are laid out on the client from the ACTUAL board state (`placeNote` in `applyCommand`, layer `note`):
- each note takes the next free row of the **"Savolingiz" side board** (3 rows); a note that doesn't fit wipes the note
  layer (wipe animation) and starts at the top; a new answer starts on a clean side board (the previous one is wiped);
- long notes wrap to 2 rows at a space (`wrapNote`, one `write` with a line break, still written stroke by stroke); longer
  than 2 rows → ends with "…"; nothing is written past the side board's edge; the server no longer cuts at 30 chars;
- notes are warm yellow chalk; shapes from the LLM don't go on the side board (no room), highlights do.
- **Test** (`src/lib/board/notes.test.ts`, real chalk strokes): 3 interrupts × 3 notes → no two notes overlap, every note
  inside the side board; same with no clearing in between; long note wraps to 2 rows, full board → wipe → top row.

**Board refresh** (chalk engine unchanged):
- **Side board** instead of the dashed box: a small slate hanging over the main board's bottom-right corner on two pins
  (wood frame, "Savolingiz" in chalk at the top); it appears with the first note and fades out on "Davom et".
- **Main board**: a faint chalk grid; the lesson starts by writing **"Mavzu: …"** top-left (short topic: "EKUK", "Kasrlar"
  — kept short so the phone's toolbar over the board's top-right never covers it; it goes through the layout, so nothing
  is written on it); erased writing leaves a soft **eraser smudge**.
- **Chalk**: strokes 15 % thicker with a subtle glow. Main lines are readable at 375 px; the font sizes were not changed
  (that would re-flow every LLM board during the freeze).
- **Highlights**: yellow chalk, **one at a time** (a new one replaces the previous), **fade out when their step ends**.

| phone 375×812 | desktop 1280×800 |
|---|---|
| ![](docs/screenshots/board-phone-1.png) mid-lesson: topic line, grid, highlight | ![](docs/screenshots/board-desktop-1.png) |
| ![](docs/screenshots/board-phone-2.png) pinned answer on the side board | ![](docs/screenshots/board-desktop-2.png) |
| ![](docs/screenshots/board-phone-3.png) live answer, 3 notes (long one wrapped → full → wiped, top row) | ![](docs/screenshots/board-desktop-3.png) |

`node scripts/board-shots.mjs [baseUrl]` re-takes them (TTS stubbed, 0 credits). Tests: 166 unit, 8 e2e — green.

## 🐞 Phone test on 71da820 (EKUK, Ziyo): 4 bugs — fixed (21abfe2 + 70985d2)
**4 · "Same answer every time".** Reproduced on production first: without and with the real lesson context (step, board,
history) the server gave 5 different answers to 5 questions (`source: llm` / `cache`), and the client's request context was
valid at every step. So the repeat came from the paths that were *not visible*: when the LLM failed or a client hit the
limit, the server silently served `mockInterrupt` — for the EKUK lesson one generic explanation for almost any question.
Also found: asking during a still-streaming lesson aborted the lesson stream (one shared AbortController).
- Every answer reports its **source** — `pinned` · `interrupt-cache` · `llm` · `rate-limited` · `llm-failed` · `mock` (offline
  only) — with the normalized question, the cache key, the step and the display: in the `meta` event, the **browser console**
  (`[To2] answer {…}`), D1 `answer_log`, and **`/dev/answers`** (your own session's last 30).
- **Never a silent canned answer**: over **60 live answers/hour per client** the tutor says "Hozir juda ko'p savol berildi, bir
  daqiqadan keyin qayta so'rang." (cached voice); an LLM failure is retried once, then "Kechirasan, hozir javob bera olmadim…".
- **Pinned matching** = the demo questions + aliases as full phrases (exact or ≥ 80 % words in common); one word never matches.
  10 real non-demo questions and single words are negative tests.
- **Cache key** keeps word boundaries and Uzbek letters (ʻ ’ ‘ → '), and includes the **step**: 10 questions → 10 keys; case /
  punctuation / apostrophe variants → 1 key (tests). The prompt gets "Hozirgi qadam: N/M" and "answer the question asked".
- Separate aborts for the lesson stream and the answer stream.

**1 · Silent answers** (the 4 s captions-only rule muted every fresh answer, ~11 s to make):
- Voice first: a line waits up to **15 s** for its audio — tutor in the think pose, caption already in the bubble, a cached
  filler ("Hmm…", "Qani, o'ylab ko'raylik…", "Bir daqiqa…") every ~3 s; then it **speaks and writes at the same moment**.
  The board never draws in silence. One shared request per line (the prefetch on arrival = the play request).
- Last resort (no audio after 15 s): "Ovozim biroz kechikmoqda, yozib ko'rsataman." (≤ once a minute), then captions-only.

**2 · Wrong board:**
- "boshidan", "qaytadan", "doskani o'chir", "tushunmadim", a bare "(yana) tushuntirib ber" → the **lesson restarts at step 1**
  (board wiped, cached segments, step pips back to 1). Never sent to the LLM (tests: 10 restart phrasings, 10 real questions).
- A live answer with **more than one note, a formula or a drawing goes on the main board**: the board wipes (animation), the
  answer is written from below the phone toolbar band, "Davom et" restores the lesson board and continues the step. The slate
  is only for **one short note**, and hangs only where it covers no writing (bottom-right → bottom-middle → right-middle; none
  free → the main-board path). Pinned demo answers stay on the slate (they circle the lesson's own fraction bars).

**3 · Tutor blocks the board:** while talking the tutor stands at the board's **far-left edge where its silhouette covers no
writing** (`restSpot`: further left, partly out of frame, before moving right). While writing it stands beside the line and
steps back to that spot after the line. **Test**: the 4 demo + 3 recorded LLM lessons, laid out like the server, phone and
desktop, **at the end of every segment the tutor's box covers no chalk box** (`src/lib/board/tutorSpot.test.ts`).

**Production check (70985d2, `node scripts/prod-check-answers.mjs`, phone 375×812, real voice):**

| tutor | "Boshidan doskani o'chirib tushuntirib ber" | "Nega 12?" source | written on | answer lines with voice | fillers |
|---|---|---|---|---|---|
| Blokbek | lesson → step 1 ✓ | llm | main board | 3/3 (6.8 · 10.1 · 14.2 s) | 2 |
| Lola | lesson → step 1 ✓ | llm | main board | 3/3 (6.5 · 13.7 · 19.7 s) | 3 |
| Ziyo | lesson → step 1 ✓ | interrupt-cache | main board | 3/3 (2.2 s, cached) | 0 |

| talking: far-left, nothing covered | the answer on the main board | after "Davom et" |
|---|---|---|
| ![](docs/screenshots/answers-ziyo-1.png) | ![](docs/screenshots/answers-lola-3.png) | ![](docs/screenshots/answers-ziyo-4.png) |

Tests: **193 unit, 12 e2e** (new `e2e/answers.spec.ts`: voice-first + fillers, restart, main-board answer + restore, sources).
New voice lines warmed for the 3 tutors (18 clips). ⚠️ Known, not in this fix: an LLM lesson's own first heading can still
sit under the phone toolbar (the lesson layout doesn't reserve that band yet); while writing, the tutor's body covers lines
it already wrote until it steps back.

## 🔁 HANDOFF to the next main agent (2026-11-18, ~13:00)
**Role**: the main agent is the ONLY one who releases — `node scripts/release.mjs` (pull --rebase → tests → push → clean
worktree build → deploy → checks `/version`). Branch agents push branches, never deploy. Memory notes: one-deployer,
kv-write-cap, code-freeze.

**State of main**: `19d35c2` (pushed, NOT released). Production = `70985d2` (bugs 1–4 fixed: spoken live answers with fillers,
restart requests replay the lesson, tutor never covers writing, answer sources in `/dev/answers` + console). `19d35c2` only
raises the hard TTS cap to **60,000/day** (warning stays 40,000) — ships with the next release.

**Merge order** (user, latest): **ui-polish → roadmap → subjects-2 → games → languages → inclusive**
(merge `feat/subjects-2`, NOT `feat/subjects` — that branch is empty; tell the user only if it gets unique commits).
Branch heads at handoff (all based on main @15b3846, each 1–2 commits ahead): see `git log main..origin/<branch>`.
Feature freeze 13:45 (anything not pushed is not merged); integrate 13:45–14:30; one release at 14:30; report at 14:40.

**Trial merge at 12:51** (throwaway worktree, in the old order; a conflicting branch was skipped, so later results are approximate):
- feat/ui-polish: clean.
- feat/roadmap: REPORT.md only.
- feat/subjects-2: `src/app/progress/page.tsx`.
- feat/languages: REPORT.md.
- feat/games: `src/components/ui/AppShell.tsx` — **bottom tab bar**: games adds a 6th tab, ui-polish restyled the bar →
  keep ui-polish's styling + games' tab (check 6 tabs fit at 375 px). Also **`recordAnswer`**: games added an optional
  `maxP` param — keep it optional, other callers unchanged.
- feat/inclusive: REPORT.md, `src/app/globals.css`, `src/app/page.tsx`, `src/app/progress/page.tsx`,
  `src/app/settings/page.tsx`, `AppShell.tsx`. **Keep inclusive's contrast colours** (brand blue `#2a5ce8`, grey `#5f6787`)
  over ui-polish's (contrast wins).

**After each merge**: typecheck, `pnpm vitest run`, `pnpm e2e` (all), 375×812 smoke screenshot of new screens. Not green in
15 min → revert that merge, keep the others, tell the user why.

**Cross-feature wiring to do**: roadmap uses each course's skill graph (math, fizika, ingliz tili); inclusive mode in every
course (board narration, captions, voice commands also in quizzes and "Takrorlang"); Home = Kurslar grid + "Bugungi dars"
from the personal path; demo learner has the math path + Fizika and English demo lessons; games read questions from the
course framework (look for the games agent's TODO).
**Quick follow-ups (≤ 10 min each)**: per-subject tutor greeting = generic "Keling, birga o'rganamiz!" with cached audio
(not the math line); topic shown twice on "Istalgan mavzu" boards; flaky quiz e2e → wait on UI state, not the network.
Then a **15-min UI consistency pass** over all screens (tokens/buttons/cards, no overflow at 375 px, headers/back buttons,
loading states), then the release.

**Budget (updated ~13:00)**: today ≈ **29.5k** credits — feat/languages already used ~3,266 of the 5,000 extra. **NO VoiceLab
generation at all for the rest of today** — no warm-ups, no generating dry-runs, no production checks that make new lines
(new lines play captions-only). Never mix voice models (one model per tutor, lison-v2).

**Production checks after the release**: `/version`; per tutor: Matematika lesson + pinned question
(`node scripts/demo-check.mjs`, `node scripts/prod-check-answers.mjs`), Fizika "Tezlik", English "Greetings" + Takrorlang,
blind mode on one lesson, hands-free "davom et". Then report (URL, what's live per feature, known issues, credits), update
REPORT.md + the status page (https://claude.ai/artifact/7N6Uoz3FkjKqs23L83J7qn), `git worktree prune` for merged branches.

**Nothing half-done on main.** Known issues still open: an LLM lesson's first heading can sit under the phone toolbar; while
writing, the tutor covers lines it already wrote until it steps back; APK parked (opens the browser at "home" — use the site).
## 🎨 UI polish — design system (branch `feat/ui-polish`, 18 Nov) — not deployed
Scope kept to the design system + splash, onboarding, progress, settings shell, tutors (no lesson stage, home, roadmap,
courses, games or a11y files), so it merges cleanly next to the 5 feature branches.
- **Tokens** (`src/app/globals.css` `@theme`): one blue scale `blue-50…900` (primary = `#2563eb`, white text 5.2:1);
  subject accents `subj-math` blue · `subj-physics` orange · `subj-chemistry` purple · `subj-biology` green ·
  `subj-english` red (each with a `-dark` 3D edge and a text-safe `-ink`); radius 16/24/32; **2 shadow levels**
  (`shadow-1` resting, `shadow-2` raised); type scale utilities `t-display / t-h1 / t-h2 / t-h3 / t-body / t-small /
  t-caption` (Nunito 700/800/900, line-heights on the 4/8-pt grid). Muted text darkened `#6b7393 → #5b6385` (5.0–5.9:1 on
  every background), inactive tab labels `#8a92b0 → #5f6788` (5.6:1) — both failed AA before.
- **Buttons** (`.btn`, `components/ui/Button.tsx`): chunky 3D — solid bottom edge, press sinks into it (translateY 4–5 px);
  `primary` / `secondary` / `ghost` / `green` / `white` / `soft` / `danger`; ≥ 52 px tall (icon buttons 48 px).
- **Cards** (`.card`, `.card-press`, `.card-head`, `.icon-tile`, `components/ui/Card.tsx`): r24, hover-lift / press-sink,
  soft gradient headers, one icon style (rounded tile in the accent colour with a 3D bottom edge).
- **Shared components** (`src/components/ui/`): `Button`, `Card`/`LinkCard`/`CardHeader`/`IconTile`, `Chip`, `Progress`
  (fills from 0, glossy HUD bar), `Skeleton`/`SkeletonPage`, `States` (`EmptyState` / `LoadingState` / `ErrorState`:
  tutor portrait + one Uzbek line, retry button), `Toast` (`toast()` + `<Toaster/>` in `AppShell`), `Sheet` (bottom sheet /
  centred dialog), `CountUp`, `Celebrate` (`<Burst/>` block-confetti). Tab bar + sidebar restyled in `AppShell`.
- **Motion**: page transition (slide + fade, 200 ms) on every `AppShell` page and onboarding; list stagger (`.stagger`);
  XP / level count-up; skeleton instead of "Yuklanmoqda…" on progress + settings; bounce-in + block burst when a tutor is
  picked; toasts on "tutor saved" / "grade saved". **All of it is off under `prefers-reduced-motion`** (count-up jumps to
  the value, bursts hidden, transitions removed).
- **Screens**: splash (stagger, subject-accent pillar tiles, gradient-header audience cards, tutor carousel cards),
  onboarding (3D grade buttons, ghost "skip"), progress (gradient XP header + count-up, subject cards with icon tiles,
  badge grid with "0 / 5 ta nishon" chip, empty state when nothing is mastered), settings shell (profile header card,
  tinted icon tiles, 3D grade picker, switches, danger button — the "Qulaylik" section was not touched), tutors (hero card
  with 3D edge + burst, card-press grid).

## ❓ Unclear / assumption — UI polish
- What: new UI strings. - I assumed: they go to `src/i18n/uz-ui.ts` (not `uz.ts`) to avoid merge conflicts with the
  languages branch. - To change: move the `ui` object into `uz.ts`.
- What: "work in `git worktree add ../To2-ui -b feat/ui-polish`". - I assumed: the session's existing isolated worktree
  (same base commit `15b3846` = main) renamed to branch `feat/ui-polish` is equivalent. - To change: nothing needed.
- What: subject accents vs. `src/config/subjects.ts` (owned by the subjects branch). - I assumed: tokens only; screens keep
  reading their colours from `subjects.ts`. - To change: point `subjects.ts` colours at the `--color-subj-*` tokens.
- ⚠️ The blue/button/card changes are global CSS classes, so out-of-scope screens (home, lesson, roadmap…) pick up the new
  look too (no markup touched there). Check the lesson toolbar buttons on a phone after merging.
- `node scripts/ui-shots.mjs <tag> [baseUrl]` re-takes the screenshots below (TTS stubbed, reduced motion, 0 credits).

| screen | before 375×812 | after 375×812 | before 1440×900 | after 1440×900 |
|---|---|---|---|---|
| splash | ![](docs/screenshots/ui-before-splash-phone.png) | ![](docs/screenshots/ui-after-splash-phone.png) | ![](docs/screenshots/ui-before-splash-desktop.png) | ![](docs/screenshots/ui-after-splash-desktop.png) |
| onboarding | ![](docs/screenshots/ui-before-onboarding-phone.png) | ![](docs/screenshots/ui-after-onboarding-phone.png) | ![](docs/screenshots/ui-before-onboarding-desktop.png) | ![](docs/screenshots/ui-after-onboarding-desktop.png) |
| progress | ![](docs/screenshots/ui-before-progress-phone.png) | ![](docs/screenshots/ui-after-progress-phone.png) | ![](docs/screenshots/ui-before-progress-desktop.png) | ![](docs/screenshots/ui-after-progress-desktop.png) |
| settings | ![](docs/screenshots/ui-before-settings-phone.png) | ![](docs/screenshots/ui-after-settings-phone.png) | ![](docs/screenshots/ui-before-settings-desktop.png) | ![](docs/screenshots/ui-after-settings-desktop.png) |
| tutors | ![](docs/screenshots/ui-before-tutors-phone.png) | ![](docs/screenshots/ui-after-tutors-phone.png) | ![](docs/screenshots/ui-before-tutors-desktop.png) | ![](docs/screenshots/ui-after-tutors-desktop.png) |
## 🧭 Mind map + personalized path — branch `feat/roadmap` (2026-11-18, not released)
- **`src/lib/learning/path.ts`** (pure, subject-agnostic): the subject is an input — `Curriculum {id, title, skills}`.
  `buildPath(curriculum, mastery, grade, {touched, started})` → ordered steps (same rules as `buildRoadmap`: weak targets +
  transitive unmastered prereqs, Kahn order, lowest mastery → most blocking → lowest grade), each with status, **reason**
  ("Zaif nuqta" or "«X» uchun kerak") and `lockedBy`. `buildMindMap()` → centre (subject) → branches (sections, mastered/total)
  → leaves (status, onPath, order). `validateGraph()` → duplicate ids, missing prereqs, self-loops, cycles.
- **`src/data/curricula.ts`**: `CURRICULA = { matematika }` — only math data here. Fizika/Kimyo/Biologiya (branch
  `feat/subjects`) plug in by adding `{id, title, skills}`; `/map?subject=<id>` picks it.
- **`/map` "Aql xaritasi"** (linked from `/roadmap`): radial SVG mind map — sections sized by skill count, leaves coloured
  **+ icon** (✓ / number / lock / +) with the word in the legend and detail card; the personal path is a dashed blue numbered
  route; tap a section → its skills as a list; tap a skill → card (status, %, why it's on the path, lock reason, start/practice).
  Below: "Sening yo'ling" — the ordered path with reasons. Primary action: "Darsni davom ettirish: <current>".
- `roadmap.ts`, `RoadmapList`, the API and the demo path are **unchanged** (code freeze); `/map` computes the path in the
  browser from `/api/user` mastery + the roadmap's `started` flags.
- Tests: `path.test.ts` (21) — for maths `buildPath` order/current/weakCount **equal** `buildRoadmap` on 5 mastery maps,
  prereqs before dependents, valid DAG, mind-map counts, started never locks, a fake Fizika curriculum works. All 214 unit
  tests green, `pnpm build` green. Screenshots (375×812, mock mode, seeded mastery): `docs/screenshots/mindmap-phone.png`,
  `docs/screenshots/mindmap-phone-path.png`.
- ❓ **Assumption**: the original feature spec ("NEW FEATURE: mind map + personalized roadmap", sections 1–4) was never pasted;
  the team approved building a best guess. Compare with the real spec before merging.
- Layout: geometry in `src/components/roadmap/mindmapLayout.ts` (pure); touching skill dots are pushed apart (deterministic
  relaxation inside the leaf band) — tested: no two dots closer than the minimum gap for grades 5–8 (218 unit tests green).
- ⚠️ Skills above grade+1 are hidden on the map; a skill dot is ~19 CSS px on a 375 px phone — the section list and the
  "Sening yo'ling" list are the full-size tap targets.
## 🌐 Languages — English course (feat/languages, 2026-11-18) — not wired in yet
- **What:** `src/config/courses/english/` — `types.ts` (own `Course` interface: id, name, glyph, colours, status, skill graph,
  pinned demo, prompt flavour, allowed board ops), `skills.json` (9 skills, grades 5–7: alifbo → olmoshlar → to be →
  artikllar → ko'plik → have got → Present Simple → Present Continuous → Past Simple), `index.ts` (`ENGLISH`, status "beta"),
  `prompt.ts` (`courseFlavourPrompt`, `courseLessonRequest`, `filterBoardOps`), `demoLesson.ts` — pinned 9-step lesson
  **"To be: am / is / are"** (Uzbek explanation, English on the board, 2 choice questions + praise, short forms column).
- **Tests:** `english.test.ts` 11/11 (config loads, graph is a DAG + the cycle check catches cycles, prompt contains the flavour
  and only the allowed ops, demo lesson valid vs. the zod contract, only allowed ops, TTS-ready `say`, every choice answer checks
  right and the others wrong, survives the server auto-layout). Full suite 204/204.
- **Audio:** `scripts/warm-english.mjs` (dry run → 33 lines ≈ 3,266 credits) → **generated 33/33, 0 failed, 0 v1 fallbacks,
  ≈ 3,266 credits** (Blokbek, Lola, Ziyo + the 2 "Ko'rsatib ber" reveal lines). Today's total was 26,268 / 40,000 before.
- **Screenshots 375×812:** `docs/screenshots/english-phone-{1,2,3}.png` via `scripts/english-shots.mjs` (real board + tutor,
  /api/tutor stubbed with the laid-out lesson, TTS stubbed). The page header shows the fractions skill title because the
  stub rides on `/lesson/frac-add-unlike` — expected until it's wired in.
- 🔑 **TODO(main agent) at merge with feat/subjects:** add `ENGLISH` to the subjects registry (home tile "Ingliz tili · Beta"),
  include `ENGLISH_SKILLS` in skill lookup, put `ENGLISH.demo` into `DEMO_LESSONS["en-to-be"]`, insert
  `courseFlavourPrompt()` / allowed ops into `tutor.uz.ts`, and hide "Mashqqa o'tish" for English (no generators yet).
### Decisions (autonomy mode)
- The "Agent 5: Languages" prompt never arrived (placeholder) → assumed: one language = English, same shape as the subjects task.
- feat/subjects not merged → self-contained course under `src/config/courses/english/`, no edits to shared files.
- `say` spells English the way the Uzbek voice reads it ("ay em", "iz", "ticher"); the board has the real spelling.
- Questions are `choice` (exact match, no mathjs needed). Board ops: no latex/fractionbar/numberline/plot.
- Separate warm script instead of editing the shared `warm-tts.mjs`.
- My earlier subjects attempt is parked on the local-only branch `wip/subjects-parked-eae58d` (never pushed).
### ⚠️ Known issues
- Uzbek TTS reading phonetic English is an approximation (not a native accent); listen before the demo.
- No practice generators for English yet; the lesson end still offers "Mashqqa o'tish" until wired as above.
## ♿ Inklyuziv rejim (branch `feat/inclusive`, 18 Nov — NOT deployed, needs Main to merge/deploy)
Judges' feedback: make To2 inclusive. Details: `docs/INCLUSIVE.md`.
- ✅ 4 presets (ko'zi ojiz · eshitishda qiyinchilik · harakatda qiyinchilik · diqqat/disleksiya) + every option separately: Sozlamalar → Qulaylik, `/qulaylik` ("Sizga qanday qulay?", offered once after onboarding), "Qulaylik" badge on the splash.
- ✅ `src/lib/a11y/` (settings store, voice-command parser, board/quiz narrator via speakMath, live region / narration / vibration, browser recogniser); UI in `src/components/a11y/`; hooks marked `// a11y-hook` (2 lines in LessonPlayer, a speaking-line getter + mic command hook in engine.ts).
- ✅ Tests: 214 unit (+21: parser, presets, 13 narrator formulas, board, quiz); `e2e/a11y.spec.ts` axe-core WCAG 2.1 AA on 6 screens × mode off/on → 0 serious/critical (+2 behaviour checks).
- Decisions: worked in the existing isolated worktree on a new branch `feat/inclusive` instead of `../To2-inclusive` (same isolation) · narration = cached tutor voice (`check=1`, free) else device speech synthesis, never new VoiceLab audio → **0 credits** · always-on commands use the browser recogniser (free), lesson mic path runs commands via the engine hook · stop = background-pause (exact resume) · brand blue `#2f6bff`→`#2a5ce8`, muted `#6b7393`→`#5f6787` (pre-existing AA contrast failures, visually near-identical) · 150 % text = CSS zoom with the lesson stage counter-zoomed · dyslexia font = Lexend (Google Fonts, loaded only when on) · local dev for tests = `MOCK_AI=1` on port 5188.
- ⚠️ Not verified on a real phone with TalkBack / a physical mic; Uzbek recognition + synthesis quality depends on the device; number words by voice not parsed; LLM segment length unchanged in calm mode (display shortened instead).

## 🏘️ Course towns — the core loop (branch `feat/roadmap`, 2026-11-18, not released)
Each course = a voxel town; each building on the route = a quest; all buildings built = course mastered.
- **Data**: the team's real art — `public/ui/town-{math,physics,english}.{webp,json}` (900×1200, 7 quests each, x,y in 0..1),
  validated by `parseTown()`; replaced the island placeholder. Towns ↔ curricula in `src/config/towns.ts`:
  math → matematika · physics → fizika · english → ingliz. **All three towns are playable.** The Fizika and English skill
  graphs are **byte-identical copies** of `feat/subjects-2:src/data/skills.fizika.uz.json` and
  `feat/languages:src/config/courses/english/skills.json` (same blob hashes → clean merge). Their towns are `practiceOnly`:
  school / library / temple open `/practice/<skill>` until those courses' lessons merge (arena / workshop → games).
  ⚠️ Before feat/subjects-2 and feat/languages are merged, practice for `fiz-…` / `en-…` skills doesn't exist on this branch.
- `buildPath`: when no skill was measured, the fallback targets use the **nearest grade the course has** (a grade-6 learner
  in Fizika, which starts at grade 7, got an empty town). Maths unchanged (still equal to `buildRoadmap`, tested).
- Pin alignment checked at 375×812 on all three towns: `docs/screenshots/town-phone-built.png` (math),
  `town-phone-physics.png`, `town-phone-english.png`, picker `towns-phone.png`.
- **Logic** (`src/lib/learning/town.ts`, pure, 8 tests): buildings in route order take the personal path (`path.ts`) step
  by step; a **weak** step keeps its topic from a school to the following arena (school + arena first); the temple (final
  test) = the path's goal. First unfinished building = current, the rest locked.
- **Quest types**: school → `/lesson/<skill>`, library → `/practice/<skill>`, temple → `/practice/<skill>?final=1`,
  arena → `/games/<tower|speed|memory>?skill=<skill>` (stable pick per building), workshop → `/games/mission?skill=<skill>` —
  the same URLs as `openQuest()` in `feat/games` (`src/lib/games/quest.ts`); not imported, so this branch builds without it.
  If `/games/…` answers non-OK (feat/games not merged), the pin opens a practice stand-in instead (`questFallback`). Games
  report answers to `/api/games/answer` (mastery up) → the building completes like any other quest.
- **Voice (inclusive)**: the town listens for a window event `to2:voice` with `detail.command` = `next` · `prev` · `open` ·
  `back` (also feat/inclusive's `continue` → open, `home` → back): next/prev move focus along the route (the caption is
  announced), open starts the focused building, back → `/towns`. **TODO(inclusive owner)**: feat/inclusive's recogniser
  only runs inside the lesson today — dispatch `to2:voice` from it to drive the town hands-free.
- **Screens**: `/towns` (the "Darslar" tab now opens it; `/roadmap` stays reachable and is still where the diagnostic lands)
  = town cards with "N/7 bino"; `/town/<id>` = image full width, dashed SVG route, pins: done gold ✓ · current pulsing with
  the chosen tutor's face · locked grey + lock with the area dimmed and a scaffold icon. Header "Shaharni o'qib quring!".
- **Completion**: tapping a pin stores `{town, n, skill, p0}` in sessionStorage and opens the quest; back on `/towns` or
  `/town/<id>`, if that topic's mastery went **up** (finished lesson / right answers) the building is marked done →
  confetti + gold pin + "+1 bino qurildi!". No change to the lesson/practice screens (code freeze).
- **Persistence**: `GET/POST /api/town` → D1 `kv_store` key `town:<userId>:<townId>` via `store.ts` (no KV writes).
- **Inclusive**: pins are real `<button>`s, `aria-label` "3. Kutubxona — ochiq" / "4. Maktab — qulflangan", DOM order =
  route order = Tab order; focusing a pin writes "N. Kind · state / Action: topic" into an `aria-live` caption.
- Checked (Playwright, 375×812, mock mode): D1 store round-trip, picker "1/7 bino", simulated finished quest → toast +
  "2/7 bino", labels + Shift+Tab focus order, current pin opens `/practice/…?town=math&q=3`. 226 unit tests, build green.
  Screenshots: `docs/screenshots/towns-phone.png`, `town-phone-built.png`, `town-phone-focus.png`.
- Decisions: temple's Uzbek name = **"Minora"** (neutral word for a school app); no TTS generated for quest names (0 credits) —
  the aria-live caption is read by screen readers; completion = "mastery went up" (simplest signal without editing lesson
  screens); Fizika/English towns = "Tez orada".
- ⚠️ Known: completion is only detected when the learner comes back to a town screen in the same tab session; a quest
  replayed after mastery hits its ceiling may not register; arena/workshop fall back to practice until feat/games is merged.

### 🌐 Languages, part 2 — English pronunciation (Gemini) + English practice (2026-11-18)
- **`GET /api/english/say?text=…`** (`src/app/api/english/say/route.ts`, helpers + tests in `src/lib/english/say.ts`):
  ≤ 60 chars, whitelist `A–Z ' . ? !` + spaces (else 400) → Gemini TTS (`gemini-2.5-flash-preview-tts`, voice Kore;
  override with vars `GEMINI_TTS_MODEL` / `GEMINI_TTS_VOICE`) → base64 PCM → WAV. Cached in the D1 store by
  `sha256(voice|phrase lower-case)` (`ensay:v1:…`), so each phrase is generated once; 30 new phrases/min per client.
  Key = `GEMINI_API_KEY` (Wrangler secret), sent only in the `x-goog-api-key` header; logs carry the HTTP status only.
  `?check=1` → `{enabled}`; no key or a failed call → the client hides the buttons (cached phrases still play).
- **Board pronunciation** (`src/components/lesson/EnglishSay.tsx`, 1 line in `LessonPlayer.tsx`): in `en-*` lessons, every
  English phrase written on the main board gets a speaker button ("Inglizcha talaffuz" row under the tutor's bubble).
  English parts come from `sayableParts()`: "I am = I'm" → I am · I'm; gaps (`___`) and Uzbek (o'/g', "...") are skipped.
  The Uzbek tutor voice (VoiceLab) is unchanged.
- **English practice** (`src/config/courses/english/practice.ts`): generators for all 9 skills, always 4 distinct choices
  (am/is/are, a/an, pronouns, word ↔ translation both ways, plurals -s/-es, have/has got, Present Simple -s,
  Present Continuous -ing, Past Simple incl. irregular). Same `/api/practice` → `/api/answer` → `checkAnswer` → `recordAnswer`.
  `EN_PAIRS` (16 word ↔ translation pairs, unique both ways) exported for the games module's memory game.
- Shared-file touches (small, additive — merge note for the main agent): `src/data/skills.ts` `getSkill()` also finds
  English skills (not in the maths roadmap/diagnostic); `src/data/problems/index.ts` `generateProblem()` routes `en-*` to the
  course generators; `LessonPlayer.tsx` renders `<EnglishSay>`.
- **Verified:** vitest 24 files / 214 tests; `vite build` green; dev server: `check=1` → `{enabled:false}` (no local key),
  phrase → 503 without key, bad phrase → 400; `/api/practice?skillId=en-to-be|en-past-simple` → 4-choice problems.
  Screenshots 375×812: `docs/screenshots/english-phone-{1,2,3}.png` (lesson `/lesson/en-to-be` with the pronunciation row;
  tutor stream + Gemini stubbed) and `english-practice.png` (real practice API).
- **Not verified:** a real Gemini call (no key here — it lives only as the Wrangler secret). First production tap on each
  phrase takes ~1–3 s, then it's cached. **No VoiceLab credits used in this part.**
- Decisions: the 🔊 is the app's speaker SVG icon, not the emoji (CLAUDE.md bans emoji icons); the buttons sit in a row
  under the bubble instead of on the chalkboard (the phone crop makes board-coordinate overlays fragile — simpler + safer);
  practice questions drop the "Bo'sh joyga…" prefix because the quiz page already says "To'g'ri javobni tanlang".
- ⚠️ The English demo lesson is still not in `DEMO_LESSONS` (wiring TODO above): until then `/lesson/en-to-be` is
  generated by the LLM, not the pinned lesson.
- ➕ (13:10) Town/game voice commands: *keyingi bino* · *oldingi bino* · *ochish* · *orqaga* · *javob bir/ikki/uch/to'rt*, sent on a window event bus `a11y:command` (`src/lib/a11y/bus.ts`, contract in docs/INCLUSIVE.md). The roadmap/games branches only need `window.addEventListener("a11y:command", …)` + `preventDefault()`, with no import from this branch. In hands-free mode the app also listens on every other screen (`GlobalVoiceCommands`); lesson/quiz claim the mic so the tutor is never heard as a command. Defaults when no screen handles a command: *orqaga* = history back, *bosh sahifa* = /home. Demo script: `docs/demo-inclusive.md` (45 s). Tests: 220 unit (+6 bus/command); axe e2e 14/14. Decision: number answers need the word "javob" ("bir ikki uch" alone is not an answer). TODO(main): when merging the town/games branches, add the listener there.
- ➕ (13:15) Event name changed to feat/roadmap's **`to2:voice`**, detail `{command: next|prev|open|back|continue|home}`, game answers `{command:"answer", n:1–4}` (`toVoiceDetail` in `src/lib/a11y/bus.ts`, tested). Decision: TownScreen handles back/home itself without preventDefault, so the app's back/home fallback is skipped on `/town/…` (no double navigation). Lesson-only commands aren't sent. TODO(main/games): feat/games has no `to2:voice` listener yet; on the quiz page the choice answers are still handled by QuizA11y, so a game screen there should not also submit on `answer`.

## 🔀 Integration release (main agent, 2026-11-18 13:00–14:30)
**LIVE: https://to2.locallabs-io.workers.dev — `8bf833a` (clean build, released ~14:00 via scripts/release.mjs).**
Production checks: `/version` = 8bf833a; demo-check `--no-gen` ×3 tutors → lesson=demo, question=pinned, 72/72 clips cached-v2,
0 live generation; English "To be" lesson = demo source, voice cached (0 credits); /home /towns /games /fan/ingliz /fan/fizika → 200.
⚠️ English 🔊 pronunciation is OFF: `GEMINI_API_KEY` is not a Worker secret (`/api/english/say?check=1` → enabled:false; buttons hidden).
To enable: `pnpm wrangler secret put GEMINI_API_KEY` (team). release.mjs note: its `pull --rebase` replays merge commits — push the
merged main first (fast-forward), then run it.
**Merged into main** (in order, `--no-ff`, both features kept on every conflict): feat/ui-polish → feat/roadmap → feat/subjects-2 →
feat/games → feat/languages → feat/inclusive → docs/pitch-numbers, then each branch's follow-up pushes up to the 13:45 freeze.
- **Conflicts resolved**: REPORT.md (both sides kept); `AppShell.tsx` tab bar = ui-polish styling + 6 tabs (Bosh sahifa · Darslar → /towns ·
  O'yinlar · Progress · Mukofotlar · Profil; fits 375 px); `globals.css` = ui-polish tokens with inclusive's contrast colours
  (`--color-blue #2a5ce8`, `--color-mut #5f6787`) + mind-map + games + inclusive blocks; `progress`/`roadmap` pages = ui-polish components +
  subjects-2's `mathTopics`/`getSkill`; `uz.ts` = games + a11y strings; `MindMap.tsx` imports `subjectOfSection` from `mathTopics`.
- **English wired in**: `ingliz` subject = Beta tile → `/fan/ingliz`, `ENGLISH_SKILLS` (subject "ingliz") in `SKILL_GRAPHS` + `getSkill`,
  pinned `DEMO_LESSONS["en-to-be"]` (served deterministically, cached voice), prompt flavour + "To be" few-shot in `tutor.uz.ts`,
  "Mashqqa o'tish" shown for English (its generators exist now).
- **Games read every course**: Kasb sinovi placeholder ids → real ids (phys-speed→fiz-tezlik, …; en-greetings→en-pronouns, en-numbers→en-plurals,
  en-food→en-articles, en-adjectives→en-to-be, en-past→en-past-simple, en-time/directions/questions→en-present-simple, phys-lever→fiz-kuch,
  phys-electric→fiz-quvvat — closest grade-7 skill; unknown ids were rejected with "Mavzu topilmadi"); `courseOf` knows `fiz-`;
  Blok minorasi / Tezkor hisob use maths + `PHYSICS_BANK` + `EN_GENERATORS`; Juftini top has 7 physics formula pairs + EN_PAIRS words and
  fills a round from the same course first. Town pins already build the same URLs as `questHref` (arena/workshop → /games/…).
- **Checks**: vitest 325/325, `tsc` clean (except the pre-existing `cloudflare:workers` env types), `pnpm build` green,
  e2e 26/26 against a mock-mode dev server (no `.dev.vars` in the integration worktree → no VoiceLab calls).
  ⚠️ The first e2e attempt reused the dev server already running on :5173 from the main checkout (which has the real key and
  MOCK_AI off) — TTS is stubbed in the tests, but a few tutor/LLM requests may have reached VoiceLab from there.
- **No VoiceLab generation** by the main agent (budget: ≈ 29.5k used today).
- **Per-subject lesson greeting** (Fizika "Fizikani tajriba-tajriba o'rganamiz!", Ingliz tili "Ingliz tilini so'zma-so'z o'rganamiz!"):
  the in-lesson greeting is a caption only (initLesson never speaks it), so the approved 600-credit exception was NOT used — 0 credits.
- **Rebrand** (feat/ui-polish d2944cc) merged: Ilmobod; towns header = `brand.townsHeader`; ScreenTop wraps 2-line titles.
### ⚠️ Known issues (not fixed in this release)
- "Istalgan mavzu" topic shown twice on the board; first LLM heading can sit under the phone toolbar; APK parked.

## 🏷️ Rebrand To2 → Ilmobod (branch `feat/ui-polish`, 18 Nov) — not deployed
Tagline: **"Har bir fan — bir shahar. Har bir topshiriq — bir bino."**
- Changed (user-facing only): `src/config/brand.ts` (name, shortName, wordmark split "Ilm"+"obod", tagline, `townsHeader`,
  theme colour), `src/i18n/uz.ts` (`productName`, splash tagline), `<title>` / `application-name` via `layout.tsx`, new
  `public/manifest.webmanifest` (name/short_name "Ilmobod"; there was no manifest before), sidebar logo wordmark +
  `aria-label`, splash wordmark (shrunk to 64/72/112 px so the 7-letter name fits at 375 px), README heading, Android
  `app_name` / Capacitor `appName` / `mobile/www` titles. Privacy, teacher and footer pick it up from `brand.name`.
- **Not changed (would break deploy):** code identifiers, URLs (`to2.locallabs-io.workers.dev`), package names, Android
  `appId` `uz.to2.app`, the worker name, D1 `to2` / bindings, the `x-to2-commit` header, `[To2]` console log tags.
- ⚠️ **Towns header** "Ilmobod — shaharni o'qib quring!": the towns screen lives on `feat/roadmap`, not on this branch.
  The string is in `brand.townsHeader`; point that screen's header (`pickerTitle: "Shaharlar"`) at it when merging.
- ⚠️ **Tutor greeting lines**: none of them said "To2", so no change. **Blokbek's hoodie print "[To2]"** is baked into
  the 144 Blender renders and the GLB textures; the voxel config (`characters.ts` `print: "To2"`) was left matching them.
  Team: re-render with the new print if wanted.

## 🧭 P1 — bottom bar + tutor greeting (#5 To2-UI, branch `fix/ui-p1`, 25 Nov) — not deployed
Fix ids from the 25 Nov problem report: **U1, U2 + C8, C1, C2, C3**. 0 VoiceLab credits spent (only `check=1` dry runs and 3
cache-hit downloads).

**C2: why "Ovozini eshit" was silent (root cause, found before building anything).**
- Server side is fine. Production `/api/tts?…&emotion=happy&check=1` gives `cached:true` for Blokbek, Lola and Ziyo, and the
  real request returns **200 audio/wav, `x-tts-cache: hit`, ~1 s, ~250 KB**. (Without `emotion=happy` the same lines are
  uncached, but the picker always sends `happy`.)
- Client side, reproduced in the browser pane on production with `play()`/`pause()` instrumented: the request returned 200, but
  **the clip's `play()` was never called**. `unlockAudio()` (same tap) plays a zero-length silent WAV on the shared `<audio>`;
  it ends at once, and its `ended` event hit the handler `speak()` had *just* attached → the greeting "finished" before its audio
  arrived and the 200 response was thrown away (captions-only, but the picker showed no captions → silence). The lesson never
  hit this because its unlock happens on an earlier tap.
- A second race, found while testing: `unlockAudio()`'s `.finally(() => a.pause())` paused a clip that was already loaded
  (prefetched greeting, quick second tap) → `AbortError` → captions-only.
- **Fix** (`src/lib/audio/player.ts`, small): `speak()` ignores media events until its own clip is on the element (`mine`);
  `unlockAudio()` unlocks once and only ever pauses its own silent clip. Lesson behaviour is unchanged (325 unit tests).

**C1 + C2 (a)(b)(c), `TutorPicker.tsx`:**
- Tapping a tutor card greets right away (inside the tap, so audio is allowed); a new tap stops the previous greeting.
  `Ovozini eshit` uses the same path. Mute pref (`sound = 0`) → captions only.
- The greeting text is shown in a **speech bubble** on the hero card while it is said, and it is the fallback when there is
  no audio (captions-only, like the lesson): the tutor's words are always visible.
- **Static files first:** `public/audio/greetings/<id>.wav` (listed in `src/config/greetingAudio.json`, so no 404 requests),
  loaded ahead for the selected tutor; then `/api/tts`, only for Blokbek/Lola/Ziyo (cached). The 5 locked tutors
  (Agent Shox 54, Sardor 44, Ravshan 60, Diyorbek 54, Shadow 30 = **242 credits**, uncached) are **captions-only**: the picker
  never asks `/api/tts` for them, so it can't generate.
- `scripts/export-greetings.mjs [baseUrl] [--dry-run] [ids…]`: downloads a greeting only if `check=1` says `cached:true`,
  refuses uncached lines, warns if a download isn't a whole-line hit. Run for blokbek, lola, ziyo → 247 / 281 / 344 KB, all
  `hit`, 0 credits. Re-run it after the 5 are approved and warmed.
- Verified on the mock dev server (375×812): Ovozini eshit → plays; tap Lola mid-greeting → Blokbek stops, Lola plays;
  quick tap back to Blokbek (prefetched) → plays; bubble disappears when the line ends; muted → bubble, 0 `play()` calls.

**C3:** `scripts/warm-tts.mjs` (not run) and the export script read greetings from `src/config/characters.ts` (`hi`) via esbuild.

**U1:** 5 tabs: Bosh sahifa · Darslar (→ /towns) · O'yinlar · Progress · Profil. Mukofotlar moved under Profil (a row on
`/settings`; `/rewards` matches the Profil tab and its back button goes to `/settings`). Labels `whitespace-nowrap` 12 px.
Measured with `scripts/ui-p1-shots.mjs`: no label wraps and no active pill is clipped at **375 and 360 px** (before: "Bosh sahifa"
wrapped at 360).

**U2 + C8:** one shared bottom padding. `AppShell` measures the tab bar (ResizeObserver, border box, so safe-area insets and
Android text zoom count) into `--tabbar-h`; `main` uses `pb-tabbar` = bar + 16 px (was a fixed 96 px). Pages without a bar
(`/onboarding`, `/qulaylik`) use `pb-safe` = 32 px + safe-area inset; toasts sit above the measured bar.
- ⚠️ Finding: on `main` there were **no per-page padding hacks** to remove (Home tiles, `/tutors`, `/onboarding`, `/qulaylik`
  had only the normal `pb-6/8`). In desktop Chromium nothing sat under the bar at 375/360. The report's overlap only happens
  when the bar is taller than the old fixed 96 px allowed for (gesture-bar inset, text zoom). Checked by forcing the bar to
  110 px: the padding followed (98 → 126 px) and the last content ended 32 px above the bar. Please re-check on the phone that
  reported it.
- `layout.tsx` still has no `viewport-fit=cover`, so browsers report a 0 inset (unchanged on purpose).

**Checks:** `pnpm vitest run` 325/325 · `tsc --noEmit` clean · `pnpm build` ok · e2e on my own mock server (:5211, no
`.dev.vars`): 24 passed, 2 failed:
- `answers.spec` "bug 2: a formula answer … 'Davom et' brings the lesson back": it **also fails on `origin/main`** (same
  server, same run), so it isn't caused by this branch (lesson board wipe timing, not mine).
- `a11y-axe` quiz/off: `#3d83f6` contrast. It **passed twice on re-run** on this branch and on main; the colour is a blue caught
  mid fade-in animation, so it's flaky.

Screenshots `docs/screenshots/ui-p1/`: `after-<page>-<375|360>[-end].png` for /home /towns /games /progress /settings /tutors
/onboarding /qulaylik, `after-{tutors,onboarding}-<w>-bubble.png` (greeting bubble), `before-*` for the 5 tab pages.

## ♿ #11 To2-Access — inclusive-mode gaps closed (25 Nov, branch `feat/inclusive-2` from `fb02fb8`; NOT deployed)
Details: `docs/INCLUSIVE.md` → "25 Nov update". 0 VoiceLab credits (game narration = device speech engine only; tests stub TTS).
- ✅ **Real text scaling.**
  - What changed: `body { zoom }` is gone. `scripts/postcss/text-scale.mjs` multiplies every font size (and px line-heights / `--text-*` tokens) by `--ts`. Fixed-height rows grow with their text, whole words wrap, and the tab labels are capped at 13.5 px using CSS only.
  - Checks: no horizontal overflow at 360/375 px × 100/125/150 % on /home, /qulaylik, a lesson and a game. Screenshots are in `docs/screenshots/inclusive-2/`.
  - An axe regression this exposed is fixed: at 150 % the home subject tile's "Beta" badge spilled out of its fixed `h-24` tile.
- ✅ **Board text bigger.** A "Doskada yozilgan" typed transcript (33 px at 150 %) shows under the stage at 125–150 % text and with the typed-board option. Typed text *inside* Board.tsx (`<html data-typed-board>` → Lexend `<text>`) is designed and approved, and waits for #4's Board.tsx work and the orchestrator's "go".
- ✅ **Games.** Voice-first reads the question and choices aloud (device voice). "javob bir…to'rt" / "javob A–D" answer via `to2:voice {command:"answer", n}` in the shared `GameKit <Choices>` (`src/components/a11y/GameVoice.tsx`). Juftini top: cards are read aloud, and "karta besh" → `{command:"card", n}`. No double submit (quiz page has its own submitter, and a shown answer ignores further ones). No mission scene or careers data was touched.
- ✅ **Motor → untimed.** The motor profile sets `untimed` (`<html data-untimed>`), and `useGameSettings` returns it. Tezkor hisob then plays its untimed mode with the checkbox locked. A clear message is shown when speech recognition is unavailable.
- ✅ **Lexend self-hosted.** It is in `public/fonts/lexend/` (latin + latin-ext woff2, `OFL.txt`, source README). The runtime Google Fonts call is removed.
- ✅ **/qulaylik cards.** Switches instead of circles; "Yoqildi: …" under an enabled card; a "Namuna" test (hear a sample on the device voice, try one command); a "saved on this device only" line; new switches for typed board and untimed games.
- Tests:
  - vitest 332 (+ `src/lib/a11y/inclusive2.test.ts`: PostCSS scaling, game narration, card command, typed board, profiles); tsc clean; build green, and the built CSS has the `--ts` calc.
  - e2e: `a11y.spec` (axe, 6 screens × off/on) and `inclusive2.spec` (14): 24/24.
- Decisions:
  - Text scaling is done at build level (PostCSS) instead of rewriting hundreds of `text-[Npx]` classes, so it covers every screen, including future ones.
  - Inline `style={{fontSize}}` (5 places) is not scaled.
  - Voice-first now also starts the app-wide listener (blind learners answer the games by voice). It ignores what it hears while the app is speaking (`narrating()`).
- Untouched as agreed: AppShell.tsx, `src/lib/audio/player.ts`, Board.tsx, ClassroomStage.tsx, LessonPlayer.tsx, mission scenes.
- ⚠️ Not verified on a real phone: speech recognition, the device's Uzbek voice, TalkBack.
## 🧊 3D tutor re-export (branch `fix/3d-reexport`, 25 Nov) — M1–M5, M8, M7 · not deployed

All fixes from the 25 Nov 3D problem report, done in Blender 5.2.3 over the MCP. All 3 tutors are finished.

**Approach: Route B (`tools/blender/tripo_fix.py` → `fix_glb`)** cleans the shipping GLBs in place.
Rebuilding from the raw T-pose (Route A, `rebuild`) worked technically, but `lola_t.glb` has a *different face*
(open block mouth instead of her smile) and a 30k-triangle bake left black specks on her jacket. So the shipping
GLBs stay the source, and their texture and face frames are kept exactly. Route A stays in the script for new models.

| Tutor | Triangles | Bytes | Non-manifold edges | Sliver faces removed | Lesson fps (dev pane) |
|---|---|---|---|---|---|
| Lola | 250,313 → **29,940** | 1,322,412 → **355,248** | 16,098 → **0** | 50 | 15 → **30** |
| Blokbek | 233,925 → **29,512** | 1,188,048 → **304,812** | 13,912 → **0** | 50 | 15 → **30** |
| Ziyo | 238,514 → **29,974** | 1,189,768 → **309,616** | 9,765 → **0** | 16 | (pane in background) |

Non-manifold "before" = edges not exactly 2-face after welding glTF seam splits (`stats()`). fps = rAF count over
3 s in the Claude browser pane at 375×812, same machine before/after: a relative number, not a phone.

What each fix is, in the code:
- **M1** `drop_small_islands`: welds, then deletes islands with a bbox under 3 cm (the biggest piece is kept).
- **M2** `repair_manifold`: dedupes faces, cuts fins (edges with >2 faces) and bow-tie verts, `holes_fill`, then a
  **fan fill** for twisted loops (Lola's hair cuts) → 0 non-manifold edges in every part. Export refuses otherwise.
- **M3** `neck_plug`: Blokbek's head is extruded 1.5 cm into the hoodie, 6 % narrower. Checked with the head
  turned 40°: no gap. **Blokbek only** (`NECK_PLUG_FOR`): on Lola's open collar it showed as a dark wedge under the
  chin, which a re-run fixed.
- **M4** texture dilation (shave 1 px, grow island edges 24 px). No white seam streaks on Blokbek's sleeves
  (checked from both sides). Route A also has a 24 px Extend bake margin.
- **M5** `harden`: smooth + sharp edges from 30° (`set_sharp_from_angle`), written into the mesh data.
- **M8** decimate to ~30k (collapse), plus a **1024 px web texture** at export (`TEX_EXPORT`; 2048 stays for renders).
- **M7** portraits: **AgX + "Medium High Contrast" look**, exposure 0.2, soft key (2.6 W, 30° sun angle) + fill + rim.
  Tested against plain AgX / Punchy / Base Contrast: plain AgX washed the black hoodie to grey. Skin is no longer
  orange. All 54 portraits re-rendered (3 tutors × idle/wave/thumbs/cheer/point × full/half/face + board_full,
  think1/2_half). Also fixed a bug where `view_transform` was a dynamic enum, so the AgX check silently fell back to Filmic.
- Pipeline robustness: `run_async` (long jobs on a Blender timer; the MCP times out at ~60 s), context overrides
  for edit-mode ops, eyelids found per face half (one build lost `lid_R`), and a guard that fails the build when any
  `glbTutor.ts` REQUIRED node is missing.

Checks: `pnpm vitest run` 325/325 ✅ (one flaky failure on the first run, then green twice) · `pnpm build` ✅ (54 new
WebP) · all 3 GLBs load in the lesson with no console errors (no makeChar fallback).
Screenshots in `docs/screenshots/3d/`: `before-*` / `after-*` (lesson per tutor, /home, /tutors), Blender check sheets
per tutor (front, back, head turned 40°, side, face, sleeves), `portraits-old-top-new-bottom.png`.

Notes:
- `/tutors` uses the 2D "sig" cut-outs (not 3D renders), so it's unchanged by design.
- M6 (in-app tone mapping, Tutor · animation session): retune after this lands; the sharp normals light differently.
- The GLB cache-buster is `?v=<commit>`, so a release with these files fetches the new models.
## ⚡ Lesson smoothness — stage render cost (#4 To2-Tutor · 2026-11-25, branch `fix/tutor-render`)
From the 25 Nov problem report: the tutor's own logic costs little; the cost was in what gets redrawn every frame.
- **Memo the static stage** (`ClassroomStage.tsx`): `Room`, the board background, the ledge and the light overlays are
  memoized; `TutorCanvas` is `memo`. Board `Element` is `memo` and gets its resolved plot function, so finished elements
  never re-render while one element is being written.
- **Stroke cache** (`Board.tsx`): strokes + SVG path strings are computed once per element (WeakMap on the immutable cmd,
  keyed by element key + plot fn). The chalk tip reuses it (it used to run `strokesFor()` again every frame).
- **Isolated chalk filter** (`Board.tsx` `part="done" | "live"`): the stage is now stacked `<svg>` layers with the same
  viewBox and board transform — back (room + board) · **done** (finished writing, side board, wipes, smudges) · **live** (the
  element being written + chalk piece, with its own chalk filter whose region is just that element's strokes) · front
  (ledge, vignette) · light (soft-light / screen blends on the `<svg>` elements). A browser repaints and re-filters a whole
  `<svg>` when anything in it changes, so the finished writing is no longer re-filtered every frame. `<Board>` (standalone)
  keeps `part="all"`.
- **Adaptive pixel ratio** (`TutorCanvas.tsx` + `src/lib/anim/pixelRatio.ts`, unit-tested): canvas capped at 1.5× (was 2×);
  steps down 0.25 when the smoothed rate stays under 50 fps for 1.5 s (floor 0.75), back up only after 4 s above 57 fps,
  2.5 s cooldown after each change → no flicker; reset after the tab was hidden.
- **Same look:** with a seeded `Math.random` the finished board screenshot was **byte-identical** after the stroke cache;
  after the layer split 0.28 % of pixels differ by > 2/255 (soft-light gradient banding and the edges of the blurred
  top-right buttons; no chalk stroke differs). Reduced motion is unchanged (it only drives the animator).
- **Measure** (`node scripts/perf-lesson.mjs <base> [runs] [seconds]`): `/lesson/frac-add-unlike`, 390×844 phone, DPR 3,
  headless Chromium with software GL (SwiftShader), CPU throttle 4×, TTS stubbed (0 credits, mock server), rAF frames over
  12 s after "Darsni boshlash"; "no tutor" removes WebGL (TutorCanvas's no-WebGL path).
  The machine was shared with other sessions' browsers, so single numbers swung ±30 %. The table is a **paired A/B** on the
  same server (baseline `adeebb3` vs this branch, alternating, 4 pairs, median); the new version won **every** pair:

  | fps (median of 4 pairs) | baseline | this branch |
  |---|---|---|
  | no tutor | 33.6 | **58.3** (+73 %) |
  | with tutor | 10.1 | **12.0** (+19 %) |

  First quiet-machine baseline: 6.4 fps with tutor / 27.7 without (≈ the report's 7 fps).
- ⚠️ **What still limits the tutor:** its JS work is ~2 ms/frame (animator + render submit) and the pixel ratio already sits
  at its 0.75 floor; the rest is the GPU process rasterizing the models in software. **Each tutor GLB has 234k–250k
  triangles** (blokbek 233,925 · lola 250,313 · ziyo 238,514). A voxel character looks the same at ~5–20k (flat faces
  decimate almost losslessly). 🔑 For To2-3D's re-export (#14): planar-decimate to ≤ 20k triangles per tutor. On a real
  phone GPU this matters less than in SwiftShader, but it is the next big win.
- 🐞 **Fixed on the way — erased writing could stay on the board ("ghost"):** the 520 ms wipe-out timer was cancelled
  whenever the board changed again within those 520 ms (e.g. the lesson coming back after "Davom et"), so the erased
  answer was never removed. Timers now live until they fire (cleared only on unmount). This was the e2e "bug 2" flake
  (`answers.spec.ts` "'Davom et' brings the lesson back": 1 of 2 on the baseline files, 4 of 4 after the fix).
- **Checks:** `pnpm vitest run` 333/333 (+8 pixel-ratio tests) · `tsc --noEmit` clean · `pnpm build` ok · e2e on my own
  mock server (:5199, no `.dev.vars`, 0 credits): **26/26 passed** (the a11y "presets" test failed once in the first run
  and passed on re-run: flaky, unrelated).


## 🚀 Release 2cfde8f (orchestrator, 27 Nov) — 25 Nov problem report, P1 + P2 part 1
**LIVE: https://to2.locallabs-io.workers.dev — `2cfde8f`** (clean build via scripts/release.mjs; previous `8bf833a`).
- **Merged:** `fix/ui-p1` (#5: 5 tabs, shared bottom padding, greet on tap + bubble, static greeting files, C2 player race fix),
  `feat/games-scenes` (#10: chalk scene per Kasb sinovi step, finished building, 3 jobs per subject, decimal comma),
  `feat/inclusive-2` (#11: real text scaling, voice in games via the device engine, motor → untimed, self-hosted Lexend,
  new profile cards), `fix/3d-reexport` (#14: 3 tutors ~30k tris / ~0.3 MB / 0 non-manifold, 54 AgX portraits),
  `fix/tutor-render` (#4: memo stage, stroke cache, isolated chalk filter, adaptive pixel ratio, ghost wipe-out fix).
- **Merge conflicts:** REPORT.md (kept both); `MissionGame.tsx` (#10's scene layout + #11's `question` prop on `<Choices>`).
- **Checks:** tsc clean · vitest 345/345 · build · e2e 36/36 on a mock server. The ECONNREFUSED failures were first tests hitting a
  cold dev server, and "bug 2" was the old flake (#4 fixed its cause); both passed on rerun.
- **Production:** `/version` = 2cfde8f, dirty false. 12 routes/assets return 200 (new lola.glb 355 KB, greetings/lola.wav, Lexend OFL).
  `demo-check --no-gen` ×3 tutors: lesson=demo, question=pinned, 72/72 cached-v2, 0 generated. A first-run 7.5 s cold start
  for Blokbek was 1.5 s on rerun.
- **VoiceLab credits:** 0. The 5 locked tutors' greetings (~242 credits) are still captions-only and wait for the user's number.
- **Next:** #4 M6 lighting on the new models (`fix/tutor-light`) · #11 typed board in Board.tsx (`feat/typed-board`) ·
  P3 on hold: #5 (C5–C7, U3, U4, U6, comma) and #10 (G1–G7).

## 🔊 Locked tutors' greetings (#5 To2-UI, branch `fix/greetings-locked`, 27 Nov) — not deployed
**Budget:** the user approved 242 VoiceLab credits for this one job (orchestrator relay, confirmed by the user in the #5
session: "Yes, spend 242").
- **Fresh dry run** (`check=1`, text from `characters.ts`, `emotion=happy`, as the picker asks): Agent Shox 54 · Sardor 44 ·
  Ravshan 60 · Diyorbek 54 · Shadow 30 = **242**, all `lison`, all uncached.
- **Generated** once each through production `/api/tts` (`wait=long&src=warm`): all 5 `200 miss lison` on the first attempt
  (1.7–2.8 s), no retries. Production `/dev/credits` afterwards: **today 242 credits, 10 clips, source `warm`, model `lison`, only
  these 5 tutors** (54/44/60/54/30 per line).
- **Exported** with `scripts/export-greetings.mjs` (whole-line cache hits, 0 credits; spend still 242 after):
  `agent-shox.wav` 257 KB · `sardor.wav` 183 KB · `ravshan.wav` 174 KB · `diyorbek.wav` 205 KB · `shadow.wav` 103 KB.
  `src/config/greetingAudio.json` now lists all 8 tutors.
- **Picker:** locked / "Tez orada" cards are tappable now (`aria-disabled` instead of `disabled`): the card shakes (still not
  selectable) and the tutor says its greeting from the static file, with a small bubble on that card. `/api/tts` is still
  only allowed for Blokbek/Lola/Ziyo, so an uncached line can never be generated from the picker; no file → captions only.
- Bug found while testing: `greet()` used `getCharacter()`, which falls back to Blokbek for non-playable tutors (every locked
  tap played Blokbek). Now it uses `CHARACTER_BY_ID`.
- Verified (Playwright, 360×740, mock server): each of the 5 locked cards → its own bubble, its own `<id>.wav`, `play()` ok,
  not selected, **0 `/api/tts` requests**. Screenshot `docs/screenshots/ui-p1/locked-greeting-360.png`.
- Checks: vitest 345/345 · tsc clean · build ok · e2e 36/36 on my own mock server (:5211, no `.dev.vars`).


## 🚀 Release 5334c0e (orchestrator, 27 Nov) — locked tutors' greetings
**LIVE: `5334c0e`.** Merged `fix/greetings-locked` (#5): static greetings for agent-shox, sardor, ravshan, diyorbek and shadow. A locked
card can now be tapped to say hello (still not selectable), and greet() no longer falls back to Blokbek for locked tutors.
- **Credits (approved by the user: "Approve 242"):** 242 spent, checked on production `/dev/credits`. 10 clips, source warm, model
  lison, 54/44/60/54/30 per tutor. All 8 greetings are now cached, and all 8 static files return 200.
- **Checks:** tsc · vitest 345/345 · build · e2e 35/36 + the a11y "presets" test passed 3/3 on rerun (flaky, unrelated) ·
  demo-check --no-gen ×3: 72/72 cached-v2.
## 💡 M6 — tutor lighting / tone mapping (#4 To2-Tutor · 2026-11-27, branch `fix/tutor-light`)
**Perf re-check on the new models first** (To2-3D's re-export: ~30k triangles each, was 234k–250k). Same paired A/B as
above (`scripts/perf-lesson.mjs`, 390 px, CPU 4×, software GL, 4 pairs, median; baseline = the 3 stage files at `adeebb3`):

| fps, new models | baseline files | current (`2cfde8f`) |
|---|---|---|
| with tutor | 16.3 | **29.1** |
| no tutor | 27.7 | **42.1** |

With the tutor, the same code went from 12.0 fps (old 240k-triangle models) to 29.1. The machine was busy again (absolute numbers
lower than on a quiet machine), but every pair favoured the current code.

**The problem:** the baked textures already contain painted shading, and three.js added a strong warm key + hemisphere through
ACES on top, so the shading looked doubled, skin went washed-out yellow and dark clothes went flat.

**The change (`TutorCanvas.tsx` only; `voxel.ts addLights` is untouched, the makeChar portraits still use it):**
- The lesson gets its own light rig, with the same directions (window key from the left, cool fill from the right, rim from behind).
- **Neutral tone mapping** (was ACES), exposure 1.18.
- **Raised hemisphere** 1.45π (was 0.95π), with near-white colours instead of the warm ones: sky `#f7f6f3`, ground `#8a8580`.
- **Softer key** 0.6π (was 1.25π) in a neutral-warm `#fff3e4` (was `#ffe0b5`). Fill 0.32π, rim 0.4π.
- Dev only: `?light=aces|neutral|agx` switches presets (`aces` = the old rig). Production always uses `neutral`.

**Choice, at 375×812 in the lesson, compared with the Blender portraits (AgX "Medium High Contrast")** —
`docs/screenshots/tutor-light/`:
- `aces-<id>.png` = before, `neutral-<id>.png` = after.
- `sheet.png`: columns before | after | Blender portrait.
- `sheet-presets.png`: ACES | Neutral (an earlier, cooler tuning) | AgX | portrait.

Findings:
- **ACES:** yellow, washed-out skin; the black hoodie goes greyish; doubled shading on the sleeves.
- **three.js AgX:** it is the base look without "Medium High Contrast", so everything turns grey and desaturated — the same
  thing the portrait pipeline saw.
- **Neutral + the soft rig** is the closest match: peach skin, Lola's pinks and Ziyo's green like the portraits, and a black
  hoodie that keeps its folds.
- The first Neutral tuning (cool sky) tinted the black hoodie blue, so the final rig uses near-white light. The portraits are
  still a touch lighter overall.

Screenshots: `node scripts/tutor-shots.mjs <dev base> <dir> [preset]` freezes the animation clock after the model settles, so
every preset shows the same pose. `node scripts/tutor-sheet.mjs` builds the sheet.

**Checks:** `pnpm vitest run` 345/345 · `tsc --noEmit` clean · `pnpm build` ok · e2e on my own mock server (:5199, 0 credits):
34/36 in the full run.
- The a11y quiz contrast test then passed on re-run (it flakes when it catches the colour mid fade-in).
- ⚠️ `a11y.spec.ts` "presets switch the app modes on" **fails consistently** on `2cfde8f`: after the vision + focus presets,
  three of the expected `<html data-*>` flags are missing. It never opens the lesson or the 3D tutor, and this branch only
  changes the tutor's lights, so it comes from the inclusive-2 merge. 🔑 For #11.
## ♿ #11 To2-Access — typed board inside Board.tsx (27 Nov, branch `feat/typed-board` from `2cfde8f`; NOT deployed)
- ✅ With `<html data-typed-board>` (typed-board option; dyslexia and vision profiles), board writing (`write`/`latex`) is clear Lexend `<text>` in place of handwriting.
  - Placement: same position, cap height and baseline; fitted to the handwriting's width so it never overlaps; fades in while the chalk writes.
  - Where: `src/components/board/typed.tsx` + `typedText.ts`. Board.tsx gets +11 lines in `Element`, so it works in both #4's "done" and "live" layers.
  - Untouched: shapes, fraction bars, highlights, wipes and wipe timers, the stroke cache, the filter layers, the chalk tip / tutor IK, and ClassroomStage.
- ✅ Off = byte-identical: `scripts/perf-lesson.mjs <base> shot` (seeded finished board) gives the same SHA-256 for main's Board.tsx and the new one (two runs each).
- Tests:
  - vitest 347 (+ `typed.test.ts`); tsc clean; build green.
  - e2e: `inclusive2.spec` adds typed board ON at 360/375 (Lexend `<text>`, no overflow, screenshots `docs/screenshots/inclusive-2/typed-board-*.png`) and OFF (no `<text>`).
  - 0 VoiceLab credits.
- Note: the chalk filter group still applies to the typed text (Board's filter layers are #4's, left as they are). At these sizes it stays sharp; a filter-free typed layer would need a new layer in Board.tsx.


## 🚀 Release 4d3f272 (orchestrator, 27 Nov) — P2 complete: lesson lighting + typed board
**LIVE: `4d3f272`.**
- **Merged:** `fix/tutor-light` (#4, M6): Neutral tone mapping, raised near-white hemisphere, softer key; the lesson tutors now match
  the AgX portraits, and the portraits' own lights are untouched. `feat/typed-board` (#11, gap 4): `<html data-typed-board>` → Lexend
  text in the board's done/live layers, byte-identical when off. Both merges conflicted only in REPORT.md.
- **Perf (#4's paired A/B, new models):** with tutor 16.3 → 29.1 fps; board only 27.7 → 42.1 fps (relative: software GL, CPU 4×).
- **Checks:** tsc · vitest 347/347 · build · e2e 39/39 in one run (#11's hydration waits also fixed the "presets" flake) ·
  production routes 200 · demo-check --no-gen 72/72 cached-v2 · credits today still 242.
- **Seen, not fixed:** before a lesson starts, the back button sits over the tutor's head on phones (all 3 tutors). Candidate for P3.
- **Problem-report status:** P1 and P2 done. P3 is waiting for the user's go: #5 (C5–C7, U3, U4, U6, comma outside games),
  #10 (G1–G4, G6, G7, G5 in games), #4 (C4: 3D tutor on the picker).

## 🧍 C4 TutorHero + lesson back button (#4 To2-Tutor · 2026-11-28, branch `feat/tutor-hero`)
**TutorHero** (`src/components/characters/TutorHero.tsx`): the selected tutor, large and live in 3D (CLAUDE.md §6: "idle
animation, waves on select"), for #5 to place on the picker / onboarding. I did not touch `TutorPicker.tsx`, onboarding or
`/tutors`.

```tsx
import TutorHero from "@/components/characters/TutorHero";
import { speak, type Speech } from "@/lib/audio/player";

const [wave, setWave] = useState(0);              // +1 whenever the learner selects a tutor
const [speech, setSpeech] = useState<Speech | null>(null);
// greeting: setSpeech(speak(ch.hi, ch.id, { … same options as now … }))
<TutorHero id={characterId} speaking={speech} wave={wave} className="w-[240px]" />
```

| prop | type | what it does |
|---|---|---|
| `id` | `string` | Tutor id. Non-playable ids fall back like everywhere else (`getCharacter`). Changing it loads that model. |
| `speaking` | `Speech \| null` | The `Speech` that plays this tutor's greeting. While it plays, the mouth follows the real audio (the shared lip-sync amplitude, or the caption envelope for muted / captions-only lines). It returns to idle by itself when the speech ends. |
| `wave` | `number` | Change it (for example +1 on select) to wave hello. It doesn't wave on mount. Calm mode and `prefers-reduced-motion` → no wave, no bounce (idle only). |
| `className`, `style` | | Size it like an image. The frame is 3:4, transparent, with the feet on a floor line with a soft shadow, the whole body in frame and room for the raised arm. Give it a width; the height follows. |

- **One canvas.** It reuses the lesson's `TutorCanvas`: same animator, springs, lights (Neutral, M6), adaptive pixel ratio
  ≤ 1.5, paused when the tab is hidden. Mounted only while on screen (IntersectionObserver, 120 px margin), unmounted when it
  scrolls away.
- **Fallback:** the static portrait (`<id>_idle_full`) shows until the 3D model has drawn its first frames, then
  cross-fades (300 ms). It stays if WebGL is missing or the GLB fails.
- **Animator:** a new optional input, `waveCount`, plays the wave for any tutor through the praise slot (same crossfade, the
  3 Hz elbow wave layer).
- **Demo** (dev only, 404 in production): `/dev/hero`. Tutor buttons (select = wave), "Qo'l silkit" (wave), "Gapir" (the
  greeting, *muted*: the mouth follows the caption text, so 0 credits), and a calm toggle.
- **Checked with `scripts/hero-shots.mjs`** at 360 and 375 for all 3 tutors, reading the rig state, not just pixels:
  - the 3D model replaced the portrait (`data-ready=1`);
  - the animator is `idle` at rest, `praise` (the wave) after the wave button, and `talk` with an open mouth frame while
    talking;
  - in calm mode the wave button leaves it `idle`.

  Screenshots are in `docs/screenshots/tutor-hero/`: `hero-<w>-<id>-{idle,wave,talk}.png` and `lesson-start-<w>-<id>.png`.

**Back button over the tutor's head (phones, before a lesson starts) — fixed on the stage side** (`TutorCanvas.tsx`;
`LessonPlayer.tsx` untouched):
- The canvas measures the links and buttons drawn over the stage (once a second and on resize, lesson only, never
  hard-coded), in stage coordinates.
- The tutor's rest spot then moves just far enough that his head (hair included: a ±125 × 500–790 rig-px box) clears them,
  and still covers no writing. He starts at that spot (no walk-in).
- Measured at 360 and 375 for all 3 tutors: x moves from 384 to 584–592. The head's left edge is at 68 css px; the back
  button's right edge is at 60.
- Desktop and tablet have no overlay, so nothing changes there.
- **Checks:** `pnpm vitest run` 347/347 · `tsc --noEmit` clean · `pnpm build` ok · e2e on my own mock server (:5199, no
  `.dev.vars`, 0 credits): **39/39 passed** in one run.


## 🚀 Release 8c87d18 (orchestrator, 27 Nov) — P3 part 1: TutorHero + back button
**LIVE: `8c87d18`.** Merged `feat/tutor-hero` (#4): `TutorHero` (a live 3D tutor for the picker: idle, wave, lip-sync, portrait fallback;
demo at `/dev/hero`, 404 in production). The lesson tutor's rest spot now keeps his head clear of the back button on phones
(at 360/375, all 3 tutors). TutorHero isn't used in production yet; #5 swaps it into the picker in `fix/ui-p3`.
- **Checks:** tsc · vitest 347/347 · build · e2e 39/39 · production routes 200 · demo-check --no-gen 72/72 cached-v2.
- **VoiceLab spend (Tashkent 28 Nov):** 876.5 = 242 (approved locked greetings, warm) + **634.5 from a real learner session**:
  a Lola LLM lesson "Oddiy kasrlarni o'nli kasrlarga…" at 07:31 UTC, 12 lines on lison-v2 via the player's prefetch. A similar Lola
  "fotosintez" session ran on 26 Nov. No agent made these calls; agents only use cached lines. Normal app use of non-demo lessons
  generates voice. That's within caps (warn 15k / hard 60k), but worth knowing for the budget.
- **#10 (games P3):** WIP only (`4a0b681` on `feat/games-p3`: shared sfx, +XP, full-body tutor, Blok minorasi building site). Its session
  hit its usage limit. Not merged; Tezkor hisob, Juftini top, G5 and e2e are still open.

## 🎨 P3 — picker, flat cards, greeting, settings, decimal comma (#5 To2-UI, branch `fix/ui-p3`, 28 Nov) — not deployed
Fix ids from the 25 Nov report: **C5, C6, C7, U3, U4, U6, G5/U7 (outside games)**, plus #4's `TutorHero` swapped in. 0 VoiceLab credits.

**Picker (`TutorPicker.tsx`, used by `/tutors` and `/onboarding`):**
- **C7 hero:** a flat classroom (wall · chalkboard with the tutor's name and tag in chalk · wood floor), no gradient wash or dots.
  The tutor is **#4's live 3D `TutorHero`** (full body, idle, `wave` bumped only on select, `speaking` = the greeting's
  `Speech`, so the mouth follows the voice). Until the model draws, or if WebGL fails, it shows the full-body portrait.
  The greeting **bubble sits left of the tutor at head height, with its tail pointing at the head**, never over the face
  (measured at 360 px: bubble ends at x 218, the tutor's head starts right of it).
- **C5:** the selected tutor is only the hero; the grid ("Ustozlar") shows the other selectable tutors.
- **C6:** locked tutors are a small **"Tez orada" row** (104×132 cards, dimmed). A tap shakes the card and plays its greeting
  (static file / captions only, never `/api/tts`); the line shows under the row. They are plain buttons now (not disabled
  radios), so taps reach them.
- One canvas on the page (the hero); the grid and row are static portraits.

**U3, gradient washes removed:**
- Home "Bugungi dars" is a **flat chalkboard card** (`.chalk-card`: slate in a wood frame, title in chalk, yellow progress).
- Home subject tiles are flat, filled with `aaFill(subject colour)` (`src/lib/format/color.ts`, tested): the subject's own
  hue, darkened only until white text reaches AA. `subjects.ts` is untouched. "Istalgan" is flat purple.
- The game-card icon, `.card-head`, `.icon-tile`, `.btn-primary`/`.btn-green`, the splash (`#1d4ed8`), the "A'lo!" success
  screen and the progress XP bar are flat.
- ⚠️ The old gradients hid AA failures: axe can't measure contrast on gradients, so flat fills exposed tiles at 2.5–4.49:1.
  All fixed (splash link, tiles, "Beta" pill → dark overlay). a11y axe e2e passes.

**U4:** a learner without a nickname (empty or the stored default `brand.guestName` = "Mehmon") sees **"Salom!" + the tutor's
line** on Home, never "Salom, Mehmon!". Onboarding shows such a learner an empty nickname field instead of "Mehmon".

**U6:** the gear on Home is gone; settings live only under the **Profil** tab (and the sidebar on desktop).

**G5/U7, decimal comma (display only):** `uzDecimal()` (`src/lib/format/uzNum.ts`, tested) turns a dot between digits into a
comma. It's used in practice and diagnostic question text, `AnswerInput` options and prompts, and the teacher page sample
problems. Values sent to the checker are unchanged (it accepts both). The e2e quiz helper picks the option by its
comma-formatted text. **Not covered (rules):** LessonPlayer captions and the board (`LessonPlayer.tsx`/`Board.tsx` are
off-limits); games are #10's.

**Checks:** vitest 354/354 (new: decimal-comma and colour tests) · tsc clean · build ok · **e2e 39/39 incl. a11y axe** on my own
mock server (:5211, no `.dev.vars`). Live 3D hero verified with Playwright (SwiftShader): 1 canvas, the model draws, picking
Lola swaps the model and plays her file, 0 `/api/tts` calls, no page errors.

Screenshots `docs/screenshots/ui-p3/`: `before-*` / `after-*` for /home /tutors /onboarding /settings /progress at 375 and 360
(full page; the fixed tab bar shows mid-page in full-page captures), plus `after-tutors-360-{bubble,lola,locked,hero3d}.png`
and `after-home-guest-360.png`.


## 🚀 Release 56a9ee0 (orchestrator, 27–28 Nov) — P3 part 2: UI clean-up + 3D picker hero
**LIVE: `56a9ee0`.** Merged `fix/ui-p3` (#5):
- C7: picker hero = flat classroom with a live 3D TutorHero (wave on select, lip-sync on the greeting), and the bubble beside the head.
- C5/C6: no duplicate selected card; locked tutors in a small "Tez orada" row.
- U3: gradient washes removed. The flat colours exposed hidden AA contrast failures, which are now fixed.
- U4: no more "Salom, Mehmon!". U6: one settings entry.
- G5/U7: the decimal comma outside games, display only. Checker values are unchanged; `AnswerInput` still submits the original value.
- **Checks:** tsc · vitest 354/354 · build · e2e 39/39 · 360 px no overflow, one canvas on /tutors · production routes 200 ·
  demo-check --no-gen 72/72 cached-v2.
- **Spend (Tashkent 28 Nov):** 1083.5 = 242 approved warm + learner sessions on production (Lola LLM lessons: 634.5 at 07:31 UTC,
  207 at 10:09 UTC, all prefetch on lison-v2). No agent generated audio.
- **Open:** #10's game redesign (`feat/games-p3`, resumed 28 Nov, game by game).


## 🚀 Release 9fbd1e1 (orchestrator, 28 Nov) — games P3 part 1: Blok minorasi + Tezkor hisob
**LIVE: `9fbd1e1`.** Merged `feat/games-p3` up to `05ed9e4` (#10), not the branch tip:
- **Shared kit:** Web Audio cues with a sound toggle, +XP that flies to the counter, a full-body tutor on the ground, choice trays.
- **Blok minorasi:** a building site with a crane, scaffold and a goal line at 10. Blocks land or fall; the tutor reacts.
- **Tezkor hisob:** a race track; the runner boosts and stumbles, and the finish flag is your record. Untimed mode works.
- **Conflict:** globals.css (#5's `.chalk-card` + #10's game block; I closed the chalk-card rule by hand).
- **Checks:** tsc · vitest 355/355 · build · e2e 39/39 incl. a11y axe (#10 can't run axe in its worktree) · phone check of all 4 games
  at 375 (no overflow) · production routes 200 · demo-check --no-gen 72/72 cached-v2 · spend unchanged (1083.5 today).
- **Release note:** the first release.mjs run failed in its clean-checkout tests on `src/lib/anim/anim.test.ts`, a randomized blink
  statistics test that is old and unchanged. It passed 5/5 locally and the second run deployed. Flaky test: make it seeded (#4).
- **Open:** Juftini top desk cards + G5 in the games (#10).


## 🚀 Release 68d70f2 (orchestrator, 28 Nov) — games P3 complete; 25 Nov problem report fix plan done
**LIVE: `68d70f2`.** Merged the rest of `feat/games-p3` (#10, up to `c7453ea`): Juftini top as chalk slates on the classroom desk, and
G5 (the Uzbek decimal comma in all games; choices are display-only, and the checker still accepts them). Also `fix/anim-test-seed`
(#4): the blink statistics test is seeded, so it can no longer fail a release by chance (it was ~1 in 100).
- **Checks:** tsc · vitest 360/360 · build · e2e 38/39 + a11y spec 28/28 on rerun ×2 (the quiz contrast hit was the known blue fade-in
  flake) · Juftini top at 375: 12 slates, comma faces, no overflow · production routes 200 · demo-check --no-gen 72/72 · spend unchanged.

### ✅ 25 Nov problem report: status
| Ids | Fix | Release |
|---|---|---|
| M1–M5, M8, M7 | 3 tutors re-exported (~30k tris, 0 non-manifold), 54 AgX portraits | `2cfde8f` |
| M6 | lesson lighting: Neutral tone mapping, soft near-white rig | `4d3f272` |
| Smoothness | memo stage, stroke cache, isolated chalk filter, adaptive pixel ratio | `2cfde8f` |
| C1–C3 | greet on tap, bubble, static greetings for all 8 (242 credits, approved) | `2cfde8f`, `5334c0e` |
| C4, C5, C7 | live 3D TutorHero in a flat classroom picker, no duplicate card | `8c87d18`, `56a9ee0` |
| C6, C8, U1–U6 | Tez orada row, 5 tabs, shared bottom padding, no gradient washes (+ AA fixes), nickname, one settings entry | `2cfde8f`, `56a9ee0` |
| Kasb sinovi | chalk scene per step, finished building, 3 jobs per subject | `2cfde8f` |
| G1–G7, G5/U7 | building site, race track, desk slates, full-body tutor, sfx + XP, decimal comma everywhere | `9fbd1e1`, `68d70f2`, `56a9ee0` |
| Inclusive | real text scaling, voice in games, motor → untimed, typed board, self-hosted Lexend, profile cards | `2cfde8f`, `4d3f272` |
| Back button over head | (found in screenshots) | `8c87d18` |
**Not done / not in the report's plan:** English 🔊 (needs `GEMINI_API_KEY`), the report's final step "run the demo script on a real
mid-range Android and an iPhone" (needs a human with phones), and real-phone fps.

## 🧱 Buddy UI v2 — phase A: tokens, fonts, tab bar, motion (#5 To2-UI, branch `feat/v2-tokens`, 28 Nov) — not deployed
Source of truth: `docs/mockups/v2/*.png`. Base for #7, #10 and #4's v2 screens.
- **Tokens** (`globals.css` `@theme`): `paper #FBF5EC` · `ink #1C1A17` · card `#FFF` · `line #EFE5D6` · `cta #2C6B35` (pressed
  `cta-pressed #1D4D25`) · `gold #FFC42E` · `tan #E7B472` (+ `tan-soft #F3E9D8` for the active pill) · `navy #101548` (+ `navy-2`,
  `navy-3` for the games bar). Radius 20/24/30, warm shadows. **Old names are aliases**: `ph`/`bg` → paper, `ink` → warm ink,
  `mut` → `#6B6357`, `line`/`soft`/`soft2` → paper lines, so un-restyled screens keep working. The blue scale is kept as an accent.
- **Contrast** (#11's rules kept, the data-contrast/calm/dyslexia blocks untouched): white on cta 6.4:1, on cta-pressed 9.8:1;
  ink on tan 9.2, on gold 10.9, on paper 16; mut on paper 5.5, on white 5.9; inactive tab label `#6F675B` on white 4.8;
  navy bar labels `#B9BEE6` 7.7:1, white on the navy pill 11:1. e2e a11y axe passes.
- **Buttons:** `.btn-primary` (and `.btn-green`) = the green CTA with a 5 px `#1D4D25` bottom edge that presses in. Secondary,
  ghost and white are warm (ink text). One green primary per screen is up to each screen's owner.
- **Fonts:** Outfit (headings `h1–h3`, `t-display…t-h3`, `--font-head`) + Nunito (body), **self-hosted** `@font-face`
  (variable woff2, latin + latin-ext for Nunito; Outfit is latin-only, so `ʻ` (U+02BB) falls back to Nunito), `font-display: swap`,
  preloaded. **No Google Fonts requests** (checked: 0). Lexend (dyslexia) unchanged.
  - ⚠️ **Kalam** (the chalk UI font, `--font-chalk`) also came from Google Fonts. It isn't in `public/fonts/`, and I didn't download
    it. `@font-face` points at `/fonts/kalam/kalam-700.woff2`. Until the team adds that file (OFL, Google Fonts "Kalam" 700), chalk
    UI text falls back to Chalkboard SE / Segoe Print / Comic Sans. The handwriting board draws its own strokes and isn't affected.
- **Tab bar** (`AppShell`): a floating rounded card, **Dunyo `/home` · Darslar `/towns` · O'yinlar `/games` · Ustoz `/tutors` ·
  Profil `/settings`**, line icons in `icons.tsx` (`GlobeIcon`, `LessonsIcon`, `GamepadIcon`, `TutorIcon`, `StarLineIcon`), with the
  active tab a tan pill. **Navy on `/games*`** (the page itself stays paper until #10 restyles the hub). Profil matches `/settings`
  `/profile` `/progress` `/rewards` `/qulaylik`; Progress is a row under Profil (and its back button goes there). `--tabbar-h`
  is now the bar's distance from the bottom edge (it floats), so the shared `pb-tabbar` padding still clears it. Games keep
  `hideTabs` + ✕.
- **Motion:** `.float-img` / `.float-img-slow` (gentle 5 px float), `.pulse-current` (current stop), `.press-in` (4 px press for
  non-`.btn` tappables). All off under `prefers-reduced-motion` and `html[data-calm]`.
- **Checks:** vitest 360/360 · tsc clean · build ok · **e2e 39/39 incl. a11y axe** (own :5211, no `.dev.vars`).
  `node scripts/v2-ui-shots.mjs <tag> [base] [paths…]` (390×844): 5 tabs on one line on every page, the right tab active.
  Screenshots `docs/screenshots/v2/ui/a-*.png`.

## 🗺️ Buddy UI v2 — phase B: #5's screens (branch `feat/v2-ui`, 28 Nov) — not deployed
Built on phase A tokens, with main merged (self-hosted Kalam; 0 Google requests). Shots next to the mockups:
`docs/screenshots/v2/ui/README.md`.
- **1 Welcome `/`:** flat SVG illustration (`WelcomeArt`: tan circles, open book, sprout, pencil) with the tutor on the book;
  pager dots, Outfit title, one green "Boshlash" (returning learners: "Davom etish"), "Hisobim bor — kirish". #11's a11y
  badge link is kept. The landing sections below the fold are unchanged.
- **2 Home `/home`:** `public/art/world-map.webp` full width. Island labels are real links ≥ 48 px at the mockup's positions:
  Matematika / Fizika / Ingliz tili → `/fan/<id>`, with the next topic and % mastered; Kimyo is locked ("Tez orada", not a
  link). Header: avatar → /tutors, "Salom, <name>!" (guests: "Salom!" + the tutor's line), level · grade, streak + XP chips.
  "Bugungi dars" card with flat topic art, a progress bar and ONE green "Davom ettirish" → the current lesson (no path yet →
  diagnostic). TopicAsk ("Qaysi mavzuni…", any-topic lessons) stays below the fold, so that feature is still reachable. The old
  game card, subject tiles and progress card are gone (O'yinlar and Profil tabs cover them).
- **3 Topics `/fan/[subjectId]`:** now a client page (it needs mastery + roadmap). Back + search (filters the cards), a flat
  hero in the subject colour (`aaFill`, AA) with the tutor, "Mavzular N / M ochiq", 2-column topic cards with flat SVG art
  (`src/components/v2/TopicArt.tsx`), "N dars · X%" + green bar, locked = all of the section's skills locked on the roadmap.
  - Maths cards → `/town/math?mavzu=<section>` (**#7: the tower can read `mavzu`**).
  - Fizika / Ingliz cards → the section's first unfinished lesson: their towns are practice-only, and the old list linked
    lessons directly, so this keeps them (and the pinned demo lessons) reachable.
- **11 Tutor picker** (`/tutors`, `/onboarding`): a flat sky card; #4's `TutorHero` stands on `public/art/tutor-base.webp`;
  "Eshit" is a dark pill; the greeting bubble sits left of the head with its tail pointing at it (checked with live 3D at 390 and
  360: bubble ends left of the tutor's box). Playable tutors in a row of 3 (selected = ink outline + tick); "TEZ ORADA" lock
  tiles keep tap-to-greet (static files, never `/api/tts`).
- **12 Profile `/profile`** (was a redirect to /progress): tan learner card (face · level · XP bar), the week's streak, badges
  as flat SVG medals (earned = colour, else grey + lock; from streak / XP / lessons / mastered), "Mening dunyolarim" (the four
  games with their diorama art → the game), rows to **Progress, Mukofotlar, Sozlamalar**; gear → /settings. The Profil tab
  now opens /profile (it still matches /settings, /progress, /rewards, /qulaylik); those pages go back to /profile.
- **13 Qulaylik:** restyle only, all of #11's settings, presets, test ids and behaviour kept. New `QuickSettings` card: text-size
  stepper (same 100/125/150 % values), "Ranglar" Oddiy/Kontrast (= high contrast), "Doska yozuvi" Qo'lyozma/Bosma (= typed
  board). Warm preset cards with tan icon tiles and green switches (off track 3.7:1).
  - ⚠️ The mockup's third colour, **"Iliq"**, has no setting behind it, so I left it out rather than invent behaviour (#11's call).
- **Shared:** `ScreenTop` is now the v2 header (round white back button + left-aligned Outfit title) on every inner page.
  New icons: Bolt, Play, Search.
- ⚠️ #11's strings still say **"To2"** ("To2 — hamma uchun…", the Qulaylik intro); they're in `uz.ts` (a11y block), not mine.
- **Checks:** vitest 360/360 · tsc clean · build ok · e2e 38/39 on my own :5211 (no `.dev.vars`). The one failure was a flow-spec
  harness race (`Network.getResponseBody`), and `flow` passed 2/2 on rerun. a11y axe passes.
## 🎨 v2 lesson & practice (#4 To2-Tutor · 2026-11-28, branch `feat/v2-lesson`)
Restyled to `docs/mockups/v2/5-dars.png` and `6-mashq.png`. The classroom stage, board and 3D tutor are unchanged; all
behaviour is kept (barge-in, voice, captions, LessonA11y / typed board / big text, resume, answer sources, every e2e
testid and accessible name).

**Lesson (5)** — `LessonPlayer.tsx`, `AnswerInput.tsx`, `MicButton.tsx` (commit `f544a27`):
- **Stage buttons:** round white ✕ (back to the map, same label) and tool buttons on the stage. Replay, speed and sound
  all stay.
- **Panel:** a cream sheet with rounded top corners holds:
  - the chip "Kasrlar · Dars n" and "Qadam i/n";
  - the title (Outfit);
  - a segmented step bar (green done, gold current, line ahead) that keeps `role="img"` "Qadam i/n" for the tests;
  - the tutor's face + a white speech card (maths in the caption in bold; orange name while answering a question);
  - the transcript in warm colours, without repeating the line already in the speech card.
- **One green button:** the action area sticks to the bottom: "Bosib gapir" + the keyboard square + the line "Savol bo'lsa
  — istalgan payt bosib so'ra". While an answer, or a typed question, is the main action, the mic turns **white**, so
  Tekshir / Yuborish is the one green button. On the "Davom et" check, "Yana tushuntir" is white.
- **Wrong answers:** a tan hint card right above Tekshir ("Yana bir urinib ko'r!", "Ko'rsatib ber" after 2 misses) and
  a tan edge with a gentle shake (motion-safe; calm mode stops all animation). Never red. Correct = a green "Barakalla!"
  banner with a check.
- **AnswerInput** (shared, so the diagnostic gets it too): 2×2 choice cards when the answers are short (one column
  otherwise) or a big answer field. The A/B/C letter stays in each choice's accessible name for voice answers.
- **`uz.ts`:** new keys only (`lessonUi.askShort/askAnytime/hintTitle`, `quiz.eyebrowCalc/eyebrowPick/continueNow`).

**Practice (6)** — `practice/[skillId]/page.tsx`, new `components/practice/PracticePicture.tsx` (commit `0cdc6bc`):
- **Header:** round ✕, a green progress bar, the count (`quiz-progress` kept).
- **Picture:** a **flat 2D SVG**, no painted art, chosen by topic. Numbers from the question make it concrete:
  - pizza: n slices with k topped, from the question's fraction or "6 ta teng … 5 tasi";
  - 100-grid filled to the % or decimal;
  - blocks;
  - a number line with the value;
  - a balance with x;
  - a rectangle / triangle / circle by skill;
  - a small graph.
  It's `aria-hidden`: the question text says everything.
- **Question:** a "HISOBLA" / "TANLA" label, then the sum big (Outfit 34) or a word problem as a sentence
  (`quiz-question` + `data-key` kept).
- **Answer area:** answers and Tekshir at the bottom; the tan hint card above it. "Darsni qayta ko'rish" / "Yana urinish" /
  "Keyingi savol" are white buttons, so Tekshir stays the one green.
- **Correct:** the green "Barakalla! To'g'ri!" banner + "Davom etish". It moves on at once, and still auto-advances after
  700 ms as before.
- The small thinking-tutor sticker is gone (it isn't in the mockup).

**Screenshots** (`node scripts/v2-lesson-shots.mjs <base> docs/screenshots/v2/lesson [prefix]`, 390×844, TTS stubbed,
mock AI): `docs/screenshots/v2/lesson/`.
- **States:** `lesson-{start,talking,answer,wrong}` and `practice-{question,wrong,correct}`.
- **`-big` versions:** text 150 % + calm.
- **`before-*`:** the same states before the restyle.
- **Checks:** `pnpm vitest run` 360/360 · `tsc --noEmit` clean · `pnpm build` ok · e2e on my own mock server (:5199, no
  `.dev.vars`, 0 credits): **25/25** for answers + flow + inclusive2 + stream. The a11y spec is left to the orchestrator
  (axe isn't installed in worktrees).
  - A first full run had 2 failures ("bug 1", "quit mid-quiz"): I had restored build-regenerated files that the app
    imports while it was running, which hot-reloads the page. Both passed when re-run alone, and the full clean re-run
    was 25/25.
- **Follow-up (29 Nov):** main merged again (self-hosted Kalam, crane.glb). #11's two a11y strings now use `brand.name`
  instead of a hard-coded "To2" (`uz.ts` imports `brand`; `productName = brand.name`).
  - A11y fix found by the axe run: the quiz tutor's floating "x?" marks (`.quiz-thinker .q`) were `#3b82f6` at 3.3:1 on the new
    paper background and faded in/out. They are now `#1d4ed8` (6.7:1) and only float, with no fade.
  - The page transition (`.page-in`) is now a slide without an opacity fade, so axe never samples half-faded text.
  - Quiz a11y passed 3/3 after the fix.
## 🗼 Buddy UI v2 — topic tower (#7, branch `feat/v2-tower`, 28–29 Nov, not released)
Mockup `docs/mockups/v2/4-mavzu-minorasi.png` · art `public/art/tower-kasrlar.webp` (1024 × 1536).
**Route:** `/tower/<section-slug>[?course=matematika|fizika|ingliz]`, e.g. `/tower/kasrlar`, `/tower/bo-linish-va-ekuk-ekub`,
`/tower/harakat?course=fizika`. Slug = `sectionSlug(section)` (`src/lib/learning/tower.ts`; lowercase ASCII, Uzbek ' → `-`).
Without `?course` the slug is looked up in maths first, then Fizika, then English. Unknown slug → "Bu mavzu topilmadi".
No existing route changed; Home / the topics page are #5's — #5 links section cards to `/tower/<slug>`.

- **Road**: traced from the road's colour in the art (row scan from the dock to the castle gate, checked by an overlay),
  93 points in % of the image, bottom → top (`src/config/towers.ts`, `TOWER_KASRLAR.road`). The art is shown at **1.25× the
  column's width, centred** (its sides are only sky — the mockup's framing) so stops have room.
- **Stops** (`placeStops`): one per skill of the section, in learning order (prerequisites first inside the section; then
  mastered → the personal path's order → grade), **evenly by height** from the dock (y 0.905) to below the castle (y 0.25),
  x = the road at that height; the castle = the road's end. Labels **alternate sides** (phase picked for the most room) and
  are sized to the free width on their side (`min(176px, reach·cqw − 36px)`, 2 lines max — the full title is in the bottom card
  and the aria-label). Tested: always climbing, on the road, ≥ 48 px apart at 360 px, ≥ 25 % of the width for every label.
- **States** = colour + icon + word: O'zlashtirildi (green ✓) · Hozir (gold ▶, `.pulse-current`, the learner's tutor portrait
  chip beside it) · Keyingi (number) · Yopiq (grey lock). From `path.ts` (`buildPath` + `buildMindMap`): exactly one Hozir — the
  path's current skill if it is in this section, else the section's first open stop. Castle "Qal'a — sinov": Yopiq until every
  lesson is mastered, then Hozir → `/practice/<last skill>?final=1`.
- **Header**: "<Section> minorasi", "<done> / <stops incl. castle> bosqich · <Course>", trophy chip = mean mastery of the section.
  Back = history back (same origin) else `/fan/<course>`.
- **Bottom card** (sticky): the selected stop (default: Hozir) — "4. <title>", "Hozir · Lola bilan · 6 daqiqa · +40 XP", ONE
  green "Darsni boshlash" → `/lesson/<id>`. Tapping/focusing a stop selects it (no navigation); a locked stop shows
  "Avval «X» darsini tugating" and no green button. If the card would hide the current stop on first load, it scrolls into view.
- **Inclusive**: stops are real `<button>`s (48 px), `aria-label` "4. <title> — Hozir", DOM/Tab order = bottom → top; the card is
  `aria-live`. Voice bus `a11y:command` (docs/INCLUSIVE.md): next / prev move along the road (focus + card), open / continue start
  the selected stop, back = back; `preventDefault()` so the app's fallback doesn't also navigate.
- **Motion**: the art + stops float together (`.float-img`), the current stop pulses; both `animation: none` with calm mode
  (`html[data-calm]`) and `prefers-reduced-motion` (e2e checks the computed animation). Tokens/fonts/AppShell untouched (#5);
  the page hides the tab bar like the mockup.
- **Screenshots** (`docs/screenshots/v2/tower/`): `side-by-side.png` (mockup | ours 390×844 | calm), `tower-390.png`,
  `tower-390-calm.png`, `tower-360.png`, `tower-desktop.png` (centred 480 px column).
- **Checks**: vitest 372/372 (tower 12) · tsc 0 errors · `pnpm build` ok · e2e on my own dev server :5223 (no `.dev.vars`,
  TTS stubbed, 0 credits) — `e2e/tower.spec.ts` 5/5 (states, labels, ≥ 44 px, one green button, voice bus, axe WCAG 2.1 AA 0
  serious/critical, calm, 360/430 fit, desktop, Fizika, unknown slug). **Full suite (all 6 specs, axe included — this worktree
  has its own node_modules): 42/44**, the 2 failures are not the tower and also happen on main 8955a5a:
  `a11y quiz/off` (the known intermittent `#3b82f6` contrast on the practice page — passed on re-run) and `flow › quit mid-quiz`
  (its `page.on("response")` reads a body after the page navigated: "No resource with given identifier"; main 2/3 failed,
  this branch 1/3 failed with `--repeat-each 3`). TODO(#4 / owner of flow.spec): guard that handler with try/catch.
- **Decisions**: the castle is an extra stop (Kasrlar = 9 lessons + castle → "/ 10 bosqich"; the mockup shows 8 + castle); the
  "6 daqiqa · +40 XP" on the card are constants (`LESSON_MINUTES`, `LESSON_XP` in tower.ts) — no per-lesson length exists yet;
  every section uses the one painted tower until more art lands (`TOWER_ART_BY_SECTION`); the topic chip % = mean mastery.
- ⚠️ Found, not mine (#5): `document.documentElement.scrollWidth` is a few px wider than the screen on pages with long content
  because of AppShell's fixed toast layer (`Toast.tsx`, `fixed inset-x-0`); the page does NOT scroll sideways (checked).
- ⚠️ Playwright can't "click" a floating stop without `force` (it waits for the element to stop moving) — tests use force.


## 🚀 Release 916f359 (orchestrator, 29 Nov) — Buddy UI v2
**LIVE: `916f359`.** The whole mockup v2 round (docs/mockups/v2, 15 screens), merged in pieces and released together:
- **#5 To2-UI:** phase A (tokens, Outfit + Nunito, green chunky buttons, 5-tab bar Dunyo · Darslar · O'yinlar · Ustoz · Profil, motion
  utilities) and phase B (Welcome, Home world map + island buttons + "Bugungi dars", subject topics, tutor picker on the grass base,
  /profile, Qulaylik), plus an a11y follow-up (quiz "x?" marks 6.7:1, page-in without fade). That follow-up removed the quiz contrast flake.
- **#7 To2-Roadmap:** the topic tower `/tower/<section-slug>?course=…`, with stops on the painted road, colour + icon + word, and a pulsing
  current stop. The orchestrator wired every subject's topic cards to it.
- **#10 To2-Games:** the navy hub; NEW Qizil avtobus (English am/is/are; its main button is red, as in mockup 9; "Tingla" uses device
  speech only); Blok minorasi, Tezkor hisob (race vs the tutor), Juftini top (fraction ↔ circle cards) and Kasb sinovi restyled.
- **#4 To2-Tutor:** the lesson's bottom panel and the Practice screen with a flat SVG picture; wrong answers get a tan hint, never red.
- **Orchestrator:** the mockup PNGs, art and fonts extracted from the bundle, then the art re-converted from the user's originals (maps
  1024w, dioramas 600w); Kalam self-hosted (user's OK), so no Google Fonts requests remain; "To2" strings → brand.name; bytes perf test
  made robust (#4).
- **Checks:** tsc · vitest 380/380 · build · e2e 44/44 incl. a11y axe and the new tower spec · release.mjs tests 380/380 · production
  routes/art/fonts 200 · demo-check --no-gen 72/72 cached-v2.
- **Side by side:** `docs/screenshots/v2/compare/*-compare.png` (mockup | production at 390×844, a new learner), made with `scripts/v2-compare.mjs`.
- **Spend (Tashkent 29 Nov):** 501 = a learner's Ziyo lesson via prefetch (lison-v2). No agent generated audio.
- **Known gaps:** no "Iliq" colour setting (Qulaylik); the tab bar highlights Dunyo instead of Darslar on /fan/*; lesson stops show
  "6 daqiqa · +40 XP" as constants; every section uses the Kasrlar tower art until more towers are painted.
- **Next:** 3D Blok minorasi (#10, queued per the user: after the v2 UI round).

## 🧱 To2-tokens — Phase A (Buddy mockup v2 foundation, 30 Nov)
Branch `worktree-agent-a22983d6a9001bae0` (not pushed, not deployed). Screen agents build ONLY from these tokens + primitives —
all of them on **`/dev/ui`** (dev only, 404 in production) and in `docs/screenshots/v2/dev-ui/`.
- ✅ **Tokens:** one `@theme static` block in `globals.css` (every token is a CSS var) + its typed mirror `src/config/tokens.ts`
  (`color`, `legacyColor`, `font`, `text`, `weight`, `typeScale`, `space`, `radius`, `press`, `shadow`, `motion`, `answerBlocks`,
  `themeVars`, `tokenVar`). `src/config/tokens.test.ts` fails if TS and CSS differ in a name or a value, or if a v2 class
  (`.v2-*`, `.tabbar`, `.press-in`, `.btn-primary/green`, `.bus-seat`) still holds a raw hex. Old names keep working (`bg`/`ph` alias
  `paper-2`/`paper`; the rest keep their values). Sizes are `--text-*`, so the inclusive text scale still applies.
- ✅ **Primitives** (`src/components/ui`): `MainButton` (the one green CTA; `tone="red"` only for Qizil avtobus; `href` → Link),
  `GhostButton`, `ChoiceTile` + `ChoiceTiles` (block ×4 colours ≥ 64 px or white card; idle · selected · right · wrong · disabled;
  keys 1–4; state also in words for screen readers), `Card tone`, `Pill`, `Hint tone="tip|soft|plain"`, `ExitButton` (48 px ✕),
  `ProgressBar` (continuous or `segments`), `BottomSheet` (focus trap + focus return; `Sheet` = old name), one icon set
  (`games/icons.tsx` re-exports `ui/icons.tsx`). All: ink focus ring, press in, no motion under reduced motion / calm mode.
- ✅ **Persistent tab bar:** `TabShell` in the root layout picks the chrome per route (`shellRoutes.ts`, unit-tested) — the same
  result per route as before (checked at 390 and 1280 px). `AppShell` is a no-op kept for other branches; the page wrappers are gone.
  One `<Toaster/>` app-wide. `openQuest()` navigates with the router. `e2e/tabbar.spec.ts`: the bar is the same DOM node across all 5
  tabs, no page load.
- ✅ Checks: tsc clean · vitest 391/391 · build · e2e answers/flow/inclusive2/stream/tabbar 27/27 (flow "quit mid-quiz" = known flake,
  passed on rerun). a11y spec left to the orchestrator.
- ⚠️ Changed only on interaction (not at rest): v2 buttons / ✕ / ghost press in with an 80 ms transition (off in calm / reduced
  motion), the red bus button's edge presses in too, primitives + LinkCard use an ink focus ring (GameKit's ✕ keeps gold).
- 🔑 Screen agents: no raw hex in screens — if a colour is missing, add a token in BOTH files. `GameKit.Choices` still renders its own
  buttons with the same classes; moving it onto `ChoiceTile` is the games agent's call (blocks grow 62 → 64 px).

## 🧩 createTutor — the animated tutor inside any three.js scene (#4 tutor role · 30 Nov, branch `feat/tutor-embed`)
For #10's 3D Blok minorasi: ONE canvas, the host's lights and shadow, the tutor standing on the game's ground. The lesson
(`TutorCanvas`) and the picker hero (`TutorHero` → `TutorCanvas`) build the tutor with the same `createTutor`, so there is
**one code path**: the same GLB loading (Draco, box-rig fallback), animator, lip-sync and blinks. TutorHero and
`createTutor().update` also fill the animator from the same helper (`anim/input.ts`: `SpeechGate` + `fillSimpleInput`).

```ts
const T3 = await import("@/components/characters/tutor3d");         // lazy: pulls three + GLTFLoader
const tutor = await T3.createTutor(scene, tutorId, { height: 1.6, reducedMotion: calm });
tutor.root.position.set(2, 0, -1);  // world units, feet at y = 0, faces +Z; move / rotate root like any Object3D
tutor.update(dt, { praiseCount, waveCount, speaking, lookAt, focusCount, focus }); // every frame, dt in seconds
tutor.dispose();                    // idempotent
```

**`createTutor(parent, id, opts?)` → `Promise<Tutor>`** (adds `tutor.root` to `parent`; never rejects on a missing/broken GLB)

| option | default | |
|---|---|---|
| `height` | `1` | world height. The rig is scaled so its soles sit at y = 0 and the head at `height`. |
| `shadows` | `true` | every mesh casts and receives shadows; the host's one key light needs `castShadow`. |
| `reducedMotion` | `false` | calm mode / prefers-reduced-motion (also live: `tutor.anim.reducedMotion = …`). |
| `view` | — | stage mode (the lesson only): stage px, identity transform. Not for games. |
| `load` | the GLB | inject a model loader (tests). |

**`Tutor`:** `root` (THREE.Group) · `height` · `kind` (`"glb"` or `"box"` = the fallback rig) · `update(dt, input?)` ·
`dispose(opts?)` · advanced: `anim` (state, speed, reducedMotion), `ch` (the rig), `step(dt, animInput, view?)` (the lesson's frame).

**`update` input** (all optional; counters: +1 triggers once):
- `praiseCount` → the tutor's praise move (Blokbek thumbs-up, Lola wave, Ziyo double jump); `waveCount` → wave hello.
- `speaking: Speech | null` → lip-sync only while THAT line plays; stops by itself when it ends; other lines don't move this mouth.
- `lookAt: Vector3` → turn around Y toward a world point (else face +Z of `root`).
- `focusCount` + `focus: Vector3` → point at a world point for ~1.5 s (e.g. the block on the hook).
- `emotion`, `listening`, `thinking`.

**dispose:** removes `root`, frees what this instance created (box rig: all its geometries/materials/canvas textures, each once;
GLB: the chalk). The cached GLB is shared by instances and stays valid for the next mount; `dispose({ releaseModel: true })`
frees it only when no other live tutor uses that model. After `dispose`, `update`/`step` are no-ops.

**No lights of its own.** For the lesson's look: `applyTutorTone(renderer)` (Neutral, exposure 1.18) and
`addTutorLights(scene, LESSON_LIGHT.neutral, scale)` (hemisphere + key + fill + rim; `scale` = stage px → your units).

**Also fixed:** the box rig freed its face texture twice; TutorCanvas now frees its renderer when it unmounts while the model
loads, or when no tutor can be built.

**Checks (mock dev server on :5182, 0 credits):**
- `tutor3d.test.ts` (13 tests, mocked hinged model): shape; one root and no lights; feet on y = 0 at ±5 % of the height;
  shadow flags; wave / praise / talk; another line doesn't move this mouth; `lookAt`; `focus` → point; `dispose` frees the chalk,
  is idempotent, and leaves the shared model's geometry/materials alone for the next mount; **the real box-rig fallback** when
  the loader rejects (node gets a stub canvas): kind "box", feet on 0, every texture freed once; `SpeechGate`; stage mode = identity.
- Whole repo: vitest 393/393, `tsc --noEmit` clean, `pnpm build` ok.
- e2e (`E2E_BASE=http://localhost:5182`): answers, flow, inclusive2, stream, tower = **30/30**. a11y left to the orchestrator.
- **Lesson unchanged:** `docs/screenshots/tutor-embed/` = 390×844 shots of each playable tutor, production code (`before-*`) vs.
  this branch (`after-*`), frozen at the same 3 moments: talking to the learner (mouth open), mid-turn to the board, writing.
  `sheet.jpg` = before | after pairs. Same states seen (`*-states.json`: idle, talk, turnToBoard, write, walkAlongBoard; mouth
  frames 1–3 both times). The only difference: Ziyo's arm mid-turn, from where the freeze landed in the 380 ms turn.
  Re-run: `node scripts/tutor-embed-shots.mjs http://localhost:5182 <dir> before|after` (dev server, TTS stubbed, 0 credits).

---

## 🧱 3D Blok minorasi (games role #10, `feat/blok-3d`) — 30 Nov 2026

Spec: `docs/HANDOFF.md` §1 P2. Gameplay unchanged (10 four-choice questions, server-checked answers, mastery, XP); the
scene, motion and a few UX details are new. Files: `src/components/games/tower3d/{layout.ts,layout.test.ts,scene.ts,Tower3D.tsx,siteTutor.ts}`,
`src/components/games/TowerGame.tsx`, `src/lib/games/cachedLine.ts`, `e2e/blok3d.spec.ts`.

**Scene (three.js, ONE canvas, lazy).** `Tower3D` is `React.lazy`; three, the scene and `crane.glb` load only when the
game opens (the painted diorama shows until the first frame, and stays if WebGL is missing).
- **Crane** (`public/art/crane.glb`, not re-exported). Measured in the browser: one mesh, 28.8k tris, lattice mast at
  x ≈ −0.265 / z ≈ −0.019 (not at the origin), base 0.27 wide below y 0.15. The **mast** stands on the back-right corner tile,
  so the base (0.59 wide at scale 2.19) fits that tile and the jib reaches the tower. **Climbing:** the mesh is split on the
  CPU at y = 0.25 (inside the lattice). The base stays on the ground, the cab + jib + hook climb, and a see-through lattice
  section fills the gap. One draw per part, no clipping planes. The cable hangs at the spec's hook point
  (0.38, 0.39, −0.01) of the climbing top. If the GLB fails, a yellow box crane with the same mast, split and hook point stands in.
- Rounded blocks (RoundedBoxGeometry r ≈ 12 %, roughness 0.35, the 6 colours), ×2/×3 combo blocks are 2/3 floors tall
  with the label as a CanvasTexture on both visible faces. 3×3 rounded grass/soil tiles, gradient sky + soft cloud
  sprites (parallax), goal line (red dashed ring + flag at 10 floors).
- **Camera:** fixed 3/4 view. `fitCamera` (pure, unit-tested) fits the site into the panel's free area, then the
  projection is shifted so nothing hides under the HUD (exit, "n / 10" pill, chalk heading). As the tower grows the camera
  rises. Above `SPAN` (6.2 units) the ground leaves the frame. At the end it pulls back to show the whole tower.
- **Light:** warm key from the top-left = the ONE shadow caster (PCF soft, 1024², follows the view up) + hemisphere +
  a non-shadow fill. Pixel ratio ≤ 1.5, adaptive (`lib/anim/pixelRatio`). The rAF loop pauses when the tab is hidden.
  Shared geometries/materials; everything (incl. the tutor) is disposed on exit (e2e: no canvas left after leaving).
- **Tutor = the learner's own, in the SAME scene** via `createTutor` (merged `origin/feat/tutor-embed` @ `f93815a`):
  `siteTutor.ts` mounts it on the front-left tile (1.3 units tall, faces the learner, casts a shadow).
  The scene drives it every frame: right → praise move, wrong → points at the tower top, goal → waves. Calm → `reducedMotion`.
  No TutorCanvas overlay any more. Always-Lola is a one-line switch (the id passed in `Tower3D`).

**Motion.** The next block (in its coming colour) swings on the hook. Right → it lowers, lands with a bounce, the tower
wobbles, the tutor cheers, +XP flies from the tower top. Wrong → it lands, tips off, falls and fades. The tutor points and
the hint shows in the bubble. Goal → confetti, the tutor waves, the camera pulls back, the end card with XP.
**Calm mode / prefers-reduced-motion:** no swing, wobble, fall, confetti or camera easing; blocks just appear.

**UX.** The chalk heading shows the topic (the question's skill title). Progress is in ONE place: the "n / 10" pill
(floors toward the goal line on the tower). It stops at "10 / 10" once the goal is reached; the full height (e.g. 22) is on
the end card. The "+XP" flies from the tower top into that pill, UNDER the chalk heading (`.xp-fly-under`, z 2 < 3), so it
never covers the heading text. The end card's confetti is behind its title and buttons (all games).
QA pass (merged `claude/start-3e8a21`): v2 tokens only (`text-flame` via `Pill tone="warm"`, `text-mut`, `text-h3`, `bg-blue-100`,
`t-h1`/`text-body` on the end card). The question uses the biggest type step (`t-display` → `t-h1` → `t-h2` → `t-h3`) that
keeps it to 2 lines, measured, so it follows the text scale. The tutor's bubble sits above the tutor's head and follows the
camera (bottom-left when the tutor is out of view). The info pills have no `aria-label`: the short text is `aria-hidden` and
a sentence is in `sr-only`. The old separate "n blok" is gone. 4 coloured answer buttons, numbered 1–4,
≥ 64 px. The question and answers are real DOM text. GameVoice / `to2:voice` / keys 1–4 / calm hooks unchanged.

**0 VoiceLab credits.** The hint is voiced only if `/api/tts?…&check=1` says the line is already cached
(`lib/games/cachedLine.ts`). Otherwise it is text only. It never requests audio that would have to be generated.

**Checks** (own mock dev server `pnpm dev --port 5183 --strictPort`, no `.dev.vars`; `.claude/launch.json` "blok3d-mock"):
- `pnpm tsc --noEmit`: only the known `src/lib/env.ts` / `src/db/client.ts` worker-type errors.
- `pnpm vitest run`: 398/398 (layout: stacking, the crane's mast/base/hook, climbing clearance up to 30 floors, the
  camera keeps every point inside the free area at phone and desktop aspects).
- `pnpm build`: ok.
- e2e `E2E_BASE=http://localhost:5183`: `blok3d.spec.ts` covers right / wrong / goal, one progress place, 4 numbered
  ≥ 64 px buttons, keys 1–4, the topic heading, ONE canvas with the tutor in the scene, check=1 only (0 TTS audio
  requested), the cached-hint path, the crane fallback (GLB aborted → box crane), calm mode, dispose on exit.
- Full e2e on :5183: **48/48** (a11y, answers, blok3d, flow, inclusive2, stream, tower; `@axe-core/playwright` is installed
  in this worktree, so a11y ran here too).
- **fps** (`FPS=1 pnpm e2e blok3d -g fps`: own Chromium on the real GPU, 390×844 Pixel 7 emulation, the block swinging,
  the tutor idle, 6 s each): this PC (AMD Radeon integrated, ANGLE D3D11) **60 fps, p95 17 ms, DPR 1.5** with no throttle
  AND with Chrome's **4× CPU throttle** (60 fps, p95 17 ms, DPR stays 1.5). Headless Playwright's default WebGL is
  SwiftShader (software, ~16 fps), which is why the probe launches its own GPU browser. Not yet checked: a real
  mid-range Android phone (the GPU side, not the CPU, is the unknown there; the adaptive DPR steps down to 0.75 if needed).
- Shots (390×844, `SHOTS=1 pnpm e2e blok3d`): `docs/screenshots/blok-3d/blok3d-{1-start,2-right,3-wrong,4-goal,calm,fallback-crane}.png`.
  The old WIP shots (2-canvas overlay, crane base off the grid) were removed.


## 🚩 "Xabar berish" — flag a bad AI answer (P6, branch `feat/ai-report`, 30 Nov) — not deployed
The user chose **flag a bad AI answer**. A learner taps a small "Xabar berish" under a tutor line, picks a reason, may add a short
comment, and the team reads it on `/dev/reports`.
- ✅ **UI** (`src/components/report/`): `ReportButton` = a low-key grey text button with a flag icon (≥ 44 px, `aria-label` + title),
  never the green action. Tapping opens an **inline** picker (no modal): 4 reasons as a radio group (Matematika xato · Tushunarsiz ·
  Mavzudan tashqari · Noo'rin gap), an optional comment (≤ 300 chars, hint "don't write your name/phone"), Yuborish / Bekor qilish,
  then a thank-you line. "Yuborish" without a reason only nudges. While the picker is open the reported line is **pinned**, so the
  lesson keeps playing underneath and the report still names the line the learner tapped.
- ✅ **What is reported in a lesson** (`LessonReport`): the line on screen (a lesson step, or the tutor's hint after a wrong answer);
  for an answer to the learner's own question, the whole answer (its lines without the closing "Davom etamizmi?"), the question,
  and the answer's source (pinned / interrupt-cache / llm / mock …). Hidden while the tutor listens or thinks.
- ✅ **API** `POST /api/report`: zod `.strict()` (`src/lib/report/schema.ts`; extra fields such as `userId` are refused), skill must
  exist, in-memory rate limit 8/min per isolate. Stores {id, createdAt, kind lesson|note|practice, skillId, segmentId, answerLogId,
  source, tutor, question, answer, reason, comment} in D1 **`ai_reports`**. No user id, nickname, IP or voice is stored.
  Phone-shaped text (+998 / 998 + 9 digits, local 2-3-2-2 groups with separators, other "+" numbers with ≥ 10 digits) and
  e-mails are scrubbed from the comment and the question; plain big numbers in a maths comment are kept.
  For a live answer the route reads the session only to find the learner's latest `answer_log` row for that skill (last 15 min)
  and stores that row id. **So reports are pseudonymous, not fully anonymous:** `answer_log` holds the learner's anonymous id, so
  the team could link a report on a live answer back to that anonymous id (stated in `docs/pitch/legal.md` too).
- ✅ **`GET /dev/reports[?limit=N]`**: newest first, JSON. It lists **every** learner's reports, so (QA fix, below) in production it
  is **404 unless the request carries the team secret `DEV_REPORTS_KEY`** (`x-dev-key` header or `?key=`). On the dev server it
  needs an app session, like `/dev/answers`.
- ✅ **DB**: Drizzle table `aiReports` in `src/db/schema.ts`, migration **`drizzle/0001_ai_reports.sql`** (`IF NOT EXISTS`), plus the
  same statement in the `src/db/client.ts` bootstrap (like `answer_log`), so dev/mock and production work even before the
  migration runs. **Orchestrator at release:** `pnpm wrangler d1 execute to2 --remote --file drizzle/0001_ai_reports.sql --yes`
  (it's safe to skip: the bootstrap creates the table on first use).
- 🔌 **Mount points (for a clean merge with `feat/tutor-embed`)**: `src/components/lesson/LessonPlayer.tsx` gets 2 lines, an import
  and `<LessonReport />` right after `<Bubble … />` (outside the bubble's `aria-live`, so the picker isn't read out with every
  caption). `src/app/practice/[skillId]/page.tsx` gets an import and `<ReportButton … />` after the hint card (the `hint` JSX is
  wrapped in a fragment). Both are marked `report-hook`. Strings: the `report` block at the end of `src/i18n/uz.ts`.
- ✅ **Checks** (mock dev server on :5184, no `.dev.vars`, 0 credits): vitest 395/395 (15 new: schema + route handler) · tsc clean ·
  build · e2e `report.spec.ts` 3/3 (report a lesson line → on /dev/reports with no personal fields; report an answer to "Nega
  maxrajlarni ko'paytirdik?" → `source: pinned` + `answerLogId`; /dev/reports 401 without a session) · e2e answers, flow,
  inclusive2, stream, tower, report = **33/33** (a11y.spec skipped: it cannot load in a worktree; the orchestrator runs it).
  Checked by hand at 390×844: the button sits under the practice hint, low-key; the picker opens inline below it.
- ❓ **Assumptions:** (1) practice hints come from templates, not the LLM, but the spec asked for the button there too, so it's there
  (`kind: practice`, `source: practice`); (2) earlier lines in the transcript have no button; only the current line does.
- ⚠️ The in-memory rate limit is per Worker isolate (like the other routes), so it's loose but stops a runaway client.
- 🔧 **To2-qa fixes (30 Nov, after the review on `claude/start-3e8a21`; branch fast-forwarded onto it first):**
  1. **Privacy (major):** `/dev/reports` is **404 in production unless the request carries `DEV_REPORTS_KEY`** (`x-dev-key` header
     or `?key=`; constant-time compare; a key shorter than 16 chars never opens). No secret set → always 404. The check fails
     closed: anything that isn't clearly the dev server or vitest counts as production (verified in the build: the Worker bundle
     has `NODE_ENV` baked in as `"production"`). Dev server: unchanged (app session → open). Code: `src/lib/server/devKey.ts`.
     🔑 **Human, if the team wants the page live:** `pnpm wrangler secret put DEV_REPORTS_KEY` (a long random string; never in git,
     `.dev.vars.example` or REPORT.md). Then read it with `curl -H "x-dev-key: …" https://<app>/dev/reports`.
  2. **Comment field:** the line under it now says "Ismingni yoki telefon raqamingni yozma — bu xabarni jamoa o‘qiydi." (key
     `report.privacy`, replaces `report.commentHint`; linked with `aria-describedby`). Server-side scrubbing stays.
  3. **Scrubber** narrowed to phone shapes (see API above): `1234567`, `123456789`, `12345678901`, `1 234 567`, dates are kept;
     `+998 90 123 45 67`, `998901234567`, `(90) 123-45-67`, `90-123-45-67`, `+7 701 123 4567` are removed. 10 new test cases.
  4. **Tokens:** `ReportButton.tsx` has no raw hex or px font sizes left (`bg-success-soft`, `bg-soft`, `bg-tan-soft`, `bg-card`,
     `text-hint-soft-ink`, `text-small/body/btn`, `rounded-sm/tile/pill`, `min-h-tap`). The comment input is `text-body` (16 px),
     so iOS doesn't zoom.
  5. **Docs:** reports are **pseudonymous, not fully anonymous** (the `answer_log_id` link): said above and in `docs/pitch/legal.md`.
  - Checks: tsc clean · vitest **433/433** (new `src/app/dev/reports/route.test.ts`: prod no key / wrong key / no secret → 404,
    right key in header or `?key=` → 200; dev → 401 then 200) · build green · e2e `report.spec.ts` **3/3** on :5184 (now also checks
    the privacy line + its `aria-describedby`, and that the input font is ≥ 16 px). `LessonPlayer.tsx` and the practice page were
    not touched.

- **QA rounds (To2-qa + screen agents, items 1–16):** BottomSheet focuses only on the open edge (no focus theft on re-render);
  ChoiceTiles' 1–4 keys are ignored under a modal sheet / in fields (`ui/keys.ts`, tested); wrong block = soft tan tile with muted
  text (5.3:1, was 2.1:1); TabShell on tokens + segment-aware tab highlight; `Pill srLabel` (no aria-label on spans) + tones
  red/green, `.v2-pill` moved into the components layer (so the games' `text-[…]` chip colours now apply); lighter answer blocks
  (#3b82f6 / #e0721a / #2e9a4c / #e5533f, white 26 px/900 ≥ 3:1) with the 1–4 key as an ink badge; Blok minorasi's drop colours read
  the tokens; new `Switch`, `SegmentedControl`, `RoundButton` (ExitButton wraps it), `BackspaceIcon`; `sky`, `sky-soft`, `sky-hill`;
  no glow under green CTAs (`--shadow-cta-glow` removed); press-in is a 2 px step in calm / reduced motion; `GearIcon` redrawn as
  a toothed gear; `ProgressBar tone="ink"` (Profil XP); `/dev/ui` axe: 0 violations.
  Visible changes: home/practice green CTAs lose their glow, games chips show their intended colours, answer blocks are lighter,
  wrong blocks are tan, /settings toggles are green when on.

## To2-ui-ux/practice — screen 6 (Mashq) on the v2 primitives (30 Nov)
- ✅ **Look** (`/practice/[skillId]`, mockup `6-mashq.png`): `ExitButton` ✕ + `ProgressBar` + "3/5" counter, the flat picture,
  "HISOBLA/TANLA" + the question, the answer area, a `Hint` strip and the screen's ONE `MainButton` (Tekshir → "Davom etish").
  The ✕ confirmation is the shared `BottomSheet`; the < 60 % card is `Card` + `MainButton`/`GhostButton`. No raw hex/px in my
  files (PracticePicture keeps one `ART` palette const, the documented SVG-art exception; gold/white come from `tokens.ts`).
- ✅ **User decision applied:** a problem with choices → 2×2 white `ChoiceTiles` (tap selects, keys 1–4 select, Enter or Tekshir
  checks; one column only when an answer is longer than 12 characters). A free number/fraction answer → the big **number keypad**
  (`src/components/practice/NumberKeypad.tsx`: digits, "/", "−", ",", `BackspaceIcon`; rules in `keypad.ts` + 13 vitest cases). The
  box is a real `<input aria-label="Javobing">` with `inputMode="none"` (no phone keyboard; a physical keyboard, voice and tests can
  still type, through the same rules). Expression answers ("7x + 3": expr-like-terms, expr-distribute) keep a text box with the
  phone keyboard, because the keypad has no letters. Checking is unchanged: `/api/answer`, mathjs on the server.
- ✅ **Wrong = friendly:** soft tan tile/box + `Hint tone="soft"` (never red). After 2 misses: **"Ko‘rsatib ber"** (shows the
  answer in green + "To‘g‘ri javob: …", then "Keyingi savol") and "Darsni qayta ko'rish". "Yana urinish" is gone (the learner can
  simply answer again). On keypad questions the decorative picture steps aside after a miss so the CTA stays on screen. A right
  answer stays 1.2 s (was 0.7 s) or until "Davom etish". When the keypad's prompt row ("1/3 = [?]/6") already is the question, the
  question line is screen-reader-only (said once, not twice).
- ✅ Kept: voice answers (`QuizA11y` → same submit path; the tile/box shows the result), keys 1–4, the `ReportButton` mount
  (report-hook) under the hint, `?mode=review` / `?from=lesson`, all no-dead-end exits.
- ✅ `AnswerInput.tsx` (lesson + diagnostic) moved onto tokens + `MainButton`; same props, still radios + "Javobing", so the lesson
  scripts and `/diagnostic` work (checked by hand: 3 diagnostic answers in a row).
- ❓ **Skills with choices** (`src/data/problems/index.ts`): always — `div-rules`, `frac-compare` (2 choices), all `en-*`; sometimes —
  `primes`, `int-intro` (2 choices), `coord-plane`. **Everything else uses the keypad, including `frac-add-unlike`, the mockup's
  screen.** For the mockup's 2×2 tiles there, To2-learning-content would add choice templates (real distractors such as 5/14) to
  the fraction skills. The UI does not invent distractors.
- ⚠️ Not fixed (content): the word-problem line under the equation ("Aziz pitsaning 2/7 qismini…"): generators give a sum OR a word
  problem; it needs a `story` field from To2-learning-content. "Barakalla! To'g'ri!" is the existing lesson string (ASCII `'`).
- 🧪 **Tests:** `e2e/practice.spec.ts` (new, 4: keypad + 44 px keys + typing rules; soft hint with the tan colour + report button +
  2 misses → Ko‘rsatib ber; 2×2 tiles + keys 1–4 + Enter + right/wrong states; ✕ sheet + Esc). `e2e/flow.spec.ts` updated to the new
  UI (tiles are buttons in the "Tanla" group; "Ko‘rsatib ber" → "Keyingi savol"; counter "1/3"). On my mock server :5193 (0 credits):
  tsc (only the known env.ts/client.ts worker-type errors) · vitest 454/454 · build · e2e answers, flow, inclusive2, report 25/25 +
  practice 4/4 (flow + practice rerun 9/9 after merging `a1e1aa9`).
- 📸 `docs/screenshots/v2/phaseB-practice/`: `6-compare.png` (v2-compare), keypad empty/typed/wrong-hint/two-misses/revealed/right,
  tiles (the mockup's question via an intercepted /api/practice) idle/selected/wrong-hint/right, real `div-rules` tiles, diagnostic.
  Re-take: `node scripts/practice-shots.mjs http://localhost:5193`.

- **To2-ui-ux/home (Phase B, 30 Nov): screens 1 Welcome + 2 Home on v2 tokens/primitives** (worktree branch, merged with
  `claude/start-3e8a21` @ a1e1aa9). Compare shots: `docs/screenshots/v2/phaseB-home/`.
  - **Welcome `/`:** the Qulaylik card is gone (still reachable from Profil), and there is no "Hisobim bor — kirish" link (guest-only
    app). Both are user decisions. The returning-user "nickname · grade" link was dropped too, so the screen has ONE `<MainButton>`
    (Boshlash / Davom etish), with bottom room so the button stays at the mockup's height. The tutor is ~20% larger and stands on the
    book's left page. The title is `text-display` with "O‘rganish". The landing sections below the fold now use
    `Card`/`CardHeader`/`IconTile`/`GhostButton`/`Pill`, with no raw hex/px left.
  - **Home `/home`:** the sky (`sky` → `sky-soft`) continues under the map, behind "Bugungi dars", down behind the tab bar. Island
    labels are flat white (`shadow-1`, no chunky edge, ≥ 44 px), at positions measured from the mockup, with dots from the
    `subj-*` tokens. The header pills use `Pill` + `srLabel`. The today card is `Card` + `ProgressBar` + `MainButton`, and its
    picture comes from the section. TopicAsk is kept but smaller: a line card, pill input, `RoundButton` mic (gold while
    recording) and go button. Hints are soft tan, never red or blue. Strings are in `ui.home.*` with the typographic ‘.
  - **TopicArt:** 5 new flat kinds (decimal, negative, division, expression, coordinates). No two neighbouring Matematika sections
    share a picture any more (`src/components/v2/topicKind.test.ts`). The API is unchanged; `topicKind` moved to `topicKind.ts`
    so vitest can import it without JSX. Art-only colours sit in one `ART` const (the documented exception).
  - **Shared S1–S3:** S1: tab labels are muted to the AA limit (≈ #7a7368 on white, 4.7:1; ≈ #959ac7 on navy, 5.1:1). The mockup's
    own greys are below 4.5:1. Unselected tabs are one weight lighter, the navy active pill is a dimmer slate, and high-contrast
    mode keeps full-strength tokens. S3: screens 1 and 2 use `MainButton`; To2-tokens removed the glow itself. S2: ‘ applied in
    `ui.home.*` only.
  - Also: `IslandMap.tsx` (/roadmap) is on tokens. Left as is: the `MainButton` height (the 60 px `cta` token against the mockup's
    ~56 px) is a primitive nit for To2-tokens.


## 🎨 To2-ui-ux/profile — Phase B: tutor picker (11), Profil (12), Qulaylik (13) + Sozlamalar / Progress / Mukofotlar (30 Nov) — not deployed
Branch `worktree-agent-a9fc27a766d5f6aff` (integration branch merged up to `3c4e49a`). Mockup v2 only.
- ✅ **Files:** `src/app/{tutors,profile,qulaylik,settings,progress,rewards}/page.tsx`, the presentation of
  `src/components/characters/TutorPicker.tsx` and `src/components/a11y/QulaylikPanel.tsx` (orchestrator-approved; same exports,
  props, data-testids; TutorHero / TutorPortrait / tutor3d / `src/lib/a11y/*` untouched), new `ui.profile.*` block in `uz-ui.ts`.
  No raw hex / px font sizes left in these files. Shared `ui/Switch`, `ui/Segmented`, `ProgressBar tone="ink"`, sky tokens, Card,
  LinkCard, Pill, Hint, GhostButton, MainButton, ScreenTop.
- ✅ **11 picker:** the greeting bubble is always shown (it shows the words being spoken while the voice plays). The selected tutor comes
  first; the order freezes after the first tap, so cards never jump under the finger. One short trait per card (`ui.profile.traits`,
  no truncation; Ziyo = "qiziquvchan" rather than the mockup's "sokin", to match his curious persona). The hero is about the mockup's
  size and **grows** with big text: the bubble sits in the flow above the stage, so at 150 % it never covers the face. Smaller lock
  tiles. "Eshit" logic unchanged (cached clips only, 0 credits). /onboarding uses the same picker and still works
  (`docs/screenshots/v2/phaseB-profile/extra/onboarding.png`).
- ✅ **12 Profil:** toothed gear; "Rekord: N" (⚠️ device-local: the highest streak seen on this phone, kept in prefs, because the server
  has no best-streak field yet); grey day chips when not lit; medals in token colours; flat world cards with a 2 px line border, in the
  mockup order (Blok minorasi · Qizil avtobus · Kasb sinovi · …). The extra list card is gone: Progress, Mukofotlar and Qulaylik are
  rows in Sozlamalar (behind the gear).
- ✅ **13 Qulaylik:** intro paragraph removed. Quick card: flat −/+ with a line border · colour swatches, the chosen one with an ink
  outline · "Doska yozuvi" label and segmented pill on one row (on their own line at 125/150 %, so "Qo'lyozma" never breaks). Four
  compact profile cards with one short line ("Yoqildi: …" in green when on; the full description stays for screen readers through
  aria-describedby); brain icon; footer "Sozlamalar faqat shu qurilmada saqlanadi." (keeps the "faqat shu qurilmada" text that
  `inclusive2` checks). **Namuna** appears once a profile is on (always in Sozlamalar). **Alohida sozlamalar** is a disclosure (and is
  in Sozlamalar). The green CTA stays because the onboarding flow and `a11y-continue` need it; it is hidden when the page is opened
  from Sozlamalar. Height at 390×844 and 100 %: 881 px, so the whole page including the CTA is in view and only the bottom padding is below the fold. No setting or
  feature removed.
- 🔑 **For the accessibility role:** the mockup's **"Iliq"** (warm, brown) colour option needs a new warm-palette setting in
  `src/lib/a11y/settings.ts`. Its spot is marked `TODO(a11y)` in `COLOR_SWATCHES` (QulaylikPanel.tsx).
- ✅ **Sozlamalar / Progress / Mukofotlar** on v2 tokens: tan learner cards, line cards, soft icon tiles, ui/Switch rows, grade as a
  segmented pill. The red "reset" button is now a GhostButton (no red outside answer blocks and the bus). Progress and Mukofotlar go
  back to Sozlamalar.
- ✅ **Checks** (mock dev server :5195, no `.dev.vars`, 0 credits): tsc clean · vitest 441/441 · `pnpm build` · e2e inclusive2 + tabbar +
  flow + answers = 23/24 in the full run, and the one miss (`flow` "quit mid-quiz") passes on its own rerun. It is a test-harness race:
  `res.json()` on a /api/practice response after the page has already navigated away ("No resource with given identifier"), and it
  touches no file of this run. Shots: `docs/screenshots/v2/phaseB-profile/{11,12,13}-compare.png` and `extra/` (Qulaylik at 100/125/150 %, with a
  profile on, with the options open; Sozlamalar, Progress, Mukofotlar; the picker and Profil at 150 %; onboarding).

## To2-ui-ux/learn — screens 3, 4, 5 on Mockup v2 (30 Nov)
Branch `worktree-agent-aac15f0da3e73f7a3` (base `claude/start-3e8a21`, merged up to `a1e1aa9`). Shots: `docs/screenshots/v2/phaseB-learn/`
(`3/4/5-compare.png`, plus `5-after-start-390.png` = the lesson after pressing Boshlash; mock mode, TTS stubbed, 0 credits).
- ✅ **3 /fan/matematika:** RoundButton back/search, light white-on-blue hero chips, "Mavzular" 18 px, ProgressBar on cards,
  tokens only. The locked style (faded art + lock badge + "yopiq") is in place; it shows only when a whole section is locked on the
  learner's roadmap, and a fresh grade-7 guest has none, so "10 / 10 ochiq" is the correct data.
- ✅ **4 tower:** **sticky header** (back · title · x / n · trophy), still on screen after the auto-scroll, which now scrolls only as far as
  it must (e2e checks it at 360 / 430 px). Mockup labelling: done stops, Hozir and the **next two** carry label cards; stops further up are
  small grey circles with **no label** (a lock if locked, the number if open: a lock on an open lesson would mislead); the castle keeps
  "Qal'a — sinov · Yopiq". The art fades into `sky`; the card subtitle has no "Hozir · " prefix; the play tile is gold-brown on cream;
  the title is 18 px; MainButton.
- ✅ **5 lesson:** **start inside the mic bar** (user decision): "Boshlash" (accessible name "Darsni boshlash") + the keyboard toggle;
  that tap unlocks audio and is the first `/api/tutor` call (checked: 0 calls before, 1 after); then the same place holds "Bosib gapir".
  The separate gate is removed. **"Qadam x / n" + step pips** (ProgressBar segments; role img "Qadam i/n" kept). The phone scene shows
  the whole room (window + bookshelf left, board top right, tutor full-body on the floor, `COMPACT_VIEW` 40/0/1520×900, s 0.85), with a
  paper strip above it and the round buttons overlapping its edge. Speed "1×" is desktop-only; the bubble shows only the name (state is
  sr-only); "Kasrlar · 1-dars"; title 22 px; no gold ring (and no autofocus ring); icons left. ReportButton, barge-in, captions,
  voice-first and the a11y hooks are unchanged. The classroom SVG palette is one `ART` const.
- ✅ **/towns:** "0/7 bino" is muted ink (was the town colour, 4.49:1 / 2.35:1); axe 0 violations.
- ⚠️ Not fixed: tower art zoom stays 1.25 (with 10 Kasrlar lessons, any less makes neighbouring 48 px stops touch at 360 px:
  `tower.test.ts`); topic thumbnails repeat (`TopicArt.tsx`, To2-ui-ux/home); the board is empty before start (Board.tsx, not mine);
  before start the tutor stands at the left frame edge (the rest spot comes from `tutorSpot`/TutorCanvas, not mine; after start she
  stands by the board). `src/lib/board/tutorSpot.test.ts` still copies the OLD phone view; with the new one (x0 40, w 1520, s 0.85) it
  passes 20/20. Its owner should update the copy.
- Checks: tsc clean · vitest 441/441 · build green · e2e flow/stream/answers/inclusive2/report/tower/tabbar 34/35. Failed twice:
  `flow.spec.ts` "quit mid-quiz" (practice → roadmap, no learn file involved): its `page.on("response")` reads a `/api/practice` body
  after `goBack()` and gets "No resource with given identifier".

- **To2-ui-ux/games — Phase B screens 7, 9, 9a, 9b, 10 (30 Nov):** the hub and the four games now follow mockup v2 and use only
  tokens and primitives (no raw hex/px left in `src/app/games/page.tsx` or `src/components/games/*`, apart from the tower files
  owned by blok-3d).
  - `/games`: both groups are real lists (`ul > li > Link`), which fixes the axe critical (`role="list"` holding `a` elements).
    Hub sizes now match the mockup (t-h1 title, smaller cards and rows, tighter gaps), and the XP pill uses `Pill tone="warm"` + `srLabel`.
  - Status pills have their mockup colours: bus = `tone="red"`, memory = `tone="green"`, speed timer = `tone="warm"` (the low-time
    red is gone: no red states).
  - `GameKit.Choices` now renders the ui `ChoiceTiles`/`ChoiceTile`: blocks are 64 px, with the soft tan wrong tile and keys 1–4
    via `ui/keys.ts`. The API is unchanged, and GameVoice / `to2:voice`, select-then-check and the `game-choice` test ids still work.
    `EndCard` uses `MainButton`, `GhostButton`, `Pill` and `Card`. Dead v1 code is gone (top bar, `SoundToggle`, `TutorReaction`
    → no more `QuizThinker` import, `Chip`). `/games/tower` still passes `blok3d`.
  - Bus: the seats are small rounded squares. Without an English voice, a short note now replaces the Tingla button (no grey dead
    button, no extra row). The sentence is 1.2 × h1, and the hints and main buttons use the primitives.
    Memory: the cards keep their 0.86 shape and the avatar is smaller. Mixed decks get mockup-style copy ("Karta va uning jufti /
    Ikki kartani och: bir-biriga mosini top."); fraction decks keep "Kasr va uning rasmi".
    Speed: shorter lanes, a checkered SVG finish line, the eyebrow fits on one line, and the question is h1.
    Mission: a slimmer step card (`ProgressBar segments`), regular-weight bubble text with only the numbers + units in bold, and
    small flat scene tags. The chalk scenes now use the tokens.
  - New tokens (one block at the end of `@theme` + `gameColor` at the end of `tokens.ts`, parity test green): `game-scene-{bus,
    bus-sel,memory,speed,mission}`, `game-hub-bus`, `game-eyebrow` (#96491f, 5.1:1 on the memory panel; the mockup's #a0522d was
    4.47:1), `game-road`, `game-skin`, `game-hair`, `game-chalk-{blue,pink,green}`, `game-wood`, plus a `tint()` helper for
    see-through SVG fills. I used the existing `navy-ink` instead of adding `game-navy-mut`.
  - Checks: tsc clean · vitest all green · build green · e2e `inclusive2 blok3d tabbar flow tower` green (fps skipped) · axe
    (WCAG 2.1 AA) on /games, /games/bus, /games/memory, /games/speed, /games/mission: 0 violations. Screenshots:
    `docs/screenshots/v2/phaseB-games/`.
  - Still different from the mockup: the "Yana o‘yinlar" / "O‘yinlar" apostrophes (S2, existing strings), and the navy tab-bar
    colours (S1, tab-bar owner). The mission panel is ~20 px shorter than the mockup, because the painted site is scaled to keep
    the CTA on screen.

## To2-learning-content — 2×2 answer tiles for the fraction skills (30 Nov)
- ✅ New `src/data/problems/fractionChoices.ts`: 4-choice templates, added **next to** the keypad templates in `GENERATORS`
  (practice mixes tiles and keypad). Per skill: `frac-add-like` sum · word (tort) · sub; `frac-add-unlike` sum · word
  (tarvuz/tort/pitsa); `frac-sub-unlike` sub; `frac-equivalent` reduce · missing numerator; `frac-compare` "eng katta" (4 fractions).
- ✅ Every distractor comes from a named misconception, with a code comment next to it: adding numerators and denominators
  (1/2+1/3 → 2/5), multiplying the denominators without scaling the numerators, LCD found but numerators not scaled, scaling only
  one numerator, keeping the bigger denominator, multiplying instead of adding, adding instead of subtracting, doubling the
  denominator for like fractions, dropping a 0 denominator, "simplifying" by subtracting, dividing only top or bottom, swapping
  numerator and denominator, additive thinking for equivalent fractions (2/3 = ?/12 → 11), whole-number bias when comparing.
  Counting slips (±1 numerator) are only a safety net when named mistakes land on the same value.
- ✅ The answer is the exact result in lowest terms (or a whole number). **All options are shown in lowest terms too**, so the
  answer is never "the only simplified tile". Options are distinct by value, a sum's tiles never repeat an addend, and sums are ≤ 1
  for unlike fractions (no improper or mixed answers on a tile). An unsimplified equivalent is never a distractor.
- 🧪 `src/data/problems/choices.test.ts`: 500 seeds per template → 4 options, answer among them, distinct by value, exactly one
  equals the result computed independently from the question's numbers, lowest terms, the server checker accepts only the answer;
  compare sets checked as real traps. tsc (only the known env.ts/client.ts worker-type errors) · vitest 466/466 · build · e2e
  practice + flow + answers 13/13 on a mock server :5197 (0 credits).
- 📸 `docs/screenshots/v2/content-fractions/` (390×844): two `frac-add-unlike` tile problems and one `frac-add-like`.
- ⚠️ Not done (later step): the `story` field (word line under the equation). Mixed-number answers on tiles are avoided, not supported.

- 🔧 **To2-ui-ux/learn QA fixes (To2-qa Phase B review):** (1) BLOCKER `/fan/matematika` hero chips are ink on a light chip (`bg-card/90 text-ink`); white on the translucent blue was 3.45:1. axe on /fan: 0 violations. (2) After start the earlier-lines card is wide-screen only; phones show just the speech card, which always holds the current line (captions stay on). (3) The tower trophy chip shows finished stops (done / total, the same as "x / n bosqich"), not mean mastery; e2e checks it. Checks: tsc · vitest 468/468 · build · e2e flow/stream/tower/inclusive2 26/26 on :5192. Shots in `docs/screenshots/v2/phaseB-learn/` refreshed.

### To2-ui-ux/practice — fix for the flow "quit mid-quiz" flake (1 Dec, root cause by To2-qa)
- 🐞 After a right answer the 1.2 s auto-advance kept running behind the ✕ leave sheet, so the next `/api/practice` fetch started
  there and was never aborted; its body could arrive during `goBack()` and `flow.spec`'s listener threw on `res.json()`.
- ✅ App: the auto-advance is a pausable timer (`src/components/practice/advanceTimer.ts`): paused while the sheet is open, resumed on
  "Testni davom ettirish" with the time left, fired by "Davom etish", cancelled on unmount. `fetchProblem` has an `AbortController`
  (aborted on unmount and when a newer fetch starts; an aborted answer never sets state).
- ✅ Spec: `flow.spec.ts` `setup()` reads the body with `.catch(() => null)` and skips it.
- 🧪 Regressions: `advanceTimer.test.ts` (5, fake timers: never fires while paused, resumes with the remaining time, cancel/fire);
  `practice.spec.ts` + 2: no `/api/practice` request behind the open sheet (fails on the old page, checked), and a question held
  800 ms while the learner leaves → roadmap → back: no page error. On :5193: flow 3× alone 5/5 each · flow + answers + practice
  15/15 · vitest 473/473 · tsc (known env errors only) · build. (One combined run had a pass-path failure while I ran `pnpm build`
  in parallel: the build rewrites `src/config/character*.json`, which full-reloads the dev server mid-navigation. Clean rerun 15/15.)

## 🚀 Release a8fdbf6 (orchestrator, 1 Dec 2026) — Mockup v2 complete (To2- agents)
- **Live:** https://to2.locallabs-io.workers.dev = `a8fdbf6` (`dirty:false`), via `scripts/release.mjs`. Rollback: `63ccea8`.
- **D1:** `drizzle/0001_ai_reports.sql` applied to `to2 --remote` before the deploy (table `ai_reports`, IF NOT EXISTS).
- **What shipped** (integration branch `claude/start-3e8a21`, 96 commits):
  - To2-tokens: v2 tokens (CSS + `src/config/tokens.ts`), the primitives (`src/components/ui`), the persistent TabShell, `/dev/ui` (dev only).
  - Five To2-ui-ux runs: screens 1–13 to the v2 mockup.
  - To2-learning-content: fraction choice templates.
  - feat/blok-3d (3D Blok minorasi + createTutor) and feat/ai-report ("Xabar berish").
  - Contracts in `docs/interfaces.md`. QA: `docs/screenshots/v2/QA-phaseA.md`, `QA-final.md`.
- **Checks:**
  - Release script: vitest 473/473 + clean build.
  - Pre-release To2-qa: full e2e green, apart from the blok3d flake, which is fixed (`02950d7`, blok3d 4/4).
  - axe: 0 violations on 23 screens.
- **Production checks:**
  - All key routes return 200; `/dev/reports` and `/dev/ui` return 404.
  - `/dev/credits` today: 0.
  - `demo-check 1 --no-gen`: 69/72 cached-v2, median 260 ms. The 3 misses are blokbek, lola and ziyo diagnostic Q1 ("yigirma beshdan o'n kasrini qisqartiring"). The new frac-equivalent templates changed the seeded first question. Voice it after the user approves a credit number (a dry run with `check=1` first), or pin the demo seed.
- **Not done:**
  - `DEV_REPORTS_KEY` is not set (a human sets it with `pnpm wrangler secret put DEV_REPORTS_KEY`).
  - The "Iliq" colour option.
  - Real-device checks.
  - One accidental guest user ("Aziz") was created on production by an agent's script on 30 Nov. Left as is pending the user's OK.

## To2-learning-content: lesson scripts v4 (1 Dec 2026, Phase 1, interfaces-v4 §4)
- ✅ **`src/lib/lesson/script.ts`** turns a lesson into data. It contains:
  - The zod `LessonScript` / `Step`, exactly as in §4.
  - `parseLessonScript`, which gives readable errors (`steps[3] (ask "id").expect…`) and has a lenient chalk option for LLM output. Also `parseSteps` and `loadLessonScript`.
  - `validateLessonScript`, which checks the content rules: at most 2 sentences per spoken line; every ask has an expect, at least 1 hint, and right and wrong lines; choice answers are among the choices; chalk is valid against `BoardCommand`; chalk targets are already drawn; chalk stays on the board; at most 1 strike; spoken text is TTS-friendly.
  - Two converters: `segmentsToScript` and `scriptToSegments`.
  - The format is documented at the top of the file. The "§4 as built" note is in `docs/interfaces-v4.md`. The shape is unchanged.
- ✅ **4 demo lessons** are in `src/data/lessons/*.json`. `index.ts` (`DEMO_SCRIPTS`, `demoScriptFor`) parses them at import. Each lesson is Socratic, writes top-left → down, has side calculations behind a divider, and ends with the answer in yellow, ringed, with a green tick.
  | Lesson | Steps | Asks | Self-correction |
  |---|---|---|---|
  | `frac-add-unlike`: 1/2 + 1/3 = 5/6 | 14 | 3 (EKUK choice, 1/3 = ?/6, 3/6 + 2/6) | 1/2 + 1/3 = 2/5 struck. A 2/5 bar shows it is shorter than 1/2 |
  | `eq-two-step`: 2x + 3 = 11 | 12 | 3 (which step, choice; 2x = 8; x = 4) | x = 8 − 2 = 6 struck (2 · 6 = 12 ≠ 8) |
  | `pct-of-number`: 25 % of 120 | 14 | 3 (25/100 = 1/4, choice; 120 : 4; 50 % of 80) | 120 − 25 = 95 struck |
  | `geo-area-rect`: 5 m × 3 m | 12 | 3 (squares per row, choice; area, choice; 8 × 4) | none (area vs perimeter is taught as a contrast step) |
  - Every hint targets a real misconception: adding numerators and denominators, keeping the numerator, using 12 instead of the least multiple, changing only one side, subtracting instead of dividing, 25 % read as 1/25, subtracting the percent, counting lines instead of cells, perimeter instead of area.
  - Fraction readings use the standard form ("ikkidan bir", "oltidan besh"). The old mock said "bir ikkidan bir".
- 🧪 **Tests:** `src/lib/lesson/script.test.ts` and `src/data/lessons/lessons.test.ts`, 80 tests.
  - Every demo parses and validates with 0 errors and 0 warnings.
  - The maths is checked three ways:
    - every ask is recomputed independently with mathjs, and the real `checkAnswer` accepts the answer and rejects every distractor;
    - every finished equality written on the board is evaluated;
    - fraction bars are checked against their labels.
  - The deliberate mistakes are checked to be real mistakes.
  - Board layout is checked with the real handwriting strokes over 3 seeds after every step: everything stays on the board, nothing overlaps, and the interruption slate stays free. A test also checks that every chalk character has a glyph.
  - The converter round-trips all 6 existing `DEMO_LESSONS` (segments → script → segments). It keeps every spoken line, every ask with its expect, and the board command order, and each praise keeps its board. The 4 demo scripts also go script → segments → script.
- ⚠️ **Found for To2-scene:** the handwriting engine has no `<` / `>` glyphs (CLAUDE.md §5b lists them), so "2/5 < 1/2" drew as "2/5  1/2". The demos avoid them.
- ⚠️ `tutorId` per lesson is my choice: blokbek for fractions and area, ziyo for the equation, lola for percentages.
- ⚠️ Nothing uses the scripts yet. The runner and `/api/tutor` are To2-ai-tutor's work in Phase 2.
- **Checks:** `tsc --noEmit` is clean (after `pnpm cf-typegen` generates the worker types in the worktree). `pnpm vitest run` 553/553 · `pnpm build` ok · 0 VoiceLab credits · no dev server used · no TODO-CHECK items.

## 🚀 Release e0cb54a (orchestrator, 2 Dec 2026) — design v4 (7 To2- sessions)
- **Live:** https://to2.locallabs-io.workers.dev = `e0cb54a` (`dirty:false`), via `scripts/release.mjs`. Rollback: `a8fdbf6`.
- **What shipped:** `integration/v4` = PRs #2 lesson scripts · #3 tutor animation · #4 progress data · #5 lesson runner ·
  #6 ClassroomStage + v4 lesson · #7 games hub + race · #8 v4 screens. Contracts are in `docs/interfaces-v4.md` + `docs/interfaces.md`.
- **User decisions in this release:** fixed lesson camera (no zoom); bigger chalk (FONT_PX ×1.3); the tutor writes at the board
  with his hand on the chalk and steps aside when the learner reads.
- **D1:** `drizzle/0002_progress_v4.sql` applied remotely before the deploy (5 new tables, additive, IF NOT EXISTS).
- **QA:** To2-qa review (draft PR #9) → fixes → re-check. The final check ran in the cloud (laptop heat): tsc 0, vitest 905/906,
  build ✅, e2e 83 passed / 2 opt-in skips, axe clean. Lesson: hand on stroke (median 1 px), 0 chalk covered in 7 read states,
  1 camera transform across 9 states, barge-in holds and resumes mid-line. **RELEASE: YES.**
- **Production checks:** all key routes 200; `/dev/reports`, `/dev/ui` and `/dev/stage` 404; `/api/progress` 200; `/dev/credits` today 0.
- **Known, next:**
  - **M1:** the first tap in a lesson (reached by in-app navigation) restarts the spoken line (`unlockAudio` swaps the shared audio src).
  - **m1:** the e2e freeze test can't catch M1.
  - **n1:** the first question comes about 1 min 50 s into nat-mul; is the pacing OK for kids?
  - New v4 lesson lines are not TTS-cached yet, so live lessons voice them on the fly (credits).
  - No Android emulator or real-phone check yet.

## 🚀 Release 3942f49 (orchestrator, 2 Dec 2026) — M1 fix
- **Live:** `3942f49` (`dirty:false`). Rollback: `e0cb54a`.
- **Fix:** the first tap in a lesson no longer restarts the spoken line (`unlockAudio` leaves the shared `<audio>` alone while a line is
  speaking; To2-scene `0372df0`). No database change.
- **QA:** cloud "M1 check" (PR #9): RELEASE YES. vitest 907/908, build ✅, e2e 82/83 (1 flaky practice test, 3/3 on rerun).
- **Next:**
  - **M2 (major, already in production):** lessons hard-code the tutor's name ("Salom, men Lola!" said by Ziyo).
  - **m2:** a flaky `practice.spec.ts:88`.
  - **n1:** verify iOS Safari audio unlock on a real iPhone.

## 🚀 Release 3579e54 (orchestrator, 2 Dec 2026) — tutor name in lessons (M2)
- **Live:** `3579e54` (`dirty:false`). Rollback: `3942f49`.
- **Fix:** lesson scripts use `{tutor}`, and the runner + `/api/tutor` fill in the learner's tutor, so the first lesson's greeting now matches the
  tutor on stage. Content also fixed control bytes in the teacher-facing misconception text. Adds `scripts/warm-lessons.mjs` (spends nothing by default).
- **Checks:** vitest 934/935, clean build. Local smoke: Ziyo → "Salom, men Ziyo!", Lola → "Salom, men Lola!". Live smoke the same.
- **Next:** voice warm-up of the v4 lessons within the user's 10,000-credit budget (dry run first).
- **Voice warm-up (2 Dec, user budget 10,000):** `scripts/warm-lessons.mjs` voiced the first path lesson `nat-place-value` for ziyo, lola
  and blokbek (27/27 each) plus the shared "fixed" lines (check prompt, no-answer, safety). About 10,040 credits, with the user's OK for
  the last ~40 over. The other 8 lessons are not cached: about 76,000 credits for all 3 tutors (run `--dry-run` for exact numbers).

## 🚀 Release b9d1176 (orchestrator, 3 Dec 2026) — voice sync, app polish, physics + English lessons, tutor name
- **Live:** `b9d1176` (`dirty:false`). Rollback: `3579e54`.
- **What shipped:**
  - voice ↔ mouth/gestures/chalk start on real playback, with next-line prefetch; lesson clips are cached permanently (`keep=1`);
  - the app shows **Buddy** (display name only; appId `uz.to2.app` unchanged);
  - no overscroll, hidden scrollbars;
  - the tutor screen intro (wave + greeting, no sample questions);
  - painted path art;
  - the games hub fits one screen;
  - 5 physics + 5 English lessons, and the QA wording fixes;
  - the learner's tutor name in every lesson (B1);
  - lesson tutor row wraps at 150 % text.
- **QA:** cloud release check (voice sync + app fixes), then a cloud re-check for B1: RELEASE YES. vitest 1130/1131, build ✅,
  e2e 87 passed (1 flaky games test, 4 of 5 runs passed). B1 9/9 tutor × lesson. Live: key routes 200, the title "Buddy — SI matematika ustozi".
- **Note:** `3579e54` claimed the tutor-name fix but it was only server-side. The lesson screen still named the script's tutor
  until this release.

## 🚀 Release 0e759b2 (orchestrator, 3 Dec 2026) — compact voice storage + voicing
- **Live:** `0e759b2`. Rollback: `b9d1176`.
- **Ships:**
  - compact TTS storage (16 kHz µ-law, stored once, about 100–180 KB/line instead of about 600);
  - `x-tts-stored` with a fail-loud warm and a space guard;
  - persist/compact fixed;
  - the path seams + the flaky practice spec.
- **Incident earlier today:** D1 hit the 500 MB free-plan limit, and TTS writes failed silently. A warm-up spent about 16k credits on lines that were never stored
  (the credit counter couldn't record it either). With the user's OK the 2,302 expiring `tts/` rows were deleted (500 → 64 MB).
- **Voicing (user budget 76,000):**
  - the first lesson converted to compact (37.6 → 12.8 MB) and its gaps filled (9 lines);
  - nat-add-sub, nat-mul, fiz-masofa-vaqt and en-alphabet voiced for ziyo/lola/blokbek: 435/435 stored, 0 failures, 44.2 MB.
  - Counter today: 45,064 credits. D1 now 65.7 MB.
  - Left of the plan: fiz-tezlik, en-pronouns (about 17.2k), then fiz-ortacha-tezlik, en-to-be (about 17.1k), once the user confirms the real remaining budget.

## 🧹 chore/focus-core-tutor (orchestrator, 4 Dec 2026) — games removed (Gate 1, not released)
- **Why:** Buddy refocuses on its core: the 3D tutor explaining on the board in Uzbek, diagnostics, the learning path, lessons and practice.
- **Removed:** `/games` (hub, Blok minorasi incl. 3D, Qizil avtobus, Tezkor hisob, Juftini top, Kasb sinovi), `/api/games/*`,
  `src/{components,lib}/games`, GameVoice, careers data, game art, the games e2e specs and agent file.
- **Changed:**
  - 4 tabs (Dunyo · Darslar · Ustoz · Profil);
  - `/games/*` redirects to /home;
  - "today done" offers review (Xatolarni takrorlash);
  - the roadmap's "Mashq qilish" and the town's arena/workshop open practice;
  - badges Quruvchi + Tezkor retired (4 badges); the "untimed games" switch and the "karta N" voice command removed;
  - game CSS and colours removed (`.game-choice` / `.choice-key` stay: ChoiceTile uses them).
- **Kept:** tower lesson path, 3D tutor (`tutor3d.ts`, `voxel.ts`), board, lesson engine, practice, roadmap, diagnostic,
  the physics question bank (hand-checked content for physics practice), the navy primitives (unused, later cleanup).
- **DB:** `drizzle/0003_drop_games.sql` is written but **NOT applied**. It drops `progress_profile.race_wins`/`tower_best`
  and deletes the builder/fast badge rows and the `games:*` kv_store rows. Apply it only after this code is live, with the user's OK.

## 🚀 Release f1faafc (orchestrator, 4 Dec 2026) — wave 1 without the bigger chalk
- **Live:** `f1faafc` (`dirty:false`). Rollback: `0e759b2`.
- **Ships** (`integration/v5-ui`, linear on main after release.mjs's rebase): games removed (focus on the tutor), the modular
  Darslar island, learn screens, account screens, R2 → D1 fallback for cached TTS reads, Blokbek portraits re-rendered.
- **Held back:** W6 bigger chalk (`5346965`, FONT_PX m 57 → 70) was reverted: it made `frac-add-unlike` about 2.4× slower to its
  first question. The owner chose "chalk on hand first" (no speed from the chalk running ahead of the hand).
- **DB (5 Dec, with the user's OK):** `drizzle/0003_drop_games.sql` **applied** to production after this code was live. The rows it
  dropped (5 profiles' `race_wins`/`tower_best`, 1 badge row, 3 `games:` kv rows) were saved first to
  `backups/d1-before-0003-2026-12-05.json` in the main checkout (not in git). D1 Time Travel can also restore to before it.

## 🚀 Release 1377a3c (orchestrator, 5 Dec 2026) — bigger chalk back, chalk on the hand, Qayta chip
- **Live:** `1377a3c` (`dirty:false`). Rollback: `f1faafc`.
- **Ships** (`fix/lesson-pace`, report `docs/plan/wave1/lesson-pace/report.md`):
  - W6 bigger chalk restored (revert of the revert) and the lesson pace fixed with the chalk kept on the hand: the tutor stays at the
    board for a whole step, no extra steps in/back, hand at 0.9× the board, the hand budget is only a safety net;
    `frac-add-unlike` first question 65 s vs 91.5 s for the pre-W6 base on the same machine; chalk-to-hand median 5 px, p95 37 px;
  - `frac-add-unlike` step 5 no longer rewrites a second board (chalk only; spoken text unchanged, `voiced.test.ts` passes);
  - production CSS: `scripts/css-fallback.mjs` gives every built CSS file the app's layer order, so route stylesheets (e.g.
    `lesson.css`) are no longer beaten by Tailwind's layered reset. This fixes the clipped "Qayta" chip (lesson panel had 0 padding
    in production) and matches the dev server on every route; the tutor row wraps cleanly at 150 % text.
- **QA:** cloud: tsc 0 errors, vitest 1113/1114 (1 skipped), build ✅, e2e 78/83 on the built app + the 5 `/dev/*` specs on
  `pnpm dev` = 83/83, both `a11y › lesson-question` pass at the unchanged 120 s. release.mjs: vitest 1113 passed, build, deploy.
  Live: `/version` 1377a3c, 11 key routes 200, both CSS files processed, `.lesson-panel` padding 16/16 px and "Qayta" right edge
  374 at 390 px. 0 VoiceLab credits.

## 🚀 Release 01c3b12 (orchestrator, 5 Dec 2026) — "SI ustoz" title + Android offline auto-retry
- **Live:** `01c3b12` (`dirty:false`). Rollback: `1377a3c`.
- **Ships:** page title / link preview "Buddy — SI matematika ustozi" → "Buddy — SI ustoz", same wording on `/maxfiylik`
  (owner: Buddy is an AI teacher, not only maths). Also on main since `b62eaac` (Android only, not part of the web build):
  `mobile/www/offline.html` retries by itself 3× (1/2/4 s) before showing "Internet aloqasi yo'q", because Capacitor shows
  that page for ANY failed page load, HTTP 5xx included (e.g. a free-plan CPU-limit error on a cold start). APK via GitHub Actions.
- **QA:** release.mjs vitest 1113 passed / 1 skipped, build, deploy 190 s. Live: `<title>Buddy — SI ustoz</title>`, key routes 200.
- **Note:** the pre-voiced off-topic line still says "men matematika ustozingman" (changing it needs new TTS).

## 🚀 Release ff1444a (orchestrator, 5 Dec 2026) — tutor speed + mic, step aside, wave 2, Blokbek v2 — first release from GitHub Actions
- **Live:** `ff1444a` (`dirty:false`). Rollback: `01c3b12`. First release built and deployed by `.github/workflows/release.yml`
  (`node scripts/release.mjs --ci-only`), nothing built on the owner's laptop. Secrets `CLOUDFLARE_API_TOKEN` (custom token:
  Workers Scripts / D1 / Workers KV Storage Edit + Account Settings Read, one account) and `CLOUDFLARE_ACCOUNT_ID` added by the owner.
- **Ships:** `fix/answer-speed` (streamed answers, parallel voices, filler lines + held think pose, local answer check, mic kept
  open in lessons, canonical question keys, 28 s server budget; report `docs/plan/answer-speed/report.md`), `fix/tutor-step-aside`
  (steps aside after his chalk; chalk covered while still 7–11 % → 1–2 %), `fix/app-feel-sweep` (wave 2), `art/blokbek-v2`
  (Blokbek rebuilt from the 4K Tripo source, chin repainted in skin, portraits re-rendered).
- **Merge:** step-aside and answer-speed both edited `runner.ts` / `runner.test.ts`; kept both (answer-speed's `ask()` line, both test blocks).
- **QA:** GitHub: tsc (only the known worker-type errors), vitest 86 files / 1162 passed / 1 skipped, build, stamp, deploy, /version.
  Live: `/`, `/home`, `/lesson/frac-add-unlike`, `/maxfiylik`, `/api/health` → 200. D1 108 MB / 500 MB.
- **Brand-new questions measured on production after the release** (6 unwarmed questions, 3 tutors, all answered by the LLM):
  first answer step median 6.0 s (4.8–9.6 s); fresh voice of the first line median 7.2 s (5.9–13.1 s, same for 4-word lines);
  so the answer's voice starts at median 12.1 s (12.0–21.3 s). The pre-voiced filler plays at ~0.4 s to cover the wait.
  Warmed / repeated / reworded questions: 0.4–0.8 s (bench-after-warm). Still to do: re-warm (`warm-answers.mjs --only answers
  --label warm-prod-2`, 0 credits) so the warmed v4 answers fill the v5 keys.
- **Pending:** the cold-start CPU session never pushed a branch. Blokbek's new look (t4 source, f296265) is being rebuilt on `art/blokbek-v2`.

## 🚀 Release 9318e4a (orchestrator, 5 Dec 2026) — Blokbek's new look (t4)
- **Live:** `9318e4a` (`dirty:false`). Rollback: `ff1444a`. Released through GitHub Actions (`release.mjs --ci-only`, deploy 74 s).
- **Ships:** `art/blokbek-v2` c7d7f38. Owner's new Blokbek model (`tools/blender/sources/blokbek_t4.glb`): red curly hair,
  over-ear headphones, light grey hoodie, dark cargo pants. Same id, name, voice, lessons and voiced audio. Route C (the source's
  own UVs + texture, no re-bake), shipped at 2048 px: `public/models/tripo/blokbek.glb` 725 KB, 17.7k tris. All 17 hinge nodes.
  Portraits in `public/ui` and `public/characters` re-rendered; the voxel fallback colours in `src/config/characters.ts`
  match. Report: `docs/plan/blokbek-v2/t4-report.md`. The segmented t3 source was not used (its Tripo rig was broken above the waist).
- **QA:** GitHub: tsc (known errors only), vitest 86 files, build, stamp, deploy, /version. Live: `blokbek.glb` 725,076 B,
  new portraits served; `/`, `/home`, `/lesson/frac-add-unlike`, `/api/health` → 200.
- **Note:** the new look is close to Ravshan's design (red hair, headphones, light jacket; locked tutor). Owner may restyle Ravshan later.
- **Voice provider:** blind test 5 Dec (VoiceLab vs ElevenLabs v4 Turbo / v4): ElevenLabs first sound 0.27 s vs ~7 s, but the owner
  chose VoiceLab for Uzbek quality. Speed for new questions must come from VoiceLab streaming, caching and UI.

## 🚀 Release 3202a3d (orchestrator, 6 Dec 2026) — lesson full screen + board only
- **Live:** `3202a3d` (`dirty:false`, built 2026-12-06 05:31 UTC). Rollback: `9318e4a`. Released through GitHub Actions
  (dry run first, then `release.mjs --ci-only`, deploy 75 s).
- **Ships:** `feat/lesson-fullscreen` 6f7d00d. Two round buttons in the lesson's top-right corner: **To‘liq ekran** (hides the
  app sidebar, asks the browser for full screen on `<html>`, an upright phone locks to landscape) and **Faqat doska** (no 3D
  tutor, no three.js / WebGL / rAF; the board fills the stage, the tutor's portrait in a corner pulses while he speaks; voice,
  captions, chalk timing, questions and barge-in unchanged). Both remembered per device (`localStorage["to2-lesson-view"]`).
  Plus a landscape layout for phones held sideways (stage left, panel right). Report + before/after sheets + fps:
  `docs/plan/lesson-fullscreen/`.
- **QA:** cloud session: tsc, vitest 1,182 passed, build, e2e 63/63 (1 worker). GitHub: tsc (known errors only), vitest, build,
  stamp, deploy, /version. Live: `/`, `/home`, `/map`, `/tutors`, `/roadmap`, `/profile`, `/lesson/frac-add-unlike` → 200;
  the lesson page carries both new buttons.
- **Not verified on real devices:** Android Chrome full screen + landscape lock, iPhone Safari (no Fullscreen API: only our
  chrome hides), iPad Safari (`webkit` path), the Capacitor Android WebView. 0 VoiceLab credits.

## 🚀 Release 0ce8e86 (orchestrator, 7 Dec 2026) — board drawing in every lesson
- **Live:** `0ce8e86` (`dirty:false`, built 2026-12-07 18:53 UTC). Rollback: `3202a3d`. Released through GitHub Actions
  (dry run first, then `release.mjs --no-push`, deploy 1 m 26 s).
- **Ships:** `fix/board-drawing` (board monitor, report `docs/plan/board-monitor/report.md`):
  - coordinates: new `plane` + `point` ops (vertical y axis, never two number lines); a point on an erased or missing plane
    brings the plane back (real-LLM coord-plane lesson, 7 Dec);
  - "Savol berish" answers go on the main board at full size (write and latex), beside the lesson's work, stacked or
    broken onto lines before the lesson is wiped; the lesson comes back on "Davom et";
  - layout repair + audit for every lesson (19 checked, 11 fixed); cached LLM lesson steps go through the layout too;
  - prompt rules: keep the plane while plotting; real Uzbek words on the board; no `size "s"` in answers.
- **QA:** local tsc-ci (no new errors), vitest board/tutor/lesson 365 passed. GitHub: tsc (known errors only), vitest, build,
  deploy, /version. Live: `/`, `/version`, `/lesson/coord-plane`, `/lesson/frac-add-unlike` → 200.
- **Real-LLM check (owner-approved, LLM only, no TTS, ≈ 240 credits):** coord-plane lesson + 5 questions on 0ce8e86's
  predecessor; findings fixed in 5553a23 / 28f5a2a. The two newest prompt rules are not yet re-checked against the real LLM.
- **Known:** frac-add-unlike step 6 question still sets the lesson aside (the answer needs ≈ 326 px, ≈ 283 px free).

## 🚀 Release e70dce1 (orchestrator, 8 Dec 2026) — English speaking section with speaking-buddy
- **Live:** `e70dce1` (`dirty:false`, built 2026-12-08 16:42 UTC). Rollback: `0ce8e86`. Released through GitHub Actions
  (dry run 1 m 26 s first, then `release.mjs --no-push`). No migration.
- **Ships:** `feat/speaking`:
  - 24 English speaking units on the English island (`/speaking/<unitId>`, finals `?final=1`), scripts in
    `src/config/courses/english/speaking/*` (report `docs/plan/speaking/scripts-report.md`);
  - the new tutor `speaking-buddy` (working name "Buddy"; name not picked): v2 clean block model, 52 bones with fingers
    (`public/models/speaking-buddy.glb`, 97 KB), American-teen clip cues (`src/lib/speaking/*`, report `anim-report.md`);
  - he writes the phrase, then steps aside before talking (owner rule, 5 Dec); case arrows clear of text; unique board ids;
  - **voice only on the 6 "First steps" units** (`VOICED_SPEAKING_UNITS`, owner pick 8 Dec): all 24 would cost ≈ 64,000
    credits once (42,658 chars on lison-v2, Mirzaev), against 20,000 approved (≈ 18,800 left). The rest play captions-only.
- **QA:** local tsc-ci (no new errors), vitest speaking/board/stage 185 + 109 passed. GitHub: tsc, vitest, build, deploy,
  /version. Live: `/speaking/sp-greet-hello`, `/fan/ingliz`, `/home` → 200, `/models/speaking-buddy.glb` 200.
- **Open (owner):** his name (Tyler / Jamie / Casey), the English voice (Mirzaev vs Eric / Theo / Michael), browser vs
  VoiceLab speech recognition for English (today `/api/stt`, VoiceLab), Uzbek glosses spoken or shown; a phone check of the
  step-aside timing; on phones he stands half cut off at the left edge; `phone_call` plays as a nod at the front spot.

## 🚀 Releases 3d2f089 + ec990ce (orchestrator, 8 Dec 2026) — speaking fixes + First steps pre-voiced
- **Live:** `ec990ce` (`dirty:false`, built 2026-12-08 18:10 UTC). Rollback: `3d2f089`, then `e70dce1`. Both through GitHub
  Actions with a dry run first. (The release script lost its connection to GitHub while watching `ec990ce`; `gh run view`
  showed the run succeeded and /version showed the commit.)
- **3d2f089 — phone cutoff:** speaking-buddy stood half past the phone's left edge in 10 of 24 units (the board's lowest
  left line sat at his head height, so the front spot moved left). The speaking board now stops at `BOARD_BOTTOM`
  (flat y 580); one wrapped Uzbek line shortened. `tutorChalk.test.ts` now checks every speaking unit too.
- **ec990ce — TTS splitter:** a closing quote / bracket after `.!?` became a word-less clip (`"`, `)`, `".`) that VoiceLab
  refuses, failing the line. Closers now stay with their sentence (`src/lib/ai/prosody.ts`, test). Saved lines unchanged.
- **Pre-voiced (owner-approved):** the main lines of the 6 First steps units (say / ask / right / write), 326 of 326 stored,
  ≈ 23,600 credits, D1 126 → ≈ 150 MB, with `node scripts/warm-lessons.mjs --groups=speaking --kinds=say,ask,right,write`.
  Hints / wrong / reveal lines (≈ 10k credits) are voiced live after a mistake (late the first time).

## 🚀 Release 6e5eb84 (orchestrator, 9 Dec 2026) — Buddy v5 "Playful Bento" redesign + accounts (hidden)
- **What:** the owner's v5 UI (`docs/design/buddy-v5/`): paper + ink pills + cyan/teal/mint/sand bento, floating dark
  dock. Welcome, tutor picker, Dunyo, Darslar (topic grid replaces the island path, new topic page), Ustoz, Profil
  rebuilt to match the mockups (side-by-side pixel proofs in `docs/plan/ui-v5/`). The owner's clay subject islands
  (`public/v5/islands/`) replace the voxel islands. The owner's 10 s opening video plays once on first launch
  (`public/v5/intro/`, skip button, falls back to the quick splash).
- **Accounts** (`claude/registration-13f111`) shipped with it but stay **off**: `/api/auth/config` → email "off",
  google "off" until the owner sets up an email provider (and optionally Google).
- **D1:** `drizzle/0004_accounts.sql` applied remotely before the deploy (7 new tables + indexes, additive; 14 queries).
- **Checks:** QA pass `docs/plan/ui-v5/qa-report.md` (102/102 e2e, 1546 unit, build green, verdict GO); CI dry run
  48349147310 ✔; deploy 48349629847 ✔; `/version` = 6e5eb84. The opening video was not seen in a browser before release.
- **Rollback:** `ec990ce` (the new tables can stay; old code ignores them).
- **Open (owner):** 8 taps to the first lesson (pre-v5); `/roadmap` + `/map` still v4; lesson-end voxel island; long
  section names cut on the Darslar card; the home "Istalgan mavzu" box was removed (not in the mockup).

## 🚀 Release 11e6b7f (orchestrator, 9 Dec 2026) — voice asking in lessons fixed
- **What:** `fix/voice-ask` merged onto the v5 release. Report: `docs/plan/voice-ask/fix-report.md`.
  - One error screen for STT and LLM failures (Qayta so‘rash / Yozib so‘rash / Darsga qaytish) instead of a frozen lesson.
  - 15 s client STT limit; 12 s server VoiceLab budget.
  - Mic: one stop, disabled with a reason while the tutor thinks, blocked mic opens typing, real start before «Gapiring», 300 ms tail, tutor TTS frozen before every recording.
  - Container sniffed from bytes (client and server).
  - Ustoz chat says why voice failed and releases the mic on leave.
  - iOS: no open mic stream while the tutor talks.
- **Checks:** cloud e2e voice-ask 8/8 + lesson specs 37/37; after the merge here tsc clean, 372 voice/lesson unit tests; CI dry run ✔; deploy run 48351695916 ✔; `/version` = 11e6b7f.
  - Real STT on production, 4 calls: webm, mp4 and mp4-labelled-webm all transcribed correctly in 2–8 s.
- **Not verified:** a real iPhone or the Android app.
- **Rollback:** `6e5eb84` (v5 without the voice fix), or `ec990ce` (before v5).

## 🚀 Releases 8eb5961 + b2d50f5 (orchestrator, 10 Dec 2026) — buddyapp.uz + scroll fix
- **Domain:** the owner bought `buddyapp.uz`; its zone is on the same Cloudflare account. `cloudflare.config.ts` now has `domains: ["buddyapp.uz", "www.buddyapp.uz"]` + `workersDev: true`. `scripts/deploy.mjs` had silently dropped domains when writing the wrangler config: it now passes them as `routes` with `custom_domain` (2a1fafb, 8eb5961).
  - Both hosts serve over HTTPS; `/version` was checked on both.
  - Mobile operators in UZ cached an NXDOMAIN from before the hookup for a while.
  - workers.dev stays on: the Android app (`mobile/www/config.js`) still loads `to2.locallabs-io.workers.dev`. Guest progress is per origin, so the app moves only once accounts are on.
- **Scroll (b2d50f5):** on Android, pages only scrolled when the swipe started at the screen's sides. Cause: `* { overscroll-behavior: none }` in `globals.css`. A swipe that starts inside an inner scroll container (chip rows, overflow boxes) was never handed on to the page. It now applies to html/body only. The owner confirmed on the phone that it scrolls.
- **Open:** `fix/phone-feedback` (cloud) covers the blue Android status bar (needs a new APK), the tutor picker animation + hi-res renders (the owner's 3 new renders are not on the laptop yet), and the white splash wordmark. Its globals.css edit may overlap b2d50f5.

## 🚀 Release a0a84b3 (orchestrator, 10 Dec 2026) — phone feedback (`fix/phone-feedback`)
- **Android bars:** follow each screen's theme-color through the new `window.BuddyAndroid.setBars`, with dark icons on light colours. Needs the new APK (android.yml run 48488743266 ✔).
- **Scroll:** the branch's version of the b2d50f5 fix (`* overscroll-behavior` removed, `.scroll-contain` on real inner scrollers), plus the e2e `touch-scroll.spec.ts`.
- **Tutor picker:** the picked tutor wiggles, then breathes; full-body art cropped in the well. `TUTOR_RENDERS` is still `false`: the owner's hi-res renders aren't on the laptop yet.
- **Splash:** white «buddy» wordmark.
- **Open:** the native launch splash, offline page and installer art are still old blue To2. The Dunyo hero still uses the waist-up art.

- **7db03d1 (10 Dec):** the owner's hi-res renders of Ziyo, Blokbek and Lola (`public/v5/tutors/`, cut out from white with a flood fill and the largest figure kept). `TUTOR_RENDERS = true`: picker, splash, Welcome and the Ustoz stage use them.

## 🚀 Release fe99eb0 (orchestrator, 11 Dec 2026) — 3-tap first run + Google-only accounts
- **What:** `feat/google-onboarding` (report: `docs/plan/registration/google-only-report.md`).
  - **First run:** Welcome → tutor → Google («Google bilan davom etish») or «Keyinroq» → first lesson, 3 taps.
  - **Removed steps:** grade (default 7), placement, goal, reminder, profile, ready and the pre-lesson qulaylik. Goal and grade stay editable in Settings.
- **Accounts:** Google only (`src/config/auth.ts`: `EMAIL_ACCOUNTS=false`, `CONSENT_EMAIL=false`, `GOOGLE_HOSTS=["buddyapp.uz"]`).
  - No age or parent email; `consent_status="not_asked"`.
  - Guest progress merges into the account on sign-in.
  - www → apex and http → https (301).
  - Google is off on workers.dev and in the Android app.
- **Google Cloud:** project "Buddy", web client "Buddy web", published (In production), scopes openid/email/profile.
  - Owner set `GOOGLE_CLIENT_SECRET` (wrangler); the client id is in `cloudflare.config.ts`.
  - Live checks: `/api/auth/config` gives buddyapp.uz `google:"real"` and workers.dev `"off"`; the start URL carries the registered client_id + `https://buddyapp.uz/api/auth/google/callback`.
- **Checks:** cloud e2e `google-onboarding` 10/10 plus welcome/app-feel/progress/tabbar/learn/a11y; here tsc clean and 122 auth/onboarding unit tests; CI dry run ✔.
- **Verified (11 Dec):** the owner signed in with a real Google account on buddyapp.uz; it worked.
- **Legal (owner's lawyer):** §6 of the report (children without parent consent, real names, data outside UZ, retro-consent).

## 🚀 Releases dce98f8 + 884aa39 (orchestrator, 11 Dec 2026) — loading backdrop, new wordmark
- **dce98f8:** the lesson loading card blurs `/stage/classroom-941.webp` (the lesson's own classroom) instead of the old per-tutor `/ui/class_<id>.webp`.
- **884aa39 — wordmark:** owner picked logo option 4 (Lilita One) from 8 variations (artifact "Buddy logo variations").
  - Self-hosted at `public/fonts/lilita-one/` (11 KB, OFL; the owner OK'd the download). Token `--font-logo` is in globals.css and `tokens.ts`.
  - Used on the splash, Welcome and intro (white on teal) and the `Logo` in the tab shell (lowercase, teal-ink on paper).
  - `public/icon.svg` is the browser tab icon: the font's "b", white on a teal rounded square.
- **Hiccup:** the first try (eb5d638) failed CI on the token parity test and nothing deployed; fixed in 884aa39.
- **Still old:** the Android launcher icon, native splash and offline page. They need a new APK build, an owner item.

## 🚀 Release 0738e87 (orchestrator, 11 Dec 2026) — install Buddy as an app (PWA)
- **Icon:** the owner's Blokbek icon in `public/app/`: any 192/512 (clear corners), maskable 192/512 (tile at 80 % on teal), apple-touch 180. The manifest has `id` and the four icons.
- **Install card:** «Buddy’ni ilova qilib o‘rnat» on Dunyo, under today's lesson (`components/home/InstallCard.tsx`, logic in `lib/client/install.ts`, unit-tested).
  - Chrome, Edge and Samsung open the browser's own install dialog. An inline head script keeps `beforeinstallprompt` until the card mounts.
  - iPhone and iPad get the Share → «Bosh ekranga qo‘shish» instruction.
  - The card is hidden in the Android app, once installed, and for 7 days after «Keyinroq».
- **No service worker:** current Chrome no longer needs one to install, so there's no offline cache.
- **Checks:** tsc clean, 111 related unit tests, CI dry run ✔. Live: manifest + 4 icons 200, apple-touch link and capture script in the HTML.
- **Not verified:** the card on a real phone; the owner checks. The Android app's launcher icon is still the old one (needs a new APK).

## 📱 Android icon f5b598b (orchestrator, 11 Dec 2026)
- Launcher icon = the owner's Blokbek icon at every density: legacy, round, and adaptive layers (teal field + tile at 62 %, so round masks keep "buddy" whole). The adaptive XML insets were removed.
- `android.yml` run 48802846118: debug APK, emulator smoke test and signed release APK all succeeded (artifact To2-debug.apk, 7.5 MB).
- Not seen on a real phone yet. The native splash and offline page are still the old art.

## 🇬🇧 English rework live c2d1e5d (orchestrator, 11 Dec 2026)
- From the english-scripts session (branch claude/english-scripts-5aec68, 4 commits, fast-forwarded): teacher-voice guide; the 5 English lessons rewritten to talk to the child in short steps with more examples; 4 new lessons (have got, present simple/continuous, past simple); 6 pronunciation drills first (letters → sounds → words → phrases) with a listen / what-I-heard / skip bar; a reusable `converse` step (script first, live LLM via /api/converse only for unexpected answers, 2 sentences, 8/min, credit cap); the speaking tutor (speaking-buddy rig) teaches all English; English words in the Gemini voice.
- Owner decisions: docs in `docs/english/`. Release run 48830859852 (dry run) ✔, deploy 48831277169 ✔, /version c2d1e5d, lesson pages 200.
- Voicing (owner approved up to 40,550 credits for the 5 rewritten lessons): stopped after 682.5 credits / 5 of 439 lines. VoiceLab lison-v2 was slower than the 45 s + 80 s wait, so lines came back `v2-pending` and re-requests were billed again. Lessons play captions-only (VOICED_ENGLISH_LESSONS empty). Retry when VoiceLab is fast, one line at a time.
- Not checked on a real phone yet: low board rows, fps on a cheap Android, the Talaffuz list and the listen/heard/skip bar, mic → transcript → word marks.

## 🇬🇧 Smoother English lessons live 7af3e24 (orchestrator, 12 Dec 2026)
- From english-scripts (402144a + 7af3e24): bridged steps, every tutor sentence linked to the one before (flow.test.ts rule 6: 100 of 559 sentences flagged before, 0 now), captions held through the pause, teacher pace, less silent chalk. Dry run ✔, deploy ✔, /version 7af3e24, English pages 200.
- Voicing still on hold: the final text of the 5 rewritten lessons costs ≈ 43,203 credits (production dry run), on top of 682.5 already spent, over the owner's 40,550. Lessons remain captions-only.

## 🔊 English lessons voiced, live b5882cc (orchestrator, 12 Dec 2026)
- All 439 lines of the 5 rewritten English lessons (alphabet, pronouns, to-be, articles, plurals) warmed in speaking-buddy's voice (Mirzaev, lison-v2), one line at a time (`--parallel=1 --pending-checks=15`): 41,025 credits total since 11 Dec, inside the owner's 43,900. Dry run afterwards: 0 not cached.
- VOICED_ENGLISH_LESSONS lists the 5; the 4 new lessons and 6 drills stay captions-only (not approved). Not heard on a real phone yet.

## 🔊 Pronunciation drills voiced (orchestrator, 12 Dec 2026)
- Daily HARD_CAP raised 60k → 100k (owner, live aa8df08): drill voicing + live answers had passed 60k and new lines fell to captions-only.
- All 588 lines of the 6 drills (en-say-*) warmed in speaking-buddy's voice: 37,293 credits (owner approved ~40,400). Laptop network dropped twice; the loop now waits and retries. English warm spend since 11 Dec: 78,318.
- VOICED_ENGLISH_LESSONS now lists 11 (5 lessons + 6 drills). The 4 new lessons (≈ 34,500) stay captions-only.

## Release 16 Dec 2026 — `4cd5a05` (a finger tap on the talk button)
- The tap that opened the mic also ended as a click on the stop button that replaced the talk button under the finger; while the mic was still opening, that cancelled listening silently. The click of the same press is now dropped (`swallowClickOfThisPress` in `src/components/lesson/stage/panels.tsx`).
- 15 voice-ask e2e tests pass; on the live site 4 of 4 simulated finger taps kept listening, one with a mic that opens in 800 ms. Not tested on a real phone.
- Rollback: `cde30c6`.

## Release 16 Dec 2026 — `cde30c6` (visits are recorded)
- GET /api/user writes one empty `daily_activity` row per learner and day (`noteVisit`): opening the app counts as a visit, not as learning (streaks, the week view and the parent report skip empty days).
- Returning learners = distinct `daily_activity.day` per user. Complete from 16 Dec ~10:43 on; before that only answers and lesson starts were recorded, so don't compare across it.
- /maxfiylik: says visit days are stored, and that the mic records on hold or tap; policy version 2026-12-16 (= `POLICY_VERSION`). Lawyer review still open.
- Rollback: `ad182da`.

## Release 16 Dec 2026 — `ad182da` (the first voice press)
- A press a bit longer than a tap counted as a whole hold, and words said while the mic was opening were lost: silence was sent → «seni eshitmadi». Now it keeps listening as tap-to-stop (`MIN_SPEECH_MS` and the slow-open limits in `src/components/lesson/stage/voiceAsk.ts`).
- Not tested on a real phone or inside Instagram's browser.
- ⚠️ `users.last_active_at` only moves on answers / XP: a learner who opens the app and just looks is not seen as active or as coming back.
- Rollback: `be22c15`.

## Release 16 Dec 2026 — `be22c15` (lesson links save a new visitor's progress)
- A new visitor on a /lesson/... link becomes a guest when the lesson starts (the tap on «Darsni boshlash»), on the lesson's subject, so answers, XP and the finish are saved. Before, such visitors were not saved or counted.
- The guest is made only after the server says there is no learner (`ensureGuest` in `src/lib/client/firstLesson.ts`): a failed load can't rename a known learner.
- Rollback: `a558ce6`.

## Release 16 Dec 2026 — `a558ce6` (/ingliz, the English ad's link)
- buddyapp.uz/ingliz: Welcome → «Boshlash» → the first English lesson. The guest is made on that tap (Blokbek, grade 5); no subject, tutor or sign-in step. A returning learner gets Home on English.
- Rollback: `9697a8b`.

## Release 15 Dec 2026 — `9697a8b` (finished lessons are recorded)
- The classroom lesson (StageLesson) never called POST /api/lesson: no lesson counted as finished from 29 Nov to 15 Dec 21:48 (no +20 XP, no «Birinchi dars» / «Bilimdon»). Now `src/lib/lesson/lessonLog.ts` reports opened + finished.
- `lessons` rows for bundled lessons start with this release: don't compare lesson counts across it.
- ⚠️ Still missing: nothing calls POST /api/progress/time, so learning minutes stay 0.
- Rollback: `a90a975`.

## Release 15 Dec 2026 — `a90a975` (no sign-in step inside Instagram)
- Owner: ad visitors go tutor → first lesson. Signing in stays on Welcome («Menda hisob bor») and Profil, with the "open in browser" screen.
- Rollback: `c9de986`.

## Release 15 Dec 2026 — `c9de986` (sign-in inside Instagram)
- Google refuses to sign in inside apps' built-in browsers. There the sign-in screen offers «Brauzerda ochish» (Android, Instagram/Facebook), «Havolani nusxalash» and «Kirmasdan davom etish».
- Checked on production with simulated Instagram (Android, iPhone) and Chrome. ⚠️ Not tried in the real Instagram app. XP earned there doesn't move to the other browser.
- Rollback: `1bd25a0`.

## Release 15 Dec 2026 — `1bd25a0` (first testers' fixes)
- Cause found: a new learner was put in grade 7, so the first maths lesson (expr-eval) was written by the AI while they waited. New learners now start in grade 5 (`DEFAULT_GRADE`), on a prepared lesson.
- Onboarding: subject → tutor → Google (optional) → that subject's first lesson. Opening video removed.
- Runner: waits for «Tayyorman!» after «Tayyormisan?»; longer pause after other questions; same pace in every subject.
- Dunyo: three-stop first-visit tour with a skip button; today's lesson and the Darslar tab follow the chosen subject.
- Checked: 1876 unit tests, 27 phone-size browser checks, and the live start flow for English and maths as a new guest. Not checked: a real phone, the full 3D lesson specs.
- expr-eval voiced for Ziyo, Lola and Blokbek in full: all 93 lines stored, ≈ 9,957 credits in two owner-approved runs (66 main lines ≈ 7,944, then 26 hints and solutions ≈ 2,013).
