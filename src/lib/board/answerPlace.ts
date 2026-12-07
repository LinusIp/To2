// Where a live (barge-in) answer is written — board monitor, 7 Dec 2026, owner's Bug 2: "when user asking smth it is
// making a new small board in right bottom corner instead of writing in main board".
//
// The answer goes ON the main board, at its normal chalk size, in orange (model.ts `notesOnBoard`). The client is the
// only one that knows what is on the board, so the runner places each answer step here, right before it is written:
//   1. free space next to / under the lesson's own work (the lesson stays visible: the learner sees what the answer
//      is about, and "Davom et" only has to wipe the answer);
//   2. a long line that does not fit there is broken onto two, then three lines (same chalk size);
//   3. still no room → the lesson's work is wiped (kept aside), the answer is written on the cleared board, and on
//      "Davom et" the answer is wiped and the lesson's work comes back as it was (runner.ts);
//   4. a later step of a long answer that no longer fits under the earlier ones → the whole board is wiped.
// A step's drawings move together as one block, so a diagram and its labels stay intact; points follow their plane,
// strikes / id-arrows / highlights point at elements by id and are not moved. Pure + tested (answerPlace.test.ts).
import type { BoardCommand, DrawCommand } from "@/lib/ai/schema";
import { measure, shift, type Box } from "./layout";
import { BOARD_H, BOARD_W, isDraw, type BoardState } from "./model";

/** board margin (layout.ts M) */
const M = 16;
/** clear space between the answer and the lesson's writing: wider than between two lesson lines, so it reads apart */
const GAP_MAIN = 30;
/** between two steps of the same answer (a normal line gap) */
const GAP_NOTE = 14;
/** an answer step goes this far under the answer written before it */
const ROW_GAP = 18;
/** room kept under an answer's first step for one more line of normal ("m") chalk */
const NEXT_LINE = 84;
/** shorter lines ("6 : 2 = 3") are never broken in two */
const WRAP_MIN_CHARS = 14;

/** "none" = written beside the lesson; "main" = the lesson's work is wiped first; "all" = the whole board is wiped */
export type AnswerWipe = "none" | "main" | "all";

const hit = (a: Box, b: Box, pad: number) => a.x < b.x + b.w + pad && b.x < a.x + a.w + pad && a.y < b.y + b.h + pad && b.y < a.y + a.h + pad;
const union = (bs: Box[]): Box => {
  const x = Math.min(...bs.map((b) => b.x));
  const y = Math.min(...bs.map((b) => b.y));
  return { x, y, w: Math.max(...bs.map((b) => b.x + b.w)) - x, h: Math.max(...bs.map((b) => b.y + b.h)) - y };
};

/** drawings that move with the block (the rest point at elements by id, or move with their plane) */
const movable = (c: BoardCommand): c is DrawCommand =>
  isDraw(c) && c.op !== "strike" && c.op !== "point" && c.op !== "divider" && !(c.op === "arrow" && (typeof c.from === "string" || typeof c.to === "string"));

/** "bir xil bo'lak = oson" → two lines "bir xil bo'lak" / "= oson": at the "=", else the space that makes the longer line shortest */
function wrapInTwo(c: DrawCommand): DrawCommand | null {
  if (c.op !== "write" || c.text.includes("\n")) return null;
  const t = c.text.trim();
  if (t.length < WRAP_MIN_CHARS) return null;
  let best = -1;
  for (let i = t.indexOf(" "); i > 0; i = t.indexOf(" ", i + 1))
    if (best < 0 || Math.max(i, t.length - i) < Math.max(best, t.length - best)) best = i;
  if (best < 0) return null;
  // a line with "=" breaks before it ("bir xil bo'lak" / "= oson") unless that leaves one line much longer
  const eq = t.indexOf(" = ");
  if (eq > 0 && Math.max(eq, t.length - eq) <= t.length * 0.75) best = eq;
  return { ...c, text: `${t.slice(0, best).trimEnd()}\n${t.slice(best + 1).trimStart()}` };
}

/** a long line on three lines, the words split so the longest line is shortest — when two lines are still too wide */
function wrapInThree(c: DrawCommand): DrawCommand | null {
  if (c.op !== "write" || c.text.includes("\n")) return null;
  const w = c.text.trim().split(/\s+/);
  if (w.length < 3 || c.text.trim().length < WRAP_MIN_CHARS) return null;
  let best: string[] | null = null;
  for (let i = 1; i < w.length - 1; i++)
    for (let j = i + 1; j < w.length; j++) {
      const lines = [w.slice(0, i), w.slice(i, j), w.slice(j)].map((l) => l.join(" "));
      if (!best || Math.max(...lines.map((l) => l.length)) < Math.max(...best.map((l) => l.length))) best = lines;
    }
  return best && { ...c, text: best.join("\n") };
}

/**
 * Where `block` can go among `obs`. A later step of the answer (`after` = the answer written so far) goes only
 * straight under it, same left edge — an answer is read top to bottom, never hunted for around the board. The first
 * step takes the top-most, then left-most free area. Returns the offset to move the block by.
 */
