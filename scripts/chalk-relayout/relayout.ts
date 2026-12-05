// Chalk re-layout for the bundled lesson scripts (src/data/lessons/*.json) after a FONT_PX change.
//
// The lessons place every board line by hand for one chalk size. When the size grows, lines grow into each other.
// This pass keeps each lesson's structure and moves only coordinates:
//   - pages: an `erase all` starts a new page; `divider` splits a page into the main column and the side column;
//   - rows: a drawing that shares its line with drawings already on the board (same column, ≥ 30 % vertical overlap in
//     the ORIGINAL layout) stays on that line, right of its left neighbours (original gap kept, at least 16 px);
//   - a drawing on a new line goes below everything that was above it in the original and is still on the board
//     (original gap kept, at least 12 px), or to the top of its column if nothing is above it; nothing moves left/up
//     of its original x; reading order stays top-left → down;
//   - a rewrite of the same id at the same spot keeps the spot (the "= ?" → "= 20" pattern);
//   - the answer ring is recomputed around the answer's real strokes; ticks, arrows, strike-free lines and diagram
//     lines follow the drawing they belong to;
//   - if the main column got wider, the divider and the whole side column move right (as far as the board allows).
// Sizes come from the real handwriting strokes (seeds 1, 7, 42 like lessons.test.ts). The OLD layout is measured at the
// old FONT_PX (FROM) so original gaps are known. `check()` reports everything the lesson tests would fail on.
import { FONT_PX, applyCommand, bbox, emptyBoard, isDraw, SIDE_BOARD, type BoardState } from "@/lib/board/model";
import { rngFrom, strokesFor } from "@/components/board/handwriting";
import { flatToImage, frontSpot, restView, TUTOR_HEIGHT } from "@/components/stage/geometry";
import { ENVELOPE_AT_TUTOR_HEIGHT, ENVELOPE_HEIGHT, frontEnvelope } from "@/components/stage/tutorEnvelope";
import type { DrawCommand } from "@/lib/ai/schema";

/* eslint-disable @typescript-eslint/no-explicit-any */
export type Font = { s: number; m: number; l: number };
export interface Box {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}
type Cmd = Record<string, any>;
export interface Step {
  id: string;
  kind: string;
  chalk?: Cmd[];
  [k: string]: unknown;
}
export interface Lesson {
  skillId: string;
  steps: Step[];
  [k: string]: unknown;
}

const SEEDS = [1, 7, 42];
const BOARD_R = 996; // lessons.test: x2 ≤ 1000 − 4
const BOARD_B = 616; // lessons.test: y2 ≤ 620 (keep a few px for other hands)
const MAIN_TOP = 26;
const SIDE_TOP = 36;
const MIN_GV = 12;
/** a bigger original gap is kept up to this (room for a ring); more was room for a line that is now on another board */
const MAX_GV = 32;
const MIN_GH = 16;
/** the main column starts 16 px further left than the old scripts (x 24 instead of 40): the whole board is on screen */
const MAIN_DX = -16;
const CONTENT = new Set(["write", "latex", "fractionbar", "rect", "numberline", "plot"]);

/** run `fn` with FONT_PX temporarily set to `f` (the handwriting reads FONT_PX at call time) */
export function withFont<T>(f: Font, fn: () => T): T {
  const keep = { ...FONT_PX };
  Object.assign(FONT_PX as unknown as Font, f);
  try {
    return fn();
  } finally {
    Object.assign(FONT_PX as unknown as Font, keep);
  }
}

/** union of the real stroke boxes over a few hands */
export function strokeBox(cmd: Cmd, seeds = SEEDS): Box | null {
  let x1 = Infinity, y1 = Infinity, x2 = -Infinity, y2 = -Infinity;
  for (const seed of seeds)
    for (const st of strokesFor(cmd as DrawCommand, rngFrom(seed)))
      for (const [px, py] of st.pts) {
        x1 = Math.min(x1, px);
        y1 = Math.min(y1, py);
        x2 = Math.max(x2, px);
        y2 = Math.max(y2, py);
      }
  return Number.isFinite(x1) ? { x1, y1, x2, y2 } : null;
}

