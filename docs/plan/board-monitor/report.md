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

## 3. Bug 2: a question's answer was written on a small slate in the corner
Owner (production, many lessons): *"when user asking smth it is making a new small board in right bottom corner instead of writing in main board"*.

Static renders: the same question asked at the same step, before and after the fix, plus the board after "Davom et":

![Bug 2 before and after](shots/bug2-before-after.png)

Live, mock mode, board-only (`/lesson/frac-add-unlike`, Blokbek, typed question "Nega maxrajlarni ko'paytirdik?" while he writes `EKUK(2; 3) = ?`):

| 390×844: the lesson | 390×844: the answer | 390×844: after "Davom et" | 1024×768: the answer |
|---|---|---|---|
| ![](shots/live-question-390-1-lesson.png) | ![](shots/live-question-390-2-answer.png) | ![](shots/live-question-390-3-resumed.png) | ![](shots/live-question-1024-2-answer.png) |

### Cause
The v4 lesson runner sent every answer to the board's note layer. The note layer is the old v2 "Savolingiz" slate (`placeNote` in `src/lib/board/model.ts`). It forced every line to size "s" in yellow, stacked the lines in rows in the bottom-right corner, and dropped every drawing (fraction bars, shapes, planes). The server also laid answers out for that slate (`noteLayouter`, size "s").

### Fix
- **Model** (`model.ts`): new `notesOnBoard` flag. With the flag on, note-layer commands are drawn on the main board, where they are placed, at their own size. White chalk turns orange, and drawings are kept. With the flag off (the v2 player), the slate works as before.
- **Placement** (`src/lib/board/answerPlace.ts`, new): only the client knows what is on the board, so the runner places each answer step just before it is written:
  1. In free space beside or under the lesson's work, with a wider gap (30 px) than between lesson lines, so it reads as separate. The first step keeps room under it for the steps that follow. A later step goes straight under the one before, at the same left edge.
  2. A long line that does not fit there is broken onto two lines (before the "=" when that splits it evenly), then onto three. The chalk size stays the same.
  3. Still no room: the lesson's work is wiped with the normal wipe animation and kept aside. The answer is written full size on the cleared board. On "Davom et" the answer is wiped and the lesson's work comes back as it was, before the lesson resumes at the same step.
  4. A later answer step that no longer fits under the earlier ones wipes the whole board. This does not happen in any lesson or pinned answer we checked.
  A step's drawings move as one block, so a diagram keeps its labels. Points move with their plane. Highlights, strikes and arrows that point at an id are not moved. A side-calculation divider in an answer is dropped.
- **Runner** (`src/lib/lesson/runner.ts`): `placeAnswer` waits for the lesson's chalk still in flight, places the step, and on a wipe stashes the lesson's elements and emits `answerWipe`. `clearAnswer` (on "Davom et" or after an error) wipes the answer and, if something was stashed, puts the lesson back (`boardRestored`) before anything else is drawn. Pause → answer → "Davom et" → resume at the same step is unchanged.
- **Server** (`src/app/api/tutor/route.ts`): for the v4 lesson every answer is laid out full size by the main layouter, pinned demo answers included (size "s" is dropped). The v2 player still gets the slate layout.
- **Prompt** (`tutor.uz.ts` + the interrupt few-shot): the slate rules are replaced with "write the answer on the lesson board, normal chalk size, every segment `layer: main`, top to bottom, `place: {row: next}`, 1–3 short lines or one small drawing; highlight the lesson's elements by id".
- **Board.tsx / TutorCanvas.tsx**: the slate frame is drawn only for real slate notes (v2), not for answers on the board.

### My choice: keep the lesson visible when there is room, otherwise wipe it and bring it back
The brief allowed keeping the main work visible over full size. I chose to keep **both whenever the board allows**: full size is never given up, and the lesson stays visible whenever the answer fits beside it. In most questions the learner is asking about what is on the board ("why did we multiply *these*?"), so seeing both at once matters. Shrinking the answer is what made the slate unreadable on a phone. When the free space is too small even after breaking a long line, the lesson's work is wiped and comes back on "Davom et", as the owner described. Across the 19 lessons, with a typical two-line answer asked after every step, **223 of 250 questions are answered beside the lesson and 27 wipe the lesson's work first. None wipes the whole board.** The pinned demo answers (3 questions × every tutor × every step of the fractions lesson) are answered beside the lesson in 310 of 405 steps. Blokbek's are never wiped on the first boards.

