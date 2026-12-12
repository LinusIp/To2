// Pure board model: applies BoardCommands to a list of drawn elements and
// schedules commands over a segment's audio duration. No DOM here (unit-tested).
import type { BoardCommand, Color, DrawCommand } from "@/lib/ai/schema";

export type Layer = "main" | "note";

export interface BoardEl {
  /** unique render key (id + layer) */
  key: string;
  id: string;
  cmd: DrawCommand;
  layer: Layer;
  highlight?: Color;
  /** the highlight fades out when its step ends (one highlight on the board at a time) */
  hlOff?: boolean;
  /** note layer: first row on the side board and how many rows it takes (1–2) */
  row?: number;
  rows?: number;
}

export interface BoardState {
  els: BoardEl[];
  /** note layer is dimmed after the learner says "Davom et" */
  noteDim: boolean;
  /** where the side slate hangs for the current answer (top-left corner); default SIDE_BOARD */
  side?: { x: number; y: number };
  /**
   * Interruption answers are written ON the main board (v4 lesson runner, board monitor 7 Dec 2026): note-layer
   * commands keep their own place and size (the runner found free space for them, lib/board/answerPlace.ts), shapes
   * included, in orange chalk. Off (the v2 player): note text goes to the small "Savolingiz" slate, shapes are dropped.
   */
  notesOnBoard?: boolean;
}

export const emptyBoard = (): BoardState => ({ els: [], noteDim: false });

export const BOARD_W = 1000;
export const BOARD_H = 625;
export const FONT_PX = { s: 44, m: 70, l: 96 } as const;
/** line spacing of a multi-line write (× font size) */
export const LINE_GAP = 1.2;

export type PlaneCommand = Extract<DrawCommand, { op: "plane" }>;
export type PointCommand = Extract<DrawCommand, { op: "point" }>;

/** default plane: 470×400 board px (room for every number −5…5 on both axes), x and y from −5 to 5 */
export const PLANE_DEFAULT = { w: 470, h: 400, range: [-5, 5] as [number, number] } as const;
/** a plane smaller than this can't hold readable tick labels (the 7 Dec bug's squeezed number line) */
export const PLANE_MIN = 260;

/** A plane's resolved geometry: its box, ranges, and math → board px mapping. */
export function planeGeom(c: PlaneCommand) {
  const w = Math.max(PLANE_MIN, c.w ?? PLANE_DEFAULT.w);
  const h = Math.max(PLANE_MIN, c.h ?? PLANE_DEFAULT.h);
  const okRange = (r: [number, number] | undefined): [number, number] =>
    r && Number.isFinite(r[0]) && Number.isFinite(r[1]) && r[1] - r[0] >= 1 ? r : [...PLANE_DEFAULT.range];
  const xr = okRange(c.xRange);
  const yr = okRange(c.yRange);
  // room inside the box for the arrow heads and the axis names; an axis on the left/bottom edge (0 not inside the
  // range) also needs room for its numbers, which are written left of / below it
  const pad = 26;
  const padL = xr[0] >= 0 ? 56 : pad;
  const padB = yr[0] >= 0 ? 46 : pad;
  const X = (v: number) => c.x + padL + ((v - xr[0]) / (xr[1] - xr[0])) * (w - padL - pad);
  const Y = (v: number) => c.y + h - padB - ((v - yr[0]) / (yr[1] - yr[0])) * (h - padB - pad);
  // axes sit at 0, or on the edge of the box when 0 is out of range
  const ox = X(Math.min(Math.max(0, xr[0]), xr[1]));
  const oy = Y(Math.min(Math.max(0, yr[0]), yr[1]));
  return { x: c.x, y: c.y, w, h, xr, yr, X, Y, ox, oy, pad };
}

export function isDraw(cmd: BoardCommand): cmd is DrawCommand {
  return cmd.op !== "highlight" && cmd.op !== "erase" && cmd.op !== "pause";
}

/**
 * `{ op: "erase", target: "work" }` wipes the working area: everything left of the divider. The divider and the
 * side notes behind it stay, the way a teacher rubs out the sums but leaves the reminders in the corner (the
 * English lessons, 12 Dec 2026: re-writing every note after each wipe kept the tutor writing in silence). With no
 * divider on the board it is the same as "all".
 */
