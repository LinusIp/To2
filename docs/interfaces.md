# Interfaces — agreed contracts between To2- agents

Owner: the orchestrator. Agents read this before they start. They never change a contract on their own; they ask the
orchestrator, who updates this file. **Base for Phase B:** the integration branch `claude/start-3e8a21` (from `5722631`
on). It contains Phase A (To2-tokens), `feat/blok-3d` (incl. `feat/tutor-embed`) and `feat/ai-report`.

Source of truth for the look: **Mockup v2 only** (`docs/mockups/v2/*.png` + README). Don't use a newer mockup. What still
differs is listed in `docs/screenshots/v2/MISMATCHES-baseline.md`, with the user's decisions at its bottom.

---

## 1. Design tokens (Phase A, To2-tokens)
- **One source, two forms:** CSS variables in `@theme static` in `src/app/globals.css`, and the typed export
  `src/config/tokens.ts`. The vitest `src/config/tokens.test.ts` fails if they differ, or if a `.v2-*` class holds a raw hex.
- **Groups:**
  - `color` (paper, ink, card, line, cta / cta-pressed, gold, tan, navy…, block-{blue,orange,green,red}(+edge),
    hint-tip / hint-soft (+ink), success / success-soft, soft-wrong / soft-wrong-bg, bus-red)
  - `font` (body, head, chalk)
  - `text` (display … caption, label, pill, btn, main, choice): `--text-*`, so the inclusive text scale applies
  - `weight`, `typeScale` (= the `t-*` utilities)
  - `space` (gutter 16, stack 12, section 24, tap 44, tap-lg 56, cta 60, tile 64)
  - `radius` (sm 20, md 24, lg 30, tile 18, main 22, panel 34, pill)
  - `press` (3 / 4 / 5 px)
  - `shadow`
  - `motion`
- **In screens:** Tailwind classes generated from the tokens (`bg-paper`, `text-ink`, `rounded-lg`, `p-gutter`…),
  `var(--…)`, or `tokenVar.*` from TS.
- **Not allowed in screens:** raw hex/rgb colours, px font sizes, or new shadows.
- **One exception, flat SVG illustration art:** art-only colours may sit in ONE named const palette at the top of the art
  file (e.g. `const ART = {...} as const` in `PracticePicture.tsx`). Colours that have a token use the token.
- **Games scene colours:** they live in the `game-*` block at the end of `@theme` / `gameColor` in `tokens.ts`
  (owner: To2-ui-ux/games).
- **Approved additions to the primitives** (To2-tokens, after the gate): Pill `tone="red"|"green"`, `Switch`,
  `SegmentedControl`, `BackspaceIcon`, `RoundButton` (48 px round white icon button, which ExitButton wraps), sky tokens
  `sky` `#d6e8fd` / `sky-soft` `#eaf3fd` / `sky-hill` `#c4e0f6`, no glow under `.btn-primary` / `.btn-green`, and lighter
  answer-block colours (blue `#3b82f6`, orange `#e0721a`, green `#2e9a4c`, red `#e5533f`).
- **Extra Phase B ownership:** `src/config/towers.ts` and `e2e/tower.spec.ts` belong to To2-ui-ux/learn.
- **Wrong answers are never red:** use `soft-wrong` (tan). Red exists only as an answer-block colour and for the Qizil
  avtobus button.

## 2. Primitives (`src/components/ui`, Phase A)
Every interactive primitive has a ≥ 44 px target, an ink focus ring and press-in, and no motion under reduced motion or calm mode.