### Found by the live check and fixed
The first live run wiped the half-empty fractions board for the pinned answer. There were two causes, both fixed with tests:
- The room kept for the answer's second line used that line's full one-line width, although it will be broken in two.
- A line moved to the board margin measured 0.02 px past it after the shift. The "straight under it" spot for the next line then failed the margin check, which forced a whole-board wipe. The check now allows 1 px of slack.

### Tests
- `src/lib/lesson/runner.test.ts`: an answer written on the main board beside the lesson (full size, orange, the lesson kept, wiped on "Davom et"); no room → the lesson is wiped, the answer stacks at the top, the board is empty right after "Davom et", nothing is drawn before `boardRestored`, and the lesson is back with its keys and order.
- `src/lib/board/answerPlace.test.ts`: the model (orange, no slate row, drawings kept, the v2 slate unchanged); the placement rules; two typical answers asked at **every step of every lesson** (no overlap with the lesson, nothing off the board, no size "s"); and every pinned demo answer at every step of the fractions lesson.

## 4. Recheck: every lesson, step by step
`src/lib/board/lessonCheck.ts` (new) plays each of the 19 bundled lessons through the board model, step by step, with no browser. At every step it checks:
- the board audit (off the board, writing on writing, side calculations behind the divider, number lines, Y axis);
- wrong maths (each `a = b = c` chain on the board is evaluated with mathjs);
- unreadable size;
- two equations run together on one line;
- writing within 8 px of the board edge;
- an arrow crossing writing;
- writing on a line;
- a question's answer asked after that step (Bug 2: placed on the board, nothing on the lesson).

Over the whole lesson it also checks that the final answer is circled and ticked. `src/lib/board/lessonCheck.test.ts` fails on any issue. The mock segment lessons (`src/lib/ai/mock/lessons.ts`, incl. `physics.ts`) and their `NEAREST` aliases (frac-add-like, frac-sub-unlike, frac-equivalent, frac-compare, lcm → fractions; eq-one-step, eq-both-sides, eq-word → equations; pct-intro, pct-find-whole → percentages; geo-perimeter, geo-area-triangle → area) are covered by the audit in §2. An alias plays the same segments as its lesson.

Screenshots: one contact sheet per lesson, with every step that changes the board, plus a question asked mid-lesson and after the last step. The board is a fixed 1000×625 viewBox, so the layout is the same at 390×844 and 1024×768, only scaled. The live shots in §3 show both sizes. On a 390 px phone the board is about 360 CSS px wide, so size "m" chalk is about 15 CSS px and size "s" about 11 CSS px.

