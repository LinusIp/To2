import { describe, expect, it } from "vitest";
import { createBoardSurface, HAND_PX_PER_S, PEN_GAP, WIPE_MS } from "./boardSurface";
import { inkFor } from "@/components/board/ink";
import type { BoardCommand } from "@/lib/ai/schema";

/** A fake clock + frame loop: every frame advances time by 16 ms. */
function fake() {
  let t = 0;
  const queue: (() => void)[] = [];
  return {
    now: () => t,
    frame: (cb: () => void) => {
      queue.push(cb);
      return () => {
        const i = queue.indexOf(cb);
        if (i >= 0) queue.splice(i, 1);
      };
    },
    /** run frames until nothing is queued (or max) */
    async flush(max = 10_000, step = 16) {
      for (let i = 0; i < max && queue.length; i++) {
        t += step;
        queue.shift()!();
        await Promise.resolve();
      }
    },
    advance(ms: number) {
      t += ms;
    },
    get pending() {
      return queue.length;
    },
  };
}

const HALF: BoardCommand = { op: "latex", id: "sum", x: 60, y: 60, tex: "\\frac{1}{2} + \\frac{1}{3}", size: "m" };

describe("BoardSurface", () => {
  it("writes a command over its hand-speed duration and leaves it on the board", async () => {
    const f = fake();
    const b = createBoardSurface({ now: f.now, frame: f.frame });
    const ms = b.durationMs(HALF);
    const strokes = b.strokes(HALF);
    const len = strokes.reduce((a, s) => a + s.len + PEN_GAP, 0);
    expect(ms).toBeCloseTo((len / HAND_PX_PER_S) * 1000, 5);

    const ps: number[] = [];
    b.subscribe(() => {
      const a = b.snapshot().active;
      if (a) ps.push(a.p);
    });
    let done = false;
    const run = b.run(HALF).then(() => (done = true));
    expect(b.getState().els).toHaveLength(1);
    await f.flush();
    await run;
    expect(done).toBe(true);
    expect(b.snapshot().active).toBeNull();
    // progress went up monotonically from 0 towards 1
    expect(ps[0]).toBe(0);
    expect(ps.every((p, i) => i === 0 || p >= ps[i - 1])).toBe(true);
    expect(ps.length).toBeGreaterThan(ms / 16 - 3);
  });

  it("strokePath is exactly what the board draws (same strokes as the renderer's ink)", async () => {
    const b = createBoardSurface();
    const path = b.strokePath(HALF);
    const el = { key: "main:sum", cmd: HALF };
    const ink = inkFor(el as never, null);
    expect(path).toHaveLength(ink.strokes.length);
    expect(path[0][0]).toEqual({ x: ink.strokes[0].pts[0][0], y: ink.strokes[0].pts[0][1] });
    expect(path.length).toBeGreaterThan(4); // 1, bar, 2, +, 1, bar, 3
  });

  it("pausing freezes the chalk mid-stroke; resuming continues", async () => {
    const f = fake();
    const b = createBoardSurface({ now: f.now, frame: f.frame });
    const run = b.run(HALF, { ms: 1000 });
    await f.flush(20); // ~320 ms
    const p1 = b.snapshot().active!.p;
    b.setPaused(true);
    await f.flush(50); // 800 ms of wall time while paused
    expect(b.snapshot().active!.p).toBeCloseTo(p1, 5);
    b.setPaused(false);
    await f.flush();
    await run;
    expect(b.snapshot().active).toBeNull();
  });

  it("clear wipes everything (animated), erase/highlight/pause are timed", async () => {
    const f = fake();
    const b = createBoardSurface({ now: f.now, frame: f.frame });
    const w = b.run(HALF, { ms: 100 });
    await f.flush();
    await w;
    expect(b.durationMs({ op: "erase", target: "all" })).toBe(WIPE_MS);
    expect(b.durationMs({ op: "pause", ms: 700 })).toBe(700);
    const c = b.clear();
    expect(b.getState().els).toHaveLength(0);
    await f.flush();
    await c;
  });

  it("whenRunning waits while the board is held (nothing new starts mid barge-in), then resumes", async () => {
    const b = createBoardSurface();
    await b.whenRunning(); // running: at once
    b.setPaused(true);
    let resumed = false;
    const w = b.whenRunning().then(() => (resumed = true));
    await Promise.resolve();
    await Promise.resolve();
    expect(resumed).toBe(false);
    b.setPaused(false);
    await w;
    expect(resumed).toBe(true);
    // dispose releases anyone still waiting (unmount mid-hold)
    b.setPaused(true);
    const w2 = b.whenRunning();
    b.dispose();
    await w2;
  });

  it("a note-layer write goes to the side slate", () => {
    const b = createBoardSurface();
    void b.run({ op: "write", id: "n1", x: 0, y: 0, text: "maxraj", size: "m" }, { layer: "note" });
    const el = b.getState().els[0];
    expect(el.layer).toBe("note");
    expect(el.cmd.op === "write" && el.cmd.x).toBeGreaterThan(500);
    b.dispose();
  });
});
