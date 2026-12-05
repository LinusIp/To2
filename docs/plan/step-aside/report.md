# The tutor steps aside — `fix/tutor-step-aside`

Branch `fix/tutor-step-aside` off `main` (`b62eaac`). `MOCK_AI=1`, TTS stubbed with `204` (captions-only), 0 VoiceLab
calls. No deploy, no migration, no new dependency. Cloud container: Linux, 4 cores, headless Chromium with software
WebGL, 3D tutor at ~52–55 fps. **Part 2 (Blokbek's chin) was dropped on the owner's instruction** (a new Blokbek model is
coming on `art/blokbek-v2`); nothing about Blokbek's model or portraits was changed. See the note at the end.

## Summary

| | before (`main`) | after (this branch) |
|---|---|---|
| First question, `frac-add-unlike` speed 4 (timing-only runs, same method as lesson-pace) | 64.6 / 64.8 / 64.9 s | **63.2 / 63.6 / 63.2 s** |
| … speed 1 | 68.0 s | 66.3 s |
| First question, `eq-two-step` speed 4 / speed 1 | 22.4–23.2 s / 26.2 s | 21.4–22.7 s / 24.4 s |
| Chalk-to-hand, `frac-add-unlike` whole lesson, speed 4 / 1 (median · p95, image px) | 5 · 33 / 5 · 34 | 5 · 34 / 5 · 35 |
| Chalk covered while **not writing and standing still** (mean %, `frac` s4 · s1 · `eq` s4 · s1) | 8.0 · 6.6 · 11.2 · 10.8 | **1.0 · 0.6 · 2.1 · 1.9** (p95 0 %) |
| … share of those frames with > 1 % covered | 14–18 % | 1.4–2.8 % (only the first frame of each walk away) |
| A question asked mid-lesson, at "Tushunarli bo'ldimi?" (`frac` s4) | he stands in front of the orange note | beside the board; chalk covered while not writing and still: 18.8 % → 3.0 % |
| Reduced motion (`eq-two-step` s4) | 8.7 % covered while still | 1.3 % |
| Chalk covered while **writing** (mean %) | 39–44 % | 39–44 % (unchanged: he writes at the board, chalk on the hand) |
| tsc · vitest · build | | ✅ 0 errors · ✅ 83 files, 1121 passed / 1 skipped · ✅ |
| e2e | | ✅ built app 77 / 83 + the 5 `/dev/*` specs 5 / 5 on `pnpm dev`; 1 flake (`answers.spec.ts:129`), see §5 |

What a learner sees: he walks to the board for every line he writes, with the chalk on his hand, as before. As soon as a
step's chalk is done he steps aside, to the same "reading spot" the questions already used (in front of the board, left
foreground, clear of every chalk box), and turns to the learner. He talks, asks, waits, reacts and answers a question
from there. The walk starts with the line it is for and never delays it. Questions now appear about 1–1.7 s sooner
because they no longer wait for the walk.

## 1. What changed (`src/lib/lesson/runner.ts` only: `drawAll`, `toFront` and the step flow)

The stage already had what this needs: `stage.toFront()` walks to `frontSpot(chalkBoxes)` (`ClassroomStage.tsx`,
`geometry.ts`). That is a step towards the class, feet as low as the stage shows, and then as far right as he can stand
without his reach envelope touching any chalk box (QA B4, `tutorChalk.test.ts`). The runner used it only before a
question, a line without chalk and the end of the lesson, and **waited** for the walk before speaking. After a step's
chalk he stayed at the board (turned to the learner, `writeEnd`), and he answered interrupt questions from the board. No
stage code changed.