| Lesson | Steps | Status | Answer circled + ticked | A question after each step | Problems found (all fixed) | Screenshots |
|---|---|---|---|---|---|---|
| nat-place-value | 13 | OK | yes | 13 beside · 0 lesson wiped | — | [sheet](shots/lessons/path-nat-place-value.png) |
| nat-add-sub | 12 | OK | yes | 12 beside · 0 lesson wiped | — (the answer ring sits close under the "=", but readable) | [sheet](shots/lessons/path-nat-add-sub.png) |
| nat-mul | 14 | OK | yes | 14 beside · 0 lesson wiped | — | [sheet](shots/lessons/path-nat-mul.png) |
| nat-div | 13 | OK | yes | 11 beside · 2 lesson wiped | — | [sheet](shots/lessons/path-nat-div.png) |
| nat-order-ops | 14 | OK | yes | 7 beside · 7 lesson wiped | — (a full board: wiped and restored) | [sheet](shots/lessons/path-nat-order-ops.png) |
| frac-add-unlike | 14 | **fixed** | yes | 10 beside · 4 lesson wiped | step 9: `1/2 = 3/6` and `1/3 = ?/6` ran together on one line (eq2 moved right, the side-calc arrow re-aimed at it) | [sheet](shots/lessons/demo-frac-add-unlike.png) |
| eq-two-step | 12 | **fixed** | yes | 10 beside · 2 lesson wiped | step 8: the side check `2 · 6 = 12 ≠ 8` was written across the scale's pole (moved under it) | [sheet](shots/lessons/demo-eq-two-step.png) |
| pct-of-number | 14 | **fixed** | yes | 13 beside · 1 lesson wiped | the arrow from the side calc crossed the task line (re-aimed); side calc 3 px from the right edge (moved in) | [sheet](shots/lessons/demo-pct-of-number.png) |
| geo-area-rect | 12 | **fixed** | yes | 12 beside · 0 lesson wiped | side calc at the right edge (moved in) | [sheet](shots/lessons/demo-geo-area-rect.png) |
| fiz-masofa-vaqt | 14 | **fixed** | yes | 14 beside · 0 lesson wiped | side calc (units) at the right edge (moved in) | [sheet](shots/lessons/path-fiz-masofa-vaqt.png) |
| fiz-tezlik | 14 | **fixed** | yes | 12 beside · 2 lesson wiped | `t = 2 soat` and the formula `v = s : t` ran together (the formula moved to the side column) | [sheet](shots/lessons/path-fiz-tezlik.png) |
| fiz-ortacha-tezlik | 13 | **fixed** | yes | 13 beside · 0 lesson wiped | side calc at the right edge (moved in) | [sheet](shots/lessons/path-fiz-ortacha-tezlik.png) |
| fiz-massa | 12 | **fixed** | yes | 12 beside · 0 lesson wiped | side calc at the right edge (moved in) | [sheet](shots/lessons/path-fiz-massa.png) |
| fiz-kuch | 12 | OK | yes | 12 beside · 0 lesson wiped | — | [sheet](shots/lessons/path-fiz-kuch.png) |
| en-alphabet | 11 | **fixed** | yes | 9 beside · 2 lesson wiped | side note `cat – mushuk` at the right edge (moved in) | [sheet](shots/lessons/path-en-alphabet.png) |
| en-pronouns | 14 | OK | yes | 7 beside · 7 lesson wiped | — (a full board: wiped and restored) | [sheet](shots/lessons/path-en-pronouns.png) |
| en-to-be | 14 | **fixed** | yes | 14 beside · 0 lesson wiped | side note at the right edge (moved in) | [sheet](shots/lessons/path-en-to-be.png) |
| en-articles | 14 | **fixed** | yes | 14 beside · 0 lesson wiped | side notes at the right edge (moved in) | [sheet](shots/lessons/path-en-articles.png) |
| en-plurals | 14 | OK | yes | 14 beside · 0 lesson wiped | — | [sheet](shots/lessons/path-en-plurals.png) |

No wrong maths, no doubly printed labels, no unreadable sizes and no side calculation in front of its divider were found in the bundled lessons.

## 5. Skills with no authored lesson (drawn live by the LLM)
36 of the 47 maths skills and 4 of the 9 physics skills have no authored lesson. The same holds for 4 of the 9 English skills. They are drawn live by the LLM, or by a canned lesson in mock mode or as a fallback:
- **Maths:**
  - Natural sonlar: nat-powers.
  - Bo'linish: div-rules, primes, gcd, lcm.
  - Kasrlar: frac-intro, frac-add-like, frac-equivalent, frac-compare, frac-sub-unlike, frac-mixed, frac-mul, frac-div.
  - O'nli kasrlar: dec-intro, dec-add-sub, dec-mul-div, frac-to-dec.
  - Foizlar: pct-intro, pct-find-whole, ratio.
  - Manfiy sonlar: int-intro, int-add-sub, int-mul-div.
  - Ifodalar: expr-eval, expr-like-terms, expr-distribute.
  - Tenglamalar: eq-one-step, eq-both-sides, eq-word, eq-system.
  - Geometriya: geo-perimeter, geo-area-triangle, geo-circle, geo-pythagoras.
  - Koordinatalar va grafiklar: coord-plane, lin-func, lin-graph, quad-func.