export const WORK_AREA = "work";
/** a wipe that starts a new board page: erase "all" or erase "work" */
export const isWipe = (c: BoardCommand) => c.op === "erase" && (c.target === "all" || c.target === WORK_AREA);
/** the x where the side column starts (the divider), or null */
export function dividerX(els: readonly { cmd: BoardCommand; layer?: Layer }[]): number | null {
  const d = els.find((e) => (e.layer ?? "main") === "main" && e.cmd.op === "divider");
  return d && d.cmd.op === "divider" ? d.cmd.x : null;
}

/** Apply one command. Draw commands with an existing id (same layer) replace it. */
export function applyCommand(state: BoardState, cmd: BoardCommand, layer: Layer = "main"): BoardState {
  if (cmd.op === "pause") return state;
  if (cmd.op === "erase") {
    // An interruption answer (note layer) may only erase its OWN notes — never the main explanation.
    if (layer === "note") {
      return { ...state, els: state.els.filter((e) => !(e.layer === "note" && (cmd.target === "all" || cmd.target === "note" || e.id === cmd.target))) };
    }
    if (cmd.target === "all") return { ...state, els: [] };
    if (cmd.target === WORK_AREA) {
      const dx = dividerX(state.els);
      if (dx == null) return { ...state, els: [] };
      return { ...state, els: state.els.filter((e) => e.layer === "main" && (e.cmd.op === "divider" || bbox(e.cmd).x >= dx)) };
    }
    if (cmd.target === "note") return { ...state, els: state.els.filter((e) => e.layer !== "note") };
    return { ...state, els: state.els.filter((e) => e.id !== cmd.target) };
  }
  if (cmd.op === "highlight") {
    // Highlights are yellow chalk, ONE at a time: a new one replaces the previous one.
    if (!state.els.some((e) => e.id === cmd.target)) return state;
    let hit = false;
    const els = [...state.els]
      .reverse()
      .map((e) => {
        if (!hit && e.id === cmd.target) {
          hit = true;
          return { ...e, highlight: "yellow" as Color, hlOff: false };
        }
        return e.highlight ? { ...e, highlight: undefined, hlOff: undefined } : e;
      })
      .reverse();
    return { ...state, els };
  }
  // interruption answers (v2 player): text goes to the next free row of the side board (never on top of a note)
  const slate = layer === "note" && !state.notesOnBoard;
  if (slate && (cmd.op === "write" || cmd.op === "latex")) return placeNote(state, cmd);
  if (slate && cmd.op !== "arrow" && cmd.op !== "strike") return state; // shapes don't fit the side board
  let draw: DrawCommand = cmd;
  // resolve target ids for arrows / strikes into board coordinates
  const center = (t: string): [number, number] | null => {
    const e = [...state.els].reverse().find((x) => x.id === t);
    if (!e) return null;
    const b = bbox(e.cmd);
    return [b.x + b.w / 2, b.y + b.h / 2];
  };
  if (cmd.op === "arrow") {
    const from = typeof cmd.from === "string" ? center(cmd.from) : cmd.from;
    const to = typeof cmd.to === "string" ? center(cmd.to) : cmd.to;
    if (!from || !to) return state;
    draw = { ...cmd, from, to };
  }
  if (cmd.op === "point") {
    // math coordinates → board px on its plane (the named one, else the last plane on the board)
    const pl = [...state.els].reverse().find((x) => x.cmd.op === "plane" && (!cmd.plane || x.id === cmd.plane)) ??
      [...state.els].reverse().find((x) => x.cmd.op === "plane");
    if (!pl) return state;
    const g = planeGeom(pl.cmd as PlaneCommand);
    // a point outside the plane's range is drawn on its edge rather than off the plane
    const cx = Math.min(Math.max(cmd.x, g.xr[0]), g.xr[1]);
    const cy = Math.min(Math.max(cmd.y, g.yr[0]), g.yr[1]);
    draw = { ...cmd, plane: pl.id, at: [g.X(cx), g.Y(cy)], guide: { ox: g.ox, oy: g.oy, right: g.x + g.w } };
  }
  if (cmd.op === "strike") {
    const e = [...state.els].reverse().find((x) => x.id === cmd.target);
    if (!e) return state;
    const b = bbox(e.cmd);
    draw = { ...cmd, from: [b.x - 8, b.y + b.h * 0.62], to: [b.x + b.w + 8, b.y + b.h * 0.38] };
  }
  // answer chalk: orange on the main board (white "ink" too, so it never reads as the lesson's own work), yellow
  // on the slate
  const own = (draw as { color?: Color }).color;
  const recolor = layer === "note" && draw.op !== "numberline" && draw.op !== "divider" && draw.op !== "plane" && (!own || (state.notesOnBoard && own === "ink"));
  const withColor: DrawCommand = recolor ? ({ ...draw, color: state.notesOnBoard ? "orange" : "yellow" } as DrawCommand) : draw;
  const key = `${layer}:${cmd.id}`;
  const els = state.els.filter((e) => e.key !== key);
  els.push({ key, id: cmd.id, cmd: withColor, layer });
  void 0;
  return { ...state, els };
}

