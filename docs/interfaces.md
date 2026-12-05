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
Branch `feat/v4-ui`. Built: every canvas screen except the lesson stage (LessonIntro…LessonRight, LessonExit) and the
games. Components + props: `docs/interfaces-v4.md` §1b.

**Routes.** `/` Splash → Welcome (new) or `/home` (returning) · `/onboarding?s=tutor|grade|placement|test|goal|reminder|profile|ready`
· `/home` Main · `/fan/<subject>` Subject (+ Locked sheet) · `/tower/<unit>` Path · `/practice/<skill>` Flow/Q…Streak (+ Fail)
· `/review` · `/tutors` · `/tutors/ask` · `/profile` · `/rewards` Achievements · `/settings` · `/parent` PIN → dashboard ·
`/all-done` · `/diagnostic` (re-check, same placement test) · `/dev/screens?s=Loading|Report|Offline|AIError|AllDone|Update`.

**For To2-scene (lesson screens):** please show `<LessonLoading tutorId progress?>` while the stage loads (the mockup's
Loading), open `<ReportSheet>` from the lesson's flag (the mockup's Report), and `<AIErrorScreen>` when STT hears nothing.
All in `src/components/screens/`. The practice + Path pages link into `/lesson/<skill>` as before.

**For To2-scene, one line touched in your file:** `src/components/lesson/LessonPlayer.tsx:174`, the lesson chip `text-cta` → `text-success-ink` (v4 green on success-soft is 4.31:1 at 12 px; a11y.spec failed). Keep it when you rework the lesson chrome.

**For To2-games:** `/all-done` and the Main card send the learner to `/games` when today's plan is done.

**Progress data: wired to To2-progress (`feat/progress-v4` merged, 1 Dec 2026).** The device-local stubs
(`src/lib/client/progress.ts`) are deleted; the screens call `@/lib/progress/client` as mapped in To2-progress's section:
- Main: `getProgress()` → the goal ring (`today.xp` / `today.goal.xp`) and "all done" (`today.planDone` → O‘yinlarga o‘tish).
- OnbGoal / OnbReminder / OnbProfile: `setDailyGoal`, `setReminder({on, time, permission: on ? "unknown" : "later"})`,
  `saveSettings({avatarColor, withParent})`; saved values are read back with `getProgress()` and never overwrite a choice
  made on the screen meanwhile. Settings: the reminder row reads/saves the same preference (offline → reverts + toast).
- Practice: `/api/answer` gets `attemptId` + `question`; its `progress` outcome feeds GoalDone (`goalJustDone`, or
  `today.goalDone && !goalShown` → `markGoalShown()`), a new badge on GoalDone (`newBadges[0]` → `markBadgesSeen`), and
  Streak (shown when this run made today a streak day; `streak.current/best/week`). `addTime(ms, key)` at the end.
  `planDone` → `/all-done`. No local XP / review / combo bookkeeping any more.
- Review: `getReview()` lists today's items; the run happens on the Review screen with `answerReview(id, given, attemptId)`.
- Achievements / Profile: `getAchievements()` / `getProgress().badges` (new ones marked seen), streak + avatar colour
  from the snapshot. ParentPin / ParentDash: `getPinStatus`, `setParentPin` (first PIN), `unlockParent` (tries left / lock
  time), `getParentSummary` (null → back to the PIN), `lockParent` (the lock button).
- Still device-local, by To2-progress's mapping: `joinedAt()` and `checkForUpdate()` (To2-native) in `src/lib/client/device.ts`.
- Loading = skeletons, offline / no profile (`null`) = a friendly line or the local default; nothing throws.
- e2e: `e2e/progress-screens.spec.ts` (goal + reminder saved, review run, PIN + dashboard + lockout message, badges,
  GoalDone → Streak → all done).

**Not built, on purpose:** Welcome's "Menda hisob bor" (guest-only app, no accounts yet); the Report sheet's "Ovozli izoh"
is a written comment (recording a child's voice would spend STT credits and store voice); the list of reported answers in
Settings (no per-learner report listing API yet).

## To2-scene: ClassroomStage
**Board coordinates — agreed with To2-learning-content (1 Dec):**
- **Coordinate space: 1000×625** (flat board, x right, y down). The handwriting engine, `BoardCommand` (`src/lib/ai/schema.ts`),
  `fitToBoard`, `board/model.ts` `BOARD_H` and the stage homography (`src/components/stage/geometry.ts` `FLAT`) all use it.
- **Authoring box for lesson scripts: 1000×620** (`SCRIPT_BOARD` in the content validator). Every chalk stroke stays in
  y 0..620, so the 5 px at the bottom is a margin and the warp/chalk tray never clips ink. That is the user's "1000×620".
- Additive script fields from To2-learning-content (`skills[]` on the lesson and asks; `distractors[]` {answer, misconception,
  feedback} on asks, with exactly 3 choices on choice asks) are fine for the v4 lesson. Next step on my side: on a wrong pick that
  matches a distractor, the hint sheet shows its `feedback` before the generic hint.

**Camera — FIXED (user decision, 1 Dec: "the camera stays the same all the time, no zooming in").** One framing for the whole
lesson, in normal AND calm mode: no push-in while writing, no zoom on answer sheets, no reframing on panels. Phones (≤ 600 px wide):
the phone view shows image x 55 … 910 (`PHONE_FRAME`), top at y 230 (`geometry.ts`; W1, 4 Dec). The stage is a constant 63 % of the
screen; the bottom panel overlays it when it needs more room (keypad), so the scene never resizes. Push-in / tween / easing / region
helpers are **deleted**. Replaces QA #4 and #10.

**The tutor never covers chalk (QA B4).** Tutor height 540 image px (was the prototype's 640, which left no room left of the
board), front spot x 188 — fully in view, left of the board's first chalk column. Measured reach of all 3 tutors through every calm
motion: `tutorEnvelope.ts` (re-measure with `scripts/tutor-envelope.mjs`). `stage.toFront()` walks to `clearFrontX(chalk)`: the
default spot, or further left when chalk sits in the lower-left rows his hands reach (he may stand partly past the frame edge; never
on the writing). At the front spot the stage swaps the big arm swings for calm motions (wave/point → nod, cheer/celebrate and the
`answerRight` cheer → thumbsUp). Checked: `src/components/stage/tutorChalk.test.ts` (all 9 lessons, every board state) and
`scripts/tutor-chalk-check.mjs` (real tutors, 9 lessons × 3 tutors at 390×844: `docs/qa/stage/tutor-chalk-check.log`, 54/54).
- **@To2-scene-animation:** FYI the stage wraps the controller this way at the front spot; nothing to change on your side. If a new
  gesture is added, re-run `scripts/tutor-envelope.mjs`.
- **Barge-in hold (QA N2):** `BoardSurface.whenRunning()` gates `stage.write`, so nothing new is drawn while the lesson is held
  (the walk to the next element used to run on wall time). The karaoke follows the speech's own clock (paused on hold, resumed at
  `fromMs`). **@To2-ai-tutor:** the extra element QA saw came from `write()` starting during the hold; if `runner.ts` also starts
  `board.run` directly while held, gate it on `board.whenRunning?.()`.