- **Fizika:** fiz-zichlik, fiz-bosim, fiz-ish, fiz-quvvat.
- **Ingliz tili:** en-have-got, en-present-simple, en-present-continuous, en-past-simple.

How each kind of drawing is handled:

| Kind | Prompt | Server guard (every step, cached ones too) |
|---|---|---|
| Coordinates | `plane` + `point` only; never an axis as a number line; plot every point you name; a coordinates few-shot for koordinat/grafik/funksiya skills | repair: a Y axis drawn as a number line → a plane; a written `A(2; 3)` in a coordinates lesson → plotted; axis stubs and duplicate labels dropped |
| Graphs | `plot` with `fn`, `xRange`, `yRange` | layout moves the graph clear of other writing; a graph keeps written points from bringing a second plane |
| Geometry shapes | `rect`/`circle`/`ellipse` with labels by `place` (`below`, `rightOf`) | layout moves a shape and its labels as one block and keeps triangle labels off the sides |
| Number lines | horizontal only, w ≥ 340, 1–3 marks | widened to 340; more than 4 marks dropped; each number printed once |
| Fractions | `fractionbar` with a label, and fractions written as `a/b` | layout as one block; covered by the canned lessons for every fractions skill |

New test (`audit.test.ts`, "what the LLM draws live"): a typical board for each kind (coord-plane, lin-graph, geo-area-triangle, int-add-sub, frac-compare) is laid out like the route and audited clean, nothing dropped. Each board is sent once the way the prompt asks (`place`) and once the careless way (raw x/y, every step at the same spot). The canned lessons for all 47 maths skills are audited in §2. **No real LLM samples were taken (no VoiceLab calls).** One gap the test showed: if the model puts two of its *own* labels in one step on exactly the same spot, they stay overlapped, because a step moves as one block. The audit of saved real LLM output has not shown this.

## 5b. The owner's 7 Dec percentages screenshot (cached LLM lesson)
The board in the owner's screenshot is not the authored `pct-of-number.json`. It is a live LLM lesson, `pct-intro` with Ziyo, served from the step cache (`lesson-steps:v1:pct-intro:ziyo`). On `main` the route sent cached steps exactly as they were stored: raw LLM coordinates with no layout (`sendRaw` in the cached branch of `lessonSteps`). On this branch they go through the same layout as fresh LLM steps.

I rebuilt the board from the screenshot as the model writes it (`src/lib/board/__fixtures__/pct-intro-cache-7dec.json`, raw x/y):
- "Foiz (%) = Yuzdan bir ulush" at the top-left, running past the right edge;
- a divider, and a hundred-square in the right column;
- one shaded cell, with "1 bo'lak = 1%" at the same top-left spot;
- "1% = 1/100" in blue, at the same spot again;
- the question "…elliktasini olsak-chi?".

I sent it through the real route handler with the step cache seeded, once with **production `main`'s `route.ts`** (a temporary copy, not committed) and once with this branch's:

| Production `main` (as the owner saw it) | This branch |
|---|---|
| ![](shots/pct-cache-before.png) | ![](shots/pct-cache-after.png) |
| audit: `off-board def`, `divider def+div`, `overlap def+one`, `overlap def+eq` | audit: clean |

The replay through `main` matches the owner's screenshot: the three lines on top of each other, "Yuzdan b…" cut at the edge, and the side column through the definition. Two more layout fixes came out of it (`src/lib/board/layout.ts`):
- **A divider that would cut through writing already on the board is left out.** Here a long first line came first and the divider only in a later step. The writing stays readable, and the side column keeps its diagram. I didn't move the divider instead: moving it right of the line would leave the hundred-square no room.
- **A shape drawn inside an earlier shape stays inside it.** The shaded cell of the hundred-square had been pushed out of its square onto the divider.

