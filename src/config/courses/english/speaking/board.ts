// The speaking board: the tutor writes the key phrase in chalk, then shows WHERE to use it, one real-world case at a
// time (the "case card" reveal, docs/plan/speaking/scripts-report.md §Board):
//
//   ┌──────────────────────────────────────────────────────────┐
//   │ Nice to meet you!                          ← phrase (yellow)│
//   │ Tanishganimdan xursandman.                 ← meaning (blue) │
//   │ polite: anyone                             ← register + who │
//   │ ──────────────────────────────────────────────────────── │
//   │ ┌─────────┐  to: a teacher                                │
//   │ │ sketch  │  ✓ fits   /   x better:                       │
//   │ └─────────┘                                                │
//   │  school                                                    │
//   │ A: Nice to meet you, Ms. Brown!                            │
//   │ B: Nice to meet you too!                                   │
//   └──────────────────────────────────────────────────────────┘
//
// Only existing board ops (write, line, rect, circle, ellipse, arrow, tick, erase): no new op, no UI card. Coordinates
// are the 1000×620 authoring box of lesson scripts (SCRIPT_BOARD); a test keeps every stroke inside it.
import type { BoardCommand } from "@/lib/ai/schema";
import type { KeyPhrase, PlaceKind, UseCase } from "./schema";

const X0 = 40;
/** font px of the board sizes (src/lib/board/model.ts FONT_PX); a char is ~0.5 em wide */
const FS = { s: 44, m: 70 } as const;
const LINE = 1.2;
/** chars of one size-s line that fit from X0 (44 × 0.5 = 22 px per char) */
export const S_CHARS = 41;

