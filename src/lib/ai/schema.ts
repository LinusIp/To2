// The LLM contract (CLAUDE.md §4/§5). Every LLM output is validated here.
// Parsing is lenient where it is safe (unknown ops dropped, bad colours → default),
// strict where it matters (say text, segment type, answers).
import { z } from "zod";

export const COLORS = ["ink", "blue", "red", "green", "orange", "purple", "yellow"] as const;
export type Color = (typeof COLORS)[number];

const color = z
  .string()
  .transform((s) => s.toLowerCase())
  .pipe(z.enum(COLORS))
  .optional()
  .catch(undefined);

const num = z.coerce.number().refine(Number.isFinite, "not a number");
const point = z.tuple([num, num]);
const size = z.enum(["s", "m", "l"]).optional().catch(undefined);
const id = z.coerce.string().min(1).max(64);
/** Relative placement (resolved by src/lib/board/layout.ts) — the LLM can say WHERE in words instead of guessing x/y. */
export const Place = z
  .object({
    row: z.enum(["next", "same"]).optional().catch(undefined),
    rightOf: z.coerce.string().max(64).optional().catch(undefined),
    leftOf: z.coerce.string().max(64).optional().catch(undefined),
    below: z.coerce.string().max(64).optional().catch(undefined),
    above: z.coerce.string().max(64).optional().catch(undefined),
  })
  .optional()
  .catch(undefined);
export type Place = z.infer<typeof Place>;
const place = Place;

export const WriteCmd = z.object({ op: z.literal("write"), id, place, x: num, y: num, text: z.coerce.string().max(200), size, color });
export const LatexCmd = z.object({ op: z.literal("latex"), id, place, x: num, y: num, tex: z.coerce.string().max(300), size, color });
export const LineCmd = z.object({ op: z.literal("line"), id, from: point, to: point, color, arrow: z.boolean().optional().catch(undefined) });
export const ShapeCmd = z.object({
  op: z.enum(["rect", "circle", "ellipse"]),
  id,
  place,
  x: num,
  y: num,
  w: num,
  h: num,
  color,
  fill: color,
});
export const NumberLineCmd = z.object({
  op: z.literal("numberline"),
  id,
  place,
  x: num,
  y: num,
  w: num,
  min: num,
  max: num,
  marks: z.array(num).max(20).optional().catch(undefined),
});
export const FractionBarCmd = z.object({
  op: z.literal("fractionbar"),
  id,
  place,
  x: num,
  y: num,
  w: num,
  h: num.optional().catch(undefined),
  parts: z.coerce.number().int().min(1).max(24),
  filled: z.coerce.number().int().min(0).max(24),
  color,
  label: z.coerce.string().max(20).optional().catch(undefined),
});
export const PlotCmd = z.object({
  op: z.literal("plot"),
  id,
  place,
  x: num,
  y: num,
  w: num,
  h: num,
  fn: z.coerce.string().max(80),
  xRange: point,
  yRange: point,
  color,
});
/**
 * Coordinate plane (owner's bug, 7 Dec 2026: the LLM drew the Y axis as a second horizontal number line).
 * A real plane: horizontal x axis, VERTICAL y axis, arrows, ticks, labels once, "0" at the origin, optional grid.
 */
export const PlaneCmd = z.object({
  op: z.literal("plane"),
  id,
  place,
  x: num,
  y: num,
  w: num.optional().catch(undefined),
  h: num.optional().catch(undefined),
  xRange: point.optional().catch(undefined),
  yRange: point.optional().catch(undefined),
  /** faint unit grid — off by default: every grid line is chalk at hand speed (~13 s for −5…5) */
  grid: z.boolean().optional().catch(undefined),
});
/**
 * A point ON a plane: `x`,`y` are MATH coordinates (A(2; 3) → x 2, y 3), not board pixels. `plane` = the plane's id
 * (default: the last plane on the board). The board model resolves it to `at` (board px) when it is drawn.
 */
