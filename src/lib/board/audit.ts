// Board audit (board monitor, 7 Dec 2026): plays a lesson's board commands through the board model and reports what a
// learner would see as wrong or messy — drawings off the board, writing on top of writing, side calculations across the
// divider, the interruption slate covered, squeezed or doubly-labelled number lines, a y axis drawn as a number line.
// Pure (no DOM). Used by audit.test.ts over every hand-written, canned and saved-LLM lesson.
import type { BoardCommand, DrawCommand } from "@/lib/ai/schema";
import { measure, type Box } from "./layout";
import { rngFrom, strokesFor } from "@/components/board/handwriting";
import { BOARD_H, BOARD_W, NOTE_PANEL, applyCommand, emptyBoard, isDraw, type BoardEl, type BoardState, type Layer } from "./model";
import { NL_MAX_MARKS, NL_MIN_W, X_AXIS, Y_AXIS } from "./repair";

export type IssueKind = "off-board" | "overlap" | "divider" | "note-panel" | "numberline-narrow" | "numberline-marks" | "y-axis-numberline";

export interface BoardIssue {
  kind: IssueKind;
  /** which page of the lesson (a new page starts after every "erase all") */
  page: number;
  ids: string[];
  detail: string;
}

export interface AuditPage {
  els: BoardEl[];
}

/** writing and diagrams: these must never sit on each other (frames, lines, arrows, ticks and strikes may) */
const CONTENT = new Set(["write", "latex", "numberline", "fractionbar", "plot", "plane"]);
/** overlaps smaller than this (board px, both ways) are chalk touching, not writing on writing */
const TOUCH = 6;
const inter = (a: Box, b: Box) => ({
  w: Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x),
  h: Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y),
});

export interface AuditOpts {
  /** the side-calculation divider counts (bundled scripts draw one at x 640) */
  divider?: boolean;
  /** the bottom-right interruption panel must stay free (main layer) */
  notePanel?: boolean;
  /** the board area the content must stay in (default the whole board) */
  area?: Box;
}

/** Check one page (what is on the board just before it is wiped). */
export function auditPage(state: BoardState, page: number, opts: AuditOpts = {}): BoardIssue[] {
  const issues: BoardIssue[] = [];
  const area = opts.area ?? { x: 0, y: 0, w: BOARD_W, h: BOARD_H };
  const main = state.els.filter((e) => e.layer === "main" && isDraw(e.cmd));
  const boxes = new Map<string, Box>(main.map((e) => [e.key, measure(e.cmd as DrawCommand)]));
  const divider = main.find((e) => e.cmd.op === "divider");
  for (const e of main) {
    const b = boxes.get(e.key)!;
    if (e.cmd.op === "divider") continue;
    if (b.x < area.x - 2 || b.y < area.y - 2 || b.x + b.w > area.x + area.w + 2 || b.y + b.h > area.y + area.h + 2)
      issues.push({ kind: "off-board", page, ids: [e.id], detail: `${e.cmd.op} box ${fmt(b)} leaves ${fmt(area)}` });
    if (opts.notePanel && CONTENT.has(e.cmd.op)) {
      const i = inter(b, NOTE_PANEL);
      if (i.w > TOUCH && i.h > TOUCH) issues.push({ kind: "note-panel", page, ids: [e.id], detail: `${e.cmd.op} covers the interruption panel` });
    }
    if (opts.divider !== false && divider && divider.cmd.op === "divider" && CONTENT.has(e.cmd.op)) {
      const dx = divider.cmd.x;
      if (b.x < dx - 4 && b.x + b.w > dx + 4) issues.push({ kind: "divider", page, ids: [e.id, divider.id], detail: `${e.cmd.op} crosses the divider at x ${dx}` });
    }
    if (e.cmd.op === "numberline") {
      if (e.cmd.w < NL_MIN_W) issues.push({ kind: "numberline-narrow", page, ids: [e.id], detail: `w ${e.cmd.w} < ${NL_MIN_W} for ${e.cmd.min}…${e.cmd.max}` });
      if ((e.cmd.marks?.length ?? 0) > NL_MAX_MARKS) issues.push({ kind: "numberline-marks", page, ids: [e.id], detail: `${e.cmd.marks!.length} marks: every number twice` });
    }
  }
  // a number line with an axis label "Y o'qi" next to it
  const nls = main.filter((e) => e.cmd.op === "numberline");
  for (const e of main) {
    const t = e.cmd.op === "write" ? e.cmd.text : "";
    if (!t || t.length > 24 || !Y_AXIS.test(t) || X_AXIS.test(t)) continue;
    const b = boxes.get(e.key)!;
    const near = nls.find((n) => {
      const nb = boxes.get(n.key)!;
      return Math.abs(nb.y + nb.h / 2 - (b.y + b.h / 2)) < 120;
    });
    if (near) issues.push({ kind: "y-axis-numberline", page, ids: [near.id, e.id], detail: "a horizontal number line labelled as the y axis" });
  }
  // the "Savolingiz" slate: its notes stay on the board and never on each other
  const notes = state.els.filter((e) => e.layer === "note" && (e.cmd.op === "write" || e.cmd.op === "latex"));
  for (const e of notes) {
    const b = measure(e.cmd as DrawCommand);
    boxes.set(e.key, b);
    if (b.x < -2 || b.y < -2 || b.x + b.w > BOARD_W + 2 || b.y + b.h > BOARD_H + 2) issues.push({ kind: "off-board", page, ids: [e.id], detail: `note box ${fmt(b)} leaves the board` });
  }
  // writing on writing (main with main, notes with notes: the slate hangs over the main board on purpose)
  for (let i = 0; i < notes.length; i++)
    for (let j = i + 1; j < notes.length; j++) {
      const o = collide(notes[i], notes[j], boxes.get(notes[i].key)!, boxes.get(notes[j].key)!);
      if (o) issues.push({ kind: "overlap", page, ids: [notes[i].id, notes[j].id], detail: `notes overlap ${Math.round(o.w)}×${Math.round(o.h)}` });
    }
  const content = main.filter((e) => CONTENT.has(e.cmd.op));
  for (let i = 0; i < content.length; i++)
    for (let j = i + 1; j < content.length; j++) {
      const a = content[i];
      const c = content[j];
      const o = collide(a, c, boxes.get(a.key)!, boxes.get(c.key)!);
      if (o) issues.push({ kind: "overlap", page, ids: [a.id, c.id], detail: `${a.cmd.op}/${c.cmd.op} overlap ${Math.round(o.w)}×${Math.round(o.h)}` });
    }
  return issues;
}