function spot(block: Box, obs: { box: Box; pad: number }[], after: Box | null): [number, number] | null {
  const free = (x: number, y: number) => {
    // 1 px of slack: a block moved to the margin measures a hair over it afterwards (stroke rounding), and the next
    // step of the answer goes straight under it, at the same x
    if (x < M - 1 || y < M - 1 || x + block.w > BOARD_W - M + 1 || y + block.h > BOARD_H - M + 1) return false;
    const b = { x, y, w: block.w, h: block.h };
    return !obs.some((o) => hit(b, o.box, o.pad));
  };
  if (after) {
    const y0 = after.y + after.h + ROW_GAP;
    return free(after.x, y0) ? [after.x - block.x, y0 - block.y] : null;
  }
  let best: [number, number] | null = null;
  let bestCost = Infinity;
  for (let y = M; y <= BOARD_H - M - block.h; y += 8)
    for (let x = M; x <= BOARD_W - M - block.w; x += 10) {
      const cost = y + x * 0.5;
      if (cost >= bestCost || !free(x, y)) continue;
      best = [x - block.x, y - block.y];
      bestCost = cost;
    }
  return best;
}

/**
 * Place one answer step's chalk on the board as it is now. `state.els`: main = the lesson's work, note = the answer
 * written so far. Returns the moved commands and what has to be wiped before they are written.
 */
export function placeAnswerChalk(
  cmds: readonly BoardCommand[],
  state: Pick<BoardState, "els">,
  /** the answer's later steps, as far as they have arrived: the first step keeps room for them under it */
  following: readonly (readonly BoardCommand[])[] = [],
): { cmds: BoardCommand[]; wipe: AnswerWipe } {
  const list = cmds.filter((c) => c.op !== "divider"); // a side-calculation divider has no place in an answer
  const draws = list.filter(movable);
  if (!draws.length) return { cmds: list, wipe: "none" };
  const block = union(draws.map((c) => measure(c as DrawCommand)));
  const main = state.els.filter((e) => e.layer === "main").map((e) => ({ box: measure(e.cmd), pad: GAP_MAIN }));
  const notes = state.els.filter((e) => e.layer === "note").map((e) => ({ box: measure(e.cmd), pad: GAP_NOTE }));
  const after = notes.length ? union(notes.map((n) => n.box)) : null;
  const move = (off: [number, number]) => list.map((c): BoardCommand => (movable(c) ? shift(c as DrawCommand, off[0], off[1]) : c));
  // the answer's first step takes a spot with room under it for the steps that follow (the ones already here, else
  // one more line: answers are 1–2 steps), so they sit straight under it. When more steps are known and there is no
  // such room beside the lesson, the lesson's work is wiped once, up front — never the answer's own first line later.
  // a later step that is one long line counts at its two-line width: it is broken in two when its turn comes, so a
  // first line that fits beside the lesson is not refused for it (live check: the pinned "Nega maxrajlarni
  // ko'paytirdik?" answer wiped a half-empty fractions board)
  const rest = following
    .map((f) => f.filter(movable))
    .filter((f) => f.length)
    .map((f) => {
      const b = union(f.map((c) => measure(c as DrawCommand)));
      const two = f.length === 1 ? wrapInTwo(f[0] as DrawCommand) : null;
      if (!two) return b;
      const t = measure(two);
      return { ...b, w: Math.min(b.w, t.w), h: Math.max(b.h, t.h) };
    });
  const below = rest.length ? rest.reduce((h, b) => h + ROW_GAP + b.h, 0) : ROW_GAP + NEXT_LINE;
  const wide = (b: Box) => Math.max(b.w, ...rest.map((r) => r.w));
  const room = (b: Box): Box => ({ ...b, w: wide(b), h: b.h + below });
  const at = (b: Box, obs: { box: Box; pad: number }[]) => (after ? spot(b, obs, after) : (spot(room(b), obs, null) ?? (rest.length ? null : spot(b, obs, null))));
  let off = at(block, [...main, ...notes]);
  if (off) return { cmds: move(off), wipe: "none" };
  // a long line too wide for the free column: the same line on two (then three) lines, same chalk size, before the
  // lesson's work is wiped for it
  for (const wrap of [wrapInTwo, wrapInThree]) {
    const two = draws.length === 1 ? wrap(draws[0] as DrawCommand) : null;
    if (!two) continue;
    off = at(measure(two), [...main, ...notes]);
    if (off) {
      const o = off;
      return { cmds: list.map((c): BoardCommand => (c === draws[0] ? shift(two, o[0], o[1]) : c)), wipe: "none" };
    }
  }
  if (main.length) {
    off = at(block, notes);
    if (off) return { cmds: move(off), wipe: "main" };
  }
  // a clean board: the block at the top-left (clamped onto the board if it is bigger than the board)
  off = spot(block, [], null) ?? [Math.max(M, Math.min(block.x, BOARD_W - M - block.w)) - block.x, Math.max(M, Math.min(block.y, BOARD_H - M - block.h)) - block.y];
  return { cmds: move(off), wipe: notes.length || main.length ? "all" : "none" };
}