interface Item {
  t0: number; // global draw index when it appears
  t1: number; // when it is replaced / erased (exclusive)
  si: number;
  ci: number;
  page: number;
  cmd: Cmd; // the original command
  out: Cmd; // the re-laid-out command
  id: string;
  role: "content" | "ring" | "tick" | "arrow" | "line" | "divider" | "other";
  col: "main" | "side";
  old: Box; // original layout, original font
  nu?: Box; // new layout, new font
  prev?: Item; // the previous version of the same id (still on the board when this one is drawn)
}

const ov = (a1: number, a2: number, b1: number, b2: number) => Math.max(0, Math.min(a2, b2) - Math.max(a1, b1));
const coexist = (a: Item, t: number) => a.t0 < t && t < a.t1;
const dist = (p: [number, number], b: Box) => Math.hypot(Math.max(b.x1 - p[0], 0, p[0] - b.x2), Math.max(b.y1 - p[1], 0, p[1] - b.y2));

const shiftCmd = (c: Cmd, dx: number, dy: number): Cmd => {
  const r = (v: number) => Math.round(v);
  if (c.op === "line" || c.op === "arrow") {
    const p = (q: any) => (Array.isArray(q) ? [r(q[0] + dx), r(q[1] + dy)] : q);
    return { ...c, from: p(c.from), to: p(c.to) };
  }
  if (c.op === "divider") return { ...c, x: r(c.x + dx) };
  return { ...c, x: r(c.x + dx), y: r(c.y + dy) };
};

/** the answer ring: an ellipse whose corners-of-the-answer sit at ≈ 1.22 of its radius (test: < 1.35) */
function ringAround(b: Box, ring: Cmd): Cmd {
  const a = (b.x2 - b.x1) / 2;
  const bb = (b.y2 - b.y1) / 2;
  const B = bb + 20;
  const A = a / Math.sqrt(1.22 - (bb / B) ** 2) + 2;
  const cx = (b.x1 + b.x2) / 2;
  const cy = (b.y1 + b.y2) / 2;
  return { ...ring, x: Math.round(cx - A), y: Math.round(cy - B), w: Math.round(2 * A), h: Math.round(2 * B) };
}

export interface LayoutResult {
  lesson: Lesson;
  notes: string[];
}

/**
 * A hand decision for one drawing (key "<stepId>/<chalk id>" in plan.ts), applied by the pass:
 * - `row: id`   — write it on the same line as `id` (right of it), whatever the original said;
 * - `newRow`    — start a new line under everything written so far (e.g. an answer that no longer fits beside its sum);
 * - `x` / `y`   — anchor (after the pass), `dx` / `dy` — nudge; `set` — other fields (size, w, …).
 */
export interface Hint {
  row?: string;
  newRow?: boolean;
  x?: number;
  y?: number;
  dx?: number;
  dy?: number;
  set?: Cmd;
}

const SIDE_GAP = 20; // divider → side column
const MAIN_GAP = 10; // main column → divider