1. **Step aside right after the chalk** (`drawAll`'s `finally`). When a step's chalk is done, the runner sends `writeEnd`
   and starts `toFront()` (not awaited) while the rest of the line is said. It skips this only when the line has less
   than `STAY_AT_BOARD_MS` (1.5 s) left **and** the next main step writes too. In that case he stays in board mode and
   walks straight to the next line: one `writeStart … writeEnd` spans both lines (no turn round and back). Stepping away
   and straight back would cost two walks and show the learner nothing new. A strict variant (always step aside) was
   measured and rejected, see §3.
2. **The walk overlaps the voice.** `toFront()` is no longer awaited before a line without chalk, before a question, or
   before an interrupt answer's lines. He starts walking as the line starts. Only the end of the lesson waits for the
   walk (capped at 3.5 s), so he celebrates beside the board, not on it.
3. **Interrupts.** On a barge-in he turns to the learner where he is (unchanged: walking off mid-stroke would leave the
   hand off the chalk if the learner cancels). Once the question is sent and the chalk in flight is on the board, he steps
   aside while he "thinks". He walks to the board for the orange note, then steps aside again for "Tushunarli bo'ldimi?".
   A bug this exposed: with a quick answer, the orange chalk can start while the main step's chalk in flight is still
   finishing. The main step's `writeEnd` then fired in the middle of the orange writing. Now a counter (`drawing`) lets
   only the last chalk run that finishes end the board mode and step aside.
4. **Erase-only chalk** (an erase or highlight with nothing to draw) no longer sends `writeStart`. He used to turn to the
   board for it from wherever he stood.
5. `toFront()` ends a board mode that was kept across two lines, never throws, and keeps the walk in `this.aside` for the
   end of the lesson.

Unchanged: the chalk-on-the-hand writing (`write.ts`), the walk to the board, the camera, the spot choice, the stage.

**Tests** (`runner.test.ts`, new `describe("step aside …")`, 8 tests): aside during the voice right after the chalk; one
`writeStart … writeEnd` across two written lines in a row; aside then back when the rest of the line is long; a walk that
never ends doesn't hold the line or the question; erase-only means no `writeStart`; the interrupt order (thinking → aside
→ orange chalk → aside → check line); no walk away while the orange chalk is drawn; the lesson end waits for the walk.

## 2. Measurement

`docs/plan/step-aside/cover.mjs` is a sibling of `wave1/lesson-pace/time-first-question.mjs`: same device (Pixel 7 at
375×812), same TTS stub, the same ready → first-question timer and the same chalk-to-hand sampling. It also runs the
lesson to the end, answering each question right after ~1.5 s of waiting. On **every animation frame** it records:

- **chalk**: the finished chalk on the board (main + note layers), sampled every 2.5 flat px along the strokes the board
  draws and projected to image px;
- **tutor**: his on-screen silhouette from `stage.tutorBands` (the x extent of his visible mesh vertices in 4-image-px
  bands). This is a row-wise hull, so the gap between arm and body counts as covered: a pessimistic mask;
- **covered** = the share of chalk samples inside the silhouette;
- **phase**: *writing* = the runner's board mode (`writeStart` … `writeEnd` / `idle` / `askQuestion`, which includes
  walking to a line and between lines), *talking* (talk panel), *asking* (question / keypad / hint / check panels),
  *reacting* (right sheet), *listening* / *interrupt answer* (barge-in). *Still* = the frames where his root did not
  move.

Built app (`pnpm build && pnpm start`), base and branch side by side, runs one at a time. Raw lines: `node cover.mjs
<base> <skill> <speed> <label>`. `TIME_ONLY=1` gives the pure timing run, `RM=1` reduced motion, `BARGE=2:1000` a typed
question, `SHOTS=<dir>` screenshots.

### Chalk covered, whole lesson (mean % of the chalk · % of frames with > 1 % covered)

| run | talking | asking | not writing, all | **not writing, still** | writing | time to 1st question | whole lesson |
|---|---|---|---|---|---|---|---|
| before `frac` s4 | 20.6 · 69 | 0.0 · 0 | 10.5 · 35 | **8.0 · 18** | 39.7 · 96 | 64.9 s | 162.9 s |
| after `frac` s4 | 11.2 · 52 | 12.3 · 52 | 8.5 · 37 | **1.0 · 3** | 40.2 · 96 | 63.2 s | 157.2 s |
| before `frac` s1 | 15.7 · 52 | 0.0 · 0 | 9.1 · 30 | **6.6 · 14** | 39.4 · 96 | 68.0 s | 167.3 s |
| after `frac` s1 | 4.5 · 20 | 11.8 · 49 | 6.0 · 26 | **0.6 · 1** | 40.5 · 96 | 66.3 s | 164.1 s |
| before `eq` s4 | 32.1 · 64 | 0.0 · 0 | 15.1 · 30 | **11.2 · 18** | 43.8 · 97 | 23.2 s | 85.0 s |
| after `eq` s4 | 33.8 · 55 | 12.0 · 35 | 12.5 · 28 | **2.1 · 3** | 44.0 · 98 | 22.7 s | 82.1 s |
| before `eq` s1 | 32.2 · 64 | 0.0 · 0 | 14.9 · 30 | **10.8 · 17** | 43.7 · 98 | 26.2 s | 87.8 s |
| after `eq` s1 | 31.2 · 51 | 12.2 · 36 | 12.3 · 28 | **1.9 · 3** | 43.8 · 98 | 24.4 s | 83.2 s |
| before, reduced motion `eq` s4 | 16.4 · 48 | 0.0 · 0 | 7.2 · 21 | **8.7 · 19** | 44.2 · 99 | 24.3 s | 87.0 s |
| after, reduced motion `eq` s4 | 5.5 · 48 | 1.2 · 13 | 1.7 · 16 | **1.3 · 12** | 44.9 · 99 | 23.5 s | 84.5 s |
| before, question mid-lesson `frac` s4 (390×844) | 22.1 · 71 | 16.0 · 30 | 17.8 · 49 | **18.8 · 43** | 41.1 · 97 | — | 185.5 s |
| after, question mid-lesson `frac` s4 (390×844) | 10.0 · 46 | 10.8 · 42 | 9.1 · 36 | **3.0 · 12** | 40.7 · 96 | — | 179.5 s |

