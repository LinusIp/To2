# Lesson pace + "Qayta" chip — `fix/lesson-pace`

Branch `fix/lesson-pace` = `integration/v5-ui` (`e3f6938`, **W6 bigger chalk included**) + `1b44a0b` + this work. Not rebased
onto `main` (`f1faafc`, released without W6). The orchestrator brings it over. Nothing was deployed or merged, no migration was
applied, and `MOCK_AI=1` was set throughout. `.dev.vars` (git-ignored) held only `MOCK_AI=1`, TTS was stubbed with `204`
(captions-only), so 0 VoiceLab calls were made. Cloud container: Linux, 4 cores, headless Chromium 1243 with software WebGL,
3D tutor at about 50 fps.

**Owner's decision (5 Dec):** the chalk stays on the hand first. Speed must never come from the chalk running ahead.

## Summary

| | Result |
|---|---|
| First question, `frac-add-unlike?speed=4` (built app, Pixel 7) | **65 s** (64.9 / 65.3), chalk on the hand: **median 5 px, p95 37–38 px** |
| … at speed 1 | 68.1 s, median 5 / p95 37 px |
| `eq-two-step` speed 4 / speed 1 | 23.4 s / 26.6 s, median 7 / p95 39–40 px |
| Same container, base `1e7e99d` (before W6, no cap) | 91.5 s, median 5 / p95 36 px → the bigger chalk now reaches the first question **faster than base**, with the same hand quality |
| `1b44a0b` (the 4 Dec hand budget) | 49 s, but the chalk ran **median 45 / p95 160 px** ahead of the hand → **reverted** to a safety net |
| "Qayta" chip | cause: the **production CSS build** dropped `.lesson-panel`'s padding (`scripts/css-fallback.mjs`); fixed, plus the 150 % text row |
| tsc · vitest · build | ✅ 0 errors · ✅ 83 files, 1113 passed / 1 skipped · ✅ |
| e2e | ✅ built app **78 / 83** (the 5 failures are the dev-only `/dev/*` specs) + those **5 / 5 on `pnpm dev`** → 83 / 83. Both `a11y › lesson-question` pass at the unchanged 120 s timeout (1.1 / 1.2 min) |

## 1. Lesson pace with the chalk on the hand

### How it was measured

`time-first-question.mjs` (this folder) times `data-ready="1"` → first `data-panel="ask"|"type"` on
`/lesson/<skill>?speed=<n>` (Pixel 7 at 375×812, TTS 204). It also samples, on every frame where the board is drawing, the
distance in image px between the tutor's chalk (`chalkW`) and the tip of the stroke being drawn. This is the method of
`scripts/chalk-tip-check.mjs`, but inside the real lesson.

**The 4 Dec reference numbers can't be compared with these.** The integration report gave base 34.5 s and
`e3f6938` 80.6 s. In this container, base `1e7e99d` takes **91.5 s** and W1-only `68e79ba` takes **92.5 s** (dev server, two runs,
uncapped hand, chalk-to-hand median 5 px). The earlier numbers came from a much faster setup. Every comparison below was
measured here.

### Timeline (`frac-add-unlike`, speed 4)