export function applyAll(state: BoardState, cmds: BoardCommand[], layer: Layer = "main"): BoardState {
  return cmds.reduce((s, c) => applyCommand(s, c, layer), state);
}

export function clearNotes(state: BoardState): BoardState {
  return { ...state, els: state.els.filter((e) => e.layer !== "note"), noteDim: false };
}

/** Relative "drawing effort" of a command (CLAUDE.md §3: text ≈ length, shapes ≈ 1). */
export function commandWeight(cmd: BoardCommand): number {
  switch (cmd.op) {
    case "write":
      return Math.max(1, cmd.text.length / 6);
    case "latex":
      return Math.max(1, cmd.tex.replace(/\\[a-z]+|[{}]/gi, "").length / 5);
    case "line":
      return 0.8;
    case "rect":
    case "circle":
    case "ellipse":
      return 1;
    case "numberline":
      return 2.5;
    case "fractionbar":
      return 2;
    case "plot":
      return 3;
    case "plane":
      return 4;
    case "point":
      return 1.2;
    case "highlight":
      return 0.6;
    case "arrow":
      return 1;
    case "tick":
      return 0.6;
    case "divider":
    case "strike":
      return 0.8;
    case "erase":
      return 0.3;
    case "pause":
      return 0; // handled as fixed ms
  }
}

export interface Slot {
  index: number;
  start: number; // ms from segment start
  end: number;
}

/**
 * Spread commands over the audio duration, proportional to weight.
 * Drawing uses ~90% of the audio so the chalk finishes as the sentence ends.
 * `pause` commands take their own ms. Minimum 250ms per drawn command.
 */
/** Speak first, start writing ~300 ms later (CLAUDE.md §5b rule 6). */
export const LEAD_MS = 300;

export function scheduleSegment(cmds: BoardCommand[], durationMs: number): Slot[] {
  const pauseMs = cmds.reduce((a, c) => a + (c.op === "pause" ? c.ms : 0), 0);
  const weights = cmds.map(commandWeight);
  const totalW = weights.reduce((a, b) => a + b, 0);
  const drawBudget = Math.max(0, durationMs * 0.9 - pauseMs - LEAD_MS);
  const unit = totalW > 0 ? drawBudget / totalW : 0;
  const slots: Slot[] = [];
  let t = cmds.length ? LEAD_MS : 0;
  cmds.forEach((c, i) => {
    const len = c.op === "pause" ? c.ms : Math.max(250, weights[i] * unit);
    slots.push({ index: i, start: t, end: t + len });
    t += len;
  });
  return slots;
}

/** Total length of a schedule (may exceed the audio if there are many commands). */
export function scheduleLength(slots: Slot[]): number {
  return slots.length ? slots[slots.length - 1].end : 0;
}