**Reading it honestly:**

- **Standing still, not writing, he now covers ≈ 0 % of the chalk** (p95 0 % in every run). The remaining > 1 % frames are
  the first one or two frames of a walk away (the turn before the step). In reduced motion they are the ~0.3 s turn
  before he walks: his feet snap forward first, so at most 11–16 % of the lowest chalk is behind him for that moment.
- **Covered frames while talking and asking are now transit.** The walk away from the board takes 0.7–1 s (it covers
  30–50 % of the chalk at its start and 0 % at its end). Before, a question waited for that walk, so "asking" was 0 %
  and the question came ~1.5 s later. Now the question is up at once and he walks during its first second. In `eq`,
  "talking" stays ~32 % because nearly all of its ~100 talking frames are the walk away after the last line's chalk
  (the lesson ends with a written line). If the owner prefers 0 % on the question panel over the earlier question,
  making `ask` wait for the walk again is a one-word change (`void this.toFront()` → `await this.toFront()` in `ask`).
  It costs ~1–1.5 s per question.
- **In these two lessons the old build rarely stood at the board talking for long.** With the chalk on the hand, the chalk
  of almost every step lasts longer than its line. The old "talking at the board" was mostly the ~330 ms turn round
  between two written lines, plus the walks. The biggest visible difference is the interrupt path (§4: the check line
  in front of the orange note) and longer lines (speed 1, real voices longer than the chalk).
- **Most of the chalk the learner can't see is covered while he writes (≈ 40 %, unchanged).** He stands about 100 image
  px left of the stroke he writes, and his body hides the lines to the left of and below it. The brief keeps writing at
  the board with the chalk on the hand, so this was not changed. It is the next lever if the owner still finds the board
  blocked (ideas under Risks).

### Timing and hand (timing-only runs, `TIME_ONLY=1`, the lesson-pace method)

| | before | after |
|---|---|---|
| `frac-add-unlike` s4, ready → 1st question | 64.6 / 64.8 s (full runs 64.9) | 63.2 / 63.6 s (full runs 63.0 / 63.2) |
| chalk-to-hand median · p95 (frac, to the 1st question) | 5 · 42 / 5 · 35 | 5 · 40 / 5 · 36 |
| `eq-two-step` s4, ready → 1st question | 23.1 / 22.4 s | 21.5 / 21.4 s |
| chalk-to-hand median · p95 (eq, to the 1st question) | 7 · 39 / 7 · 38 | 8 · 44 / 6 · 42 |

The target (≤ 65 s) holds, and every lesson is a little faster. The walks to the board didn't get longer: each starts
from the same reading spot as before, and between two written lines he still goes straight from line to line. The hand
is unchanged within the run-to-run noise. `eq`'s p95 is from only ~260 pen-down frames, and the whole-lesson `eq` p95
ranges 46–69 px in both builds. Those whole-lesson `eq` numbers include the fraction bars of the later steps, so they are
not comparable with lesson-pace's 39–40 px, which stop at the first question.

## 3. Rejected: step aside after every step's chalk

Same code with `STAY_AT_BOARD_MS = 0`, so he always steps aside, even when the next line writes straight away:

| | kept (1.5 s rule) | strict |
|---|---|---|
| `frac` s4 first question | 63.2 / 63.6 s | **67.2 / 66.6 s** (over the 65 s target) |
| `frac` s4 talking covered (mean · frames > 1 %) | 11.2 · 52 | 25.2 · 74 |
| `eq` s4 talking covered | 33.8 · 55 | 44.5 · 71 |
| not writing, still | 1.0 · 3 / 2.1 · 3 | 2.7 · 6 / 3.4 · 5 |

He walks off and straight back between two written lines: slower, more transit over the chalk, nothing gained.

## 4. Screenshots (`docs/plan/step-aside/`)

Each file shows the base build on top (`main` `b62eaac`) and this branch below, at speed 4, at the same moments:

- `shots-390-frac-add-unlike.jpg`, `shots-390-eq-two-step.jpg` (390×844, 2× DPR, downscaled)
- `shots-1280-frac-add-unlike.jpg`, `shots-1280-eq-two-step.jpg` (1280×800)

The moments are: **writing** (both at the board, unchanged), **the first question +1.5 s** (both beside the board; "after"
can still be finishing the walk, because the question no longer waits for it), **the right answer +0.8 s**, and **a
question typed mid-lesson at the "Tushunarli bo'ldimi?" check +1.5 s**. At the check, the base build stands in front of
the orange answer note and covers it, at both widths and in both lessons. This branch stands beside the board and the
note is readable. The reading spot keeps him whole in the frame, left foreground, at 390 px and 1280 px.

## 5. Checks

| Step | Result |
|---|---|
| `pnpm exec tsc --noEmit` (after `pnpm cf-typegen`) | ✅ 0 errors |
| `pnpm exec vitest run` | ✅ 83 files · 1121 passed / 1 skipped (runner: 49 tests, 8 new) |
| `pnpm build` | ✅ (`css-fallback: 6 file(s)`) |
| e2e, built app (`pnpm start`), 1 worker, `--trace off`, Pixel 7 375×812, container Chromium via an uncommitted config wrapper | **77 passed / 6 failed** of 83 in 17.9 min |
| … the 5 expected failures | `practice.spec.ts:88`, `report.spec.ts:43`, `:76`, `:98`, `stage-lesson.spec.ts:152`: they call `/dev/*`, which a production build answers with 404 by design (same 5 as in the lesson-pace report) |
| … on `pnpm dev` | ✅ **5 / 5 passed** |
| … the 6th: `answers.spec.ts:129` (typed "Boshidan doskani o'chirib tushuntirib ber" → back to step 1) | ✘ once in the full run (the step stayed at 2 for 30 s). Re-run: the test alone 2 / 2 on each build, `answers.spec.ts` whole 3 / 3 on each build (base and branch). I found no path from this change to `restart()` (it waits for the chalk in flight, then `board.clear()`. The step aside only starts walks and never awaits them on this path). Treat it as a timing flake under load, but watch it in the orchestrator's run |
| `a11y.spec.ts › lesson-question` (off / on), unchanged 120 s timeout | ✅ passed in the full run (1.1 min / 1.2 min) |

## Risks

- **Conflicts with `fix/answer-speed`.** I kept to `drawAll`, `toFront`, `ask`'s first line, `runStep`'s say, the end of
  `loop`, and two lines in the interrupt path: `answerQuestion` steps aside once the chalk in flight is done, and
  `playAnswer` doesn't await the walk. Those two lines are in code that session edits. They are small and
  self-contained, but expect a textual conflict there.
- **Transit is visible.** He now walks while the line or question plays, where before the line waited. That is the
  brief ("the step-aside walk must overlap his voice"), but it means ~1 s of walking across the chalk at the start of
  many talking moments.
- **`STAY_AT_BOARD_MS` (1.5 s)** is judged from the captions-only voice. With real TTS the voices are longer, so he steps
  aside more often between lines. Each time costs one walk away and one back (~2 s), and only when ≥ 1.5 s of the line is
  left, so most of it overlaps the voice. Re-check the pace with real audio before a release.
- **The rest-of-line estimate** (`voiceLeftMs`) measures the playback rate from the speech's own clock (`position()`), so
  it follows `?speed=`, the slow voice and captions-only. A paused line (barge-in) reads as "long left", which only means
  he steps aside, the safe side.
- **Coverage while writing is unchanged (~40 %).** If the board still feels blocked, the levers are: stand further left of
  the stroke while writing (the reach limits it, `WRITE_REACH`), lay the lesson chalk out right-to-left or top-down so the
  body is beside rather than in front of older lines, or step back half a step between two lines of the same step.

## Note on part 2 (Blokbek's chin): dropped, findings only

Stopped on the owner's instruction (new model on `art/blokbek-v2`). Nothing under `public/models/` or
`public/characters/` was changed, and no tool was committed. What I found before stopping, in case it helps that
session:

- The live 3D Blokbek (lesson, `/tutors`, tutor hero) loads **`public/models/tripo/blokbek.glb`** (`src/lib/tutor/load.ts`,
  `src/components/characters/glbTutor.ts`), not `public/models/blokbek.glb`. Nothing in `src/` loads the latter.
- The shadowy chin is **baked into that GLB's base-colour atlas**, not the lighting. An unlit, texture-only render of the
  head shows a band of smeared, dark-streaked texels below the mouth (stretched UVs from the Tripo bake). Lola and Ziyo,
  rendered the same way, have clean jaws.