| Code | Server | ready → 1st question | chalk-to-hand median · p95 · max (image px) | chalk > 40 px / > 100 px from hand |
|---|---|---|---|---|
| base `1e7e99d` (old chalk, no cap) | dev | 91.5 s | 5 · 36 · 155 | 4 % / 1 % |
| W1 `68e79ba` (old chalk, no cap) | dev | 92.5 s | 5 · 33 · 155 | 3 % / 0 % |
| integration `e3f6938` `write.ts` (W6, no cap) | dev | 141.4 s | 7 · 32 · 158 | 3 % / 0 % |
| `1b44a0b` hand budget max(700 ms, 30 %) | built | 49.1 / 49.6 s | — | — |
| `1b44a0b` | dev | 49.1–49.7 s (5 runs) | **45 · 160 · 300** | **55 % / 28 %** |
| `1b44a0b` at speed 1 | dev | 51.7 s | 45 · 172 · 296 | 54 % / 29 % |
| `862a4f9` (stays at the board) + budget | dev | 49.3 s | 46 · 170 · 304 | 55 % / 28 % |
| `862a4f9`, no budget | dev | 115.2 s | 4 · 34 · 168 | 3 % / 1 % |
| + hand at 1.0× the board (was 1.35×) | dev | 109.7 s | 6 · 28 · 162 | 2 % / 0 % |
| + chalk may lead 8 px (was 2 % of the stroke) | dev | 100.3 s | 5 · 27 · 169 | 2 % / 1 % |
| + hand 0.9×, step tolerance 60 px (was 35) | dev | 94.6 s | 6 · 35 · 173 | 4 % / 1 % |
| (rejected: hand 0.8×, lead 12 px) | dev | 88.6 s | 7 · **41** · 172 | 5 % / 1 % |
| (rejected: step tolerance 90 px) | dev | 93.1 s | 5 · 35 · 168 | 4 % / 1 % |
| **final: above + step 5 without the rewrite** | **built** | **64.9 / 65.3 s** | **5 · 37–38 · 165–171** | 5 % / 1 % |
| final, speed 1 | built | 68.1 s | 5 · 37 · 168 | 4 % / 1 % |
| final, `eq-two-step` speed 4 / 1 | built | 23.4 / 26.6 s | 7 · 39–40 · 48 | 4–5 % / 0 % |

`eq-two-step` was 15.3 s with `1b44a0b`'s cap, but that time came from the chalk running ahead. 23.4 s is with the chalk on the hand.

### Where the time went, and what changed (`src/components/stage/write.ts`)

Per-command instrumentation of `writeOnBoard` (walk, step, hand-to-start, hold) was temporary and is not committed. With
`1b44a0b`, every chalk item used up its whole budget (wall − writing ≈ `penSlackMs`), so the 49 s came from the chalk going on
without the hand. With no budget the hand cost 2–3× the writing time. The causes:

1. **He left the board after every item.** `writeOnBoard` sent `writeEnd` after each command. The controller then left
   board mode (arm IK off), so the walk to the next line was a full turn-and-walk, and the pen could not go down until he faced
   the board again. **Fix:** `stage.write(…, { ends: false })`. The lesson runner already sends `writeStart` / `writeEnd`
   around a step's chalk (`drawAll`), so it now passes `ends: false`. `writeAll` (dev pages) sends `writeEnd` once, after
   its last command. Runner test: one `writeStart` / `writeEnd` pair around three commands.
2. **A second step before every line.** Walking to a line reset his depth to `spots.board`'s fixed z. His stance planner
   then stepped him back in (dd −50 to −100) before the pen could go down. **Fix:** `boardSpot()` keeps his current depth.
3. **Steps restarted every stroke.** A step along the board in progress was re-issued every stroke, which restarted its
   ease-in. **Fix:** `stepTo` remembers a step in progress.
