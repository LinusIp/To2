// Per-lesson decisions for the chalk re-layout (relayout.run.ts): where a lesson needs a second board ("split"), and the
// few hand decisions the automatic pass can't make (Hint in relayout.ts). Keys of HINTS are "<stepId>/<chalk id>".
/* eslint-disable @typescript-eslint/no-explicit-any */
import type { Hint } from "./relayout";
type Cmd = Record<string, any>;

const WIPE: Cmd = { op: "erase", target: "all" };
const DIV: Cmd = { op: "divider", id: "div", x: 640 };

/**
 * A split starts a new board at the start of a step: these commands go first in that step's chalk (a wipe, the
 * divider if the new board has a side column, and what the learner still needs to see from the old board).
 */
export const SPLITS: Record<string, Record<string, Cmd[]>> = {
  // 7 lines don't fit any more: the three questions get a fresh board with the three rules beside them
  "en-articles": {
    "er-q1": [
      WIPE,
      DIV,
      { op: "write", id: "s1", x: 660, y: 40, text: "a book: kitob", size: "s", color: "yellow" },
      { op: "write", id: "s2", x: 660, y: 92, text: "a e i o u: an", size: "s", color: "yellow" },
      { op: "write", id: "s3", x: 660, y: 144, text: "the sun: quyosh", size: "s", color: "yellow" },
    ],
  },
  // "three ___ (map)" is wider than the main column: the questions get a fresh board without a side column
  "en-plurals": { "el-q1": [WIPE] },
  // "we / you / they are" and "They ___ friends." are wider than any main column: those boards have no side column
  "en-to-be": { "eb-are": [WIPE] },
  // 7 lines + a big "x = 4": dividing gets a fresh board that starts from "2x = 8"
  "eq-two-step": { "e-divide": [WIPE, { op: "write", id: "s2", x: 40, y: 200, text: "2x = 8", size: "m" }] },
  // the units (side column) and the bike problem (wide answer line) don't fit side by side: the problem gets a new board
  "fiz-masofa-vaqt": { "mv-bike": [WIPE, DIV] },
  // "2000 g + 500 g =" is wider than any main column: the sum gets a board without a side column, inertia its own board
  "fiz-massa": { "ms-mix": [WIPE], "ms-inert": [WIPE] },
  // the common denominator starts a new board that shows the task and the two bars again
  // NOTE (5 Dec 2026, fix/lesson-pace): src/data/lessons/frac-add-unlike.json was hand-edited after this re-layout —
  // f-lcm no longer wipes and rewrites the board; it erases the crossed-out sum and fb5 and writes "EKUK(2; 3) = ?" under
  // the question (same board after the step, ~30 s less hand time). The JSON is the source of truth (README).
  "frac-add-unlike": {
    "f-lcm": [
      WIPE,
      DIV,
      { op: "latex", id: "q", x: 40, y: 20, tex: "\\frac{1}{2} + \\frac{1}{3} = ?", size: "m" },
      { op: "fractionbar", id: "fb1", x: 670, y: 80, w: 300, h: 44, parts: 2, filled: 1, color: "blue", label: "1/2" },
      { op: "fractionbar", id: "fb2", x: 670, y: 190, w: 300, h: 44, parts: 3, filled: 1, color: "red", label: "1/3" },
    ],
  },
  // the learner's own problem ("a = 8 m, b = 4 m") is wider than the main column: a fresh board
  "geo-area-rect": { "a-try": [WIPE] },
  // the second problem (23 · 4) gets a fresh board; the side column keeps its split-up sums
  "nat-mul": { "m-task2": [WIPE, DIV] },
  // after the fraction, the self-correction and the division get a fresh board under the task again
  "pct-of-number": { "p-trap": [WIPE, { op: "write", id: "task", x: 40, y: 100, text: "120 ning 25% i = ?", size: "m", color: "yellow" }] },
};

/**
 * Chalk commands to leave out ("<stepId>/<chalk id>", "<stepId>/erase:<target>"): a divider of a board whose lines are
 * wider than any main column (its side notes then sit right of the lines, still right of the lesson's first divider),
 * and an erase whose target a split already wiped.
 */
export const DROPS: Record<string, string[]> = {
  "en-to-be": ["eb-q2/div"],
  "frac-add-unlike": ["f-sixths/erase:fb5"],
};

export const HINTS: Record<string, Record<string, Hint>> = {
  // the answer moves under the sum (column style), the check line goes below it
  "nat-add-sub": { "as-answer/ans": { newRow: true } },
  // "15 m²" goes under "S = 5 · 3 =" (beside it, the ring and tick would cross the divider)
  "geo-area-rect": { "a-answer/ans": { newRow: true, x: 140 } },
  // the main column starts further left on the first board so "120 ning 25% i = ?" clears the narrower side column
  "pct-of-number": {
    "p-def/def": { dx: -14 },
    "p-task/task": { dx: -14 },
    "p-frac/p1": { dx: -14 },
    "p-quarter/bar": { set: { w: 240 } },
  },
  // the answer line starts further left so its ring stays off the interruption slate (not at the edge: the tutor stands there)
  // and its tick sits at the ring's upper right, above the slate
  "fiz-ortacha-tezlik": { "ot-answer/ans": { x: 36 }, "ot-answer/ok": { dy: -30 } },
  // the formula goes beside "t = 2 soat" (one line less), the answer line starts further left
  "fiz-tezlik": { "tz-rule/f": { row: "t" }, "tz-answer/ans": { x: 36 }, "tz-answer/ok": { dy: -30 } },
  // the second problem starts a little lower: its answer ring needs room above it
  // the first board: "5 + 5 + 5 + 5 = 20" starts further left so the second board's side sums fit right of the same divider
  "nat-mul": { "m-blocks/sum": { dx: -12 }, "m-short/mul": { dx: -12 }, "m-task2/q2": { dy: 14 } },
  // "1/3 = ?/6" closer to "1/2 = 3/6" so the pair stays left of the interruption slate
  "frac-add-unlike": { "f-third/eq2": { x: 296 } },
  // the sum on its own board (no divider): the side calculation sits right, on its own line under the sum
  "fiz-massa": { "ms-same/c1": { newRow: true, x: 645 } },
  "en-to-be": {
    // the first board: the main column starts a little further left so "he / she / it is" clears the divider
    "eb-hello/tobe": { dx: -12 },
    "eb-forms/forms": { dx: -12 },
    "eb-am/am": { dx: -12 },
    "eb-is/is": { dx: -12 },
    // last board (no divider): the rules table right of "I ___ a pupil.", the second sentence under both
    "eb-q2/r1": { x: 604 },
    "eb-q2/r2": { x: 604 },
    "eb-q2/r3": { x: 604 },
    "eb-q2/q3": { newRow: true },
  },
};