Regression tests:
- `audit.test.ts` "the 7 Dec percentages board": before = all four issues, after = clean, nothing dropped, the cell inside its square.
- `route.steps.test.ts` "cached LLM steps go through the layout": the route serves the seeded cache (`source: cache`, no LLM call) and the steps come out clean.

## 5c. Normal mode (3D tutor) on a portrait phone: is the board cropped?
Checked in the real app (mock server, normal mode, software 3D, DSF 1) at 390×844 and 360×800. I compared the on-screen box of the board's chalk layer, and of every chalk stroke drawn, with the viewport:

| Size | Lesson, time | Board's chalk area on screen | Right-most chalk stroke |
|---|---|---|---|
| 390×844 | frac-add-unlike, 4 / 9 / 15 s | 120–385 px | 374 px |
| 390×844 | en-articles, 5 / 12 s | 120–385 px | 363 / 380 px |
| 390×844 | pct-of-number, 5 / 12 s | 120–385 px | 335 px |
| 360×800 | frac-add-unlike, 9 s | 111–355 px | 345 px |

| 390: fractions | 390: articles (writing) | 390: percentages | 360: fractions |
|---|---|---|---|
| ![](shots/normal-390-frac-add-unlike-9s.png) | ![](shots/normal-390-en-articles-12s.png) | ![](shots/normal-390-pct-of-number-12s.png) | ![](shots/normal-360-frac-add-unlike-9s.png) |