/** Approximate bounding box of a drawn element (for highlight + LLM context). */
export function bbox(cmd: DrawCommand): { x: number; y: number; w: number; h: number } {
  switch (cmd.op) {
    case "write": {
      const fs = FONT_PX[cmd.size ?? "m"];
      const lines = cmd.text.split("\n");
      const longest = Math.max(...lines.map((l) => l.length));
      return { x: cmd.x, y: cmd.y, w: Math.max(fs, longest * fs * 0.5), h: fs * 1.15 + (lines.length - 1) * fs * LINE_GAP };
    }
    case "latex": {
      const fs = FONT_PX[cmd.size ?? "m"];
      const hasFrac = cmd.tex.includes("\\frac");
      const len = cmd.tex.replace(/\\frac\{([^}]*)\}\{([^}]*)\}/g, (_, a: string, b: string) => (a.length > b.length ? a : b)).replace(/\\[a-z]+|[{}\s]/gi, "").length;
      return { x: cmd.x, y: cmd.y, w: Math.max(fs, len * fs * 0.55), h: hasFrac ? fs * 2.4 : fs * 1.15 };
    }
    case "line":
      return {
        x: Math.min(cmd.from[0], cmd.to[0]),
        y: Math.min(cmd.from[1], cmd.to[1]),
        w: Math.abs(cmd.to[0] - cmd.from[0]),
        h: Math.abs(cmd.to[1] - cmd.from[1]),
      };
    case "rect":
    case "circle":
    case "ellipse":
    case "plot":
      return { x: cmd.x, y: cmd.y, w: cmd.w, h: cmd.h };
    case "numberline":
      return { x: cmd.x, y: cmd.y - 20, w: cmd.w, h: 70 };
    case "plane": {
      const g = planeGeom(cmd);
      return { x: g.x, y: g.y, w: g.w, h: g.h };
    }
    case "point": {
      // unresolved (no plane yet): an empty box at the origin of nothing
      const [px, py] = cmd.at ?? [0, 0];
      return { x: px - 12, y: py - 40, w: 60, h: 52 };
    }
    case "fractionbar":
      return { x: cmd.x, y: cmd.y - (cmd.label ? 40 : 0), w: cmd.w, h: (cmd.h ?? 54) + (cmd.label ? 40 : 0) };
    case "arrow": {
      const f = typeof cmd.from === "string" ? [0, 0] : cmd.from;
      const t = typeof cmd.to === "string" ? [0, 0] : cmd.to;
      return { x: Math.min(f[0], t[0]), y: Math.min(f[1], t[1]), w: Math.abs(t[0] - f[0]), h: Math.abs(t[1] - f[1]) };
    }
    case "tick":
      return { x: cmd.x, y: cmd.y - 26, w: 44, h: 44 };
    case "divider":
      return { x: cmd.x, y: 40, w: 2, h: 550 };
    case "strike": {
      const f = cmd.from ?? [0, 0];
      const t = cmd.to ?? [0, 0];
      return { x: Math.min(f[0], t[0]), y: Math.min(f[1], t[1]), w: Math.abs(t[0] - f[0]), h: Math.abs(t[1] - f[1]) };
    }
  }
}

/** Compact board description sent to the LLM on interrupt: ids + their text. */
export function describeBoard(state: BoardState): { id: string; op: string; text?: string; x: number; y: number }[] {
  return state.els.map((e) => {
    const b = bbox(e.cmd);
    const text =
      e.cmd.op === "write"
        ? e.cmd.text
        : e.cmd.op === "latex"
          ? e.cmd.tex
          : e.cmd.op === "fractionbar"
            ? `${e.cmd.filled}/${e.cmd.parts}`
            : e.cmd.op === "point"
              ? `${e.cmd.label ?? ""}(${e.cmd.x}; ${e.cmd.y})`
              : undefined;
    return { id: e.id, op: e.cmd.op, text, x: Math.round(b.x), y: Math.round(b.y) };
  });
}

/** Find free space on the right/bottom for the note layer. */
export function freeArea(state: BoardState): { x: number; y: number } {
  const main = state.els.filter((e) => e.layer === "main").map((e) => bbox(e.cmd));
  const maxX = main.reduce((m, b) => Math.max(m, b.x + b.w), 0);
  if (maxX < 640) return { x: Math.max(maxX + 40, 600), y: 60 };
  const maxY = main.reduce((m, b) => Math.max(m, b.y + b.h), 0);
  return { x: 40, y: Math.min(Math.max(maxY + 30, 420), 540) };
}

/** The bottom-right area the MAIN layout keeps free for interruption answers (layout.ts NOTE_BOX). */
export const NOTE_PANEL = { x: 548, y: 506, w: 444, h: 112 } as const;
const NOTE_ROW_H = 44;
const NOTE_MAX_ROWS = 2;

/** header line ("Savolingiz", size-s chalk) — derived from the chalk size (44 at s = 36) */
export const SIDE_LABEL_H = Math.round(FONT_PX.s * 1.22);
/** a note row: one line of size-s chalk + its gap (derived, so a bigger chalk size never makes notes overlap) */
export const SIDE_ROW_H = Math.round(FONT_PX.s * 1.25);
/** the slate always holds 3 note rows; its height follows the chalk size (188 at s = 36, 227 at s = 44) */
const SIDE_NOTE_ROWS = 3;
const SIDE_H = SIDE_LABEL_H + SIDE_NOTE_ROWS * SIDE_ROW_H + 8;
/**
 * The "Savolingiz" side board: a small slate hanging over the main board's bottom-right corner
 * while an answer is shown. Notes are laid out here from the ACTUAL board state, one per row.
 * Its bottom stays at y 618; it grows upwards with the chalk size.
 */