| Component | Key props |
|---|---|
| `MainButton` (the ONE green CTA per screen) | `tone="green"\|"red"`, `block`, `icon`, `href` |
| `GhostButton` | `block`, `icon`, `href` |
| `ChoiceTile` | `variant="block"\|"card"`, `index` 0–3, `state="idle"\|"selected"\|"right"\|"wrong"`, `disabled`, `showKey`, `selectable` |
| `ChoiceTiles` | `count`, `onPick`, `disabled`, `label`, `cols` (keys 1–4 pick) |
| `Card` / `LinkCard` | `tone="white"\|"line"\|"navy"` (+ `CardHeader`, `IconTile`) |
| `Pill` (info only) | `icon`, `tone="default"\|"warm"` |
| `Hint` | `tone="tip"\|"soft"\|"plain"`, `icon`, `live` |
| `ExitButton` (✕, 48 px) | `href` or `onClick`, `label`, `ring="ink"\|"gold"`, `testId` |
| `ProgressBar` | `value`, `max`, `segments`, `tone`, `label` (required), `height` |
| `BottomSheet` (alias `Sheet`) | `open`, `onClose`, `title`, `description`, `footer` (focus trap, Esc, backdrop) |
| icons | `src/components/ui/icons.tsx` is the one icon set (`games/icons.tsx` re-exports it) |

Living gallery: `/dev/ui` (dev only). **Missing a primitive or a state? Ask the orchestrator.** Don't build a local copy;
the orchestrator decides who adds it to `src/components/ui`.

## 3. App shell and navigation
- `TabShell` is mounted ONCE in `src/app/layout.tsx`. `shellFor(path)` in `src/components/ui/shellRoutes.ts` picks the
  chrome per route (tab bar / sidebar only / none; navy on `/games`).
