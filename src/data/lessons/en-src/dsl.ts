// Authoring helper for the English lesson scripts (not shipped to the app: build.test.ts turns the sources in ./lessons
// into src/data/lessons/en-*.json and keeps the two in sync).
// Lays the chalk out on the board grid (left column = main work, right column behind a divider = yellow notes),
// measuring the real handwriting so nothing overlaps.
import { rngFrom, strokesFor } from "@/components/board/handwriting";
import type { BoardCommand, Color } from "@/lib/ai/schema";

export type En = [word: string, say: string][];
type Size = "s" | "m" | "l";

const SEEDS = [1, 7, 42];
export function measure(cmd: BoardCommand): { x1: number; y1: number; x2: number; y2: number } {
  let b = { x1: Infinity, y1: Infinity, x2: -Infinity, y2: -Infinity };
  for (const s of SEEDS)
    for (const st of strokesFor(cmd as never, rngFrom(s)))
      for (const [x, y] of st.pts) b = { x1: Math.min(b.x1, x), y1: Math.min(b.y1, y), x2: Math.max(b.x2, x), y2: Math.max(b.y2, y) };
  return b;
}
const textBox = (text: string, size: Size, x = 0, y = 0) => measure({ op: "write", id: "m", x, y, text, size } as BoardCommand);

const TOP = 16;
const GAP = { s: 8, m: 10, l: 12 };
const BOTTOM = 616;
const LEFT = 24;