4. **The hand was told to be slower than the chalk** (1.35× the board's time), and the board held as soon as the chalk led by
   2 % of a stroke (~1 px). The hand eases into every stroke, so the board stopped at the start of each stroke. **Fix:** the
   hand gets 0.9× the board's time (`HAND_PACE`), and the board holds when the chalk would lead by more than 8 px
   (`LEAD_PX`). 0.8× / 12 px was faster (88.6 s) but p95 went to 41 px, so it was rejected.
5. **A step for every hatch line.** The board stepped him along whenever a stroke started > 35 px from his ideal spot: ~2 s
   of steps per fraction bar. **Fix:** `STEP_TOL` 60 px, still within his comfortable reach (`WRITE_REACH`).
6. **The budget** (`penSlackMs`) is now only a safety net: max(4 s, 3× the writing time). A normal lesson uses at most ~2.3×,
   so it never sets the pace. It only stops a stuck hand (stalled frames, out of reach) from holding the lesson forever. The
   per-hold 700 ms give-up and the per-stroke hand caps are unchanged.

### 2. Can a late `writeEnd` fire after the runner's `writeEnd` or `toFront`?

Not any more. The interim design (`862a4f9`, a `writeEnd` delayed by 250 ms) could in principle fire after the runner's own
`writeEnd`. In the worst case it could fire after the next step's `writeStart` while the lesson was held, putting him back
into front mode. **The timer was removed.** In a lesson, `stage.write` never sends `writeEnd`. The only one is the runner's,
in `drawAll`'s `finally`, after the step's last command and before any `toFront`. Nothing is scheduled, so nothing can come
late. A barge-in between two commands of a step now finds him in board mode, which is the same state as a barge-in in the
middle of a command before this change.

### 3. `frac-add-unlike` step 5: no rewrite on a second board

W6's re-layout gave `f-lcm` a fresh board: wipe everything, then rewrite `div`, `q`, `fb1`, `fb2` and add `lcm`. With the
chalk on the hand, those 4 items cost ~30 s. Step 5 now erases only what the next steps no longer need (the crossed-out sum
`wrong` with its `strike-wrong`, and `fb5`) and writes `EKUK(2; 3) = ?` under the question. This is the same way the pre-W6
lesson freed room (it erased `fb5` in step 7). The board after step 5 is the same as before: `div`, `q`, `fb1`, `fb2`, `lcm`, at the
same coordinates. Only chalk changed. Spoken text, ids and order are unchanged, and `voiced.test.ts` passes.

- `src/data/lessons/frac-add-unlike.json`: `f-lcm` chalk = `erase strike-wrong, erase wrong, erase fb5, write lcm`.
- `src/lib/lesson/script.ts` (validator): a strike's own id now counts as on the board, so it can be erased. The board model
  already stores a strike as an element under its id, so erasing only `wrong` would have left the orange strike line behind.
- `scripts/chalk-relayout/plan.ts`: a note that the JSON was hand-edited after the re-layout. Its README says the JSON is the
  source of truth after that.

`step5-before-after.png`, left to right: before, when step 5 starts / before, at the question / after, when step 5 starts /
after, at the question. The board at the question is the same.

`hand-writes-speed1.png`: 8 frames at speed 1, each taken while a stroke is 30–70 % drawn. The chalk hand is at the stroke
every time.

## 4. "Qayta" chip

**Measured at 390 px, built app, before the fix:** computed `.lesson-panel` padding was `0 0 0` (left / right / top). The
tutor row spanned 0 → 390, avatar at x = 0, "‹ Qayta" ending at x = 390. `scrollWidth` = `clientWidth` = 390, and the page did not
overflow (`documentElement.scrollWidth` 390). So the row was not overflowing; the whole panel had lost its padding, at
360 / 375 / 390 px alike. On `pnpm dev` the same page had 16 px padding and fitted.

**Cause: the production CSS build.** `scripts/css-fallback.mjs` runs `@csstools/postcss-cascade-layers` on each built CSS file
on its own. In the main file, Tailwind's layered reset `*, ::before, ::after { padding: 0 }` became
`:not(#\#):not(#\#)…` (specificity of two ids). The lesson's own stylesheet (`lesson.css`, a separate chunk with no `@layer`) was left
as is, so `.lesson-panel { padding: … }` (one class) lost to the reset. In the browser it is the other way round: un-layered rules beat
layered ones. This hit every route stylesheet that relies on padding, margin or anything else the reset sets. On the live
site the chip was clipped for this reason.

**Fix:** `css-fallback.mjs` collects the app's layer order from all built CSS files and puts `@layer <order>;` at the top of each
file before the polyfill runs. Every file then ranks un-layered rules above layered ones, as the browser does. Check: built app
vs dev server, pixel diff at 390 px on `/`, `/home`, `/profile`, `/settings`, `/tower/kasrlar`, `/qulaylik`: **0.00 %**.
`/practice` differs only by its random problem.

**150 % text (QA M1):** once the padding was back, the row at `html[data-text="150"]` squeezed the status label to 1–16 px
(one letter per line) instead of wrapping. This also happened before (`"dosk / aga / yozm / oqda"`). `lesson.css`: under
`html[data-text]`, `.lesson-tutor-mode` keeps `min-width: 11ch` (its longest word, "javobingni"), so the row wraps and
"Xabar" + "Qayta" move onto their own line.

| width | text | `.lesson-panel` padding L/R | row scrollWidth / clientWidth | page scrollWidth / viewport | "Qayta" right edge | row |
|---|---|---|---|---|---|---|
| 360 | 100 % | 16 / 16 (was 0 / 0) | 328 / 328 | 360 / 360 | 344 (was 360) | one line |
| 375 | 100 % | 16 / 16 (was 0 / 0) | 343 / 343 | 375 / 375 | 359 (was 375) | one line |
| 390 | 100 % | 16 / 16 (was 0 / 0) | 358 / 358 | 390 / 390 | 374 (was 390) | one line |
| 360 | 150 % | 16 / 16 | 328 / 328 | 360 / 360 | 344 | wraps: buttons on line 2 |
| 375 | 150 % | 16 / 16 | 343 / 343 | 375 / 375 | 359 | wraps: buttons on line 2 (label was 1 px wide) |
| 390 | 150 % | 16 / 16 | 358 / 358 | 390 / 390 | 374 | wraps: buttons on line 2 (label was 16 px wide) |

`qayta-chip-390-before-after.png`, 390 px. Top: 100 % text, before (production) / after. Bottom: 150 % text, before / after.

## 5. Checks

| Step | Result |
|---|---|
| `pnpm exec tsc --noEmit` (after `pnpm cf-typegen`) | ✅ 0 errors |
| `pnpm exec vitest run` | ✅ 83 files · 1113 passed / 1 skipped / 0 failed |
| `pnpm build` | ✅ (`css-fallback: 6 file(s)`) |
| e2e, built app (`pnpm start`, Pixel 7 375×812, repo config via an uncommitted wrapper: container Chromium, `E2E_BASE`) | ✅ **78 passed / 5 failed** of 83 in 18.0 min, 1 worker, `--trace off` |
| e2e `/dev/*` specs on `pnpm dev` (the 5 above) | ✅ **5 / 5 passed** |
| `a11y.spec.ts › lesson-question` (off / on), timeout unchanged (120 s) | ✅ passed in 1.1 min / 1.2 min (integration `e3f6938`: timed out at 2.0 min) |

The 5 tests that fail on the built app are the same ones as in the integration report, and fail for the same reason: they call
`/dev/reports` / `/dev/stage`, which a production build returns as 404 by design. They are `practice.spec.ts:88`,
`report.spec.ts:43`, `:76`, `:98` and `stage-lesson.spec.ts:152`. All 5 pass on `pnpm dev`.

e2e per spec (built app): a11y 16/16 · answers 5/5 · flow 5/5 · inclusive2 11/11 · learn-screens 5/5 · practice 5/6 · progress-screens
5/5 · report 0/3 · stage-lesson 8/9 (incl. `:124` tutor row "one line at 390 px / 100 %, wraps at 360 px / 150 %") · stream 5/5 ·
tabbar 4/4 · tower 9/9.

## For the orchestrator

- The CSS fix (`scripts/css-fallback.mjs`) changes production styling for every route stylesheet: it now matches the dev
  server (the screens compared above are pixel-identical to dev). It is worth taking to `main` even without W6, because
  the clipped chip is live there.
- The step-5 board change and the validator change only matter with W6's re-layout. Without W6, `main`'s `frac-add-unlike` has no
  second board.

## Commits on this branch

- `1b44a0b` (orchestrator): hand budget per chalk command. Kept as a class; its value is now a safety net only.
- `862a4f9`: WIP stays-at-the-board / depth / step fixes. Its 250 ms delayed `writeEnd` is replaced here.
- `accfab4`: the WIP report, replaced by this one.
- `a04f976`: the fixes in this report (hand, step 5, CSS, 150 % row) + crops.
- the following commit: e2e results in this report.