/** Re-lay out one lesson from the `from` chalk size to the `to` size (FONT_PX values). */
export function relayout(src: Lesson, from: Font, to: Font, hints: Record<string, Hint> = {}): LayoutResult {
  const notes: string[] = [];
  const f = to.m / from.m;
  const items: Item[] = [];
  const hintOf = (it: Item) => hints[`${src.steps[it.si].id}/${it.id}`];
  const applyHint = (it: Item, c: Cmd): Cmd => {
    const h = hintOf(it);
    if (!h) return c;
    let o = { ...c, ...(h.set ?? {}) };
    if (h.x !== undefined || h.y !== undefined) o = { ...o, x: h.x ?? o.x, y: h.y ?? o.y };
    if (h.dx || h.dy) o = shiftCmd(o, h.dx ?? 0, h.dy ?? 0);
    return o;
  };
  // 1) timeline: every draw command, when it appears and when it leaves the board
  let t = 0;
  let page = 0;
  const live = new Map<string, Item>();
  const pageDiv = new Map<number, Item>();
  src.steps.forEach((st, si) =>
    (st.chalk ?? []).forEach((c, ci) => {
      t++;
      if (c.op === "erase") {
        if (c.target === "all") {
          for (const it of live.values()) it.t1 = t;
          live.clear();
          page++;
        } else {
          const it = live.get(c.target);
          if (it) it.t1 = t;
          live.delete(c.target);
        }
        return;
      }
      if (!isDraw(c as any)) return;
      const role: Item["role"] =
        c.op === "divider" ? "divider"
          : CONTENT.has(c.op) ? "content"
            : c.op === "ellipse" || c.op === "circle" ? "ring"
              : c.op === "tick" ? "tick"
                : c.op === "arrow" ? (Array.isArray(c.from) && Array.isArray(c.to) ? "arrow" : "other")
                  : c.op === "line" ? "line"
                    : "other";
      const old = withFont(from, () => strokeBox(c)) ?? { x1: 0, y1: 0, x2: 0, y2: 0 };
      const prev = live.get(c.id);
      if (prev) prev.t1 = t;
      const it: Item = { t0: t, t1: Infinity, si, ci, page, cmd: c, out: { ...c }, id: c.id, role, col: "main", old, prev };
      if (role === "divider" && !pageDiv.has(page)) pageDiv.set(page, it);
      live.set(c.id, it);
      items.push(it);
    }),
  );
  for (const it of items) {
    const d = pageDiv.get(it.page);
    if (d && it.role !== "divider" && it.old.x1 > d.cmd.x) it.col = "side";
  }

  // 2) content, in drawing order
  const placed: Item[] = [];
  const newBoxAt = (c: Cmd) => withFont(to, () => strokeBox(c))!;
  const h = (b: Box) => b.y2 - b.y1;
  for (const it of items.filter((x) => x.role === "content")) {
    const hint = hintOf(it) ?? {};
    const present = placed.filter((p) => p.page === it.page && p.col === it.col && coexist(p, it.t0) && p !== it.prev);
    const rewrite = it.prev && it.prev.nu && it.prev.cmd.x === it.cmd.x && it.prev.cmd.y === it.cmd.y && it.prev.role === "content";
    let out: Cmd = { ...it.cmd, ...(hint.set ?? {}) };
    if (rewrite && !hint.row && !hint.newRow) {
      out = { ...out, x: it.prev!.out.x, y: it.prev!.out.y };
    } else {
      const mates = hint.newRow
        ? []
        : hint.row
          ? present.filter((p) => p.id === hint.row).map((p) => ({ p, o: 1 }))
          : present
            .map((p) => ({ p, o: ov(p.old.y1, p.old.y2, it.old.y1, it.old.y2) }))
            .filter(({ p, o }) => o >= 0.3 * Math.min(h(p.old), h(it.old)))
            .sort((a, b) => b.o - a.o);
      const nb0 = newBoxAt(out); // new size at the original anchor
      let x1 = nb0.x1 + (it.col === "main" ? MAIN_DX : 0);
      for (const { p } of mates)
        if (hint.row || p.old.x2 <= it.old.x1 + 10) x1 = Math.max(x1, p.nu!.x2 + Math.max(MIN_GH, it.old.x1 - p.old.x2));
      let y1: number;
      if (mates.length) {
        const m = mates[0].p;
        y1 = hint.row ? m.nu!.y1 + (m.nu!.y2 - m.nu!.y1 - (nb0.y2 - nb0.y1)) / 2 : nb0.y1 + (m.out.y - m.cmd.y) + (it.cmd.y - m.cmd.y) * (f - 1);
      } else {
        const cy = (it.old.y1 + it.old.y2) / 2 + (hint.newRow ? h(it.old) / 2 : 0);
        const above = present.filter((p) => (p.old.y1 + p.old.y2) / 2 < cy);
        y1 = it.col === "side" ? SIDE_TOP : MAIN_TOP;
        for (const p of above) {
          const g = it.old.y1 - p.old.y2;
          y1 = Math.max(y1, p.nu!.y2 + (it.col === "side" ? Math.min(14, Math.max(8, g)) : Math.min(MAX_GV, Math.max(MIN_GV, g))));
        }
      }
      out = shiftCmd(out, x1 - nb0.x1, y1 - nb0.y1);
    }
    if (hint.x !== undefined || hint.y !== undefined) out = { ...out, x: hint.x ?? out.x, y: hint.y ?? out.y };
    if (hint.dx || hint.dy) out = shiftCmd(out, hint.dx ?? 0, hint.dy ?? 0);
    it.out = out;
    it.nu = newBoxAt(out);
    placed.push(it);
  }

  // 3) annotations follow their drawing (arrows last: they join the two columns)
  const contentAt = (tt: number, pg: number) => placed.filter((p) => p.page === pg && p.t0 <= tt && tt < p.t1);
  const follow = (p: [number, number], anchor: Item): [number, number] => {
    const o = anchor.old;
    const n = anchor.nu!;
    const sx = (n.x2 - n.x1) / Math.max(1, o.x2 - o.x1);
    const sy = (n.y2 - n.y1) / Math.max(1, o.y2 - o.y1);
    return [Math.round(n.x1 + (p[0] - o.x1) * sx), Math.round(n.y1 + (p[1] - o.y1) * sy)];
  };
  const nearest = (p: [number, number], cands: Item[]) => cands.slice().sort((a, b) => dist(p, a.old) - dist(p, b.old))[0];
  const rings: Item[] = [];
  const target = new Map<Item, Item>();
  const boxOfAnn = (it: Item): Box => {
    const c = it.out;
    if (it.role === "ring") return { x1: c.x, y1: c.y, x2: c.x + c.w, y2: c.y + c.h };
    if (it.role === "tick") return { x1: c.x, y1: c.y - 26, x2: c.x + 44, y2: c.y + 18 };
    return newBoxAt(c);
  };
  for (const it of items) {
    const c = it.cmd;
    if (it.role === "ring") {
      const cx = c.x + c.w / 2, cy = c.y + c.h / 2;
      const tg = contentAt(it.t0, it.page).find((p) => {
        const px = (p.old.x1 + p.old.x2) / 2, py = (p.old.y1 + p.old.y2) / 2;
        return ((px - cx) / (c.w / 2)) ** 2 + ((py - cy) / (c.h / 2)) ** 2 < 1;
      });
      if (tg) {
        it.out = ringAround(tg.nu!, c);
        it.col = tg.col;
        target.set(it, tg);
      } else notes.push(`${it.id}: ring around nothing`);
      rings.push(it);
    } else if (it.role === "tick") {
      const ring = rings.filter((r) => r.page === it.page && r.t0 <= it.t0).sort((a, b) => dist([c.x, c.y], a.old) - dist([c.x, c.y], b.old))[0];
      if (ring) {
        const o = ring.cmd;
        const n = ring.out;
        it.out = { ...c, x: Math.round(n.x + n.w + (c.x - (o.x + o.w))), y: Math.round(n.y + n.h / 2 + (c.y - (o.y + o.h / 2))) };
        it.col = ring.col;
      } else {
        const a = nearest([c.x, c.y], contentAt(it.t0, it.page));
        if (a) {
          const [x, y] = follow([c.x, c.y], a);
          it.out = { ...c, x, y };
          it.col = a.col;
        }
      }
    } else if (it.role === "line") {
      // a line inside a shape (grid lines) moves with the shape; other lines (a drawn diagram) with the nearest drawing
      const cands = contentAt(it.t0, it.page);
      const inside = cands.find((p) => p.cmd.op === "rect" && [c.from, c.to].every((q: number[]) => q[0] >= p.old.x1 - 4 && q[0] <= p.old.x2 + 4 && q[1] >= p.old.y1 - 4 && q[1] <= p.old.y2 + 4));
      const a = inside ?? nearest([(c.from[0] + c.to[0]) / 2, (c.from[1] + c.to[1]) / 2], cands.filter((p) => p.col === it.col));
      if (a) it.out = shiftCmd(c, a.out.x - a.cmd.x, a.out.y - a.cmd.y);
    }
    if (it.role === "ring" || it.role === "tick" || it.role === "line") it.out = applyHint(it, it.out);
  }

  // 4) the divider sits between the columns; the side column (as one block) moves with it. Later boards keep the
  //    first board's divider where they can (the side notes of a lesson stay right of its first divider).
  let firstDiv: number | undefined;
  for (const [pg, divIt] of pageDiv) {
    const onPage = items.filter((p) => p.page === pg && p.role !== "divider" && p.role !== "arrow" && p.role !== "other");
    const boxOf = (p: Item) => (p.role === "content" ? p.nu! : boxOfAnn(p));
    const main = onPage.filter((p) => p.col === "main").map(boxOf);
    const sideIt = onPage.filter((p) => p.col === "side");
    const side = sideIt.map(boxOf);
    // the validator's estimate (model bbox) must stay inside 1000 too
    const sideModelR = Math.max(0, ...sideIt.filter((p) => p.role === "content").map((p) => { const b = bbox(p.out as any); return b.x + b.w - 4; }));
    const mainR = Math.max(0, ...main.map((b) => b.x2));
    const lo = mainR + MAIN_GAP;
    const hint = hintOf(divIt);
    let div = divIt.cmd.x;
    let s = 0;
    if (side.length) {
      const left = Math.min(...side.map((b) => b.x1));
      const right = Math.max(...side.map((b) => b.x2), sideModelR);
      const hi = BOARD_R - 2 - (right - left) - SIDE_GAP; // the furthest right the divider can go
      if (lo > hi) notes.push(`page ${pg}: main column needs the divider at ≥ ${Math.round(lo)}, the side column at ≤ ${Math.round(hi)}`);
      div = hint?.x ?? Math.round(Math.max(lo, Math.min(firstDiv ?? divIt.cmd.x, hi)));
      s = Math.round(div + SIDE_GAP - left);
    } else div = hint?.x ?? Math.round(Math.max(lo, firstDiv ?? divIt.cmd.x));
    firstDiv ??= div;
    for (const it of items.filter((p) => p.page === pg && p.role === "divider")) it.out = { ...it.out, x: div };
    if (!s) continue;
    for (const it of sideIt) {
      it.out = shiftCmd(it.out, s, 0);
      if (it.nu) it.nu = { ...it.nu, x1: it.nu.x1 + s, x2: it.nu.x2 + s };
    }
  }

  // 5) arrows join a side calculation to where it is used
  for (const it of items.filter((p) => p.role === "arrow")) {
    const c = it.cmd;
    const cands = contentAt(it.t0, it.page);
    const a = nearest(c.from, cands);
    const b = nearest(c.to, cands);
    if (a && b) it.out = applyHint(it, { ...c, from: follow(c.from, a), to: follow(c.to, b) });
  }

  // 6) write back
  const steps = src.steps.map((st, si) => {
    if (!st.chalk) return st;
    return { ...st, chalk: st.chalk.map((c, ci) => items.find((it) => it.si === si && it.ci === ci)?.out ?? c) };
  });
  return { lesson: { ...src, steps }, notes };
}

