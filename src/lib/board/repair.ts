// Board repair (board monitor, 7 Dec 2026): fixes drawings the LLM gets wrong in ways the layout can't see.
// Runs on the server, inside the main layouter, for every LLM / cached lesson segment or step, BEFORE the layout.
//
// The owner's bug: a coordinates lesson drew the Y axis as a second HORIZONTAL number line labelled "Y o'qi",
// a squeezed third number line with its numbers printed twice, and A(2;3), B(−3;2) as text with tiny arrows,
// never plotted. The board now has a real `plane` + `point`; this pass turns that kind of output into them:
//
// 1. A number line used as the Y axis (a "Y o'qi" label next to it, or an id like "y", "y-axis", "oy") →
//    the axis number lines and their "X o'qi"/"Y o'qi" labels go (erased if already drawn) and ONE plane is drawn.
//    In a coordinates lesson (`coordinates: true`) the first written point "A(2; 3)" does the same.
// 2. Once there is a plane, every written point "A(2; 3)" also gets a plotted `point` on it, and the tiny direction
//    arrows the LLM drew next to such text (its attempt at "2 right, 3 up") are dropped: the point's guides show that.
// 3. Every number line is at least NL_MIN_W wide (labels need room), and its `marks` are 1–4 highlighted values:
//    a line with more marks than that marks everything, which only repeats the numbers, so the marks are dropped.
//
// Pure apart from its own per-lesson state; unit-tested in repair.test.ts.
import type { BoardCommand } from "@/lib/ai/schema";

/** a number line narrower than this can't hold ~11 labels side by side (the 7 Dec top line was ~180 px) */
export const NL_MIN_W = 340;
/** more marks than this = "mark everything" (the 7 Dec lines marked every integer) */
export const NL_MAX_MARKS = 4;

const Q = "['ʻ’‘`ʼ]?";
/** "Y o'qi", "y-o'q", "Oy o'qi", "ordinata o'qi" */
export const Y_AXIS = new RegExp(`(^|[^a-z])(o?y)\\s*[-–]?\\s*o${Q}q|ordinata\\s+o${Q}q`, "i");
/** "X o'qi", "Ox o'qi", "absissa o'qi" */
export const X_AXIS = new RegExp(`(^|[^a-z])(o?x)\\s*[-–]?\\s*o${Q}q|abst?s?issa\\s+o${Q}q`, "i");
/** "A(2; 3)", "B (−3;2)", "C(0,5; -1)" — one capital letter and two numbers */
export const POINT_TEXT = /^\s*([A-Z])\s*\(\s*([−-]?\d+(?:[.,]\d+)?)\s*[;,]\s*([−-]?\d+(?:[.,]\d+)?)\s*\)\s*$/;
/** number-line ids that say "this is the y axis" */
const Y_ID = /^(o?y|y[-_ ]?(axis|o.?qi|line|ax)|axis[-_ ]?y|oy[-_ ]?axis)$/i;
const X_ID = /^(o?x|x[-_ ]?(axis|o.?qi|line|ax)|axis[-_ ]?x|ox[-_ ]?axis)$/i;

const num = (s: string) => Number(s.replace("−", "-").replace(",", "."));

export interface PointText {
  name: string;
  x: number;
  y: number;
}
export function parsePointText(text: string): PointText | null {
  const m = POINT_TEXT.exec(text.replace(/\s+/g, " "));
  if (!m) return null;
  const x = num(m[2]);
  const y = num(m[3]);
  return Number.isFinite(x) && Number.isFinite(y) ? { name: m[1], x, y } : null;
}

type Cmd = BoardCommand;
const isNumberline = (c: Cmd): c is Extract<Cmd, { op: "numberline" }> => c.op === "numberline";
const textOf = (c: Cmd) => (c.op === "write" ? c.text : c.op === "latex" ? c.tex : "");
/** the id a relative placement points at, if any */
const placeRef = (c: Cmd): string | undefined => {
  const p = (c as { place?: { rightOf?: string; leftOf?: string; below?: string; above?: string } }).place;
  return p ? (p.rightOf ?? p.leftOf ?? p.below ?? p.above) : undefined;
};
const lineLen = (c: Cmd): number => {
  if (c.op === "line") return Math.hypot(c.to[0] - c.from[0], c.to[1] - c.from[1]);
  if (c.op === "arrow" && typeof c.from !== "string" && typeof c.to !== "string") return Math.hypot(c.to[0] - c.from[0], c.to[1] - c.from[1]);
  return Infinity;
};