export const PointCmd = z.object({
  op: z.literal("point"),
  id,
  plane: z.coerce.string().max(64).optional().catch(undefined),
  x: num,
  y: num,
  label: z.coerce.string().max(12).optional().catch(undefined),
  /** dashed guides to both axes (default true) */
  guides: z.boolean().optional().catch(undefined),
  color,
  /** resolved board position (set by the board model, never by the LLM) */
  at: point.optional().catch(undefined),
  /** resolved plane axes for the guides and the label side (set by the board model) */
  guide: z.object({ ox: num, oy: num, right: num }).optional().catch(undefined),
});
// §5b handwriting extras
const pointOrId = z.union([point, id]);
export const ArrowCmd = z.object({ op: z.literal("arrow"), id, from: pointOrId, to: pointOrId, bend: num.optional().catch(undefined), color });
export const TickCmd = z.object({ op: z.literal("tick"), id, x: num, y: num, color });
export const DividerCmd = z.object({ op: z.literal("divider"), id, x: num });
export const StrikeCmd = z.object({ op: z.literal("strike"), id, target: id, color, from: point.optional(), to: point.optional() });
export const HighlightCmd = z.object({ op: z.literal("highlight"), target: id, color });
export const EraseCmd = z.object({ op: z.literal("erase"), target: id });
export const PauseCmd = z.object({ op: z.literal("pause"), ms: z.coerce.number().min(0).max(5000) });

export const BoardCommand = z.discriminatedUnion("op", [
  WriteCmd,
  LatexCmd,
  LineCmd,
  ShapeCmd,
  NumberLineCmd,
  FractionBarCmd,
  PlotCmd,
  PlaneCmd,
  PointCmd,
  ArrowCmd,
  TickCmd,
  DividerCmd,
  StrikeCmd,
  HighlightCmd,
  EraseCmd,
  PauseCmd,
]);
export type BoardCommand = z.infer<typeof BoardCommand>;
export type DrawCommand = Exclude<BoardCommand, { op: "highlight" | "erase" | "pause" }>;

const KNOWN_OPS = new Set([
  "write", "latex", "line", "rect", "circle", "ellipse", "numberline", "fractionbar", "plot", "highlight", "erase", "pause",
  "arrow", "tick", "divider", "strike", "plane", "point",
]);

const PLACE_OPS = new Set(["write", "latex", "rect", "circle", "ellipse", "numberline", "fractionbar", "plot", "plane"]);
let autoId = 0;
/** Normalise aliases before validation: wipe→erase, circle{target}→highlight, auto ids. */
function normalize(c: unknown): unknown {
  if (!c || typeof c !== "object") return c;
  const o = { ...(c as Record<string, unknown>) };
  if (o.op === "wipe") return { op: "erase", target: typeof o.target === "string" ? o.target : "all" };
  if (o.op === "circle" && typeof o.target === "string" && o.w === undefined) return { op: "highlight", target: o.target, color: o.color };
  if ((o.op === "tick" || o.op === "divider" || o.op === "arrow") && o.id === undefined) o.id = `${o.op}${++autoId}`;
  if (o.op === "strike" && o.id === undefined) o.id = `strike-${String(o.target)}`;
  // aliases the LLM is likely to use for a coordinate plane / a plotted point
  if (o.op === "axes" || o.op === "coordplane" || o.op === "coords" || o.op === "grid") o.op = "plane";
  if (o.op === "dot") o.op = "point";
  if (o.op === "point") {
    if (o.id === undefined) o.id = `pt${++autoId}`;
    // "plane" may come as "on"/"target"; a label may come as "text"/"name"
    if (o.plane === undefined && typeof (o.on ?? o.target) === "string") o.plane = o.on ?? o.target;
    if (o.label === undefined && typeof (o.text ?? o.name) === "string") o.label = o.text ?? o.name;
    // the LLM may give the point as at:[2,3]/coords:[2,3]/p:[2,3] — math coordinates; `at` is ours (board px)
    for (const k of ["coords", "xy", "p", "at"] as const) {
      const v = o[k];
      if (Array.isArray(v) && v.length === 2 && o.x === undefined && o.y === undefined) {
        o.x = v[0];
        o.y = v[1];
      }
    }
    delete o.at;
    delete o.guide;
  }
  // a plane without a position goes on a new row (the server layout finds the room)
  if (o.op === "plane" && o.place === undefined && (o.x === undefined || o.y === undefined)) o.place = { row: "next" };
  // relative placement: accept place:"next", or the keys at the top level; x/y then become placeholders
  if (typeof o.place === "string") o.place = o.place === "same" ? { row: "same" } : { row: "next" };
  for (const k of ["row", "rightOf", "leftOf", "below", "above"] as const) {
    if (o[k] !== undefined && PLACE_OPS.has(String(o.op))) {
      o.place = { ...((o.place as object) ?? {}), [k]: o[k] };
      delete o[k];
    }
  }
  if (o.place && typeof o.place === "object" && PLACE_OPS.has(String(o.op))) {
    if (o.x === undefined) o.x = 0;
    if (o.y === undefined) o.y = 0;
  } else delete o.place;
  return o;
}