export class Board {
  y = TOP;
  ny = TOP + 8;
  div: number;
  rows = new Map<string, { x: number; y: number; size: Size }>();
  notes: BoardCommand[] = [];
  firstAns = true;
  n = 0;
  constructor(div = 600) {
    this.div = div;
  }
  private fitLeft(text: string, size: Size, x: number, y: number) {
    const b = textBox(text, size, x, y);
    if (b.x2 > this.div - 14) throw new Error(`row "${text}" (${size}) is too wide: right edge ${Math.round(b.x2)} > ${this.div - 14}`);
    if (b.y2 > BOTTOM) throw new Error(`row "${text}" falls off the board (bottom ${Math.round(b.y2)}): wipe first`);
    return b;
  }
  /** the divider (call once at the start and after every wipe) */
  divider(): BoardCommand {
    return { op: "divider", id: "div", x: this.div } as BoardCommand;
  }
  /** next row of the left column */
  row(text: string, opts: { size?: Size; color?: Color; id?: string; indent?: number } = {}): BoardCommand {
    const x = LEFT + (opts.indent ?? 0);
    const size = opts.size ?? (textBox(text, "m", x, 0).x2 <= this.div - 14 ? "m" : "s");
    const id = opts.id ?? `r${++this.n}`;
    const full = textBox("Hlyg‘" + text, size, x, 0); // full line height: caps, ascenders, descenders
    const y = Math.ceil(Math.max(this.y - Math.min(0, full.y1) + 2, 6));
    this.fitLeft(text, size, x, y);
    const fb = textBox("Hlyg‘" + text, size, 0, y);
    if (fb.y2 > BOTTOM) throw new Error(`row "${text}" falls off the board (bottom ${Math.round(fb.y2)}): wipe first`);
    this.y = fb.y2 + GAP[size];
    this.rows.set(id, { x, y, size });
    return { op: "write", id, x, y, text, size, ...(opts.color ? { color: opts.color } : {}) } as BoardCommand;
  }
  /** skip some vertical space */
  space(px: number): BoardCommand[] {
    this.y += px;
    return [];
  }
  /** rewrite an existing row (same place), e.g. the solved sentence in green + a tick after it */
  redo(id: string, text: string, opts: { color?: Color; tick?: boolean } = {}): BoardCommand[] {
    const r = this.rows.get(id);
    if (!r) throw new Error(`no row ${id}`);
    const b = this.fitLeft(text, r.size, r.x, r.y);
    const out: BoardCommand[] = [{ op: "write", id, x: r.x, y: r.y, text, size: r.size, ...(opts.color ? { color: opts.color } : {}) } as BoardCommand];
    if (opts.tick) out.push(this.tickAfter(id, b));
    return out;
  }
  private tickAfter(id: string, b: { x2: number; y1: number; y2: number }): BoardCommand {
    const x = Math.min(b.x2 + 14, this.div - 60);
    return { op: "tick", id: `${id}-ok`, x: Math.round(x), y: Math.round(b.y1 + (b.y2 - b.y1) * 0.5) } as BoardCommand;
  }
  /**
   * rewrite row `id` as: before + ANSWER (yellow, circled) + after, and a tick at the end.
   * The first answer of a lesson gets the ids ans / ring (the tests look for them).
   */
  answer(id: string, before: string, ans: string, after = ""): BoardCommand[] {
    const r = this.rows.get(id);
    if (!r) throw new Error(`no row ${id}`);
    const out: BoardCommand[] = [];
    let x = r.x;
    if (before) {
      const b = this.fitLeft(before, r.size, x, r.y);
      out.push({ op: "write", id, x, y: r.y, text: before, size: r.size } as BoardCommand);
      x = b.x2 + 26;
    } else {
      out.push({ op: "erase", target: id } as BoardCommand);
      const t0 = textBox(ans, r.size, 0, r.y);
      x = r.x + Math.ceil(0.225 * (t0.x2 - t0.x1) + 15) + 8; // room for the ring on the left
    }
    const ansId = this.firstAns ? "ans" : `${id}-ans`;
    const ringId = this.firstAns ? "ring" : `${id}-ring`;
    this.firstAns = false;
    const ab = this.fitLeft(ans, r.size, x, r.y);
    out.push({ op: "write", id: ansId, x: Math.round(x), y: r.y, text: ans, size: r.size, color: "yellow" } as BoardCommand);
    const tw = ab.x2 - ab.x1, th = ab.y2 - ab.y1;
    const w = Math.round(tw * 1.45 + 30), h = Math.round(th * 1.15 + 8);
    const cx = (ab.x1 + ab.x2) / 2, cy = (ab.y1 + ab.y2) / 2;
    out.push({ op: "ellipse", id: ringId, x: Math.round(cx - w / 2), y: Math.round(cy - h / 2), w, h, color: "yellow" } as BoardCommand);
    // the tick sits next to the ring (the board monitor wants it within reach of the circled answer)
    const ringRight = cx + w / 2, ringTop = cy - h / 2;
    if (!after) {
      out.push(this.tickAfter(id, { ...ab, x2: ringRight - 6 }));
    } else {
      const gapX = Math.round(ringRight + 60);
      const fits = textBox(after, r.size, gapX, r.y).x2 <= this.div - 14;
      if (fits) out.push(this.tickAfter(id, { ...ab, x2: ringRight - 6 }));
      else out.push({ op: "tick", id: `${id}-ok`, x: Math.round(ringRight - 24), y: Math.round(ringTop + 4) } as BoardCommand);
      const ax = fits ? gapX : Math.round(ringRight + 10);
      this.fitLeft(after, r.size, ax, r.y);
      out.push({ op: "write", id: `${id}-end`, x: ax, y: r.y, text: after, size: r.size } as BoardCommand);
    }
    return out;
  }
  /** next yellow note in the right column */
  note(text: string, id?: string): BoardCommand {
    const x = this.div + 14;
    const b0 = textBox(text, "s", x, 0);
    const y = Math.round(Math.max(this.ny - Math.min(0, b0.y1) + 2, 8));
    const b = textBox(text, "s", x, y);
    if (b.x2 > 995) throw new Error(`note "${text}" is too wide: ${Math.round(b.x2)}`);
    if (b.y2 > BOTTOM) throw new Error(`note "${text}" falls off the board`);
    this.ny = b.y2 + 10;
    const cmd = { op: "write", id: id ?? `n${++this.n}`, x, y, text, size: "s", color: "yellow" } as BoardCommand;
    this.notes.push(cmd);
    return cmd;
  }
  /**
   * wipe the board. keepNotes: wipe only the working area (erase "work", board/model.ts) — the divider and the notes
   * stay where they are, nothing is written again; without it the whole board goes and a fresh divider is drawn.
   */
  wipe(opts: { keepNotes?: boolean } = {}): BoardCommand[] {
    this.y = TOP;
    this.rows.clear();
    if (opts.keepNotes) return [{ op: "erase", target: "work" } as BoardCommand];
    this.notes = [];
    this.ny = TOP + 8;
    return [{ op: "erase", target: "all" } as BoardCommand, this.divider()];
  }
  /** free the right column (keeps the left) */
  clearNotes(): BoardCommand[] {
    const out = this.notes.map((n) => ({ op: "erase", target: (n as { id: string }).id }) as BoardCommand);
    this.notes = [];
    this.ny = TOP + 8;
    return out;
  }
}

