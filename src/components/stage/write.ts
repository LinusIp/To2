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
  /** awaited after the walk, before the first stroke (StageWriteOpts.chalkGate: the chalk waits for the voice) */
  chalkGate?: () => Promise<void>;
  /**
   * send writeEnd when done (default true). false = the caller ends the writing itself (the lesson runner, after a
   * step's last command): writeEnd after every command made him leave the board between two lines (arm down, turn
   * to walk, turn back) — ~1 s before the next line's pen could go down.
   */
  ends?: boolean;
}

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, Math.max(0, ms)));
/** one frame (or ~16 ms when frames are throttled) */
const nextFrame = () => new Promise<void>((r) => (typeof requestAnimationFrame === "function" ? requestAnimationFrame(() => r()) : setTimeout(r, 16)));
/** the chalk counts as "on" a point within this many image px */
const HAND_ON = 8;
/**
 * step along the board first when a stroke starts this far (image px) from where he likes to stand for it. 60 keeps the
 * stroke start within his comfortable reach (WRITE_REACH) without a step for every hatch line of a fraction bar
 * (35 did: ~2 s of steps per bar).
 */
const STEP_TOL = 60;
/**
 * The chalk may run this far (image px, along the stroke) ahead of the hand before the board waits for it. Holding at
 * the first pixel (2 % of the stroke, ~1 px) stopped the board at the start of every stroke, while the hand eased in.
 */
const LEAD_PX = 8;
/**
 * The hand's time for a stroke, as a share of the board's: a little faster than the chalk, so it keeps up through its
 * own ease-in/out and corner pauses (1.35 = slower than the board made the board wait on every stroke).
 */
const HAND_PACE = 0.9;
/**
 * The board (wall clock) is the source of truth; the tutor runs on its own frame clock, which crawls when frames are
 * throttled (slow phone, hidden pane). Its moves are bounded so a slow tutor never stalls the lesson.
 */
export const within = <T>(p: Promise<T>, ms: number) => Promise.race([p.then(() => undefined), sleep(ms)]);
/** walking time budget: ≈ 1.6 px/ms of world distance + a start/stop margin, max 3 s */
const walkBudget = (from: { x: number }, to: { x: number }) => Math.min(3000, 600 + Math.abs(to.x - from.x) * 1.6);

/**
 * The hand's time budget for one command: how much wall time it may add on top of the writing time (`total`) by
 * walking there, stepping along the board and making the chalk wait for it. The chalk stays ON the hand first (owner,
 * 5 Dec 2026): this is only a safety net for a hand that can't get there (frames stalled, out of reach), never the
 * pace — a normal lesson uses at most ~2.3x its writing time (docs/plan/wave1/lesson-pace/report.md). The 4 Dec cap
 * (max(700, 30 %)) let the chalk run a median 45 px ahead of the hand.
 */
export const penSlackMs = (total: number) => Math.max(4000, total * 3);

/** A wall-time budget that is spent by the waits it measures. */
export class PenBudget {
  private left: number;
  constructor(ms: number, private readonly now: () => number = () => performance.now()) {
    this.left = ms;
  }
  get ms() {
    return Math.max(0, this.left);
  }
  get spent() {
    return this.left <= 0;
  }
  /** at most `cap` ms of the budget for one wait */
  cap(cap: number) {
    return Math.min(cap, this.ms);
  }
  spend(ms: number) {
    this.left -= Math.max(0, ms);
  }
  /** run a wait and charge its wall time */
  async time<T>(p: Promise<T>): Promise<T> {
    const t0 = this.now();
    try {
      return await p;
    } finally {
      this.spend(this.now() - t0);
    }
  }
}

/**
 * A spot along the board at x. Depth (z) is where he stands now: at the board his own stance planner has set the
 * writing distance (it depends on how low he bends), and resetting it to the spot's z made him step back in again
 * before every line (one more sidestep before the pen could go down).
 */
const boardSpot = (stage: StageHandle, x: number) => stage.spots.board.clone().setX(x).setZ(stage.tutor.root.position.z);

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
  return boardSpot(stage, writeSpotX(minX, y));
}