/** Parse a list of raw commands, dropping (and logging) unknown or invalid ones. Never throws. */
export function parseBoard(raw: unknown): BoardCommand[] {
  if (!Array.isArray(raw)) return [];
  const out: BoardCommand[] = [];
  for (const c0 of raw) {
    const c = normalize(c0);
    const op = (c as { op?: unknown })?.op;
    if (typeof op !== "string" || !KNOWN_OPS.has(op)) {
      console.warn("[board] unknown op ignored:", op);
      continue;
    }
    const r = BoardCommand.safeParse(c);
    if (r.success) out.push(r.data);
    else console.warn("[board] invalid command ignored:", op, r.error.issues[0]?.message);
  }
  return out;
}

export const SEGMENT_TYPES = ["explain", "ask", "hint", "praise", "check"] as const;
export const EMOTIONS = ["neutral", "happy", "thinking", "excited", "encouraging"] as const;
export type Emotion = (typeof EMOTIONS)[number];

export const Expect = z.object({
  /** "phrase" = an English line the learner SAYS (speaking lessons): loose word match, see checker.ts */
  kind: z.enum(["number", "fraction", "expression", "choice", "phrase"]),
  answer: z.coerce.string().min(1).max(60),
  choices: z.array(z.coerce.string().max(60)).max(6).optional(),
  /** Optional UI hint, e.g. "1/3 = ?/6" shown next to the input. */
  prompt: z.coerce.string().max(60).optional(),
  /** "phrase" only: other accepted answers (core words; the learner's words must contain one of them in order) */
  accept: z.array(z.coerce.string().min(1).max(80)).max(24).optional(),
});
export type Expect = z.infer<typeof Expect>;

export const LessonSegment = z.object({
  id: z.coerce.string().min(1).max(64),
  type: z.enum(SEGMENT_TYPES),
  layer: z.enum(["main", "note"]).optional().catch(undefined),
  say: z.string().min(1).max(400),
  emotion: z.enum(EMOTIONS).catch("neutral"),
  board: z.unknown().transform(parseBoard),
  expect: Expect.optional(),
});
export type LessonSegment = z.infer<typeof LessonSegment>;

export const LessonSegments = z.array(LessonSegment).min(1).max(12);

/** Find a JSON array/object inside an LLM reply (handles ```json fences and chatter). */
export function extractJson(text: string): unknown {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const body = (fenced ? fenced[1] : text).trim();
  try {
    return JSON.parse(body);
  } catch {
    const start = body.search(/[[{]/);
    const endA = body.lastIndexOf("]");
    const endO = body.lastIndexOf("}");
    const end = Math.max(endA, endO);
    if (start >= 0 && end > start) return JSON.parse(body.slice(start, end + 1));
    throw new Error("no JSON found");
  }
}

/** Validate an LLM reply into segments. Accepts an array or {segments:[...]}. */
export function parseSegments(text: string): { ok: true; segments: LessonSegment[] } | { ok: false; error: string } {
  let data: unknown;
  try {
    data = extractJson(text);
  } catch (e) {
    return { ok: false, error: "Javob JSON emas: " + (e as Error).message };
  }
  if (data && !Array.isArray(data) && typeof data === "object") {
    const o = data as Record<string, unknown>;
    data = Array.isArray(o.segments) ? o.segments : [o];
  }
  // Fill missing ids so a sloppy-but-usable reply is not thrown away.
  if (Array.isArray(data)) {
    data = data.map((s, i) => (s && typeof s === "object" && !("id" in s) ? { ...s, id: `s${i + 1}` } : s));
  }
  const r = LessonSegments.safeParse(data);
  if (!r.success) {
    const iss = r.error.issues[0];
    return { ok: false, error: `${iss?.path.join(".")}: ${iss?.message}` };
  }
  // `ask` must carry an answer; otherwise downgrade to explain.
  const segments = r.data.map((s) => (s.type === "ask" && !s.expect ? { ...s, type: "explain" as const } : s));
  return { ok: true, segments };
}
