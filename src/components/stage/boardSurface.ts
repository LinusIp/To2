// BoardSurface (docs/interfaces-v4.md §3): the existing board command language (CLAUDE.md §5/§5b)
// played on the flat 1000×625 board, handwritten by the existing engine (handwriting.ts + <BoardInk>).
// This is the imperative side: a tiny store (board state + the element being written + its progress)
// that the stage's React layers subscribe to. No React, no three.js here.
import type { BoardCommand } from "@/lib/ai/schema";
import { applyCommand, emptyBoard, isDraw, type BoardState, type Layer } from "@/lib/board/model";
import { inkFor, plotCache } from "@/components/board/ink";
import type { Stroke } from "@/components/board/handwriting";

/** Hand speed (CLAUDE.md §5b: ≈ 500 px/s on a 1000-wide board). */
export const HAND_PX_PER_S = 500;
/** Pen-lift gap between strokes, in length units (must equal handwriting.ts progressOf's GAP). */
export const PEN_GAP = 18;
/** Erase/wipe animation in <BoardInk> (ms). */
export const WIPE_MS = 520;
/** Highlight circle draw-in (ms). */
export const HIGHLIGHT_MS = 600;

export interface RunOpts {
  /** "note" = interruption answers (side slate, orange/yellow chalk). Default "main". */
  layer?: Layer;
  /** total writing time; default = hand speed (durationMs) */
  ms?: number;
}

export interface BoardSurface {
  /** Play one command, handwritten. Resolves when it is fully on the board. */
  run(cmd: BoardCommand, opts?: RunOpts): Promise<void>;
  /** Wipe the whole board (animated). */
  clear(): Promise<void>;
  /** The strokes `run(cmd)` will draw, in writing order, in flat board coords (for tutor.write). */
  strokePath(cmd: BoardCommand, layer?: Layer): { x: number; y: number }[][];
  // ── extras beyond the §3 contract (additive) ──
  /** How long run(cmd) takes at hand speed (ms). */
  durationMs(cmd: BoardCommand, layer?: Layer): number;
  /** Raw strokes (with lengths) for timing a tutor along them. */
  strokes(cmd: BoardCommand, layer?: Layer): Stroke[];
  /**
   * Freeze / continue the writing clock. `reason` "hold" (default) = the lesson is held (barge-in, exit sheet, app
   * hidden); "pen" = the chalk waits for the tutor's hand (stage write). The clock runs only when no reason is set.
   */
  setPaused(paused: boolean, reason?: PauseReason): void;
  /** Resolves at once, or when `reason` (default "hold") is lifted: nothing new starts on a held board. */
  whenRunning(reason?: PauseReason): Promise<void>;
  /** The board's own clock (ms; stops while paused) — what run() animates on. */
  clockMs(): number;
  /** Current board (for describeBoard() on an interruption). */
  getState(): BoardState;
  /** Replace the board state (e.g. clearNotes() after "Davom et"). */
  setState(s: BoardState): void;
}

export type PauseReason = "hold" | "pen";

export interface BoardSnapshot {
  board: BoardState;
  active: { key: string; p: number } | null;
}

export interface BoardStore extends BoardSurface {
  subscribe(fn: () => void): () => void;
  snapshot(): BoardSnapshot;
  /** resolve every pending run/wait (unmount) */
  dispose(): void;
}

type Frame = (cb: () => void) => () => void;
const defaultFrame: Frame = (cb) => {
  if (typeof requestAnimationFrame === "function") {
    const id = requestAnimationFrame(cb);
    return () => cancelAnimationFrame(id);
  }
  const id = setTimeout(cb, 16);
  return () => clearTimeout(id);
};

