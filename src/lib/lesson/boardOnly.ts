// "Faqat doska" (board only): the lesson with no 3D tutor. The runner plays the same steps in the same order — voice,
// captions, chalk timed to the voice, questions, barge-in — but there is nobody to walk, turn or step aside, so those
// calls resolve at once: the lesson never waits for a walk that can't be seen. The board writes on its own (no hand to
// follow, no frame polling): each command still waits for its line's voice (chalkGate) and for a held lesson.
import type { BoardCommand } from "@/lib/ai/schema";
import type { Layer } from "@/lib/board/model";
import type { RunnerStage, RunnerTutor } from "./runner";

/** A tutor that isn't there: every call is a no-op, every promise resolves at once. */
export function noTutor<P>(): RunnerTutor<P> {
  const done = () => Promise.resolve();
  return {
    say: done,
    lookAt() {},
    gesture: done,
    walkTo: done,
    write: done,
    penUp() {},
    event() {},
    setCalm() {},
  };
}

/** The board part board-only writing needs (BoardSurface has all of it; the extras are used when present). */
export interface PlainBoard {
  run(cmd: BoardCommand, opts?: { layer?: Layer; ms?: number }): Promise<void>;
  durationMs?(cmd: BoardCommand, layer?: Layer): number;
  /** resolves when the lesson is not held (barge-in, exit sheet) */
  whenRunning?(): Promise<void>;
}

export interface PlainWriteOpts {
  layer?: Layer;
  /** total time for ALL the commands, shared by each one's natural length (like stage.write) */
  ms?: number;
  /** awaited before each command's first stroke: the chalk never writes ahead of the line's voice */
  chalkGate?: () => Promise<void>;
}

/** stage.write without a tutor: the commands in order, drawn by the board alone. */
export async function boardOnlyWrite(board: PlainBoard, cmds: BoardCommand | readonly BoardCommand[], opts: PlainWriteOpts = {}): Promise<void> {
  const list: readonly BoardCommand[] = Array.isArray(cmds) ? cmds : [cmds as BoardCommand];
  const layer = opts.layer ?? "main";
  const natural = list.map((c) => board.durationMs?.(c, layer) ?? 0);
  const sum = natural.reduce((a, b) => a + b, 0);
  for (let i = 0; i < list.length; i++) {
    const ms = opts.ms != null ? (sum > 0 ? (opts.ms * natural[i]) / sum : opts.ms / list.length) : undefined;
    await board.whenRunning?.();
    if (opts.chalkGate) await opts.chalkGate();
    await board.whenRunning?.();
    await board.run(list[i], { layer, ms });
  }
}

/** The runner's stage without its tutor: the same board, writes on its own, nobody walks (tests, and the idea behind
 *  the classroom stage's board-only handle). */
export function boardOnlyStage<P>(stage: RunnerStage<P> & { board: PlainBoard & RunnerStage<P>["board"] }): RunnerStage<P> {
  return {
    ...stage,
    tutor: noTutor<P>(),
    write: (cmds, o) => boardOnlyWrite(stage.board, cmds, o),
    toFront: () => Promise.resolve(),
  };
}