const TEXT = new Set(["write", "latex"]);
/**
 * Two writings whose boxes overlap only really collide when their chalk does: a "g" or "y" tail reaching into the
 * next row's box is normal handwriting. Smallest distance between their stroke points (board px).
 */
function chalkGap(a: DrawCommand, b: DrawCommand): number {
  const pa = strokesFor(a, rngFrom(7)).flatMap((s) => s.pts);
  const pb = strokesFor(b, rngFrom(7)).flatMap((s) => s.pts);
  let m = Infinity;
  for (const p of pa) for (const q of pb) m = Math.min(m, Math.hypot(p[0] - q[0], p[1] - q[1]));
  return m;
}
/** boxes overlap more than a touch, and (for two writings) the chalk itself comes within 4 px */
function collide(a: BoardEl, b: BoardEl, ba: Box, bb: Box): { w: number; h: number } | null {
  const o = inter(ba, bb);
  if (o.w <= TOUCH || o.h <= TOUCH) return null;
  if (TEXT.has(a.cmd.op) && TEXT.has(b.cmd.op) && chalkGap(a.cmd as DrawCommand, b.cmd as DrawCommand) >= 4) return null;
  return o;
}

const fmt = (b: Box) => `${Math.round(b.x)},${Math.round(b.y)} ${Math.round(b.w)}×${Math.round(b.h)}`;

/**
 * Play a lesson (its board lists in order) and audit every page. Returns the issues and the pages (for rendering).
 * A page ends at an "erase all" (and at the end of the lesson).
 */
export function auditLesson(lists: { board: BoardCommand[]; layer?: Layer }[], opts: AuditOpts = {}): { issues: BoardIssue[]; pages: AuditPage[] } {
  let state = emptyBoard();
  const issues: BoardIssue[] = [];
  const pages: AuditPage[] = [];
  const close = () => {
    if (!state.els.length) return;
    issues.push(...auditPage(state, pages.length, opts));
    pages.push({ els: state.els });
  };
  for (const l of lists) {
    for (const c of l.board) {
      if (c.op === "erase" && c.target === "all" && (l.layer ?? "main") === "main") close();
      state = applyCommand(state, c, l.layer ?? "main");
    }
  }
  close();
  // the same overlap shows on every later page of a lesson's board: report it once
  const seen = new Set<string>();
  return {
    issues: issues.filter((i) => {
      const k = `${i.kind}:${[...i.ids].sort().join("+")}`;
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    }),
    pages,
  };
}