export async function writeOnBoard(stage: StageHandle, cmd: BoardCommand, opts: WriteOpts = {}): Promise<void> {
  const { board, tutor } = stage;
  const layer = opts.layer ?? "main";
  const strokes = board.strokes(cmd, layer);
  await board.whenRunning(); // held (barge-in, exit sheet): nothing new starts until it resumes
  if (!strokes.length) return board.run(cmd, { layer, ms: opts.ms });
  const total = opts.ms ?? board.durationMs(cmd, layer);
  const pen = new PenBudget(penSlackMs(total));
  /** where he is stepping to along the board (a step in progress): not asked again every stroke */
  let stepTo: number | null = null;
  if (opts.walk !== false) {
    const spot = writeSpot(stage, cmd, layer);
    if (spot) {
      // to the wall under the board: along the floor (the controller) and up the screen (the stage) together.
      // The walk to a new line may always take ~0.9 s (a teacher does walk); beyond that it comes out of the budget.
      const budget = Math.min(walkBudget(tutor.root.position, spot), Math.max(900, pen.ms));
      await pen.time(Promise.all([within(tutor.walkTo(spot), budget), stage.moveFloor(-spot.y, Math.min(budget, 900))]));
    }
  }
  if (opts.chalkGate) await opts.chalkGate(); // the line's voice first: the tutor may stand at the board, the chalk waits
  await board.whenRunning(); // the walk runs on wall time: if the lesson was held meanwhile, wait before the chalk starts
  const unit = total / strokes.reduce((a, s) => a + s.len + PEN_GAP, 0);
  tutor.event("writeStart");
  // The hand leads, the chalk follows: before each stroke the board waits ("pen") until the tutor's chalk is on the
  // stroke's first point — stepping along the board first if the stroke is past his comfortable reach — then hand and
  // board draw the stroke together. A real teacher's chalk never draws where his hand isn't.
  const chalk = tutor.root.getObjectByName?.("chalkW") ?? null;
  // "Faqat doska" switched on mid-command (feat/lesson-fullscreen): the stage's tutor now forwards to nobody (another
  // root) and the 3D hand is gone — from then on nothing waits for it, the board finishes the command on its own
  const root0 = tutor.root;
  const chalkXY = () => {
    if (!chalk || tutor.root !== root0) return null;
    chalk.updateWorldMatrix(true, false);
    const m = chalk.matrixWorld.elements;
    return { x: m[12], y: m[13] };
  };
  const handTo = async (p: { x: number; y: number }, maxMs: number) => {
    const t1 = performance.now() + maxMs;
    while (performance.now() < t1) {
      const c = chalkXY();
      if (!c || Math.hypot(c.x - p.x, c.y - p.y) <= HAND_ON) return;
      await nextFrame();
    }
  };
  const untilBoard = async (ms: number) => {
    while (board.clockMs() < ms) {
      if (boardDone) return;
      await nextFrame();
    }
  };
  let boardDone = false;
  board.setPaused(true, "pen"); // the first stroke waits for the hand, too
  const started = board.clockMs();
  const drawing = board.run(cmd, { layer, ms: total }).then(() => void (boardDone = true));
  try {
    let at = 0; // the stroke's start on the board's clock (ms after `started`)
    for (let i = 0; i < strokes.length; i++) {
      const s = strokes[i];
      if (boardDone) break;
      const dur = s.len * unit;
      // hold the board in the gap before this stroke (the first one is held already)
      if (i > 0) {
        await untilBoard(started + at - (PEN_GAP * unit) / 2);
        board.setPaused(true, "pen");
      }
      const path = s.pts.map(([x, y]) => stage.flatToWorld(x, y));
      // past his comfortable reach: one step along the board first (his own planner would step while drawing)
      const want = writeSpotX(s.pts[0][0], s.pts[0][1]);
      if (Math.abs((stepTo ?? tutor.root.position.x) - want) > STEP_TOL) {
        const spot = boardSpot(stage, want);
        const step = tutor.walkTo(spot);
        stepTo = want;
        void step.then(() => {
          if (stepTo === want) stepTo = null;
        });
        // out of budget: he steps while the chalk goes on (no wait)
        if (!pen.spent) await pen.time(within(step, pen.cap(walkBudget(tutor.root.position, spot))));
      }
      // the chalk onto the stroke's first point (a dot: no ink, the board is held)
      void tutor.write([path[0], path[0]], 140);
      if (!pen.spent) await pen.time(handTo(path[0], pen.cap(i === 0 ? 1400 : 600)));
      await board.whenRunning(); // a lesson hold meanwhile: wait it out too
      board.setPaused(false, "pen");
      // together: ONE write per stroke (the hand's own controller plans, eases and sidesteps it); every frame the stage
      // finds how far along the stroke the chalk really is and holds the board whenever its tip would run more than
      // LEAD_PX ahead of the hand — so the chalk never appears where the hand isn't
      const cum = [0];
      for (let k = 1; k < path.length; k++) cum.push(cum[k - 1] + path[k].distanceTo(path[k - 1]));
      const len = cum[cum.length - 1] || 1;
      let seen = 0; // the hand's progress (world length along the stroke), monotonic
      const handProgress = () => {
        const c = chalkXY();
        if (!c) return 1; // no 3D tutor: never hold the board
        let best = Infinity;
        let at2 = seen;
        for (let k = 1; k < path.length; k++) {
          const ax = path[k - 1].x;
          const ay = path[k - 1].y;
          const dx = path[k].x - ax;
          const dy = path[k].y - ay;
          const L2 = dx * dx + dy * dy || 1;
          const t = Math.max(0, Math.min(1, ((c.x - ax) * dx + (c.y - ay) * dy) / L2));
          const d = Math.hypot(ax + dx * t - c.x, ay + dy * t - c.y);
          const along = cum[k - 1] + t * Math.sqrt(L2);
          // nearest point, but never far behind what the hand already reached (strokes may cross themselves)
          if (d < best && along >= seen - 12) {
            best = d;
            at2 = along;
          }
        }
        if (best <= HAND_ON * 2) seen = Math.max(seen, at2);
        return seen / len;
      };
      const b0 = board.clockMs();
      // the hand a little faster than the board (it eases in and out); the board waits whenever the chalk would lead
      void tutor.write(path, dur * HAND_PACE);
      let heldSince = 0;
      let last = performance.now();
      for (;;) {
        const fBoard = Math.min(1, (board.clockMs() - b0) / Math.max(1, dur));
        if (fBoard >= 1 || boardDone) break;
        const ahead = fBoard * len > handProgress() * len + LEAD_PX;
        if (ahead && !heldSince) heldSince = performance.now();
        if (!ahead) heldSince = 0;
        // a hand that can't get there (out of reach) must not stop the lesson: give up holding after 700 ms,
        // or at once when this command's hand budget is spent
        const hold = ahead && !pen.spent && performance.now() - heldSince < 700;
        board.setPaused(hold, "pen");
        await nextFrame();
        const t = performance.now();
        if (hold) pen.spend(t - last);
        last = t;
      }
      board.setPaused(false, "pen");
      tutor.penUp();
      at += (s.len + PEN_GAP) * unit;
    }
  } finally {
    board.setPaused(false, "pen");
  }
  await drawing;
  tutor.penUp();
  if (opts.ends !== false) tutor.event("writeEnd");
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
    // writeEnd only after the last one (or never, when the caller ends the writing itself)
    await writeOnBoard(stage, cmds[i], { layer, walk: opts.walk, ms, chalkGate: opts.chalkGate, ends: i === cmds.length - 1 && opts.ends !== false });
  }
}

/** Walk back to the front spot, facing the learner. */
export async function backToFront(stage: StageHandle, x?: number, feetY?: number) {
  stage.tutor.lookAt("learner");
  const spot = stage.spots.front.clone();
  if (x != null) spot.setX(x);
  if (feetY != null) spot.setY(-feetY);
  const budget = walkBudget(stage.tutor.root.position, spot);
  await Promise.all([within(stage.tutor.walkTo(spot), budget), stage.moveFloor(-spot.y, Math.min(budget, 900))]);
}

/** Front-spot y in image px (for overlays). */
export const FRONT_FEET_Y = SPOTS_IMG.front.y;
