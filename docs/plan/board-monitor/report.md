# Board monitor — 7 Dec 2026

Branch `fix/board-drawing`, cut from main `5008386` (production `3202a3d`). Everything was done with `MOCK_AI=1`: 0 VoiceLab calls, no deploy, no migration. Nothing in `mobile/` was touched.

## 1. The owner's bug: the coordinates lesson (Ziyo, board-only mode)

| Before (owner's phone, production) | After (mock lesson `/lesson/coord-plane`, 390×844, board-only) |
|---|---|
| ![before](shots/owner-phone-before.jpg) | ![after](shots/lesson-coord-plane-after.png) |

The same board replayed through the board engine, before and after the repair (1000×625):

| Replayed, no repair | Replayed, repaired |
|---|---|
| ![](shots/coord-replay-before.png) | ![](shots/coord-replay-after.png) |

### What was wrong, and why

| What the owner saw | Cause | Fix |
|---|---|---|
| The Y axis was drawn as a **horizontal** number line labelled "Y o'qi". | The board language had no coordinate plane. The only axis the LLM could draw was `numberline`, which is always horizontal. | New **`plane`** command (`src/lib/ai/schema.ts`, `src/lib/board/model.ts`, `src/components/board/handwriting.ts`): x axis plus a vertical y axis, arrows, unit ticks, numbers once (minus sign "−"), axis names x/y and the origin 0. All of it is drawn in handwritten chalk. The grid is optional and off by default, because it costs about 13 s of chalk. |
| A(2;3) and B(−3;2) appeared only as text with tiny arrows ("2 right, 3 up") and were never plotted. | There was no command for a point. | New **`point`** command `{op:"point", plane, x, y, label}` in math coordinates. It draws dashed guides to both axes, a dot and the label. The model resolves it against the named plane or the last plane, clamped to the plane's range. |
| A tiny squeezed number line (180 px wide, −5…5) had its labels printed twice. | Every integer was labelled, and every `mark` got its own number on top as well. On a 180 px line the numbers ran into each other. | The number line now labels at a "nice" step (1, 2, 5, 10…) chosen so the labels never touch. A mark gets a ring, plus a number only if its tick has none. |
| Every number line printed its numbers above **and** below the line. | Same as above: tick labels sat below the line and mark labels above it. | Each number now appears once. |
| (behind all four) The LLM had no example of a coordinates lesson. | The prompt only described a numberline. | The prompt (`src/lib/ai/prompts/tutor.uz.ts`) gets specs for plane and point, a "KOORDINATALAR qoidasi" rule (never draw an axis as a number line; plot every point you name), a numberline rule (horizontal only, w ≥ 340, 1–3 marks) and a coordinates few-shot (plane, A(2;3), B(−3;2)). The few-shot is added only for koordinat/grafik/funksiya skills. |

### Server-side guard: old or bad LLM boards are repaired before the learner sees them
`src/lib/board/repair.ts` runs in the main board layouter for every lesson step and every segment. That includes **cached** steps, which the route used to send without layout.
- A number line tagged as the Y axis (by its id or a "Y o'qi" / "ordinata" label next to it) → replaced by one plane. Axis number lines, axis labels and short hand-drawn axis stubs (arrows or lines ≤ 160 px) are dropped.
- In a coordinates lesson (`/koordinat/` in the skill's section or title), when a point text such as `A(2;3)` appears and nothing has been plotted yet → a plane is inserted and the point is plotted after the text. Tiny direction arrows next to the text are dropped.
- If the LLM already drew a plane, that plane is kept and its points are not plotted twice.
- Any other number line narrower than 340 px is widened to 340. If it has more than 4 marks, the marks are dropped (the tick numbers already show them).

### Canned lesson (mock mode or LLM fallback)
`cannedCoordPlane()` in `src/lib/ai/canned.ts` covers `coord-plane`:
1. the rule "Nuqta = (abssissa; ordinata)";
2. the plane;
3. A(2; 3) and B(−3; 2), plotted, with their texts beside the plane;
4. two questions: "A's abscissa?" (answer 2) and "Which quadrant is B in?" (answer II).

The "after" screenshot above is this lesson.

## 2. Sweep: every board a learner can see
`src/lib/board/audit.ts` plays a lesson through the board model and reports these issues:
- writing off the board;
- writing on writing (bounding boxes overlap *and* the chalk is closer than 4 px);
- side calculations in front of the divider;
- writing in the note panel;
- number lines that are too narrow or have too many marks;
- a Y axis drawn as a number line.

`src/lib/board/audit.test.ts` runs the audit on:

| Source | Result |
|---|---|
| All 19 bundled lesson scripts (`src/data/lessons`), as written | clean |
| Mock segment lessons (`src/lib/ai/mock/lessons.ts`, incl. physics) laid out like the route, with the phone reserves | clean |
| Canned lessons for **every** maths skill, laid out like the route | clean |
| Saved real LLM lessons `geo-perimeter-llm-1/2/3` with the phone reserves | **1 bug, fixed**: in llm-1 the title and the definition were written on top of each other (below) |
| Answers from the answer-speed bench (`docs/plan/answer-speed/bench-*.json`), as notes and main | clean |
| The 7 Dec coordinates board | before: the audit finds `y-axis-numberline`, `numberline-narrow` and `numberline-marks`; after: clean, one plane |

**Fixed: text on top of text when the page is full** (`src/lib/board/layout.ts`). When no free spot was left, the layouter's fallback clamped the element to the board edge, right on top of the title. It now tries the note-panel corner first. Giving up the note panel is allowed on a full page, and the audit reports it as `note-panel`.

![geo-perimeter](shots/geo-perimeter-after.png)

Number lines (top: a 180 px line as the LLM wrote it, each number now once; bottom: the same line after the repair):

![numberline](shots/numberline-after.png)

Planes of other sizes and ranges (default 470×400, −5…5; a 300×300 first-quadrant plane 0…8 × 0…6):

![planes](shots/plane-variants.png)

## 3. Still not right (listed, not fixed)
1. **The legacy few-shots use raw x,y coordinates written before the 4 Dec bigger chalk** (`DEMO_LESSONS` frac / pct / fiz-tezlik / en-to-be, and the topic few-shot). Played raw, they overlap or run off the board. Learners are not affected: every segment goes through the server layout, and v4 steps use the clean bundled scripts as few-shots. But they teach the LLM raw coordinates while the prompt asks for `place`. Rewriting them with `place` is a small, separate job.
2. **On a phone the plane's numbers are small.** They are 28 board px, about 11 CSS px at 390 px wide. "−1" sits close to the "0" at the origin. They are readable but tight. A bigger font means a bigger plane and less room on the board.
3. **Fraction-bar labels are 30 board px** (about 11 CSS px on a phone): the same issue.
4. **Points use math coordinates**, so the layouter moves them only together with their plane. That is correct today, because the plane is the only container they can sit in.
5. **The LLM sometimes writes a hyphen "-" instead of "−"** in point texts ("B(-3; 2)"). The plane's own numbers use "−". The repair does not rewrite LLM text.
6. **The answer field's placeholder is cut off on a 390 px phone** ("A ning abssissas…", visible in the after shot). This is UI, not the board, and is out of scope here.
7. **Not checked against the real LLM.** No VoiceLab calls were allowed, so the new prompt rules and the few-shot are untested with VoiceLab's model. The server repair covers the old failure either way. Suggested check once approved: one LLM coordinates lesson (about 1 LLM call, 0 TTS), audited with `auditLesson`.

## 4. Tests and how to re-run
- `pnpm vitest run --maxWorkers=1 src/lib/board src/components/board`: plane and point geometry, strokes, no label overlap at several sizes, every unit labelled, writing time (plane < 9 s, point < 2.5 s), repair cases (the 7 Dec board, coordinates mode, the LLM's own plane, erase-all, the canned lesson), and the full audit.
- `node scripts/tsc-ci.mjs`: no new errors.
- Screenshots (0 credits, board-only, DSF 1):
  1. `BOARD_SHOTS=<dir> pnpm vitest run src/lib/board/audit.shots.test.ts` renders the boards to HTML;
  2. `node scripts/board-monitor-shots.mjs <dir> [http://localhost:<mock port>]` makes the PNGs. With the URL it also shoots `/lesson/coord-plane` on a **mock** dev server (TTS stubbed). Never use port 5173.