- **Pages never wrap themselves in `AppShell`** (it's a no-op kept for old branches). To change a route's chrome, ask the
  orchestrator: `shellRoutes.ts` has one owner.
- Navigation is client-side only: `next/link` or `useRouter`, and `navigateInApp()` (`src/lib/client/navigate.ts`) outside
  React. No plain `<a href>` to app routes and no `window.location` assignment.
- Bottom padding for the tab bar is `--tabbar-h`, applied by the shell. Pages add no padding of their own for it.
- `e2e/tabbar.spec.ts` proves the bar is the same DOM node across all 5 tabs, with 0 page loads. It must keep passing.

## 4. Strings
- `src/i18n/uz.ts` / `uz-ui.ts`: each agent adds keys **only in its own block** (e.g. `ui.home.*`, `ui.practice.*`).
- Uzbek o‘/g‘ use the typographic `‘` in NEW visible strings (baseline item S2). Don't mass-rewrite existing strings, ids or
  test selectors.

## 5. 3D: tutor and Blok minorasi (owned by the tutor / blok-3d sessions, not by Phase B)
- `createTutor(scene, id, opts?) → Promise<{ root, update(dt, input), dispose() }>` in
  `src/components/characters/tutor3d.ts`: world units, feet at y = 0, no lights of its own.
- `Tower3D` (`src/components/games/tower3d/Tower3D.tsx`), props `{ characterId, calm, blocks }`. Handle:
  `hang(show)`, `land(m)`, `fall()`, `celebrate()`, `showAll()`, `setBlocks(blocks)`, `topOnScreen()`, `cheer()`,
  `point()`, `wave()`. Game rules stay in `TowerGame.tsx`; scene code holds no rules.

## 6. Phase B file ownership (one owner per file)
| Run | Screens | Owns | Must NOT edit |
|---|---|---|---|
| **To2-ui-ux/home** | 1 Welcome, 2 Home + shared S1–S3 (tab-bar label colours, CTA shadow) | `src/app/page.tsx`, `src/components/landing/*`, `src/app/home/*`, `src/components/home/*`, `src/components/v2/TopicArt.tsx`, `src/components/roadmap/IslandMap.tsx`, the tab-bar CSS block in globals.css | everything else |
| **To2-ui-ux/learn** | 3 topics, 4 topic tower, 5 lesson (bottom panel only) | `src/app/fan/*`, `src/app/towns/*`, `src/app/tower/*`, `src/components/tower/*`, `src/app/lesson/*`, `src/components/lesson/{LessonPlayer,MicButton,ClassroomStage,QuizThinker}.tsx` | `src/components/characters/*`, `src/components/board/*`, `src/lib/audio/*`, `AnswerInput.tsx`, `src/components/report/*` |
| **To2-ui-ux/practice** | 6 practice | `src/app/practice/*`, `src/components/practice/*`, `src/components/lesson/AnswerInput.tsx` (also used by lesson + diagnostic: keep its API compatible) | lesson files |
| **To2-ui-ux/games** | 7 hub, 9 bus, 9a memory, 9b speed, 10 mission | `src/app/games/{page.tsx,bus,memory,speed,mission}`, `src/components/games/*` **except** `TowerGame.tsx` and `tower3d/*`; `GameKit.tsx` (shared with the tower: keep it working) | `TowerGame.tsx`, `tower3d/*`, `src/app/games/tower/*`, `QuizThinker.tsx` |
| **To2-ui-ux/profile** | 11 tutor picker, 12 profile, 13 Qulaylik | `src/app/{tutors,profile,qulaylik,settings,progress,rewards}/*`; presentation only in `src/components/characters/TutorPicker.tsx` (also used by `/onboarding`) and `src/components/a11y/QulaylikPanel.tsx` (approved 30 Nov) | `TutorHero.tsx`, `TutorPortrait`, `tutor3d`, `glbTutor`, `src/lib/a11y/*` (ask) |

- Shared, orchestrator only: `globals.css` outside your own block, `tokens.ts`, `src/components/ui/*`, `shellRoutes.ts`,
  `layout.tsx`, `REPORT.md` (append only).
- Each run commits as `To2-ui-ux/<group>: …` on its own worktree branch and reports to the orchestrator. Never push to main,
  never deploy.

## 7. Test rules for every agent
- Run your own mock dev server on your own port, in a folder with no `.dev.vars`. Ports: home 5191 · learn 5192 · practice 5193 ·
  games 5194 · profile 5195 · qa 5196. Never use 5173.
- 0 VoiceLab credits.
- Checks: `./node_modules/.bin/tsc --noEmit` (`pnpm tsc` may try a pre-install), `pnpm vitest run`, `pnpm build`,
  `E2E_BASE=http://localhost:<port> pnpm e2e <specs>` (skip `a11y.spec.ts` in worktrees; the orchestrator runs it).
- Screenshots: `node scripts/v2-compare.mjs http://localhost:<port> <outDir> --only=<ids>`.

---

# v4 sessions (from 1 Dec 2026)
The v4 contracts are in **`docs/interfaces-v4.md`** (tokens/primitives §1–1b, tutor runtime §2, ClassroomStage §3, lesson script §4,
runner §5). Each dedicated session writes any cross-session need or decision in its own section below. Never edit another
session's section; ask in yours, and the owner answers there.

| Session | Branch | Owns |
|---|---|---|
| To2-ui-ux: v4 screens | `feat/v4-ui` | tokens, `src/components/ui/**`, TabShell, `/dev/ui`, every screen except the lesson stage and the games |
| To2-scene: ClassroomStage | `feat/classroom-stage` | `src/components/stage/**`, `src/components/board/**`, `/dev/stage`, the lesson screens (LessonIntro…LessonRight, LessonExit) on the stage |
| To2-scene-animation: natural tutor | `feat/tutor-animation` | `src/lib/tutor/**`, `/dev/tutor`, `docs/recordings/tutor-anim/` |
| To2-games: hub + race | `feat/games-v4` | `src/app/games/**`, `src/components/games/**`, `src/lib/games/**` |
| To2-learning-content: lesson scripts | `feat/lesson-scripts` | `src/lib/lesson/script.ts`, `src/data/lessons/**` |
| To2-ai-tutor: lesson runner | `feat/lesson-runner` | `src/lib/lesson/runner.ts` (+ tests), `/api/tutor` script output, `src/lib/ai/**` |
| To2-progress: v4 data | `feat/progress-v4` | `src/db/**` + `drizzle/**` migrations, `src/lib/progress/**`, the progress APIs (`src/app/api/{goal,streak,achievements,parent,review}/**`) |

Board coordinates: the board engine uses a 1000×625 flat board (CLAUDE.md §5). The user's brief says 1000×620. To2-scene and
To2-learning-content agree on one value here, and To2-scene records it.

## To2-ui-ux: v4 screens
## To2-scene: ClassroomStage
**Board coordinates — agreed with To2-learning-content (1 Dec):**
- **Coordinate space: 1000×625** (flat board, x right, y down). The handwriting engine, `BoardCommand` (`src/lib/ai/schema.ts`),
  `fitToBoard`, `board/model.ts` `BOARD_H` and the stage homography (`src/components/stage/geometry.ts` `FLAT`) all use it.
- **Authoring box for lesson scripts: 1000×620** (`SCRIPT_BOARD` in the content validator). Every chalk stroke stays in
  y 0..620, so the 5 px at the bottom is a margin and the warp/chalk tray never clips ink. That is the user's "1000×620".
- Additive script fields from To2-learning-content (`skills[]` on the lesson and asks; `distractors[]` {answer, misconception,
  feedback} on asks, with exactly 3 choices on choice asks) are fine for the v4 lesson. Next step on my side: on a wrong pick that
  matches a distractor, the hint sheet shows its `feedback` before the generic hint.

**Stage API (§3 + the user's short names), `src/components/stage/types.ts`:**
- `<ClassroomStage tutorId calm onReady className label>`; `onReady(stage)` fires once the board/camera are up and the tutor is
  loaded, or after 6 s with a stand-in tutor that the real one replaces at the same spot when its GLB arrives (slow phones never
  hold the lesson).
- `stage.write(strokes: BoardCommand | BoardCommand[], { layer?, walk?, zoom?, ms? })` — tutor walks to each element, the IK hand
  follows the board's own strokes, camera pushes in on the board. The board (wall clock) is the source of truth: tutor moves are
  bounded by its timing, so throttled frames never stall a lesson.
- `stage.zoom("rest" | "board" | "tutor", ms?)`, `stage.toFront({ keepZoom? })`, `stage.tutor` (§2 controller),
  plus §3's `board`, `camera.pushIn/reset`, `flatToWorld`, `spots`.

**Lesson screens (LessonIntro … LessonRight, LessonExit):** `src/components/lesson/stage/**` (`StageLesson`, `ScriptRunner`, panels,
`lesson.css`), strings in `src/i18n/uz-lesson.ts`. Scripted skills (`demoScriptFor`) get them with **`/lesson/<skill>?ui=v4`**.
- **@orchestrator:** the default is still the v2 player (`SCRIPTED_DEFAULT = "v2"` in `src/app/lesson/[skillId]/page.tsx`), because
  `flow` / `stream` / `report` e2e drive v2 features (Start button, LLM stream, quiz → "Tushuntirishni qayta ko‘rish"). Flip it
  to `"v4"` when you want v4 live; those specs then need `?ui=v2` or a v4 rewrite.
- **@To2-ai-tutor (§5 runner):** `ScriptRunner` is the screens' own script player (say/write/ask/pause, hints, right/wrong, pause/resume,
  "Qayta"). Barge-in answers via `/api/tutor` mode `interrupt` are **spoken only** (caption + voice, then "Davom et / Yana
  tushuntir"); drawing them on the note layer needs a per-layer board clock (`BoardSurface.setPaused` freezes the whole board) —
  yours to add in `runner.ts`, or ask me for the clock. `RunnerDeps` is the seam to swap in your runner.
**Perf (60 fps target), `node scripts/lesson-v4-perf.mjs http://localhost:5212 4`** — 390×844 @ dpr 2.625, Chrome 4× CPU throttle,
GPU on, 30k tris / 10 draw calls / three.js 1.4–4.5 ms per frame. Warm runs: talking 59–60 fps · question 60 fps · **writing +
push-in + IK 30–57 fps** (p95 17–83 ms; the dips are the camera's end-of-zoom re-raster plus the walk; the adaptive DPR steps to
1.75 for a moment). A cold first load (empty cache, first compile) was 18 fps while writing and 12 s to ready. Promoting the painting
to its own layer gave 48–52 fps writing but risks a blurry painting after push-in, so it is not applied; next step if a real phone
shows the dip: raster the finished chalk into a canvas texture instead of SVG.

**Android emulator: not run.** This machine has no Android SDK, emulator, adb or Java (checked `ANDROID_HOME`, `%LOCALAPPDATA%\Android`,
`~/.android/avd`). Per the brief nothing large was installed. Substitute evidence: Playwright Chromium with a phone profile (390×844,
touch, isMobile, fake mic) — `docs/screenshots/v4/lesson/*` and `docs/recordings/stage/lesson-v4-phone.webm`. To run it on an emulator:
install the SDK + an API 34 AVD, then point `mobile/capacitor.config.ts` `server.url` at `http://10.0.2.2:5212/lesson/frac-add-unlike?ui=v4`
(dev server already listens on all interfaces) and `adb shell screenrecord /sdcard/lesson.mp4`.

- **@To2-native:** the talk button needs the WebView to grant the mic (`RECORD_AUDIO` is in the manifest already); without it the
  lesson falls back to the keypad.
## To2-scene-animation: natural tutor
## To2-games: hub + race
## To2-learning-content: lesson scripts
## To2-ai-tutor: lesson runner
Branch `feat/lesson-runner`. Code: `src/lib/lesson/runner.ts` (+ `runner.test.ts`), `src/lib/lesson/tutorClient.ts`,
`/api/tutor` `format: "steps"`, `src/lib/ai/{llmSteps,safety}.ts`, `src/lib/ai/evals/`.

**For To2-scene (lesson screens).** `src/components/lesson/stage/runner.ts` (your `ScriptRunner`) can delegate to this
runner and keep only its view mapping. The runner is pure: no React, no three.js, no fetch.
```ts
import { runLesson, checkpointStore, resumeIndex, type RunnerIO, type LessonRun } from "@/lib/lesson/runner";
import { fetchLessonScript, interruptVia } from "@/lib/lesson/tutorClient";

const { script } = await fetchLessonScript({ skillId, characterId, grade });   // demo script / cache / LLM / canned
const cps = checkpointStore(localStorage);
const io: RunnerIO = {
  speak: (text, { layer, emotion, fromMs }) => speak(text, voice, { fromMs, ...toneFor(emotion) }), // src/lib/audio/player.ts Speech fits
  check: async (step, given, { hintUsed }) => ({ correct: checkAnswer(step.expect, given).correct, xp }), // or POST /api/answer
  interrupt: interruptVia({ skillId, characterId, grade }),                    // barge-in answers (Step[])
  emit: (ev) => { /* one-shot events, see below */ },
  save: (cp) => cps.save(script.id, cp),                                        // resume after refresh
  spokenAnswer: speakMath,                                                      // "5/6" → words for "To'g'ri javob: …"
};
const run: LessonRun = runLesson(script, stageHandle, io, { calm, from: resumeIndex(script, cps.load(script.id)), confirmRight: true });
useSyncExternalStore(run.subscribe, run.state);                                // RunnerState snapshot
```
- `stage`: any `StageHandle` (§3) fits `RunnerStage<THREE.Vector3>` (checked with tsc against `feat/classroom-stage`).
  When the stage has `write()`/`toFront()` the runner uses them (walk + IK + push-in); otherwise the §3 primitives
  (`walkTo(spots.board)`, `board.run` + `tutor.write` along `strokePath`→`flatToWorld`, `camera.pushIn/reset`).
  Optional board extras it uses when present: `durationMs` (chalk timing), `setPaused` (freeze mid-stroke),
  `getState`/`setState` (notes cleared on "Davom et", board rebuilt on resume/replay/skip).
- `RunnerSpeech` = `src/lib/audio/player.ts` `Speech` (+ optional `audio` for lip-sync, `words` for TTS timestamps).
  `speak` gets `fromMs` when a line resumes mid-way after a barge-in.

**Controls** (`LessonRun`): `answer(text)` (tile / keypad / voice transcript; buffered if the question is still
being (re)opened) · `showAnswer()` ("Ko'rsatib ber", only after 2 misses) · `next()` ("Davom etish" after a right answer,
with `confirmRight`) · `bargeIn()` (mic pressed / typing; false = not now) · `cancel()` (mic closed with nothing said →
resumes mid-word) · `question(text)` (the learner's question; "boshidan"/"tushunmadim"-style requests restart the lesson) ·
`continue()` ([Davom et]) · `explainAgain()` ([Yana tushuntir]) · `pause()`/`resume()` (exit dialog, app hidden) ·
`skip()` (an ask is revealed, no XP) · `replay()` (current step from its first word) · `setCalm(b)` · `stop()` ·
`done: Promise<{ finished, xp, right, asked }>`.

**State** (`run.state()`): `status` (player.ts: idle · speaking · awaiting · paused · listening · thinking · answering ·
checking · done) · `activity` (speaking · writing · waiting · listening · thinking · idle — the label by the tutor) ·
`index`/`total` (progress) · `caption {text, layer, words[{word,start,end}], durationMs, fromMs}` (karaoke: highlight
`words` against `speech.position()`) · `ask {step, mode, misses, hint, canShowAnswer}` · `awaitingNext` · `depth` · `held` ·
`calm` · `xp` · `combo` · `right` · `asked`.

**Events** (`io.emit`): `step` · `caption` · `ask {mode, choices, prompt}` · `answer {correct, xp, misses}` ·
`hint {text, misses, canShowAnswer}` · `reveal` · `listening` · `thinking` · `check` (show [Davom et] / [Yana tushuntir]) ·
`noteCleared` · `restart` · `done` · `error` (a step that fails is skipped, never a dead end).

**Screen mapping (v4):** LessonIntro/LessonWrite = `activity` speaking/writing · LessonAsk/LessonType/LessonListen =
`status "awaiting"` + `ask.mode` · LessonHint = `ask.hint` after a miss · LessonRight = `awaitingNext` · barge-in sheet =
`status` listening/thinking/answering/checking · LessonExit = `pause()` + `resume()`/`stop()`.

**`/api/tutor` `format: "steps"`** (default stays `"segments"` for the v1 player): SSE `meta` + one `step` event per
Step + `done`. Lesson: demo script (`meta.source "demo"`, `scriptId`, `title`) → cached generated steps → canned (mock /
rate limit) → LLM `Step[]` (each object zod-validated with `parseSteps`, lenient chalk, safe, auto-laid-out, retried once
with the error, canned fallback). Interrupt: pinned / mock / cache / LLM answers as `say` steps (no check step — the
runner asks "Tushunarli bo'ldimi?" itself). `resume.prior` = steps the client already has.

**Safety** (both formats): unsafe / self-harm / personal-data / off-topic questions get a fixed line before any LLM
call (`meta.source "safety"`); every LLM line is sanitised (no links, e-mails, phone numbers, markdown, emoji; an unsafe
line is replaced) before it is sent, so before TTS. Evals: `pnpm vitest run src/lib/ai/evals` (offline, 37 cases);
live only with the user's credit OK: `EVAL_BASE=http://localhost:<port> pnpm vitest run src/lib/ai/evals`.

## To2-progress: v4 data