// ── steps ──────────────────────────────────────────────────────────────────
type Emotion = "neutral" | "happy" | "thinking" | "excited" | "encouraging";
type Gesture = "wave" | "point" | "thumbsUp" | "cheer" | "think" | "nod" | "shake" | "shrug" | "celebrate" | "encourage";
const en = (e?: En) => (e && e.length ? { english: e.map(([word, say]) => ({ word, say })) } : {});
const flat = (c: (BoardCommand | BoardCommand[])[]) => c.flat();

export function say(id: string, text: string, o: { emotion?: Emotion; gesture?: Gesture; look?: "learner" | "board"; chalk?: (BoardCommand | BoardCommand[])[]; en?: En } = {}) {
  const chalk = o.chalk ? flat(o.chalk) : [];
  return {
    kind: "say" as const,
    id,
    text,
    emotion: o.emotion ?? "neutral",
    ...(o.gesture ? { gesture: o.gesture } : {}),
    look: o.look ?? (chalk.length ? "board" : "learner"),
    ...(chalk.length ? { chalk } : {}),
    ...en(o.en),
  };
}
export function write(id: string, text: string | null, chalk: (BoardCommand | BoardCommand[])[], e?: En) {
  return { kind: "write" as const, id, ...(text ? { text } : {}), chalk: flat(chalk), ...en(e) };
}
export interface AskOpts {
  text: string;
  answer: string;
  choices: [string, string, string];
  prompt?: string;
  skills: string[];
  hints: string[];
  right: string;
  wrong: string;
  d: [answer: string, misconception: string, feedback: string][];
  en?: En;
  kind?: "choice" | "number";
}
export function ask(id: string, o: AskOpts) {
  return {
    kind: "ask" as const,
    id,
    text: o.text,
    expect: { kind: o.kind ?? "choice", answer: o.answer, choices: o.choices, ...(o.prompt ? { prompt: o.prompt } : {}) },
    answerMode: "choice",
    skills: o.skills,
    hints: o.hints,
    right: o.right,
    wrong: o.wrong,
    distractors: o.d.map(([answer, misconception, feedback]) => ({ answer, misconception, feedback })),
    ...en(o.en),
  };
}

// ── JSON formatting like the existing lesson files ─────────────────────────
export function fmt(v: unknown, ind = 0, width = 140): string {
  const pad = " ".repeat(ind);
  const one = inline(v);
  if (one.length + ind <= width && (typeof v !== "object" || v === null || isShallow(v))) return one;
  if (Array.isArray(v)) return "[\n" + v.map((x) => pad + "  " + fmt(x, ind + 2, width)).join(",\n") + "\n" + pad + "]";
  if (v && typeof v === "object")
    return (
      "{\n" +
      Object.entries(v)
        .map(([k, x]) => `${pad}  ${JSON.stringify(k)}: ${fmt(x, ind + 2, width).replace(/^\s+/, "")}`)
        .join(",\n") +
      "\n" + pad + "}"
    );
  return one;
}
function isShallow(v: object): boolean {
  const vals = Array.isArray(v) ? v : Object.values(v);
  return vals.every((x) => typeof x !== "object" || x === null || (isShallowLeaf(x as object)));
}
const isShallowLeaf = (v: object): boolean => (Array.isArray(v) ? v : Object.values(v)).every((x) => typeof x !== "object" || x === null || isShallowLeaf(x as object));
function inline(v: unknown): string {
  if (Array.isArray(v)) return "[" + v.map(inline).join(", ") + "]";
  if (v && typeof v === "object") return "{ " + Object.entries(v).map(([k, x]) => `${JSON.stringify(k)}: ${inline(x)}`).join(", ") + " }";
  return JSON.stringify(v);
}