export const SIDE_BOARD = { x: 560, y: 618 - SIDE_H, w: 432, h: SIDE_H } as const;
export const SIDE_PAD_X = 16;
export const SIDE_ROWS = Math.floor((SIDE_BOARD.h - SIDE_LABEL_H - 8) / SIDE_ROW_H); // 3
/** chalk width estimate per character at size s (conservative; the tests check the real strokes) */
const NOTE_CHAR_W = FONT_PX.s * 0.56;
export const NOTE_MAX_CHARS = Math.floor((SIDE_BOARD.w - 2 * SIDE_PAD_X) / NOTE_CHAR_W);

/** y of a side-board row */
export const sideRowY = (row: number, side: { y: number } = SIDE_BOARD) => side.y + SIDE_LABEL_H + row * SIDE_ROW_H;

/**
 * Spots the side slate may hang (top-left corners), in order of preference. Not the top-right: on
 * phones the lesson's toolbar sits over that corner of the board.
 */
export const SIDE_SPOTS: readonly { x: number; y: number }[] = [
  { x: SIDE_BOARD.x, y: SIDE_BOARD.y }, // bottom-right
  { x: 284, y: SIDE_BOARD.y }, // bottom-middle
  { x: SIDE_BOARD.x, y: 230 }, // right-middle
];

/** The first spot where the slate covers NO main-board writing (null = none free → write on the main board). */
export function sideSpot(state: Pick<BoardState, "els">, pad = 14): { x: number; y: number } | null {
  const boxes = state.els.filter((e) => e.layer === "main").map((e) => bbox(e.cmd));
  for (const p of SIDE_SPOTS) {
    // the frame, shadow and the pins/strings above it count too
    const r = { x: p.x - 10 - pad, y: p.y - 40 - pad, w: SIDE_BOARD.w + 20 + 2 * pad, h: SIDE_BOARD.h + 50 + 2 * pad };
    if (!boxes.some((b) => b.x < r.x + r.w && r.x < b.x + b.w && b.y < r.y + r.h && r.y < b.y + b.h)) return { x: p.x, y: p.y };
  }
  return null;
}

/** Plain text for a note (latex fractions written as a/b). */
function noteText(cmd: Extract<DrawCommand, { op: "write" | "latex" }>): string {
  if (cmd.op === "write") return cmd.text.replace(/\s*\n\s*/g, " ");
  return cmd.tex
    .replace(/\\frac\{([^}]*)\}\{([^}]*)\}/g, "$1/$2")
    .replace(/\\cdot/g, "·")
    .replace(/\\times/g, "×")
    .replace(/[\\{}]/g, "");
}

/** Wrap a note to at most 2 lines of NOTE_MAX_CHARS (breaking at spaces); a longer note ends with "…". */
export function wrapNote(text: string, max = NOTE_MAX_CHARS): string[] {
  const t = text.trim().replace(/\s+/g, " ");
  if (t.length <= max) return [t];
  let cut = t.lastIndexOf(" ", max);
  if (cut < max * 0.4) cut = max; // one long word: hard break
  const first = t.slice(0, cut).trim();
  let second = t.slice(cut).trim();
  if (second.length > max) second = second.slice(0, max - 1).trimEnd() + "…";
  return [first, second];
}

/**
 * Put a note on the next free side-board row (rows come from the notes already on the board).
 * If it doesn't fit, the note layer is wiped (the board animates the wipe) and it starts at the top.
 */
function placeNote(state: BoardState, cmd: Extract<DrawCommand, { op: "write" | "latex" }>): BoardState {
  const key = `note:${cmd.id}`;
  let els = state.els.filter((e) => e.key !== key);
  const lines = wrapNote(noteText(cmd));
  let row = els.filter((e) => e.layer === "note" && e.row !== undefined).reduce((m, e) => Math.max(m, (e.row ?? 0) + (e.rows ?? 1)), 0);
  if (row + lines.length > SIDE_ROWS) {
    els = els.filter((e) => e.layer !== "note"); // full: wipe the side board, continue at the top
    row = 0;
  }
  const side = state.side ?? SIDE_BOARD;
  const draw: DrawCommand = { op: "write", id: cmd.id, x: side.x + SIDE_PAD_X, y: sideRowY(row, side), size: "s", color: "yellow", text: lines.join("\n") };
  els.push({ key, id: cmd.id, cmd: draw, layer: "note", row, rows: lines.length });
  return { ...state, els };
}

/** End of a step: its highlight fades out (stays in the model until the next one replaces it). */
export function fadeHighlights(state: BoardState): BoardState {
  if (!state.els.some((e) => e.highlight && !e.hlOff)) return state;
  return { ...state, els: state.els.map((e) => (e.highlight && !e.hlOff ? { ...e, hlOff: true } : e)) };
}