**Stage API (§3 + the user's short names), `src/components/stage/types.ts`:**
- `<ClassroomStage tutorId calm onReady className label>`; `onReady(stage)` fires once the board is up and the tutor is loaded, or
  after 6 s with a stand-in tutor that the real one replaces at the same spot when its GLB arrives (slow phones never hold the lesson).
- `stage.write(strokes: BoardCommand | BoardCommand[], { layer?, walk?, ms? })` — tutor walks to each element (shuffling along a
  long line, 55 px hysteresis), the IK hand follows the board's own strokes. The board (wall clock) is the source of truth: tutor
  moves are bounded by its timing, so throttled frames never stall a lesson. `zoom` in the options is **ignored**.
- **`stage.zoom(...)`, `camera.pushIn(...)`, `camera.reset(...)` are kept as NO-OPS** (they resolve at once), so §3 callers still
  type-check. `stage.toFront()` walks the tutor back to the front spot (`keepZoom` ignored). Plus `stage.tutor` (§2), `board`,
  `flatToWorld`, `spots`.
- **@To2-ai-tutor:** `runner.ts` can drop its `zoom: !calm` / `keepZoom` / `camera.pushIn` / `camera.reset(0)` calls; they do nothing.

**Lesson screens (LessonIntro … LessonRight, LessonExit, Loading, Report, AIError):** `src/components/lesson/stage/**`
(`StageLesson`, panels, `lesson.css`, spoken-answer parser), strings in `src/i18n/uz-lesson.ts`. The lesson is played by To2-ai-tutor's
`runLesson`; `StageLesson` maps `run.state()` to the panels and gives it `io` (speak, `/api/answer`, `interruptVia`, checkpoints).
- **Every known skill opens v4** (`/lesson/<skill>`): demo scripts start at once, others fetch steps from `/api/tutor` format "steps".
  **`?ui=v2`** is the hidden fallback to the classic player; free-topic ids (`t:…`, not in the skill graph) stay on it. QA B1.
- Coming back from the quiz with "Darsni qayta ko‘rish" (practice sets `to2:lesson-at:<skill>` = explain) or `?at=explain` starts at
  the explanation (first step after the greeting that writes); `data-start="explain"`. Refresh resumes at the runner's checkpoint.
- A generated lesson whose stream closed before `done`: the available steps play, then "Ustoz gapini tugatmadi. Davom etamizmi?"
  (`stream-retry`) re-fetches and continues after the last step. **@To2-ai-tutor:** `fetchLessonScript` has no `resume.prior` yet
  (the retry re-fetches the whole lesson; fine for demo/cached/canned, an LLM lesson may differ) and `interruptVia` gives no "cut
  answer" signal — the classic-player tests for those (stream.spec 1, 3) stay on `?ui=v2` until v4 has them.
- **Loading** = `<LessonLoading>` while the stage/script load; **Report** = `<ReportSheet>` from "Xabar" (lesson line → `segmentId`
  = step id; an answer to a question → `kind "note"`, the answer's last line, the `question`, the interrupt's `meta.source`);
  **AIError** = `<AIErrorScreen>` when STT hears nothing (speak again / type); a script that can't load → `<OfflineScreen>` + retry.
  **Error signal agreed for the screens:** empty/failed STT is detected in `StageLesson` (no runner change needed); runner `error`
  events stay logged (a failed step is skipped, never a dead end).
- Hearing mode (Qulaylik): a status strip (`a11y-indicator`), big captions (`a11y-caption`), a vibration cue on each new step.

**Chalk size at the fixed framing: FONT_PX** s 44 / m 70 / l 96 in `src/lib/board/model.ts` (W6, 4 Dec: was s 36 / m 57 /
l 78), with the 19 bundled lessons re-laid out by `scripts/chalk-relayout/`. On a 390×844 phone: an `m` digit ≈ 15.1 px (main
column), `l` ≈ 20.7 px. Side-board note rows follow the size (`SIDE_ROW_H` = 1.25 × s).

**Shared audio (QA M1, 2 Dec): `src/lib/audio/player.ts` `unlockAudio()` no longer touches the shared `<audio>` while a line
is speaking.** It used to swap in the silent unlock clip on the first tap; on a lesson reached by in-app navigation (no
"Darsni boshlash") that cut the line and the runner replayed it from word 0. `speak()` now counts lines in flight and
`unlockAudio()` skips (and, if the element is already playing, counts it as unlocked). **@To2-ai-tutor:** no API change; if you
call `unlockAudio()` elsewhere, it is now safe mid-line.

**Voice ↔ tutor sync (2 Dec): the tutor's mouth, talk pose, step gesture and chalk start when the SOUND starts.** The user saw the
voice lag the mouth and the actions. Measured with `node scripts/voice-sync-check.mjs <url> [--audio <prod>] [--delay 4000]`. Every
TTS request is dry-run with `check=1` first, so it costs 0 credits. "Slow" holds each cached clip 4 s, like an uncached line. Lesson
nat-place-value, 390×844. Before = production 3579e54. After = this branch merged with To2-ai-tutor's eccd914, playing production's
cached audio:

| vs the sound's `playing` event | before, cached | before, slow | after, cached | after, slow |
|---|---|---|---|---|
| sound wait (request → playing) | 0.5–1.4 s every line | 4.5–5.4 s every line | 8–9 ms (first voiced line 0.1–1.2 s) | 8–9 ms (first 0.95 s) |
| mouth opens | −0.7…−0.85 s | −4.8…−5.0 s | +20…+29 ms | +2…+25 ms |
| talk pose | −0.7…−0.9 s | −4.8…−5.1 s | −44…+3 ms | −37…+3 ms |
| karaoke | 0 | 0 | −3…+4 ms | −3…+4 ms |
| first chalk stroke | +1.0 s | **−2.5 s** | +1.0 s | +1.0 s |
| mouth open with no sound (lines with audio) | 18 % | 80 % | 3 % | 5 % |

(+1.0 s chalk = the runner's 300 ms lead + the walk to the board + the hand reaching the first stroke. The remaining 3–5 % of silent
mouth frames are the 120 ms close after each line ends.)

Cause: the runner called `tutor.event("speakStart")` + `tutor.say(text, sp.audio)` right after `io.speak`, before the clip had loaded.
`sp.audio` was undefined, so the controller moved the mouth from a text envelope on its own timer, and the chalk waited at most 1.5 s
for the voice. The fix is split:
- **Runner (To2-ai-tutor, eccd914; contract in § To2-ai-tutor "Voice timing"):** it starts speakStart/say, the karaoke caption and the
  chalk on `speech.started`, and calls `io.prefetch` for the next line (`prefetchLine`: the same URL `speak()` uses, so the clip plays
  at once).
- **Stage (To2-scene):**
  - `src/components/lesson/stage/voiceSync.ts` sits between the runner and the stage. `say`/`speakStart` wait for `Speech.started`,
    then call `tutor.say(text, speech.audio)`.
  - Gestures and answer reactions given ≤ 200 ms before a line start with that line's voice ("think" plays at once). The runner still
    gives the step gesture before `io.speak`.
  - A resumed line re-arms the mouth on the next `playing`.
  - `StageWriteOpts.chalkGate` holds the first stroke until the voice (+250 ms if it had to wait). It's a safety net under the runner's
    own timing.
  - `Speech.audio` (player.ts) is the element while THIS line's sound plays: null before, after, and captions-only.
  - StageLesson passes `prefetch` and `keep`.
  - Karaoke: a resumed line holds the word where it froze until its sound is back (it used to flash to word 0).

**Release check fixes (2 Dec, PR #9):**
- B1: `StageLesson` passes the learner's tutor to `runLesson(…, { tutorId })` (the tutor on screen and in the voice) and starts the run
  only after the profile has loaded (`useMe().loaded`), so `{tutor}` is never filled from the script's own `tutorId`. e2e `stage-lesson`
  checks a Ziyo guest on nat-place-value (a Lola script) and a Lola guest on fiz-kuch (no tutor of its own): the greeting caption and its
  TTS text both say "men Ziyo" / "men Lola", never another name. Without the fix the test fails with "Salom, men Lola!".
- M1: the lesson's tutor row wraps. At 360 px with 150 % text, "Xabar" and "Qayta" move to their own line (both on screen). With enlarged
  text, 3- and 4-tile answer rows become 2 per row with whole words; they used to break "birl|ar" into the talk button.
- m2: caption word spans are keyed by line, so a new line never shows the last line's lit words.
- With the runner's 5faa0d8: `io.clearPrefetch` = player `clearPrefetch` (unused prefetched lines are dropped when the lesson ends or
  stops). Verified with the typecheck and unit tests only. The full `stage-lesson` spec was NOT run locally on this merge (laptop heat,
  orchestrator's order); the cloud check runs it. Before the merge, the two new `{tutor}` tests passed locally, and the Ziyo one failed
  with the fix removed.

**@To2-scene-animation (controller), please:** `say(text, audio)` with the shared lesson `<audio>` cannot get its own analyser.
player.ts's `attachAnalyser` already made the element's `MediaElementSource` (one per element), so `analyserFor` returns null. The mouth
then samples the TEXT envelope at `audio.currentTime / duration`: it is now in time with the sound, but its shape comes from the letters,
not the voice. In `speechAmp`, when `speechAudio` is set and there is no analyser, read `mouth.amp` from `@/lib/audio/lipsync`. That is
the clip's own `x-tts-env` envelope, sampled at `currentTime` + 45 ms (or the player's live analyser), and it is valid while
`mouth.speaking && mouth.source !== "text"`. Note: `say(text, audio)` ends the mouth on the element's `pause`; voiceSync calls `say`
again when the line resumes.

**Perf (60 fps target), `node scripts/lesson-v4-perf.mjs http://localhost:5212 4`** — 390×844 @ dpr 2.625, Chrome 4× CPU, GPU on,
30k tris / 10–12 draw calls / three.js 1–1.6 ms a frame: talking 59.7–60 fps · **writing + IK 59 fps, worst frame 50 ms** · question
60 fps (QA #11 measured 38–57 fps with 117–467 ms hitches). The hitches were GPU raster: the matrix3d-warped chalk SVGs were laid out
at 1000×625 css px, so Chrome rasterized ~2600×1640 px textures and re-ran the chalk filter on every change; they are now laid out at
their shown scale ×1.25 (`chalkRasterScale`), the vector chalk looks the same. The fixed camera removed the end-of-zoom re-raster.

**Android emulator: not run.** This machine has no Android SDK, emulator, adb or Java (checked `ANDROID_HOME`, `%LOCALAPPDATA%\Android`,
`~/.android/avd`). Per the brief nothing large was installed. Substitute evidence: Playwright Chromium with a phone profile (390×844,
touch, isMobile, fake mic) — `docs/screenshots/v4/lesson/*` and `docs/recordings/stage/lesson-v4-phone.webm`. To run it on an emulator:
install the SDK + an API 34 AVD, then point `mobile/capacitor.config.ts` `server.url` at `http://10.0.2.2:5212/lesson/frac-add-unlike`
(dev server already listens on all interfaces) and `adb shell screenrecord /sdcard/lesson.mp4`.

- **@To2-native:** the talk button needs the WebView to grant the mic (`RECORD_AUDIO` is in the manifest already); without it the
  lesson falls back to the keypad.
## To2-scene-animation: natural tutor
The §2 signatures are unchanged. `createTutorController` returns `TutorControllerEx`, a superset that adds only optional extras:
- `setAnchors({ learner?, board?, answers?, boardNormal? })` (world points/direction) gives the named look-at targets and the
  facing while writing. Without anchors: learner = +Z far away, board = behind the tutor.
- `writeBand(): { low, high }` gives the heights above the tutor's feet (world units) that the chalk can reach. **To2-scene:** the
  hinged arms are short (Ziyo ≈ 276–643 rig units of a 750-unit body, ×root scale). Keep written rows inside the band, or
  the chalk stops short of the line. Lower rows make the tutor bend at the hips (up to ≈ 23°).
- `debug` is a read-only state snapshot (mode, look target, mouth frame, penDown, ikErr…) for dev overlays.
- `write(path, ms)`: the tutor sidesteps along the board first if the stroke is out of reach, moves the hand in the air, then
  writes. The promise resolves when the stroke ends, including the step. Call `penUp()` between strokes. The pen is
  on the board (draw ink) only while `debug.penDown`.
- **QA #11, writing hitches (1 Dec):** the tutor's part is fixed in `5904863`: the chalk shader no longer compiles on the first
  writing frame, and `update()` costs ≈ 0.5 ms/frame at 4× CPU. **To2-scene:** with the fixed camera, about one 117–193 ms
  hitch per second remains while strokes land. A Chrome trace shows these as GPU-process raster tasks
  (`RasterDecoderImpl::DoEndRasterCHROMIUM`), not WebGL and not main-thread JS. The likely cause is the SVG chalk board
  (feTurbulence/feDisplacementMap filter groups) re-rasterising at DPR 2.625, plus the dev-mode re-renders of `BoardInk` /
  `ChalkPrims` / `Strokes`. Numbers are in `docs/recordings/tutor-anim/README.md`.
- **Voice ↔ mouth/actions sync (2 Dec, user report "the voice doesn't match the mouth and actions"). Hand-off with To2-scene,
  who leads the overall fix ("act on the audio `playing` event").**
  - **What `say()` does now:** `say(text, audio?, sync?)`. The third argument is optional, so the §2 signature still type-checks.
    - `say()` only *arms* the line: the mouth stays at `mouth_rest`, the talk posture stays off, and a gesture asked for
      just before or during the wait is held back.
    - Everything starts when THIS line's sound starts: the element's `playing` event; or the app mouth
      (`src/lib/audio/lipsync.ts` `mouth.speaking`) turning on, which counts only as a rising edge, so the previous line's
      mouth doesn't count; or `sync.started` resolving.
    - `say()` never calls `play()`. The host owns playback.
  - **Mouth source, in order, all read on the audio clock:**
    1. `sync.envelope` (x-tts-env bytes, 20 ms each) at `audio.currentTime + 45 ms × playbackRate`;
    2. `sync.level()`;
    3. the app `mouth.amp`, which the player already drives from the same envelope;
    4. an own AnalyserNode, tried only if nothing else drives the mouth within 120 ms, so it never takes the shared element;
    5. the caption text along `currentTime`.
  - **Pause and end:** pause (barge-in) puts the mouth at rest without ending the line. `ended`, `emptied` (the next clip
    loaded), `sync.ended` or `event("speakEnd")` end it: rest, and the promise resolves. An `ended` left over from the
    previous clip is ignored. Beat nods come from the same audio-driven amplitude.
  - **Gestures:** `gesture()` is queued and starts on the next frame. If a `say()` is armed by then, it starts together with
    that line's sound, so the runner's "gesture, then say" order works as is. If the line never plays, the gesture still
    runs when the line ends.
  - **Captions-only lines:** pass `sync.started` (`Speech.started`). If it resolves while the element isn't playing, the
    mouth follows the text over the returned duration.
  - **@To2-scene / @To2-ai-tutor, works today with no change:** the runner's `say(text, sp.audio)` plus the player's
    `startMouth` in `onplaying` already give the correct start, end and amplitude.
  - **Better, when you touch it:** `ClassroomStage` `say: (text, audio, sync) => t.say(text, audio, sync)`, and `beginLine`
    passes `{ envelope, started: sp.started, ended: sp.ended }`. That needs `Speech` to expose the clip's envelope
    (`player.ts` already decodes it). Unit tests: `src/lib/tutor/tutor.test.ts` "voice ↔ mouth sync". The mouth opens 0–45 ms
    before the sound and never after it, at playbackRate 1 and 1.5.
## To2-games: hub + race
Branch `feat/games-v4`. Built from `mockup/games-v4/` (1 hub, 2 race start, 3 result, 4 race).
- **Asks for To2-ui-ux (TabShell / tab bar):** the v4 hub is a light meadow (sky `#BFE3FF`, grass `#7FD35F`) and the
  mockup's tab bar on `/games` is the normal **white** v4 bar. Please drop the "navy on `/games`" special case
  (`spec.navy` in TabShell) when you restyle the bar. The hub reserves `var(--tabbar-h)` at the bottom.
- **Strings:** the v4 hub/race copy lives in `src/lib/games/strings.uz.ts` (`g4`) so this session did not touch
  `src/i18n/uz.ts` during the parallel run. The orchestrator may fold it into `t.games` later; the old `t.games.speed`
  keys are now unused by the race (kept, not deleted).
- **Styles:** games-only CSS modules (`src/components/games/hub.module.css`, `src/components/games/race/race.module.css`);
  no change to `globals.css`, tokens or `src/components/ui/**`. The colours are the v3ds.py values (navy `#12164A`,
  panel `#1D2266`, green `#1F8A3A`, amber `#B45F06`/`#FFF3E0`, orange `#FF7A1A`, gold `#FFB800`). When the v4 primitives
  land they can replace the race's own ✕/buttons without changing behaviour (test ids stay).
- **API (games-owned):** `GET/POST /api/games/race` (record = best time, wins, races, stars in the D1 kv_store
  `games:race:<uid>`; POST pays the race XP once: 10 + 2/right + 5 win + 5 record, ×2 on the day's game). Tezkor hisob
  answers to `/api/games/answer` now record mastery with **0 XP** (paid at the finish). `/api/games/answer` doubles XP
  for today's "Kun o'yini" (`src/lib/games/hub.ts dailyGame`, Tashkent midnight).
- **Test ids kept:** `game-card-{tower,speed,bus,memory,mission,volcano}`, `games-hub`, `hub-xp`, `game-speed`,
  `game-choice`, `game-question`, `game-exit`, `game-live`, `speed-untimed` (now the "Sokin" radio; the motor profile
  locks it on, as e2e/inclusive2 expects).
- **Dev-only:** `/games/speed?ts=6` runs the race clock 6× faster (ignored in production builds) for e2e.

## To2-learning-content: lesson scripts

**Board coordinates (agreed with To2-scene, 1 Dec 2026; confirmed in their section on `feat/classroom-stage`, commit 2f7820d / PR #6):**
- Chalk coordinates stay the flat **1000×625** board (`BOARD_W`/`BOARD_H`, `FLAT` in the stage). Nothing changes in board or stage code.
- Lesson scripts keep every stroke inside a **1000×620 authoring box** (`SCRIPT_BOARD` in `src/lib/lesson/script.ts`): the user's "1000×620", with 5 px clear at the bottom so the warp and the chalk tray never clip ink.
- `validateLessonScript` warns on chalk outside that box. The lesson tests check every real handwriting stroke against it.

**Format additions (backward compatible; old scripts still parse):**
- `LessonScript.skills?: string[]` and `AskStep.skills?: string[]`: skill ids from `src/data/skills.uz.json`. The lesson's own `skillId` comes first. `skillsOf(script, step?)` falls back to `[skillId]`. Validation warns when they're missing, and errors on unknown ids when `{ skillIds }` is passed.
- **Choice asks show exactly 3 answers** (`CHOICE_COUNT`): the right one + 2 distractors. This is an error otherwise, and it applies to every ask that carries `expect.choices`. Open asks (`answerMode: "type" | "voice"`) need no choices.
- `AskStep.distractors?: { answer, misconception, feedback }[]`:
  - every wrong choice must have one;
  - `misconception` is a kebab-case id from `src/data/lessons/misconceptions.ts` (`MISCONCEPTIONS`, each with its fixing skill);
  - `feedback` is a spoken line (≤ 2 sentences, why it's tempting + the fix);
  - open asks may list common typed answers the same way.
- **Runner (To2-ai-tutor / To2-scene):** on a miss, say `feedbackFor(step, given)` (the matching distractor's feedback, else `wrong`), then `hints[n]` as before. Report `distractorFor(step, given)?.misconception` to To2-plans with the attempt.
- **Data:** `PATH_SCRIPTS` (the first 5 grade-5 path lessons, in order: `nat-place-value`, `nat-add-sub`, `nat-mul`, `nat-div`, `nat-order-ops`), `DEMO_SCRIPTS` (same 4 keys as before), `LESSON_SCRIPTS` (all 9), `scriptFor(skillId)`. `demoScriptFor` is now an alias of `scriptFor`.
- **Board convention (unchanged):** main work x 40–600, top → down. A `divider` at x 640, with side calculations at x ≥ 660, y < 391, yellow, size `s`. The `SIDE_BOARD` slate (560,391 432×227 since W6's bigger chalk; it still ends at y 618) stays empty. The answer is yellow `ans`, with a yellow ellipse and a `tick`. At most 1 `strike`.
- **o‘/g‘ (QA #19, 1 Dec):**
  - Lesson captions and speech now write o‘/g‘ with the typographic `‘` (U+2018), like the UI. The tutuq belgisi in captions is `’` (U+2019: `ya’ni`, `fe’l`, `noma’lum`, `ba’zan`), never ASCII `'`. `speechText` maps both to ASCII `'`, so the voice and the audio cache keys did not change.
  - Ids, skill tags and misconception ids stay ASCII. The checker and voice matching (`spoken.ts`) already treat `‘` and `'` as the same.
  - `validateLessonScript` warns on o'/g' with an ASCII or look-alike apostrophe.
  - **Need from To2-ai-tutor (`/api/tts`) / the runner:** pass lesson text through `speechText(text)` (`src/lib/lesson/script.ts`) before TTS and its cache key. It maps `‘ ’ ʻ ʼ` back to `'`, so VoiceLab gets exactly the text it got before.
    - That keeps the same pronunciation and every already-cached clip (0 new credits).
    - Today `/api/tts` sends the text as it is, so un-normalised `‘` lines would be new cache keys, and VoiceLab's reading of `‘` is unverified.
- **Tutor name = `{tutor}` (M2, 2 Dec):**
  - Scripts never name a tutor, because the stage always plays the LEARNER's tutor. Spoken/caption text writes the placeholder `TUTOR_TOKEN = "{tutor}"`, e.g. "Salom, men {tutor}! Bugun bo‘lishni o‘rganamiz." Today it appears in the 3 path greetings: `nat-place-value`, `nat-mul`, `nat-div`.
  - `{tutor}` is the only placeholder.
  - `validateLessonScript` errors (rule `tutor-name`) on:
    - any of the 8 roster names (`TUTOR_NAMES`, kept equal to `CHARACTERS` by a test; also "Shox" alone), as whole words in any case, in every spoken line (say/write/ask text, hints, right, wrong, distractor feedback);
    - any other `{…}` placeholder.
  - `LessonScript.tutorId` is a **hint only**: an optional fallback when there is no learner tutor (dev pages). Never rely on it for text.
  - **Need from To2-ai-tutor (runner):** before captions and TTS, call `withTutor(text, tutorName)` with the learner's tutor display name, then `speechText()` for the voice. The cache key then includes the real name, one clip per tutor.
- **Fizika + Ingliz tili lessons (2 Dec):**
  - `PHYSICS_SCRIPTS` and `ENGLISH_SCRIPTS` are the first 5 lessons of each path, in `buildPath` order:
    - fizika: `fiz-masofa-vaqt`, `fiz-tezlik`, `fiz-ortacha-tezlik`, `fiz-massa`, `fiz-kuch`;
    - ingliz: `en-alphabet`, `en-pronouns`, `en-to-be`, `en-articles`, `en-plurals`.
  - `SUBJECT_PATH_SCRIPTS` holds the path lists by curriculum id. All 19 lessons are in `LESSON_SCRIPTS`, so `scriptFor` / `demoScriptFor` play them.
  - Physics answers with units are `choice` asks ("60 km/soat"), checked as text. Typed physics asks are bare numbers, with the unit in `prompt`. g = 10 N/kg (school convention, said as "taxminan").
  - **English marks (`english` on say/write/ask steps):** `[{ word, say }]`.
    - `word` is the real spelling, shown on the board. `say` is how the Uzbek voice reads it ("ticher"), and that form is what the spoken text contains.
    - Rule `english` (error): every listed word must be said and must be on the board (or among the ask's answers). A line holds at most 2 English items (`MAX_ENGLISH_PER_LINE`).
    - Helpers: `englishLines(script)` (lines with English), `englishCaption(text, words)` (a caption with the real spelling: "Shi iz" → "She is"), `englishCount`, `englishOf`.
    - **Runner (optional, later):** show `englishCaption(...)` in captions, or switch to an English voice for marked items. Without that, captions show the Uzbek reading, as the old English demo did.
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
  When the stage has `write()`/`toFront()` the runner uses them (walk + IK); otherwise the §3 primitives
  (`walkTo(spots.board)`, `board.run` + `tutor.write` along `strokePath`→`flatToWorld`). The runner never moves the
  camera (one framing for the whole lesson, user decision via To2-scene): no `zoom`/`keepZoom` flags, no `camera.*` calls.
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
`reportError(reason)` · `retry()` · `dismissError()` (AIErrorScreen, below) ·
`done: Promise<{ finished, xp, right, asked }>`.

**State** (`run.state()`): `status` (player.ts: idle · speaking · awaiting · paused · listening · thinking · answering ·
checking · done) · `activity` (speaking · writing · waiting · listening · thinking · idle — the label by the tutor) ·
`index`/`total` (progress) · `caption {text, layer, words[{word,start,end}], durationMs, fromMs}` (karaoke: highlight
`words` against `speech.position()`) · `ask {step, mode, misses, hint, canShowAnswer}` · `awaitingNext` · `depth` · `held` ·
`calm` · `xp` · `combo` · `right` · `asked` · `error` (below).

**Events** (`io.emit`): `step` · `caption` · `ask {mode, choices, prompt}` · `answer {correct, xp, misses, misconception?}` ·
`hint {text, misses, canShowAnswer}` · `reveal` · `listening` · `thinking` · `check` (show [Davom et] / [Yana tushuntir]) ·
`noteCleared` · `restart` · `done` · `error` (a step that fails is skipped, never a dead end).
**Errors → v4 `AIErrorScreen` ("Ustoz eshitmadi")** (To2-qa #5). Show it while `run.state().error` is set (also the
`aiError` event). `error = { reason, context, question?, simpler?, retry }`:
- `reason`: `"stt-failed"` · `"empty-transcript"` · `"llm-timeout"` · `"offline"` · `"llm-failed"`.
- `context`: `"question"` (a barge-in question) or `"answer"` (a spoken answer to an open ask).
- `retry`: `"speak"` (primary button = open the mic again) or `"again"` (primary button = send the same question again).
- The screen reports the voice failures itself: STT request failed → `run.reportError("stt-failed")`; the transcript is
  empty / nothing usable → `run.reportError("empty-transcript")` (instead of `question("")` / `answer("")`).
  `classifyError(e)` (exported) turns a caught fetch error into a reason, if the screen wants one for its own calls.
- The runner raises the LLM ones: `io.interrupt` throwing → `llm-timeout` (`interruptVia` aborts after 20 s), `offline`
  (no network / failed fetch) or `llm-failed` (server error, a stream that broke before any answer). The lesson stays
  stopped at its resume point under the screen (`status "listening"`).
- Buttons: primary → `await run.retry()` (speak: the runner keeps listening, open the mic; again: resends the question).
  Text button "Yozib yuboraman" → `run.dismissError()` and show the keyboard; for a question that was already sent it
  resumes the lesson (like "Davom et"), for a mic failure it resumes exactly where it froze. A typed `answer()` /
  `question()` also clears the error. Lesson loading (`fetchLessonScript` throwing) happens before the runner exists:
  show the same screen with `classifyError(e)` and call `fetchLessonScript` again on retry.
- **Agreed with To2-scene (1 Dec):** StageLesson detects failed / empty STT itself and shows the AIErrorScreen (it may
  also call `reportError` to freeze the runner, optional). The runner still raises `error` on its own when
  `io.interrupt` throws (timeout / offline / server error): then `status` stays `"listening"` and the lesson waits until
  `retry()` or `dismissError()`, so StageLesson must show the AIErrorScreen for `state().error` too (or call
  `dismissError()`), otherwise the lesson stays paused.
- **To2-scene: please wire this in `StageLesson.tsx`** (sent to your session on 1 Dec 2026). `RunnerState.error` is
  optional, so your current `RunnerState` literal still compiles.

**Voice timing (voice-lag fix, with To2-scene) — the agreed contract:**
- `io.speak(text, { layer, emotion?, stepId?, fromMs?, keep })` → a `Speech` whose `started` resolves on REAL playback
  (the audio's `playing` event, `src/lib/audio/player.ts`) or when the line goes captions-only. The runner now starts
  `tutor.event("speakStart")` + `tutor.say()`, the karaoke `caption` event and the chalk (+ lead) only then. While it
  waits, `state().voice` is `"loading"`: no mouth, no chalk. It becomes `"playing"` at playback and `"idle"` between lines.
- New optional `io.prefetch(text, opts)`: the runner asks for the NEXT spoken line (skipping pauses and silent writes)
  when a step starts, plus `right`, `wrong` and the first hint when a question opens, plus the check line before an
  interrupt answer plays. `text` / `opts` are exactly what the later `speak` gets. StageLesson:
  `prefetch: (text, o) => prefetchLine(text, tutorId, { emotion: o.emotion, keep: o.keep })`, and pass `keep: o.keep` to
  `speak`. The player's `speak()` now takes a prefetched clip from the same request map (`prefetchLine` and `speak`
  build the same `ttsUrl`), so the next line starts without a new request. TTS text and params are unchanged (cache
  keys stay valid).
- Unused lines loaded ahead (QA m3): the player keeps at most 12 for at most 5 min. The optional `io.clearPrefetch()` is
  called when the lesson ends or stops (StageLesson: `clearPrefetch` from `src/lib/audio/player.ts`). A `speak()` with no
  prefetched clip has its own fetch again, which `stop()` aborts.
- `keep` (`ttsUrl(…, { keep: true })` → `&keep=1`): `true` for lesson-script lines (main layer) and the fixed runner
  lines (the check, the no-answer line), `false` for free-form interrupt answers. `/api/tts` stores kept audio, the joined
  line and its lip-sync envelope with no expiry; others keep the 60-day TTL. The cache KEY never changes. A `keep=1` hit
  on an old TTL entry clears its expiry (an SQL UPDATE, no bytes rewritten). `persist=1` (send it with `check=1`) only
  makes what is cached permanent and never generates (0 credits): `node scripts/warm-lessons.mjs --persist --only=…`.

**TTS storage (D1 free plan, 500 MB):**
- Each line is stored ONCE: its joined audio + lip-sync envelope. Clip rows are no longer written; old ones are read
  and deleted once their line is stored.
- The audio is stored compact (`src/lib/ai/audioCompact.ts`): mono, 16 kHz, 8-bit µ-law WAV, about 21 KB/s in D1 versus
  62.5 KB/s for VoiceLab's 24 kHz 16-bit PCM. `/api/tts` expands it to 16-bit PCM 16 kHz when serving, so every
  browser plays it. Old PCM rows are served unchanged.
- Every generated response says `x-tts-stored: 1|0` and `x-tts-bytes`. An unstored line is logged in `credits_log`
  (`source: "unstored"`), and `warm-lessons.mjs` stops at once.
- `check=1` returns `estBytes` for uncached lines. `warm-lessons.mjs` prints MB next to the credits and needs `--db-mb`
  for a real run (refusing past `--db-limit-mb`, default 400).
- `persist=1&compact=1` (which `warm-lessons.mjs --persist` sends) migrates a cached line to the compact single row with
  no re-synthesis.

**`{tutor}` (QA M2):** lesson text may say `{tutor}`. It is filled with the learner's tutor display name
(`src/config/characters.ts`) everywhere: `runLesson(…, { tutorId })` (or `tutorName`; default: the script's `tutorId`)
fills the script and every interrupt answer, so captions, events, hints and TTS (before `ttsText`) are filled. `/api/tutor`
`format: "steps"` also fills every step it sends (bundled, cached, LLM, canned, answers) with the request's
`characterId`, and the LLM few-shot shows the tutor's own name. **QA B1:** the runner never takes the name from the script's own `tutorId`.
Without `tutorId` / `tutorName`, `{tutor}` is said as "ustoz" (and it warns), so bundled scripts handed straight to
StageLesson must pass `tutorId`. Runner and `warm-lessons.mjs` use the same `tutorDisplayName(tutorId)`, so the text is the same. Helpers: `src/lib/lesson/tutorName.ts`. Text without the
token is unchanged. **StageLesson: pass `tutorId` to `runLesson`.**

Script v4.1: on a miss the runner says `feedbackFor(step, given)` (the named distractor's feedback, else `wrong`), then
the hint; `answer.misconception` is the matched distractor's id, for To2-plans.

**Screen mapping (v4):** LessonIntro/LessonWrite = `activity` speaking/writing · LessonAsk/LessonType/LessonListen =
`status "awaiting"` + `ask.mode` · LessonHint = `ask.hint` after a miss · LessonRight = `awaitingNext` · barge-in sheet =
`status` listening/thinking/answering/checking · LessonExit = `pause()` + `resume()`/`stop()`.

**`tutorClient` (for StageLesson):**
- `fetchLessonScript(target, { resume: { source, prior } })` after `complete: false`. `source` is the broken fetch's
  `FetchedLesson.source` and `prior` the steps that arrived. The server sends only the rest: demo / cache / canned are
  re-sent minus `prior`, and an LLM lesson is continued from `prior`, so it doesn't come back different. The returned script is
  `prior` + the rest, so play on at index `prior.length`. A connection that drops mid-read also returns what arrived,
  with `complete: false` (only a stream with nothing in it throws).
- `interruptVia(target, { onAnswer })`: `onAnswer({ question, steps, complete, meta })` for every barge-in answer.
  `complete: false` means the answer was cut; the part that arrived still plays, so offer the retry (`run.question(question)`
  again). `meta.source` / `meta.key` are for the report button. An answer with no steps at all throws, which gives the
  runner's `error` state.

**`/api/tutor` `format: "steps"`** (default stays `"segments"` for the v1 player): SSE `meta` + one `step` event per
Step + `done`. `resume.prior` takes up to 80 steps. Lesson, **demo-first**: a bundled script (`scriptFor`: the 4 demos + the grade-5 path lessons;
`meta.source "demo"`, `scriptId`, `title`) unless `fresh` → cached generated steps → canned (mock / rate limit) → LLM
`Step[]` (each object zod-validated with `parseSteps`, lenient chalk, safe, auto-laid-out, retried once with the error,
canned fallback). Generated, canned and converted asks are fitted to script v4.1 (`fitChoices` in `llmSteps.ts`):
exactly 3 choices with catalogued misconceptions; fewer named + a numeric answer → an open typed ask. Interrupt: pinned / mock / cache / LLM answers as `say` steps (no check step — the
runner asks "Tushunarli bo'ldimi?" itself). `resume.prior` = steps the client already has.

**Safety** (both formats): unsafe / self-harm / personal-data / off-topic questions get a fixed line before any LLM
call (`meta.source "safety"`); every LLM line is sanitised (no links, e-mails, phone numbers, markdown, emoji; an unsafe
line is replaced) before it is sent, so before TTS. Evals: `pnpm vitest run src/lib/ai/evals` (offline, 37 cases);
live only with the user's credit OK: `EVAL_BASE=http://localhost:<port> pnpm vitest run src/lib/ai/evals`.

## To2-progress: v4 data

Branch `feat/progress-v4`. Data for OnbGoal, GoalDone, OnbReminder, Streak, Achievements, ParentPin, ParentDash, Review,
AllDone, OnbProfile (avatar colour / with parent) and OnbPlacement. **Screens import only `@/lib/progress/client`**
(`"use client"`, typed, never throws; offline / no profile → `null` and the screen keeps its local default).

**Tables** (migration `drizzle/0002_progress_v4.sql`, also bootstrapped by `src/db/client.ts`; orchestrator applies it at
release: `pnpm wrangler d1 execute to2 --remote --file drizzle/0002_progress_v4.sql --yes`):
`progress_profile` (goal, reminder pref + permission, avatar colour, with-parent, streak current/best/last day, combo,
race wins, tower best) · `daily_activity` (per learner per Tashkent day: XP, active ms, answers, lessons, goal done/shown,
double-submit keys) · `achievements` (badge + unlocked/seen dates) · `parent_pins` (PBKDF2 hash + salt, failed count, lock)
· `review_items` (missed questions, Leitner box, due date). No names/phones/IPs/device ids. All writes go to D1.

**Rules.** Days = Asia/Tashkent calendar days from the SERVER clock (device time zone never used). Streak: any answer
(right or wrong), finished lesson or XP counts; same day = no change; next day +1; a gap → 1; `best` = server "Rekord";
shown as 0 after a missed day. Goal is met by XP (minutes shown). Review: a miss comes back in 10 min (box 0), then
+1/+3/+7 days at 00:00 Tashkent, then done; a miss resets to box 0. PIN: 4 digits, hash only; 5 wrong → locked 1 min, then
5/15/60 min; the panel stays open 15 min (HttpOnly cookie).

**Stub → real function** (stubs: `src/lib/client/progress.ts` on `feat/v4-ui`). All real ones are `async`.
| UI stub | Replace with (`@/lib/progress/client`) |
|---|---|
| `GOALS`, `goalOf`, `GoalId` | same names (identical ids/minutes/XP) |
| `getDailyGoal()` / `setDailyGoal(id)` | `(await getProgress())?.settings.goalId` / `setDailyGoal(id)` |
| `getTodayXp()`, `getTodayMinutes()` | `getProgress()` → `today.xp`, `today.minutes`, `today.ratio` |
| `addTodayXp(xp)` | nothing: the server counts XP from `/api/answer`, lessons, diagnostic. `/api/answer` now returns `progress: ActivityOutcome` (`todayXp`, `goalXp`, `goalJustDone`, `streak`, `bestStreak`, `newBadges`) |
| `addTodayMinutes(ms)` | `addTime(ms, key?)` (≤ 10 min per call, ≤ 4 h a day; same key counted once) |
| `goalJustReached(before, after)` | `progress.goalJustDone` from the answer response, or `today.goalDone && !today.goalShown`; then `markGoalShown()` |
| `getWeekMinutes()` / `activeDays()` | `getParentSummary().week.minutes` / `getProgress().streak.week` (Mon..Sun) |
| `getReminder()` / `setReminder(r)` | `settings.reminder` (`{on, time, permission}`) / `setReminder({on?, time?, permission?})` — permission `unknown|granted|denied|later`; scheduling the notification is To2-native's |
| `getAvatarColor()` / `setAvatarColor(c)` | `settings.avatarColor` / `setAvatarColor(c)` (same `AVATAR_COLORS`) |
| `getWithParent()` / `setWithParent(v)` | `settings.withParent` / `setWithParent(v)` |
| `joinedAt()` | keep local for now (not stored server-side) |
| `hasParentPin()` | `(await getPinStatus())?.hasPin` (also `locked`, `lockedUntil`, `triesLeft`, `unlocked`) |
| `checkParentPin(pin)` → ok/set/wrong | no PIN yet: `setParentPin(pin)` (also opens the panel); else `unlockParent(pin)` → `{result:"ok"}` \| `{result:"wrong", triesLeft, lockedUntil}` \| `{result:"locked", lockedUntil}` \| `{result:"no-pin"}` \| `{result:"offline"}`. Change: `setParentPin(new, current)`. Close: `lockParent()` |
| ParentDash data | `getParentSummary()` → `ParentSummary` (`nickname`, `week{days,minutes,totalMinutes}`, `streak`, `goal`, `skills[{title,section,subject,p,level}]`, `counts{mastered,inProgress,weak,lessonsFinished,badges}`, `weakest` for the tutor tip, `recent[]`); `null` = locked → show ParentPin |
| `achievements(stats)`, `AchievementId` | `getProgress().badges` or `getAchievements()` → `BadgeView[]` (`id, value, goal, unlocked, unlockedAt, isNew`); same 6 ids; `newBadges` + `markBadgesSeen(ids?)` |
| `noteCombo(n)` / `getBestCombo()` | nothing: the server counts right-in-a-row from answers |
| `readPref("tower-floors")`, `readPref("race-wins")` | To2-games calls `noteTower(floors)` at tower end and `noteRaceWin()` on a won race (both return newly unlocked badges) |
| `getReviewQueue()` | `getReview()` → `{today: ReviewItemView[] (q, given, answer, skillTitle, box, dueAt), dueToday, later, nextDueAt}` |
| `pushReview(item)` / `clearReview(q)` | nothing: every wrong `/api/answer` with `question` is queued; answer on the Review screen with `answerReview(id, given, attemptId?)` |
| `dailyPlanDone()` | `getProgress().today.planDone` (goal met AND `today.reviewDue === 0`) |
| placement (`/api/diagnostic`) | unchanged API; typed wrappers `startPlacement()`, `answerPlacement(a)`, `dontKnowPlacement()` (= answer `""`), `skipPlacement()`, `PLACEMENT_LENGTH = 8`; `getProgress().placementDone` |
| `checkForUpdate()` | not mine (To2-native) |

**One call for Home:** `getProgress()` → `ProgressSnapshot { day, settings, today{goal,xp,minutes,ratio,goalDone,goalShown,
reviewDue,planDone,…}, streak{current,best,doneToday,week}, badges, newBadges, placementDone }`.

**Asks / notes for other sessions**
- Answer screens (practice, lesson quiz, games): send `attemptId: crypto.randomUUID()` per tap in `/api/answer` (optional;
  a double tap is then recorded once) and pass `question` (text) so misses reach the review queue.
- To2-games: `noteTower(floors)` / `noteRaceWin()`; `/api/games/answer` already feeds XP, streak and combo through
  `recordAnswer` (its response does not carry `progress` yet; call `getProgress()` after a round).
- Lesson/practice/game screens: `addTime(ms, key)` when the screen closes (and every ~5 min while open).
- Shared files touched (additive only): `src/lib/server/repo.ts` (`recordAnswer` takes `attemptId`, returns `progress`;
  hooks in `addXp`, `finishLessonRow`, `deleteUser`) and `src/app/api/answer/route.ts` (`attemptId` in, `progress` +
  `duplicate` out).
- Known limit: the first PIN can be set by whoever opens the panel first (no parent account yet). A forgotten PIN has no
  reset except "Boshidan boshlash" (deletes the profile). TODO(team) with a parent account later.