/** board text = the chalk glyph set (printable ASCII): fold dashes and curly quotes, drop the rest */
export function chalkText(t: string): string {
  return t
    .replace(/[‘’ʻʼ`´]/g, "'")
    .replace(/[“”«»]/g, '"')
    .replace(/[—–−]/g, "-")
    .replace(/…/g, "...")
    .replace(/[^\x20-\x7E\n]/g, "")
    .trim();
}

/** greedy word wrap to `max` chars per line ("\n"-joined: the board's multi-line write) */
export function wrap(text: string, max: number): string {
  const lines: string[] = [];
  let cur = "";
  for (const w of text.split(/\s+/).filter(Boolean)) {
    if (!cur) cur = w;
    else if (cur.length + 1 + w.length <= max) cur += " " + w;
    else {
      lines.push(cur);
      cur = w;
    }
  }
  if (cur) lines.push(cur);
  return lines.join("\n");
}

/** height of a write at a size (same formula as the board's bbox) */
export function textHeight(text: string, size: keyof typeof FS): number {
  const n = text.split("\n").length;
  return FS[size] * 1.15 + (n - 1) * FS[size] * LINE;
}

const WHO: Record<UseCase["who"], string> = {
  friends: "a friend",
  family: "family",
  teacher: "a teacher",
  adult: "an adult",
  stranger: "a stranger",
  anyone: "anyone",
};
/** the label under a place sketch */
export const PLACE_LABEL: Record<PlaceKind, string> = {
  school: "school",
  home: "home",
  cafe: "cafe",
  shop: "shop",
  street: "street",
  phone: "phone call",
  online: "online",
  park: "park",
  airport: "airport",
  hotel: "hotel",
  landmark: "Registan",
  bus: "bus",
  sports: "sports",
  library: "library",
};

/** the sketch box (left of the case card) */
export const SKETCH = { w: 170, h: 130 } as const;

/**
 * A small chalk drawing of a place, inside a 170×130 box at (x, y). Ids are `${id}-1`, `${id}-2`…
 * Kept to 3–7 strokes so the reveal stays quick.
 */
export function placeSketch(place: PlaceKind, x: number, y: number, id: string): BoardCommand[] {
  let n = 0;
  const nid = () => `${id}-${++n}`;
  const L = (x1: number, y1: number, x2: number, y2: number): BoardCommand => ({ op: "line", id: nid(), from: [x + x1, y + y1], to: [x + x2, y + y2] });
  const R = (rx: number, ry: number, w: number, h: number): BoardCommand => ({ op: "rect", id: nid(), x: x + rx, y: y + ry, w, h });
  const C = (cx: number, cy: number, w: number, h: number): BoardCommand => ({ op: "circle", id: nid(), x: x + cx, y: y + cy, w, h });
  const E = (cx: number, cy: number, w: number, h: number): BoardCommand => ({ op: "ellipse", id: nid(), x: x + cx, y: y + cy, w, h });
  switch (place) {
    case "school": // building, roof, door, flag
      return [R(25, 50, 120, 75), L(15, 55, 85, 15), L(85, 15, 155, 55), R(72, 90, 26, 35), L(85, 15, 85, 0), L(85, 0, 110, 6)];
    case "home": // house + window + door
      return [R(35, 55, 100, 70), L(25, 60, 85, 15), L(85, 15, 145, 60), R(50, 70, 25, 22), R(95, 85, 25, 40)];
    case "cafe": // cup, handle, saucer, steam
      return [R(50, 50, 60, 55), C(108, 60, 28, 30), L(30, 115, 140, 115), L(65, 40, 72, 10), L(90, 40, 97, 10)];
    case "shop": // shop front with an awning
      return [R(20, 45, 130, 80), L(10, 45, 160, 45), L(20, 45, 30, 25), L(150, 45, 140, 25), L(30, 25, 140, 25), R(65, 75, 40, 50)];
    case "street": // a road in perspective + centre dashes
      return [L(10, 125, 70, 5), L(160, 125, 100, 5), L(85, 110, 85, 90), L(85, 70, 85, 52), L(85, 35, 85, 22)];
    case "phone": // a phone with a screen and a button, sound waves
      return [R(55, 5, 60, 118), R(63, 18, 44, 78), C(78, 102, 14, 14), L(130, 40, 140, 30), L(130, 60, 150, 60)];
    case "online": // a screen on a stand + a chat bubble
      return [R(15, 15, 110, 75), L(70, 90, 70, 110), L(45, 115, 95, 115), E(105, 0, 60, 40)];
    case "park": // a tree, the ground, a bench
      return [C(30, 5, 80, 70), L(70, 75, 70, 120), L(0, 120, 170, 120), L(115, 100, 165, 100), L(120, 100, 120, 120)];
    case "airport": // a plane: body, wings, tail
      return [E(10, 50, 150, 28), L(70, 55, 45, 10), L(95, 70, 60, 115), L(20, 55, 10, 30), L(0, 120, 170, 120)];
    case "hotel": // a tall building with windows
      return [R(45, 5, 80, 120), R(58, 20, 18, 16), R(94, 20, 18, 16), R(58, 50, 18, 16), R(94, 50, 18, 16), R(75, 88, 20, 37)];
    case "landmark": // a dome on a portal + two minarets (a Samarkand madrasa, drawn plainly)
      return [R(45, 55, 80, 70), E(55, 20, 60, 50), R(15, 25, 18, 100), R(137, 25, 18, 100), R(72, 85, 26, 40)];
    case "bus": // body, windows, wheels
      return [R(5, 30, 160, 70), L(5, 60, 165, 60), L(45, 30, 45, 60), L(85, 30, 85, 60), C(25, 90, 30, 30), C(115, 90, 30, 30)];
    case "sports": // a ball with seams + a goal
      return [C(10, 50, 70, 70), L(20, 75, 70, 95), L(45, 52, 45, 118), R(100, 30, 65, 90), L(100, 30, 165, 120)];
    case "library": // a shelf of books
      return [L(10, 120, 160, 120), R(20, 40, 22, 80), R(45, 25, 22, 95), R(70, 50, 22, 70), L(100, 120, 135, 35), L(122, 120, 157, 35)];
  }
}

/** the phrase line's id; its other lines are `ph-uz`, `ph-reg`, `ph-line`. A lesson prefixes them per phrase (`p1-ph`). */
export const PHRASE_ID = "ph";

export interface PhraseCard {
  /** the phrase + its meaning + register line (after an erase of the whole board) */
  chalk: BoardCommand[];
  /** where the case cards start (below the divider, with room for the case arrow) */
  caseTop: number;
  /** the room between the divider and `caseTop` (the case arrow's height) */
  arrowGap: number;
}

/**
 * Room between the phrase card's divider and a case card: the case arrow lives here, pointing down at the sketch. It
 * never crosses the phrase lines (the Uzbek line can run the whole board width, so there is no way round them).
 */
export const ARROW_GAP = 46;
/**
 * The lowest the speaking board writes (flat y). Below it, the left of the board is at the tutor's head and hands when he
 * stands at the front on a phone: the stage then moves him left to clear the chalk, past the screen edge (8 Dec, cut in
 * half on phones). src/components/stage/tutorChalk.test.ts checks every unit.
 */
export const BOARD_BOTTOM = 580;
/** a case card's height below its top: sketch, its name, A line, B line */
const CASE_H = SKETCH.h + 8 + 3 * textHeight("x", "s") + 12;

/** size of the phrase line: big (m) when it fits one line, else s */
export function phraseSize(en: string): "m" | "s" {
  return en.length * FS.m * 0.5 <= 1000 - 2 * X0 ? "m" : "s";
}

/**
 * The phrase card: erase all → phrase (yellow) → Uzbek meaning (blue) → "register: who" → a divider line. `key` = the
 * phrase's prefix ("p1-"): board ids are unique within a lesson, so a card never reuses an id still wiping out from the
 * previous phrase (the board keys its elements by id: a repeat drew two elements with the same React key).
 */
export function phraseCard(p: KeyPhrase, key = ""): PhraseCard {
  const size = phraseSize(p.en);
  const en = size === "m" ? chalkText(p.en) : wrap(chalkText(p.en), S_CHARS);
  let y = 22;
  const chalk: BoardCommand[] = [{ op: "erase", target: "all" }, { op: "write", id: `${key}${PHRASE_ID}`, x: X0, y, text: en, size, color: "yellow" }];
  y += textHeight(en, size) + 8;
  const uz = wrap(chalkText(p.uz), S_CHARS);
  chalk.push({ op: "write", id: `${key}ph-uz`, x: X0, y, text: uz, size: "s", color: "blue" });
  y += textHeight(uz, "s") + 4;
  const reg = `${p.register}: ${p.audience.map((a) => (a === "anyone" ? "anyone" : a)).join(", ")}`;
  chalk.push({ op: "write", id: `${key}ph-reg`, x: X0, y, text: chalkText(reg).slice(0, S_CHARS), size: "s", color: "ink" });
  y += textHeight("x", "s") + 10;
  chalk.push({ op: "line", id: `${key}ph-line`, from: [X0 - 10, y], to: [960, y] });
  // a long phrase card (wrapped Uzbek line) leaves less room: the arrow gets shorter, the cards stay on the board
  const arrowGap = Math.max(18, Math.min(ARROW_GAP, Math.floor(BOARD_BOTTOM - y - CASE_H)));
  return { chalk, caseTop: Math.round(y + arrowGap), arrowGap };
}

/**
 * ids drawn by one case card (so the next card can erase them). `key` = the phrase's prefix ("p1-"): every phrase
 * draws its own ids, so a card never reuses the id of one still wiping out from the previous phrase.
 */
export function caseIds(n: number, place: PlaceKind, key = ""): string[] {
  const c = `${key}c${n}`;
  const k = placeSketch(place, 0, 0, `${c}-s`).length;
  return [...Array.from({ length: k }, (_, i) => `${c}-s-${i + 1}`), `${c}-place`, `${c}-arrow`, `${c}-who`, `${c}-mark`, `${c}-fit`, `${c}-a`, `${c}-b`];
}

/**
 * One case card at `top` (n = 1-based case number). Erases the previous card's ids first (`prev`), then: sketch of the
 * place + its name, an arrow from under the phrase card down to the sketch, "to: <who>", a ✓ (fits) or a red x (better line below),
 * and the A/B mini dialogue (A = what you say, white; B = the reply, blue).
 */
export function caseCard(c: UseCase, n: number, top: number, prev: { n: number; place: PlaceKind } | null, key = "", gap = ARROW_GAP): BoardCommand[] {
  const out: BoardCommand[] = prev ? caseIds(prev.n, prev.place, key).map((target): BoardCommand => ({ op: "erase", target })) : [];
  const id = `${key}c${n}`;
  const sx = X0;
  out.push(...placeSketch(c.place, sx, top, `${id}-s`));
  out.push({ op: "write", id: `${id}-place`, x: sx, y: top + SKETCH.h + 8, text: PLACE_LABEL[c.place], size: "s", color: "ink" });
  // the phrase → this place: down from just under the divider to the top of the sketch (in the gap, over no text)
  const ax = sx + SKETCH.w / 2;
  const h = Math.max(10, gap - 12);
  out.push({ op: "arrow", id: `${id}-arrow`, from: [ax + 26 + (ARROW_GAP - gap), top - 6 - h], to: [ax, top - 6], bend: -10, color: "yellow" });
  const rx = sx + SKETCH.w + 40;
  out.push({ op: "write", id: `${id}-who`, x: rx, y: top + 4, text: `to: ${WHO[c.who]}`, size: "s", color: "ink" });
  if (c.fit === "fits") {
    out.push({ op: "tick", id: `${id}-mark`, x: rx, y: top + 100, color: "green" });
    out.push({ op: "write", id: `${id}-fit`, x: rx + 60, y: top + 62, text: "yes, say it here", size: "s", color: "green" });
  } else {
    out.push({ op: "write", id: `${id}-mark`, x: rx, y: top + 58, text: "x", size: "s", color: "red" });
    out.push({ op: "write", id: `${id}-fit`, x: rx + 60, y: top + 62, text: "here, better say:", size: "s", color: "orange" });
  }
  const ay = top + SKETCH.h + 8 + textHeight("x", "s") + 6;
  out.push({ op: "write", id: `${id}-a`, x: X0, y: ay, text: `A: ${chalkText(c.say)}`, size: "s", color: c.fit === "fits" ? "ink" : "orange" });
  out.push({ op: "write", id: `${id}-b`, x: X0, y: ay + textHeight("x", "s") + 6, text: `B: ${chalkText(c.reply)}`, size: "s", color: "blue" });
  return out;
}
