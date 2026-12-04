# Lesson pace + "Qayta" chip — `fix/lesson-pace` — **WIP**

> **WIP. Stopped on request on 4 Dec 2026, to resume on 5 Dec at 08:00.** Nothing here is a release verdict. The only code change after
> `1b44a0b` is the unverified commit `862a4f9` (see "Code on this branch"). Do not merge.

Setup: cloud container (Linux, 4 cores, headless Chromium 1243 with software WebGL, the tutor at about 50 fps). `MOCK_AI=1`, and
`.dev.vars` (git-ignored) holds only `MOCK_AI=1`. TTS is stubbed with `204`, so lines are captions-only and no VoiceLab calls were made.
No deploys and no migrations. Timing script: `time-first-question.mjs` in this folder. It measures the same thing as the integration
report: `data-ready="1"` → first `data-panel="ask"|"type"`, Pixel 7 at 375×812.

## Status

| Task | State |
|---|---|
| 1. Time the pacing fix | **partly done**: timings and a breakdown are below. Target not met, and a hand-follow problem was found (see Findings). |
| 2. "Qayta" chip | **not started** |
| 3. tsc / vitest / build / e2e | **not run**, apart from `vitest run src/components/stage` (43/43 pass on `862a4f9`) and `pnpm build` of `1b44a0b` (ok) |
| 4. Final report + push | this WIP file only |

## Timings so far (`frac-add-unlike` unless noted)

| Code | Server | speed | ready → first question | chalk-to-hand (image px, pen-down frames) |
|---|---|---|---|---|
| base `1e7e99d` (integration report) | dev | 4 | 34.5 s | — |
| integration `e3f6938` (integration report) | built | 4 | 80.6 s | — |
| integration `e3f6938` `write.ts` (no budget) | dev | 4 | 141.4 s (1 run) | **median 7 · p95 32 · max 158** · >40 px 3 % |
| `1b44a0b` (hand budget) | built | 4 | **49.1 s · 49.6 s** | — |
| `1b44a0b` | dev | 4 | 49.1–49.7 s (5 runs) | **median 45 · p95 160 · max 300** · >40 px 55 % · >100 px 28 % |
| `1b44a0b` | dev | 1 | 51.7 s | median 45 · p95 172 · >100 px 29 % |
| `1b44a0b`, `eq-two-step` | built | 4 | 15.3 s | — |
| budget lowered to max(400, 15 %) (experiment) | dev | 4 | 45.6 / 46.1 s | median 48 · p95 206 |
| budget lowered to max(250, 8 %) (experiment) | dev | 4 | 45.1 s | — |
| **`862a4f9` (WIP candidate)** | — | — | **not timed yet** | **not measured yet** |

## Findings so far

1. **Most of the slowdown is new chalk, not the hand.** W6's re-layout (`5346965`) gave `frac-add-unlike` a second board. Step 5
   now wipes the board and rewrites `div`, `q`, `fb1` and `fb2` before `lcm`, where before it wrote only `lcm`. At speed 4 the voice
   is shorter than the writing, so every item takes its natural hand time (500 px/s). The 12 items before the first question take
   **33.2 s of pure writing**, about 10 s of it the rewrite and the rest the longer strokes of the bigger chalk. Ready → first
   question without any hand overhead would be ≈ 37.5 s, so ~40 s is only reachable if the hand barely waits at all.
2. **Hand overhead with `1b44a0b`: ≈ 11.7 s over 12 items.** Each item uses up its whole budget (wall time minus writing time ≈
   `penSlackMs`). Breakdown, summed over the 12 items: walk to the line 9.1 s, hand to the stroke start 1.8 s, step along the board
   0.7 s, hold while writing ≈ 0. Lowering the budget only reaches ~45 s, because of the 900 ms walk floor.
3. **`1b44a0b` makes the chalk run ahead of the hand.** Measured as in `scripts/chalk-tip-check.mjs`, in the real lesson. Uncapped
   (`e3f6938`), the chalk stays on the hand: median 7 px, p95 32 px. With the budget it does not: median 45 px, p95 160 px, and more
   than 100 px for 28–29 % of pen-down frames, at speed 1 as well. That is the "chalk far from the hand" the task warned about.
   **Decision needed.**
4. **Root causes of the hand overhead (fixed in the WIP commit, not yet measured):**
   - **He leaves the board after every item.** `writeOnBoard` sent `writeEnd` after every command. The controller then left board
     mode (arm IK off, arm drops), so the walk to the next line was a full turn-and-walk instead of a sidestep. The pen also could
     not go down until he faced the board again.
   - **A second step before every line.** The walk to a line went to `spots.board` with its fixed depth (z). The controller's stance
     planner then corrected the depth (dd ≈ −50 to −100) with another ~350 ms sidestep before the pen went down.
   - **Steps restarted every stroke.** Once the budget was spent, a step along the board in progress was re-issued every stroke.
     Each re-issue restarted its ease-in, so he moved slowly and fell behind.
   - Also seen: on wide fraction bars, strokes jump left and right across the bar, and he sidesteps 200–230 px for many strokes.
     That is real walking that the chalk has to wait for or run ahead of.
5. Hidden `/dev/*` specs and the `a11y › lesson-question` timeouts: not re-run yet.

## Code on this branch

- `1b44a0b` (orchestrator): `PenBudget` / `penSlackMs` cap on the hand's waits per chalk command.
- `862a4f9` (**WIP, unverified**, `src/components/stage/write.ts`):
  - `writeEnd` is sent 250 ms after a command (`BOARD_LINGER_MS`) and cancelled when the next command starts, so the tutor stays at
    the board between items (a stroke-less command such as erase keeps him there too).
  - Walks along the board keep his current depth (`boardSpot`).
  - A step along the board in progress is not re-issued every stroke (`stepTo`).
  - Only the stage unit tests were run (43 pass).

## Left to do (5 Dec, 08:00)

1. Time `862a4f9` (built app, speed 4, `frac-add-unlike` + `eq-two-step`) and measure chalk-to-hand. Then decide with the
   orchestrator/owner between:
   - (a) a smaller or zero hand budget, if the fixes in finding 4 shrink the overhead (the best case for quality);
   - (b) accepting ~45–50 s for this lesson;
   - (c) a shorter rewrite on the second board of `frac-add-unlike` (chalk only, spoken text unchanged, `voiced.test.ts`).
2. Watch once at speed 1 (screenshots or a trace): the hand must visibly write the chalk.
3. "Qayta" chip: measure `.lesson-panel` padding, the row's scrollWidth vs clientWidth and the page's scrollWidth vs viewport at
   360/375/390 px and at `html[data-text]` 150 %. Make a minimal fix, with before/after crops at 390 px.
4. `pnpm exec tsc --noEmit`, `pnpm exec vitest run`, `pnpm build`, full e2e on the built app plus the 5 `/dev/*` specs on
   `pnpm dev`. Both `a11y › lesson-question` tests must pass without a raised timeout.
5. Final report (replace this WIP), commit, push to `fix/lesson-pace` only.
