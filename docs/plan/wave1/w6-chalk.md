# Wave 1 · W6: bigger chalk and re-laid-out lessons (`fix/chalk-relayout`)

Base: `origin/fix/lesson-stage` @ `68e79ba` (W1). Mock AI only (`.dev.vars` = `MOCK_AI=1`). `/api/tts` and `/api/stt` were
stubbed to 204 in every browser run. No deploys, no remote `wrangler`, no migrations, no new dependencies.

**Goal (owner, 4 Dec 2026):** on a 390×844 phone a normal (`m`) chalk digit is **≥ 15 px** tall on screen. W1 got it
from 11.2 to 12.3 px with the camera alone. The rest needed bigger `FONT_PX` plus a re-layout of the 19 bundled lessons
(W1 report, "Could not do" #1).

## Result

| | before (`68e79ba`) | after |
|---|---|---|
| `FONT_PX` (`src/lib/board/model.ts`) | `{ s: 36, m: 57, l: 78 }` | **`{ s: 44, m: 70, l: 96 }`** (×1.228, proportional) |
| `m` digit, 390 px, main column (top row) | 12.3 px | **15.1 px** |
| `m` digit, 390 px, side column | 13.7 px | **16.8 px** |
| `m` digit, 390 px, lowest main row (y ≈ 500) | 11.8 px | 14.5 px (perspective: lower rows are a little smaller) |
| `s` / `l`, 390 px, main column | 7.8 / 16.8 px | 9.5 / 20.7 px |
| `m` digit, 820×1180: main / side / lowest row | 24.0 / 26.8 / 23.1 px | 29.5 / 32.9 / 28.3 px |

How the heights were measured: the stroke points of the digit "2" were mapped through the stage geometry
(`flatToImage`, then the fixed rest camera `restView`) to CSS px at DPR 1. This is the same mapping
`geometry.test.ts` asserts. Visually checked in the screenshots below.

`m` = 70 is the smallest size that clears 15 px in the main column (69 → 14.9 px).

### What changed

- **`src/lib/board/model.ts`**:
  - Updated `FONT_PX`.
  - The interruption slate (`SIDE_BOARD`) now derives its height from the chalk size, so it still holds 3 note rows. It
    is 227 board px tall instead of 188 and still ends at y 618 (now y 391 … 618).
  - A note line holds 16 characters instead of 19 (`NOTE_MAX_CHARS` follows `s`).
- **`src/lib/board/layout.ts`** (live LLM auto-layout, `mainLayouter`):
  - A `write` still wider than the board at size `s` now wraps at spaces onto 2+ lines. Before, it ran off the board.
  - Frame detection uses the box the LLM declared, because a circle is drawn with the smaller side as its diameter.
- **`scripts/chalk-relayout/`** (new): a deterministic re-layout script plus a per-lesson plan. Details below and in its
  `README.md`.
- **`src/data/lessons/*.json`**: all 19 re-laid out. Only `chalk` arrays changed.
- **Tests:**
  - `geometry.test.ts`: `m` ≥ 15 px in the main and side columns at 390 px (was ≥ 12 / 13.5). The lowest main row is
    held to ≥ 14.4.
  - `layout.test.ts`: the triangle-label move bound was a fixed 40 px, which was tuned for s = 36. At s = 44 even the
    best placement must move 52 px. It is now stated in chalk units: "the move needed to clear the side by 8 px, + 12"
    (41.7 / 43.1 / 12 at s = 36 ≈ the old 40). A new assertion checks the label stays ≤ 20 px from its side, so it
    cannot drift away either.
  - **New `src/data/lessons/voiced.test.ts`**, with a snapshot taken from the pre-relayout lessons:
    - every lesson minus its chalk (deep) must equal the snapshot: step ids and order, kinds, `say` and captions, hints,
      right/wrong, distractor feedback, `english` marks, tutor and voice ids;
    - the parsed scripts' TTS lines (`spokenLines` + `speechText`, the audio-cache keys) must match line for line;
    - checked by mutation: changing one spoken word makes it fail.

### The re-layout script

```
./node_modules/.bin/vitest run --config scripts/chalk-relayout/vitest.config.ts           # check only → report.txt
WRITE=1 ./node_modules/.bin/vitest run --config scripts/chalk-relayout/vitest.config.ts   # rewrite the lessons
```

It reads the lessons as laid out for the old chalk from git (`BASE=68e79ba`) and applies the plan (`plan.ts`: splits,
drops, hints). It then re-places every element in drawing order with the new stroke sizes:

- A rewrite at the same anchor stays put.
- Row-mates stay on their row.
- A new row goes under the lines above it.
- The main column starts at x 24 instead of 40. The whole board is visible on the phone, so this is safe.
- Rings are recomputed around the answer, and ticks keep their offset from the ring.
- The divider sits between the columns.
- Arrows follow their anchors.

It then checks the result and writes the files in the lessons' own JSON style:

- **Bounds:** strokes stay inside the board; the model bbox stays inside 1000×620.
- **Overlaps:** no solid overlaps.
- **Slate:** it stays free.
- **Side calculations:** they stay right of the first divider, and nothing crosses a divider.
- **Answer:** it is circled.
- **Tutor:** his envelope stays in frame.

Strokes are checked over 8 seeds. The output is byte-identical when re-run (verified). The JSON is now the source of
truth, and the old `scripts/lessons` generator is marked outdated.

### Lessons that got a second board (10 of 19)

Each split is a wipe at the start of a step at a natural boundary (a new problem or a new phase). Where the learner
still needs something from the old board, the split re-writes it. No text was shrunk to make a board fit.

| Lesson | Split at | Why / what is re-drawn |
|---|---|---|
| en-articles | `er-q1` | 7 lines no longer fit: the three questions get a fresh board with the three rules (a / an / the) beside them |
| en-plurals | `el-q1` | "three ___ (map)" is wider than the main column: the questions get a board without a side column |
| en-to-be | `eb-are` | "we / you / they are" and "They ___ friends." are wider than any main column (3 boards; the last has no divider) |
| eq-two-step | `e-divide` | 7 lines + a big "x = 4": dividing starts from "2x = 8" re-written |
| fiz-masofa-vaqt | `mv-bike` | the units column and the bike problem's wide answer line don't fit side by side |
| fiz-massa | `ms-mix`, `ms-inert` | "2000 g + 500 g =" is wider than any main column; inertia gets its own board |
| frac-add-unlike | `f-lcm` | the common denominator starts a board that shows the task and the 1/2, 1/3 bars again |
| geo-area-rect | `a-try` | the learner's own problem ("a = 8 m, b = 4 m") is wider than the main column |
| nat-mul | `m-task2` | the second problem (23 · 4) gets a fresh board, keeping the side column of split-up sums |
| pct-of-number | `p-trap` | the self-correction and the division start under the task, re-written in yellow |

Hand decisions (`HINTS` in `plan.ts`) go only where the automatic pass had no good answer:

- **Answer under the sum:** nat-add-sub and geo-area-rect put the answer under the sum, column-style.
- **One line fewer:** fiz-tezlik puts the formula beside `t = 2 soat`.
- **Start further left:** fiz-tezlik and fiz-ortacha-tezlik start the answer line further left, so the ring stays off
  the slate.
- **A few columns start 12–14 px further left** so they clear the divider: nat-mul's first board, pct-of-number's first
  board, en-to-be's first board.
- **Pair kept together:** frac-add-unlike keeps "1/3 = ?/6" closer to "1/2 = 3/6".

Two commands were left out:

- en-to-be `eb-q2/div`: a divider on a board whose lines are wider than any main column.
- frac-add-unlike `f-sixths` erase of `fb5`: the split had already wiped it.

## Check results (this cloud session)

| Check | Result |
|---|---|
| `pnpm install --frozen-lockfile`, `pnpm cf-typegen` | ok |
| typecheck (`tsc --noEmit`) | clean |
| `pnpm vitest run` | **80 files, 1081 passed, 1 skipped.** Includes `lessons.test.ts`, `layout.test.ts`, `geometry.test.ts`, `tutorChalk.test.ts`, `notes.test.ts`, new `voiced.test.ts` |
| re-layout script check (`report.txt`) | 19 / 19 ✓, no notes |
| `pnpm build` | ok |
| e2e `stage-lesson.spec.ts` (1 worker, DPR 1, TTS/STT → 204) | **9 / 9 passed** (11.8 min) |
| e2e `answers` + `stream` + `flow` (same setup) | **15 / 15 passed** (4.8 min) |

None of the four rule files was loosened. `geometry.test` is tighter (12 → 15 px). The one restated rule is the
`layout.test` triangle bound (above): it is now in chalk units and has an added upper bound.

## Before / after screenshots

`w6-chalk/<skill>.<W>x<H>.<before|after>.png`: 19 lessons × 390×844 and 820×1180, DPR 1. Each is the lesson stage at
the end of the lesson. The files are palette-compressed to 128 colours, so chalk colours look slightly flatter than on
the device.

- **Made with `scripts/chalk-relayout/shots.mjs`** on a mock dev server. "Before" is a worktree of `68e79ba` on a second
  port.
- **Capture steps:** each lesson resumes at its last step (the runner rebuilds the board instantly up to there), plays
  it at `?speed=4`, waits for `data-status="done"`, then hides the lesson-end screen and captures `.lesson-stage-box`.

Seen in the shots:

- every board ends with the answer circled and ticked;
- the side column is clear of the main column;
- nothing is past the board edge;
- the digits are visibly bigger at the same framing.

## Left open

1. **Lowest main row is 14.5 px, not 15.** The camera looks slightly down, so rows near y 500 render ≈ 4 % smaller than
   the top row. The test holds them to ≥ 14.4.
   - To reach 15 px everywhere: m = 73 (the lessons would need another pass), or keep the lowest row free.
   - Owner's call. The main-column number the brief asked for (top row) is 15.1.
2. **Fraction-bar labels are still small.** They have a fixed 30 px height in `src/components/board/handwriting.ts:258`, so they
   don't follow `FONT_PX`. They are now 30 / 44 of `s` (e.g. the "3/6" over the bars in frac-add-unlike).
   - Fix: change that file to use `FONT_PX.s × 0.7`. Then re-run the script; the bars may need 6–8 px more row gap.
3. **The tutor covers chalk in these end-of-lesson captures.** He stands at his default front spot, so he covers the
   start of the lower main rows (e.g. nat-order-ops "(2+3)·4", en-to-be "They…"). The before shots show the same.
   - **Cause (probably):** the capture resumes at the last step, so `toFront()` (the chalk-aware `frontSpot`) may never
     have been called.
   - **Not verified:** whether a full play-through ends with him clear. `tutorChalk.test` says `frontSpot` clears the
     chalk at every step, using its envelope model.
   - Worth a To2-scene look, together with the real 3D width of the tutor at 390 px compared with `frontEnvelope`.
4. **Two boards have no divider.** en-to-be's last board and fiz-massa's sum board: their lines are wider than any main
   column. Their side notes sit to the right of the lines, still right of the lesson's first divider.
5. **The interruption slate is taller.** It is now 227 board px (y 391 … 618) and holds 16 characters per line instead
   of 19. Long interruption notes wrap one line earlier.
6. **The live tutor prompt still uses the old slate numbers.** `src/lib/ai/prompts/tutor.uz.ts:204` tells the LLM:
   side calculations at `y < 430`, keep `x > 560, y > 430` free. The slate now starts at y 391.
   - Nothing breaks: `sideSpot` (`model.ts`) hangs the slate elsewhere when its spot holds writing, or the notes go on
     the main board.
   - Still, the prompt should say `y < 390` / `y > 390` (To2-ai-tutor's file).
   - The mock lessons in `src/lib/ai/mock/` (also not W6's) were laid out for the old sizes too. Run them through the
     same script check if they are still used in demos.
7. **The docs still quote the old numbers.** `docs/interfaces.md:224` (`FONT_PX` s 36 / m 57 / l 78) and
   `docs/interfaces-v4.md:195` / `docs/interfaces.md:389` (slate at 560,430, 432×188) are outside W6's files.
   - They should now read `{ s: 44, m: 70, l: 96 }` and 560,391, 432×227.