**The fixed phone camera already shows the whole chalk area.** Its right edge is 5 px inside the screen; only the last few pixels of the wooden frame are cut, which is why it can look cropped. The text cut off in the owner's screenshot was writing *past the board's own edge* (§5b: "Foiz (%) = Yuzdan bir ulush" written at x 40 in size m runs past x 1000, the board's own edge). The owner's other screenshot (13.jpg, coordinates) is board-only mode, where the whole board is framed.

So I left the camera as it is: one fixed, tight framing, the chalk on the tutor's hand, the tutor stepping aside after writing.
- **Panning to follow the chalk** would break the fixed camera.
- **Framing wider** would only make the tutor and the board smaller, and nothing is hidden today.
- **Restricting the layout to a visible part of the board** isn't needed, because all of it is visible.

A new test pins this (`geometry.test.ts`): for every portrait phone stage from 320 to 600 px wide, at five aspect ratios, every point of the 1000×625 chalk area lands on screen. The left part of the board is covered by the tutor's body only while he writes there, by design; he steps aside after writing.

## 5d. Real LLM check: points on an erased plane (coord-plane, Ziyo)
The owner-approved real-LLM check (LLM only, no TTS) found a gap in the coordinates fix. The model drew `plane` "main-plane" on step 1 and then wiped the board on step 2 (`erase all`, plane included) to write "Nuqta = (abssissa; ordinata)". On steps 4, 6 and 9 it plotted A(2; 3), B(−3; 2) and C(4; 0) on "main-plane", which was no longer there. The board model drops a point that has no plane, and the old repair had nothing to add: in its "a plane was drawn" check, the erased plane still counted, so the board showed only the three texts. I replayed the saved steps through the pre-fix repair: it added a new "plane1" after A's point in the same step, so A was dropped and only B and C were plotted. Either way, the board was wrong.

| Last page, no repair (what the learner saw: no axes, nothing plotted) | Last page, repaired |
|---|---|
| ![](shots/coord-live-before.png) | ![](shots/coord-live-after.png) |

Fixes:
- **Repair, per page** (`src/lib/board/repair.ts`). A `point` whose plane is not on the current page, because it was erased or never drawn, brings that plane back right before the first such point. It keeps the same id, size and ranges, and the layout places it clear of the texts. A point that names a different plane while one is on the page goes on that one, so no second plane is drawn. Written "A(2; 3)" texts next to plotted points are not plotted twice.
- **Graphs** (part 4 of the request). A function graph on the page draws its own axes, so a point on an unknown plane next to it does not bring a second set of axes. A new page after `erase all` with a new `plot` is left alone. After the graph is erased, a written point in a coordinates lesson brings a plane again, as before. I also fixed a bug found here: a page with both `erase all` and a new graph used to forget it had a graph, because the erase was replayed after the graph was noted.
- **Prompt** (`tutor.uz.ts`, coordinates rule): once the plane is drawn and you are still plotting on it, don't `erase all`; write definitions and notes beside it (`"place":{"rightOf":"<plane id>"}`).
- **Tests.** The live steps are a fixture (`__fixtures__/coord-live-7dec.json`). The step-by-step repair is tested in `repair.test.ts`, and the graph cases and the prompt rule there too. In `audit.test.ts`, before shows no plane and no points; after shows one "main-plane" with ranges −5…5, A, B and C plotted, and a clean audit.

## 5e. Live "Savol berish" check: small latex, two wiped lessons, a made-up word
The orchestrator ran 5 real-LLM questions through `/api/tutor` (all `source=llm`, 3–7.5 s, 2 steps each) and played the answers with `placeAnswerChalk`. Three were clean. It found three problems:

1. **A latex answer stayed small.** `fullSize` in `src/app/api/tutor/route.ts` dropped the old slate's `"size":"s"` only from `write`. The model's latex lines kept it (frac-add-unlike@6 `ex2`, nat-div@6 `r1`). It now drops "s" from every text command (write and latex), and for every answer in the v4 lesson, not only "note" ones. The interrupt prompt also says `"size":"s" ishlatma`. Covered by a route test.
2. **Two answers wiped the lesson's work.** Cause: the server lays an answer out for an *empty* board, so a step's two lines (a short write and a latex) can land far apart, for example one at the right and the next at the lower left. The runner moved a step as one block, 550–800 px wide, which fits nowhere beside the lesson. Only a single-line step was ever broken onto more lines. Fix (`src/lib/board/answerPlace.ts`): a step made only of text can now be written several ways before anything is wiped:
   - as it came, when its lines already read in order;
   - stacked in one left-aligned column in the model's order, full size, with long lines unbroken, in two, or in three;
   - the same at the size it came in.
   Later steps count at their shortest way of being written for each column width. A diagram with its labels still moves as one block.
   - **nat-div@6** (Ziyo, "Qoldiq nima degani?") was wiped on the old code. It is now answered beside the lesson, under its work on the left.
   - **frac-add-unlike@6** (Blokbek, "Kasrni qanday qisqartiramiz?") is a real no-room case. At step 6 the fraction bars and the divider take the right side, and the free left column is about 283 px tall. The answer (a line, the stacked fraction 2/4 = 1/2, then a second line) needs about 326 px, even at the small size, so the lesson is set aside and comes back on "Davom et". Its first step alone would fit; the room kept for the second step does not.
   - Fixture: `__fixtures__/answer-live-7dec.json`, tested in `answerPlace.test.ts`. **These are rebuilt in the shape the check recorded** (ids, a short write plus a latex size "s", 2 steps, the model's raw x/y), not the exact chalk, which the check did not keep. If the exact steps are saved later, they drop into the same fixture.
   - The 19-lesson sweep is unchanged (223 beside, 27 lesson wiped, 0 whole board), and so are the pinned answers (310 / 95 / 0).
3. **"tenglik = tarozaki"** (eq-two-step@5, Lola) is not a real word ("tarozi kabi"). The interrupt prompt's board rule now says that board words must be real Uzbek words, with no made-up or glued-together words, and kept short. Prompt only, so it is not verified against the real LLM.

## 6. Still not right (listed, not fixed)
1. **The legacy few-shots use raw x,y coordinates written before the 4 Dec bigger chalk** (`DEMO_LESSONS` frac / pct / fiz-tezlik / en-to-be, and the topic few-shot). Played raw, they overlap or run off the board. Learners are not affected: every segment goes through the server layout, and v4 steps use the clean bundled scripts as few-shots. But they teach the LLM raw coordinates while the prompt asks for `place`. Rewriting them with `place` is a small, separate job.
2. **On a phone the plane's numbers are small.** They are 28 board px, about 11 CSS px at 390 px wide. "−1" sits close to the "0" at the origin. They are readable but tight. A bigger font means a bigger plane and less room on the board.
3. **Fraction-bar labels are 30 board px** (about 11 CSS px on a phone): the same issue.
4. **Points use math coordinates**, so the layouter moves them only together with their plane. That is correct today, because the plane is the only container they can sit in.
5. **The LLM sometimes writes a hyphen "-" instead of "−"** in point texts ("B(-3; 2)"). The plane's own numbers use "−". The repair does not rewrite LLM text.
6. **The answer field's placeholder is cut off on a 390 px phone** ("A ning abssissas…", visible in the after shot). This is UI, not the board, and is out of scope here.
7. **Not checked against the real LLM.** No VoiceLab calls were allowed, so the new prompt rules and the few-shot are untested with VoiceLab's model. The server repair covers the old failure either way. Suggested check once approved: one LLM coordinates lesson (about 1 LLM call, 0 TTS), audited with `auditLesson`.
8. **When the lesson's work comes back after "Davom et", it appears at once.** It is not rewritten stroke by stroke. That is quick, and it looks like the board was uncovered rather than rewritten.
9. **The v2 player (`?ui=v2`) still uses the corner slate.** Only the v4 lesson was changed.
10. **The new answer prompt is not checked against the real LLM.** No VoiceLab calls were allowed. The client placement covers any position the model sends, but the model's own line lengths and sizes are untested. Suggested check once approved: about 5 interrupt calls (no TTS) on 3 lessons, audited with `answerPlace.test.ts`'s helpers.
11. **Within one step, two labels the model puts on the very same spot stay overlapped** (§5).
12. **A point's label can sit right against the axis name.** In the real LLM lesson, "C" at (4; 0) lands next to the x axis's "x" (see §5d). It is readable, but tight.
13. **A point plotted next to a function graph (`plot`) is still not drawn**, because a graph has no plane to put it on. The repair deliberately doesn't add a second set of axes, so only the written "A(…)" text shows.
14. **A long answer on a full board still wipes the lesson's work** (frac-add-unlike@6 in §5e). Answers are full size now, so a 3-line answer needs about 300 px of free height. On boards with a side column, the left column under the work is often shorter than that.
15. **The server's layout can still step a long answer line down to "s"** when, at full size, it is wider than the whole board. The runner then breaks it at that size if full size does not fit beside the lesson.

## 7. Tests and how to re-run
- `pnpm vitest run --maxWorkers=1 src/lib/board src/components/board`: plane and point geometry, strokes, no label overlap at several sizes, every unit labelled, writing time (plane < 9 s, point < 2.5 s), repair cases (the 7 Dec board, coordinates mode, the LLM's own plane, erase-all, the canned lesson), and the full audit.
- `node scripts/tsc-ci.mjs`: no new errors.
- Screenshots (0 credits, board-only, DSF 1):
  1. `BOARD_SHOTS=<dir> pnpm vitest run src/lib/board/audit.shots.test.ts` renders the boards to HTML;
  2. `node scripts/board-monitor-shots.mjs <dir> [http://localhost:<mock port>]` makes the PNGs. With the URL it also shoots `/lesson/coord-plane` on a **mock** dev server (TTS stubbed). Never use port 5173.
- Per-lesson table and contact sheets, plus the Bug 2 before/after: `BOARD_CHECK=<file> BOARD_SHOTS=<dir> pnpm vitest run --maxWorkers=1 src/lib/board/lessonCheck.test.ts`, then `node scripts/board-monitor-shots.mjs <dir> "" <out>`. This writes `<out>/lessons/*.png` and `<out>/bug2.png`.
- Live question shots: `node scripts/board-monitor-shots.mjs <empty dir> http://localhost:<mock port> <out>`. It types a question into `/lesson/frac-add-unlike` at 390×844 and 1024×768 (board-only, TTS stubbed), shoots the answer, taps "Davom et" and shoots again.
- Normal-mode check (3D, slow in software, keep it short): `NORMAL=1 node scripts/board-monitor-shots.mjs <empty dir> http://localhost:<mock port> <out>`. It logs the chalk area and the right-most stroke per shot.