// ── checks (what lessons.test.ts / tutorChalk.test.ts / the validator would fail on) ─────────────────────────────────

const SOLID = new Set(["write", "latex", "fractionbar", "rect", "numberline", "plot"]);
const hitBox = (a: Box, b: Box, pad = 2) => a.x1 + pad < b.x2 && b.x1 + pad < a.x2 && a.y1 + pad < b.y2 && b.y1 + pad < a.y2;

export function check(lesson: Lesson, tutorSeeds = [1, 2, 3, 4, 5, 6, 7, 42]): string[] {
  const errs: string[] = [];
  const slate: Box = { x1: SIDE_BOARD.x, y1: SIDE_BOARD.y, x2: SIDE_BOARD.x + SIDE_BOARD.w, y2: SIDE_BOARD.y + SIDE_BOARD.h };
  const view = restView(390, 532);
  const realHeight = (TUTOR_HEIGHT * ENVELOPE_HEIGHT) / ENVELOPE_AT_TUTOR_HEIGHT;
  let board: BoardState = emptyBoard();
  const tutorAt = (b: BoardState, when: string) => {
    const chalk = b.els.map((e) => {
      const bx = strokeBox(e.cmd, tutorSeeds);
      if (!bx) return null;
      const pts = [flatToImage(bx.x1, bx.y1), flatToImage(bx.x2, bx.y1), flatToImage(bx.x1, bx.y2), flatToImage(bx.x2, bx.y2)];
      return { x0: Math.min(...pts.map((p) => p[0])), x1: Math.max(...pts.map((p) => p[0])), y0: Math.min(...pts.map((p) => p[1])), y1: Math.max(...pts.map((p) => p[1])), id: e.id };
    }).filter((x): x is NonNullable<typeof x> => !!x);
    const spot = frontSpot(chalk, view, 390, 532);
    const env = frontEnvelope(spot.x, realHeight, 0, spot.y);
    for (const r of env) for (const c of chalk) if (r.x0 < c.x1 && c.x0 < r.x1 && r.y0 < c.y1 && c.y0 < r.y1) {
      errs.push(`${when}: tutor (x ${spot.x.toFixed(0)}) covers ${c.id}`);
      return;
    }
    if (spot.x - 100 < view.x) errs.push(`${when}: tutor cut by the frame (x ${spot.x.toFixed(0)})`);
  };
  for (const st of lesson.steps) {
    tutorAt(board, `before ${st.id}`);
    if (st.kind !== "say" && st.kind !== "write") continue;
    for (const c of st.chalk ?? []) {
      board = applyCommand(board, c as any);
      if (isDraw(c as any)) {
        const b = bbox(c as any);
        if (b.x < 0 || b.y < 0 || b.x + b.w > 1000 || b.y + b.h > 620) errs.push(`${st.id}/${c.id}: model bbox leaves 1000×620 (${Math.round(b.x)},${Math.round(b.y)} ${Math.round(b.w)}×${Math.round(b.h)})`);
      }
    }
    const els = board.els.filter((e) => isDraw(e.cmd));
    const boxes = els.map((e) => ({ id: e.id, op: e.cmd.op, b: strokeBox(e.cmd)! })).filter((x) => x.b);
    for (const { id, b } of boxes) {
      if (b.x1 < 4 || b.y1 < 4 || b.x2 > BOARD_R || b.y2 > 620) errs.push(`${st.id}/${id}: off the board (${b.x1.toFixed(0)},${b.y1.toFixed(0)}..${b.x2.toFixed(0)},${b.y2.toFixed(0)})`);
    }
    const solid = boxes.filter((x) => SOLID.has(x.op));
    for (let i = 0; i < solid.length; i++)
      for (let j = i + 1; j < solid.length; j++) if (hitBox(solid[i].b, solid[j].b)) errs.push(`${st.id}: ${solid[i].id} overlaps ${solid[j].id}`);
    for (const { id, op, b } of boxes) if (op !== "divider" && hitBox(b, slate, 0)) errs.push(`${st.id}/${id}: on the side slate`);
    const div = els.find((e) => e.cmd.op === "divider");
    if (div) {
      const dx = (div.cmd as { x: number }).x;
      for (const { id, op, b } of boxes) if (op !== "divider" && op !== "arrow" && b.x1 < dx && b.x2 > dx - 4) errs.push(`${st.id}/${id}: crosses the divider (${b.x1.toFixed(0)}..${b.x2.toFixed(0)} vs ${dx})`);
    }
  }
  tutorAt(board, "end");
  // the answer ring
  const chalk = lesson.steps.flatMap((s) => s.chalk ?? []);
  const ans = chalk.find((c) => (c.op === "write" || c.op === "latex") && c.id === "ans");
  const ring = chalk.find((c) => (c.op === "ellipse" || c.op === "circle") && c.color === "yellow");
  if (ans && ring) {
    const b = strokeBox(ans, [7])!;
    const cx = ring.x + ring.w / 2, cy = ring.y + ring.h / 2;
    for (const [px, py] of [[b.x1, b.y1], [b.x2, b.y1], [b.x1, b.y2], [b.x2, b.y2]])
      if (((px - cx) / (ring.w / 2)) ** 2 + ((py - cy) / (ring.h / 2)) ** 2 >= 1.35) errs.push("ring does not surround the answer");
  }
  return [...new Set(errs)];
}

/** lowest y of any chalk per page (to see how full a page is) */
export function pageStats(lesson: Lesson): string {
  let board: BoardState = emptyBoard();
  let page = 0;
  const bottom: number[] = [0];
  for (const st of lesson.steps)
    for (const c of st.chalk ?? []) {
      if (c.op === "erase" && c.target === "all") bottom[++page] = 0;
      board = applyCommand(board, c as any);
      if (isDraw(c as any) && c.op !== "divider") {
        const b = strokeBox(c);
        if (b) bottom[page] = Math.max(bottom[page], Math.round(b.y2));
      }
    }
  void board;
  return bottom.map((b, i) => `p${i}:${b}`).join(" ");
}