/** Normalise one number line: room for its labels, marks only when they single something out, min < max. */
export function fixNumberline<T extends Extract<Cmd, { op: "numberline" }>>(c: T): T {
  let { min, max } = c;
  if (min > max) [min, max] = [max, min];
  if (max - min < 1) max = min + 1;
  const marks = c.marks && c.marks.length > NL_MAX_MARKS ? undefined : c.marks?.filter((m) => m >= min && m <= max);
  return { ...c, min, max, w: Math.max(c.w, NL_MIN_W), marks: marks?.length ? marks : undefined };
}

export interface RepairOpts {
  /** the lesson is about coordinates (Koordinatalar va grafiklar): a written point alone is enough to draw a plane */
  coordinates?: boolean;
}

/**
 * Stateful repairer for ONE lesson stream (like mainLayouter). Feed it every main-layer board list in order;
 * it returns the repaired list (may add erases, a plane, points; may drop commands).
 */
export function boardRepairer(opts: RepairOpts = {}) {
  /** the plane on the board, if any */
  let plane: string | null = null;
  /** number lines on the board (id → is it labelled/named as an axis) */
  const lines = new Map<string, "x" | "y" | null>();
  /** "X o'qi" / "Y o'qi" labels on the board */
  const axisLabels = new Set<string>();
  let planeN = 0;
  /** points already plotted ("x;y"): a written "A(2; 3)" next to a drawn point is not plotted twice */
  const plotted = new Set<string>();
  /** a function graph is on the board (it draws its own axes): written points don't bring a plane */
  let plot = false;
  /** every plane drawn in this lesson, by id (as the LLM wrote it): a point on an erased plane brings it back */
  const known = new Map<string, Extract<Cmd, { op: "plane" }>>();

  const forget = (target: string) => {
    if (target === "all") {
      plane = null;
      plot = false;
      plotted.clear();
      lines.clear();
      axisLabels.clear();
      return;
    }
    if (target === plane) plane = null;
    lines.delete(target);
    axisLabels.delete(target);
  };

  return (cmds: Cmd[]): Cmd[] => {
    let list = cmds.map((c) => (isNumberline(c) ? fixNumberline(c) : c));
    // erases before the first drawing apply first ("erase all" = a new page: the old plane is gone)
    for (const c of list) {
      if (c.op !== "erase") break;
      forget(c.target);
    }

    // which number lines in THIS list are axes: by their id, or by an axis label that sits next to them
    const local = new Map<string, "x" | "y" | null>();
    const nls = list.filter(isNumberline);
    for (const c of nls) local.set(c.id, Y_ID.test(c.id) ? "y" : X_ID.test(c.id) ? "x" : null);
    const labels: { id: string; axis: "x" | "y" }[] = [];
    for (const c of list) {
      if (c.op !== "write" && c.op !== "latex") continue;
      const t = textOf(c);
      if (t.length > 24) continue; // a sentence that mentions an axis is not a label
      const axis = Y_AXIS.test(t) ? "y" : X_AXIS.test(t) ? "x" : null;
      if (!axis) continue;
      labels.push({ id: c.id, axis });
      // the line it labels: the one it is placed next to, else the last line before it in this list, else the last on the board
      const ref = placeRef(c);
      const idx = list.indexOf(c);
      const before = [...list.slice(0, idx)].reverse().find(isNumberline);
      const target = (ref && (local.has(ref) || lines.has(ref)) ? ref : undefined) ?? before?.id ?? (nls.length ? nls[nls.length - 1].id : [...lines.keys()].pop());
      if (target) (local.has(target) ? local : lines).set(target, axis);
    }
    // the LLM drew its own plane in this list: that one is THE plane
    const own = list.find((c) => c.op === "plane");
    if (own && "id" in own) plane = own.id;
    if (list.some((c) => c.op === "plot")) plot = true;
    // a `point` whose plane is not on this page (the real LLM, 7 Dec: "erase all" on the next step, then A, B, C plotted
    // on the erased "main-plane" → nothing plotted): the plane comes back — same id, size and ranges, laid out afresh —
    // right before the first such point. A point naming another plane while one is on the page goes on that one.
    const firstPt = list.findIndex((c) => c.op === "point");
    const ownAt = list.findIndex((c) => c.op === "plane");
    let revived: Cmd | null = null;
    if (firstPt >= 0 && !(ownAt >= 0 && ownAt < firstPt)) {
      if (plane) {
        list = list.map((c) => (c.op === "point" && c.plane && c.plane !== plane ? { ...c, plane: plane! } : c));
      } else if (!(plot && !known.has((list[firstPt] as Extract<Cmd, { op: "point" }>).plane ?? ""))) {
        // (a function graph on the page draws its own axes: a point on an unknown plane does not bring a second set)
        const ref = (list[firstPt] as Extract<Cmd, { op: "point" }>).plane;
        const id = ref ?? `plane${++planeN}`;
        const spec = known.get(id);
        revived = { ...(spec ?? { op: "plane", id }), x: 0, y: 0, place: { row: "next" } } as Cmd;
        plane = id;
      }
    }
    const yHere = [...local.values(), ...lines.values()].includes("y");
    const points = list.flatMap((c) => (c.op === "write" || c.op === "latex" ? [{ c, p: parsePointText(textOf(c)) }] : [])).filter((x) => x.p);
    const trigger = !plane && (yHere || (opts.coordinates === true && !plot && points.length > 0));

    for (const c of list) if (c.op === "point") plotted.add(`${c.x};${c.y}`);
    const out: Cmd[] = [];
    if (trigger) {
      // the axes drawn so far go, and one plane takes their place
      for (const id of [...lines.keys(), ...axisLabels]) out.push({ op: "erase", target: id });
      lines.clear();
      axisLabels.clear();
      plane = `plane${++planeN}`;
    }
    const drop = new Set<string>();
    if (plane) {
      // number lines acting as axes (and their labels) are not drawn next to a plane; in the list that brings the
      // plane, or that writes a point, no number line is (the 7 Dec board had a stray squeezed one by "B(−3; 2)")
      for (const [id, axis] of local) if (axis || trigger || points.length) drop.add(id);
      for (const l of labels) drop.add(l.id);
      // tiny direction arrows/lines next to a written point (the LLM's "2 right, 3 up") — the point's guides show it
      // in the list that brings the plane, short arrows/lines were the LLM's hand-drawn axis stubs: the plane has axes
      if (trigger) for (const c of list) if ((c.op === "arrow" || c.op === "line") && lineLen(c) <= 160) drop.add(c.id);
      if (points.length) {
        const pid = new Set(points.map((x) => (x.c as { id: string }).id));
        for (const c of list) {
          if (c.op === "arrow" && ((typeof c.from === "string" && pid.has(c.from)) || (typeof c.to === "string" && pid.has(c.to)))) drop.add(c.id);
          else if ((c.op === "arrow" || c.op === "line") && lineLen(c) <= 160) drop.add(c.id);
        }
      }
    }
    // the new plane goes where the first replaced axis was, else before the first point (points need it), else last
    const at = trigger ? list.findIndex((c) => (isNumberline(c) && drop.has(c.id)) || points.some((x) => x.c === c)) : -1;
    const planeCmd = { op: "plane", id: plane, x: 0, y: 0, place: { row: "next" } } as Cmd;
    list.forEach((c, i) => {
      if (revived && i === firstPt) out.push(revived);
      if (trigger && i === at) out.push(planeCmd);
      if ("id" in c && drop.has(c.id)) return;
      out.push(c);
      const pt = (c.op === "write" || c.op === "latex") && plane ? parsePointText(textOf(c)) : null;
      if (pt && plotted.has(`${pt.x};${pt.y}`)) return;
      if (pt) plotted.add(`${pt.x};${pt.y}`);
      if (pt && (c.op === "write" || c.op === "latex")) out.push({ op: "point", id: `${c.id}-pt`, plane: plane!, x: pt.x, y: pt.y, label: pt.name });
    });
    if (trigger && at < 0) out.push(planeCmd);
    list = out;

    // keep the state in step with what this list leaves on the board
    for (const c of list) {
      if (c.op === "erase") forget(c.target);
      else if (c.op === "plot") plot = true; // (in order: "erase all" + a new graph on one page leaves a graph)
      else if (c.op === "plane") {
        plane = c.id;
        if (!known.has(c.id)) known.set(c.id, c);
      }
      else if (isNumberline(c)) lines.set(c.id, local.get(c.id) ?? lines.get(c.id) ?? null);
      else if ((c.op === "write" || c.op === "latex") && (Y_AXIS.test(textOf(c)) || X_AXIS.test(textOf(c))) && textOf(c).length <= 24) axisLabels.add(c.id);
    }
    return list;
  };
}
