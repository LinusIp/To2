// Write one board command WITH the tutor (docs/interfaces-v4.md §5 "write → walkTo(board) + write"):
// the tutor walks to a spot left of the element, then his chalk hand follows exactly the strokes the
// board draws (BoardSurface.strokes), stroke by stroke on the same clock, lifting the pen in between.
import type { BoardCommand } from "@/lib/ai/schema";
import type { Layer } from "@/lib/board/model";
import { PEN_GAP } from "./boardSurface";
import { SPOTS_IMG, writeSpotX } from "./geometry";
import type { StageHandle, StageWriteOpts } from "./types";

export interface WriteOpts {
  layer?: Layer;
  /** walk to the element first (default true) */
  walk?: boolean;
  /** total writing time (default: hand speed) */
  ms?: number;
}

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, Math.max(0, ms)));
/**
 * The board (wall clock) is the source of truth; the tutor runs on its own frame clock, which crawls when frames are
 * throttled (slow phone, hidden pane). Its moves are bounded so a slow tutor never stalls the lesson.
 */
export const within = <T>(p: Promise<T>, ms: number) => Promise.race([p.then(() => undefined), sleep(ms)]);
/** hysteresis of the walk along the board while writing (image px, prototype index.html: 55) */
export const SIDESTEP_PX = 55;
/** walking time budget: ≈ 1.6 px/ms of world distance + a start/stop margin, max 3 s */
const walkBudget = (from: { x: number }, to: { x: number }) => Math.min(3000, 600 + Math.abs(to.x - from.x) * 1.6);

/** Where the tutor stands to write `cmd` (world), or null if it draws nothing. */
export function writeSpot(stage: StageHandle, cmd: BoardCommand, layer: Layer = "main") {
  const strokes = stage.board.strokes(cmd, layer);
  if (!strokes.length) return null;
  let minX = Infinity;
  let y = 0;
  for (const s of strokes)
    for (const [px, py] of s.pts)
      if (px < minX) {
        minX = px;
        y = py;
      }
  return stage.spots.board.clone().setX(writeSpotX(minX, y));
}

export async function writeOnBoard(stage: StageHandle, cmd: BoardCommand, opts: WriteOpts = {}): Promise<void> {
  const { board, tutor } = stage;
  const layer = opts.layer ?? "main";
  const strokes = board.strokes(cmd, layer);
  await board.whenRunning(); // held (barge-in, exit sheet): nothing new starts until it resumes
  if (!strokes.length) return board.run(cmd, { layer, ms: opts.ms });
  let standX = tutor.root.position.x;
  if (opts.walk !== false) {
    const spot = writeSpot(stage, cmd, layer);
    if (spot) {
      await within(tutor.walkTo(spot), walkBudget(tutor.root.position, spot));
      standX = spot.x;
    }
  }
  await board.whenRunning(); // the walk runs on wall time: if the lesson was held meanwhile, wait before the chalk starts
  const total = opts.ms ?? board.durationMs(cmd, layer);
  const unit = total / strokes.reduce((a, s) => a + s.len + PEN_GAP, 0);
  tutor.event("writeStart");
  let t0 = performance.now();
  let boardDone = false;
  const follow = async () => {
    let at = 0; // scheduled start of the stroke (ms after t0)
    for (const s of strokes) {
      if (boardDone) break;
      // a hold (barge-in, exit sheet) freezes the board's clock: the hand waits too, and its schedule shifts by the hold
      const held0 = performance.now();
      await board.whenRunning();
      t0 += performance.now() - held0;
      await sleep(t0 + at - performance.now()); // catch up with the board's clock
      const dur = s.len * unit;
      // the prototype's tutor shuffles along a long line: a new spot only when the pen is > 55 px from the old one
      if (opts.walk !== false && s.pts.length) {
        const want = writeSpotX(s.pts[0][0], s.pts[0][1]);
        if (Math.abs(want - standX) > SIDESTEP_PX) {
          standX = want;
          void tutor.walkTo(stage.spots.board.clone().setX(want));
        }
      }
      // never longer than the board takes for this stroke (+ a little): a throttled tutor skips ahead
      await within(
        tutor.write(
          s.pts.map(([x, y]) => stage.flatToWorld(x, y)),
          dur,
        ),
        dur + 120,
      );
      tutor.penUp();
      at += (s.len + PEN_GAP) * unit;
    }
  };
  const following = follow();
  await board.run(cmd, { layer, ms: total });
  boardDone = true;
  await within(following, 250);
  tutor.penUp();
  tutor.event("writeEnd");
}

/**
 * stage.write(strokes): several commands in order, each walked to + written with the IK hand (the camera stays
 * where it is: one fixed framing). `opts.ms` is the total time, shared by stroke length.
 */
export async function writeAll(stage: StageHandle, cmds: readonly BoardCommand[], opts: StageWriteOpts = {}): Promise<void> {
  const layer = opts.layer ?? "main";
  const natural = cmds.map((c) => stage.board.durationMs(c, layer));
  const sum = natural.reduce((a, b) => a + b, 0) || 1;
  for (let i = 0; i < cmds.length; i++) {
    const ms = opts.ms != null ? (opts.ms * natural[i]) / sum : undefined;
    await writeOnBoard(stage, cmds[i], { layer, walk: opts.walk, ms });
  }
}

/** Walk back to the front spot, facing the learner. */
export async function backToFront(stage: StageHandle, x?: number) {
  stage.tutor.lookAt("learner");
  const spot = stage.spots.front.clone();
  if (x != null) spot.setX(x);
  await within(stage.tutor.walkTo(spot), walkBudget(stage.tutor.root.position, spot));
}

/** Front-spot y in image px (for overlays). */
export const FRONT_FEET_Y = SPOTS_IMG.front.y;
