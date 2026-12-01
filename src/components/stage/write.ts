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
  if (!strokes.length) return board.run(cmd, { layer, ms: opts.ms });
  if (opts.walk !== false) {
    const spot = writeSpot(stage, cmd, layer);
    if (spot) await tutor.walkTo(spot);
  }
  const total = opts.ms ?? board.durationMs(cmd, layer);
  const unit = total / strokes.reduce((a, s) => a + s.len + PEN_GAP, 0);
  tutor.event("writeStart");
  const t0 = performance.now();
  const follow = async () => {
    let at = 0; // scheduled start of the stroke (ms after t0)
    for (const s of strokes) {
      await sleep(t0 + at - performance.now()); // catch up with the board's clock
      const dur = s.len * unit;
      await tutor.write(
        s.pts.map(([x, y]) => stage.flatToWorld(x, y)),
        dur,
      );
      tutor.penUp();
      at += (s.len + PEN_GAP) * unit;
    }
  };
  await Promise.all([board.run(cmd, { layer, ms: total }), follow()]);
  tutor.event("writeEnd");
}

/**
 * stage.write(strokes): several commands in order, each walked to + written with the IK hand; the camera pushes
 * in on the board first (unless opts.zoom === false). `opts.ms` is the total time, shared by stroke length.
 */
export async function writeAll(stage: StageHandle, cmds: readonly BoardCommand[], opts: StageWriteOpts = {}): Promise<void> {
  const layer = opts.layer ?? "main";
  const natural = cmds.map((c) => stage.board.durationMs(c, layer));
  const sum = natural.reduce((a, b) => a + b, 0) || 1;
  const draws = cmds.some((c) => stage.board.strokes(c, layer).length > 0);
  const zoom = draws && opts.zoom !== false ? stage.zoom("board", 800) : Promise.resolve();
  for (let i = 0; i < cmds.length; i++) {
    const ms = opts.ms != null ? (opts.ms * natural[i]) / sum : undefined;
    await writeOnBoard(stage, cmds[i], { layer, walk: opts.walk, ms });
  }
  await zoom;
}

/** Walk back to the front spot, facing the learner. */
export async function backToFront(stage: StageHandle) {
  stage.tutor.lookAt("learner");
  await stage.tutor.walkTo(stage.spots.front.clone());
}

/** Front-spot y in image px (for overlays). */
export const FRONT_FEET_Y = SPOTS_IMG.front.y;