/**
 * Re-lay out note-layer drawings so they never cover the main lesson:
 * text/latex go to rows inside NOTE_PANEL; other shapes are dropped;
 * highlight/erase/pause are kept (highlight points at existing main elements).
 */
export function noteLayouter() {
  let row = 0;
  return <T extends { board: BoardCommand[] }>(s: T): T => ({
    ...s,
    board: s.board.flatMap((c): BoardCommand[] => {
      if (c.op === "highlight" || c.op === "erase" || c.op === "pause") return [c];
      if (c.op !== "write" && c.op !== "latex") return [];
      const r = Math.min(row++, NOTE_MAX_ROWS - 1);
      const y = NOTE_PANEL.y + 10 + r * NOTE_ROW_H;
      if (c.op === "write") return [{ ...c, x: NOTE_PANEL.x + 16, y, size: "s", text: c.text.length > 2 * NOTE_MAX_CHARS ? c.text.slice(0, 2 * NOTE_MAX_CHARS - 1) + "…" : c.text }];
      // fractions are tall; keep latex only if it fits a row, else turn it into plain text
      if (c.tex.includes("\\frac")) {
        const text = c.tex
          .replace(/\\frac\{([^}]*)\}\{([^}]*)\}/g, "$1/$2")
          .replace(/\\cdot/g, "·")
          .replace(/[\\{}]/g, "")
          .slice(0, 2 * NOTE_MAX_CHARS);
        return [{ op: "write", id: c.id, x: NOTE_PANEL.x + 16, y, size: "s", color: c.color, text }];
      }
      return [{ ...c, x: NOTE_PANEL.x + 16, y, size: "s" }];
    }),
  });
}

export function layoutNoteSegments<T extends { board: BoardCommand[] }>(segs: T[]): T[] {
  const lay = noteLayouter();
  return segs.map((s) => lay(s));
}

const SIZES: ("l" | "m" | "s")[] = ["l", "m", "s"];

/** Keep LLM drawings on the canvas: shrink/shift text that would overflow, clamp shapes. */
export function fitToBoard(cmd: BoardCommand): BoardCommand {
  const M = 16;
  if (cmd.op === "write" || cmd.op === "latex") {
    let c = { ...cmd };
    let b = bbox(c);
    let i = SIZES.indexOf(c.size ?? "m");
    while (b.w > BOARD_W - 2 * M && i < SIZES.length - 1) {
      c = { ...c, size: SIZES[++i] };
      b = bbox(c);
    }
    const x = Math.min(Math.max(M, c.x), Math.max(M, BOARD_W - M - b.w));
    const y = Math.min(Math.max(M, c.y), Math.max(M, BOARD_H - M - b.h));
    return { ...c, x, y };
  }
  if (cmd.op === "plane") {
    const g = planeGeom(cmd);
    const w = Math.min(g.w, BOARD_W - 2 * M);
    const h = Math.min(g.h, BOARD_H - 2 * M);
    return { ...cmd, w, h, x: Math.min(Math.max(M, cmd.x), BOARD_W - M - w), y: Math.min(Math.max(M, cmd.y), BOARD_H - M - h) };
  }
  if (cmd.op === "rect" || cmd.op === "circle" || cmd.op === "ellipse" || cmd.op === "plot") {
    const w = Math.min(cmd.w, BOARD_W - 2 * M);
    const h = Math.min(cmd.h, BOARD_H - 2 * M);
    return { ...cmd, w, h, x: Math.min(Math.max(M, cmd.x), BOARD_W - M - w), y: Math.min(Math.max(M, cmd.y), BOARD_H - M - h) };
  }
  if (cmd.op === "fractionbar" || cmd.op === "numberline") {
    const w = Math.min(cmd.w, BOARD_W - 2 * M);
    return { ...cmd, w, x: Math.min(Math.max(M, cmd.x), BOARD_W - M - w), y: Math.min(Math.max(40, cmd.y), BOARD_H - 80) };
  }
  if (cmd.op === "line") {
    const cx = (v: number) => Math.min(Math.max(M, v), BOARD_W - M);
    const cy = (v: number) => Math.min(Math.max(M, v), BOARD_H - M);
    return { ...cmd, from: [cx(cmd.from[0]), cy(cmd.from[1])], to: [cx(cmd.to[0]), cy(cmd.to[1])] };
  }
  return cmd;
}