export function createBoardSurface(deps: { now?: () => number; frame?: Frame } = {}): BoardStore {
  const now = deps.now ?? (() => performance.now());
  const frame = deps.frame ?? defaultFrame;
  let snap: BoardSnapshot = { board: emptyBoard(), active: null };
  const subs = new Set<() => void>();
  const emit = () => subs.forEach((f) => f());
  const set = (next: Partial<BoardSnapshot>) => {
    snap = { ...snap, ...next };
    emit();
  };

  // a pausable clock: every wait / animation reads `clock()`
  let pausedAt: number | null = null;
  let offset = 0;
  const clock = () => (pausedAt ?? now()) - offset;

  const cancels = new Set<() => void>();
  /** why the clock is paused (none = running) */
  const reasons = new Set<PauseReason>();
  /** writes waiting for a pause reason to be lifted */
  const resumeWaiters: { reason: PauseReason; wake: () => void }[] = [];
  /** finish the element being written now (a new run started, or clear()) */
  let finishActive: (() => void) | null = null;

  /** Wait `ms` on the pausable clock. */
  const wait = (ms: number, onFrame?: (p: number) => void) =>
    new Promise<void>((resolve) => {
      const t0 = clock();
      let cancel: () => void = () => {};
      const done = () => {
        cancels.delete(stop);
        resolve();
      };
      const stop = () => {
        cancel();
        done();
      };
      cancels.add(stop);
      const tick = () => {
        const p = ms > 0 ? Math.min(1, (clock() - t0) / ms) : 1;
        onFrame?.(p);
        if (p >= 1) return done();
        cancel = frame(tick);
      };
      tick();
    });

  /** The element a command becomes on the board (applied virtually: same key + content → same strokes). */
  const elementFor = (cmd: BoardCommand, layer: Layer, state = snap.board) => {
    if (!isDraw(cmd)) return null;
    const next = applyCommand(state, cmd, layer);
    const key = `${layer}:${cmd.id}`;
    const el = next.els.find((e) => e.key === key);
    return el ? { next, el } : null;
  };
  const plotFn = (cmd: BoardCommand) => (cmd.op === "plot" ? (plotCache.get(cmd.fn) ?? null) : null);
  const strokesOf = (cmd: BoardCommand, layer: Layer): Stroke[] => {
    const hit = elementFor(cmd, layer);
    return hit ? inkFor(hit.el, plotFn(hit.el.cmd)).strokes : [];
  };
  const lengthOf = (strokes: Stroke[]) => strokes.reduce((a, s) => a + s.len + PEN_GAP, 0);

  const surface: BoardStore = {
    subscribe(fn) {
      subs.add(fn);
      return () => subs.delete(fn);
    },
    snapshot: () => snap,
    getState: () => snap.board,
    setState(s) {
      set({ board: s });
    },

    durationMs(cmd, layer = "main") {
      if (cmd.op === "pause") return cmd.ms;
      if (cmd.op === "erase") return WIPE_MS;
      if (cmd.op === "highlight") return HIGHLIGHT_MS;
      return Math.max(250, (lengthOf(strokesOf(cmd, layer)) / HAND_PX_PER_S) * 1000);
    },
    strokes: (cmd, layer = "main") => strokesOf(cmd, layer),
    strokePath: (cmd, layer = "main") => strokesOf(cmd, layer).map((s) => s.pts.map(([x, y]) => ({ x, y }))),

    async run(cmd, opts = {}) {
      const layer = opts.layer ?? "main";
      finishActive?.();
      if (cmd.op === "pause") return wait(cmd.ms);
      if (!isDraw(cmd)) {
        set({ board: applyCommand(snap.board, cmd, layer) });
        return wait(cmd.op === "erase" ? WIPE_MS : HIGHLIGHT_MS);
      }
      const hit = elementFor(cmd, layer);
      if (!hit) return;
      const ms = opts.ms ?? surface.durationMs(cmd, layer);
      const key = hit.el.key;
      set({ board: hit.next, active: { key, p: 0 } });
      let finished = false;
      const finish = () => {
        if (finished) return;
        finished = true;
        if (finishActive === finish) finishActive = null;
        if (snap.active?.key === key) set({ active: null });
      };
      finishActive = finish;
      await wait(ms, (p) => {
        if (!finished && p < 1) set({ active: { key, p } });
      });
      finish();
    },

    async clear() {
      finishActive?.();
      if (!snap.board.els.length) return;
      set({ board: applyCommand(snap.board, { op: "erase", target: "all" }), active: null });
      await wait(WIPE_MS);
    },

    setPaused(paused, reason = "hold") {
      if (paused) reasons.add(reason);
      else reasons.delete(reason);
      if (reasons.size && pausedAt === null) pausedAt = now();
      else if (!reasons.size && pausedAt !== null) {
        offset += now() - pausedAt;
        pausedAt = null;
      }
      // wake whoever waited for a reason that is now lifted
      for (const w of resumeWaiters.splice(0)) {
        if (reasons.has(w.reason)) resumeWaiters.push(w);
        else w.wake();
      }
    },

    clockMs: () => clock(),

    whenRunning(reason = "hold") {
      if (!reasons.has(reason)) return Promise.resolve();
      return new Promise<void>((wake) => resumeWaiters.push({ reason, wake }));
    },

    /** Resolve every pending run/wait now (unmount). The store stays usable (React strict mode remounts). */
    dispose() {
      finishActive?.();
      [...cancels].forEach((c) => c());
      resumeWaiters.splice(0).forEach((w) => w.wake());
    },
  };
  return surface;
}
