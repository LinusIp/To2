// Lesson check (board monitor, 7 Dec 2026, owner: "it need to recheck all lessons"): plays a lesson script step by
// step through the board model — exactly what the runner draws — and checks the board AFTER EVERY STEP:
//   - the layout audit (audit.ts): off the board, writing on writing, across the side-calculation divider, squeezed /
//     doubly-labelled number lines, a y axis drawn as a number line;
//   - the maths written on the board: every "a = b" whose sides are plain arithmetic is evaluated (mathjs, exact
//     fractions); a line the tutor crosses out on purpose (self-correction, CLAUDE.md §5b) is skipped;
//   - small writing: text written below size "m" that is long (hard to read on a 390-px phone);
//   - the final answer: circled (an ellipse around yellow writing) with a green tick next to it.
// And at every step, one live answer (Bug 2) is placed on that board the way the runner does (answerPlace.ts).
// Pure (no DOM): lessonCheck.test.ts runs it over every bundled lesson; scripts/board-monitor-shots.mjs renders it.
import { create, all } from "mathjs";
import type { BoardCommand, DrawCommand } from "@/lib/ai/schema";
import type { LessonScript, Step } from "@/lib/lesson/script";
import { auditPage, type BoardIssue } from "./audit";
import { placeAnswerChalk, type AnswerWipe } from "./answerPlace";
import { measure, segBoxDist, type Box } from "./layout";
import { applyAll, applyCommand, emptyBoard, type BoardEl, type BoardState } from "./model";

const math = create(all, { number: "Fraction" });
/** chalk keeps this far from the board's edge (board px) */
const EDGE = 8;

export interface StepCheck {
  /** 0-based step index */
  i: number;
  id: string;
  kind: Step["kind"];
  /** the board after this step (main layer) */
  els: BoardEl[];
  /** this step drew or erased something */
  changed: boolean;
  /** issues that first appear at this step */
  issues: string[];
  /** a live answer asked right after this step: where it went */
  answer: { wipe: AnswerWipe; els: BoardEl[]; issues: string[] };
}

export interface LessonCheck {
  id: string;
  steps: StepCheck[];
  issues: string[];
  /** the final answer is circled (ellipse around yellow writing) and ticked */
  finalCircled: boolean;
  finalTicked: boolean;
  /** live answers: how many steps had room beside the lesson / needed the lesson wiped / the whole board */
  answers: Record<AnswerWipe, number>;
}

const chalkOf = (s: Step): BoardCommand[] => (s.kind === "say" ? (s.chalk ?? []) : s.kind === "write" ? s.chalk : []);
const overlaps = (a: Box, b: Box) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
const center = (b: Box) => [b.x + b.w / 2, b.y + b.h / 2] as const;
const within = (p: readonly [number, number], b: Box, pad = 0) => p[0] > b.x - pad && p[0] < b.x + b.w + pad && p[1] > b.y - pad && p[1] < b.y + b.h + pad;

/** a side of an equation as plain arithmetic for mathjs, or null (words, units, variables, percent) */
function arith(side: string): string | null {
  let t = side.trim().replace(/−/g, "-").replace(/[×·]/g, "*").replace(/:/g, "/").replace(/(\d),(\d)/g, "$1.$2");
  t = t.replace(/(\d)\s+(\d{3})(?!\d)/g, "$1$2"); // "12 500" = 12500
  if (!t || /[^0-9+\-*/().\s]/.test(t) || !/\d/.test(t)) return null;
  return t;
}

/** "1/2 + 1/3 = 3/6 + 2/6 = 5/6": every neighbouring pair of plain-arithmetic sides must be equal */
export function wrongMaths(text: string): string | null {
  for (const line of text.split("\n")) {
    const sides = line.split("=");
    if (sides.length < 2) continue;
    for (let k = 0; k + 1 < sides.length; k++) {
      const a = arith(sides[k]);
      const b = arith(sides[k + 1]);
      if (!a || !b) continue;
      try {
        if (!math.equal(math.evaluate(a), math.evaluate(b))) return `"${line.trim()}": ${sides[k].trim()} ≠ ${sides[k + 1].trim()}`;
      } catch {
        /* not an expression after all */
      }
    }
  }
  return null;
}

/** the answer a learner asks for mid-lesson, as the route lays it out (two short lines, full size) */
export const TYPICAL_ANSWER: BoardCommand[][] = [
  [{ op: "write", id: "ans1", x: 50, y: 122, text: "bir xil bo'lak = oson", color: "orange" }],
  [{ op: "write", id: "ans2", x: 50, y: 214, text: "6 : 2 = 3", color: "orange" }],
];

function placeAnswer(state: BoardState): StepCheck["answer"] {
  let st: BoardState = { ...state, notesOnBoard: true };
  let worst: AnswerWipe = "none";
  for (const [k, chalk] of TYPICAL_ANSWER.entries()) {
    const r = placeAnswerChalk(chalk, st, TYPICAL_ANSWER.slice(k + 1));
    if (r.wipe === "all" || (r.wipe === "main" && worst === "none")) worst = r.wipe;
    if (r.wipe === "main") st = { ...st, els: st.els.filter((e) => e.layer === "note") };
    if (r.wipe === "all") st = { ...st, els: [] };
    st = applyAll(st, r.cmds, "note");
  }
  const issues: string[] = [];
  const main = st.els.filter((e) => e.layer === "main").map((e) => measure(e.cmd));
  for (const n of st.els.filter((e) => e.layer === "note")) {
    const b = measure(n.cmd);
    if (b.x < 0 || b.y < 0 || b.x + b.w > 1000 || b.y + b.h > 625) issues.push(`answer ${n.id} off the board`);
    if (main.some((m) => overlaps(b, m))) issues.push(`answer ${n.id} on the lesson's writing`);
  }
  return { wipe: worst, els: st.els, issues };
}

export function checkLesson(script: LessonScript): LessonCheck {
  let state = emptyBoard();
  const seen = new Set<string>();
  const struck = new Set<string>();
  for (const s of script.steps) for (const c of chalkOf(s)) if (c.op === "strike") struck.add(c.target);
  const steps: StepCheck[] = [];
  const all: string[] = [];
  const answers: Record<AnswerWipe, number> = { none: 0, main: 0, all: 0 };
  let page = 0;
  script.steps.forEach((step, i) => {
    const chalk = chalkOf(step);
    const issues: string[] = [];
    for (const c of chalk) {
      if (c.op === "erase" && c.target === "all") page++;
      state = applyCommand(state, c, "main");
      if (c.op === "write" && !struck.has(c.id)) {
        const w = wrongMaths(c.text);
        if (w) issues.push(`maths ${c.id}: ${w}`);
        if ((c.size ?? "m") === "s" && c.text.replace(/\s/g, "").length > 24) issues.push(`small ${c.id}: ${c.text.length} characters at size s`);
      }
    }
    const fmt = (x: BoardIssue) => `${x.kind} ${x.ids.join("+")}: ${x.detail}`;
    // two writings on one row that run into each other ("t = 2 soatv = s : t"): less than a third of a letter
    // height between them reads as one line
    const texts = state.els.filter((e) => e.cmd.op === "write" || e.cmd.op === "latex");
    for (let x = 0; x < texts.length; x++)
      for (let y = x + 1; y < texts.length; y++) {
        const [p, q] = [measure(texts[x].cmd), measure(texts[y].cmd)];
        const [l, r] = p.x <= q.x ? [p, q] : [q, p];
        const v = Math.min(l.y + l.h, r.y + r.h) - Math.max(l.y, r.y);
        const gap = r.x - (l.x + l.w);
        const k = `run:${[texts[x].id, texts[y].id].sort().join("+")}`;
        // only two separate statements (an "=" in each); "3/6 + 2/6 =" + "5/6" or "She" + "is" continue one line
        const eqs = [texts[x], texts[y]].every((e) => (e.cmd.op === "write" ? e.cmd.text : e.cmd.op === "latex" ? e.cmd.tex : "").includes("="));
        if (eqs && v > 0.6 * Math.min(l.h, r.h) && gap > -2 && gap < 0.34 * Math.min(l.h, r.h) && !seen.has(k)) {
          seen.add(k);
          const name = (e: BoardEl) => (e.cmd.op === "write" ? e.cmd.text : e.id);
          issues.push(`run-together ${texts[x].id}+${texts[y].id}: "${name(texts[x])}" and "${name(texts[y])}" read as one line (gap ${Math.round(gap)} px)`);
        }
      }
    // writing across a drawn line (the audit lets lines touch writing: underlines, connectors). The middle of the
    // text's box is used, so an underline just below it or a line ending at its edge does not count.
    for (const t of state.els.filter((e) => e.cmd.op === "write" || e.cmd.op === "latex")) {
      const b = measure(t.cmd);
      const core = { x: b.x + 6, y: b.y + b.h * 0.2, w: Math.max(0, b.w - 12), h: b.h * 0.6 };
      // chalk hard against the board's edge (the frame): keep EDGE px clear
      const ek = `edge:${t.id}`;
      if (!seen.has(ek) && (b.x < EDGE || b.y < EDGE || b.x + b.w > 1000 - EDGE || b.y + b.h > 625 - EDGE)) {
        seen.add(ek);
        issues.push(`edge ${t.id}: "${t.cmd.op === "write" ? t.cmd.text : ""}" touches the board's edge (${Math.round(b.x)}…${Math.round(b.x + b.w)} × ${Math.round(b.y)}…${Math.round(b.y + b.h)})`);
      }
      for (const l of state.els) {
        // an arrow may start and end at writing, but its middle must not run across other writing
        if (l.cmd.op === "arrow" && Array.isArray(l.cmd.from) && Array.isArray(l.cmd.to)) {
          const [f, g] = [l.cmd.from, l.cmd.to];
          const mid: [[number, number], [number, number]] = [
            [f[0] + (g[0] - f[0]) * 0.2, f[1] + (g[1] - f[1]) * 0.2],
            [f[0] + (g[0] - f[0]) * 0.8, f[1] + (g[1] - f[1]) * 0.8],
          ];
          const ak = `arrow:${t.id}+${l.id}`;
          // the writing it points at (or starts from) is its target, not something it crosses
          const target = within(f as [number, number], b, 4) || within(g as [number, number], b, 4);
          if (!target && !seen.has(ak) && segBoxDist(mid[0], mid[1], core) === 0) {
            seen.add(ak);
            issues.push(`arrow-over ${l.id}+${t.id}: the arrow runs across "${t.cmd.op === "write" ? t.cmd.text : t.id}"`);
          }
        }
        if (l.cmd.op !== "line") continue;
        const k = `on-line:${t.id}+${l.id}`;
        if (!seen.has(k) && segBoxDist(l.cmd.from, l.cmd.to, core) === 0) {
          seen.add(k);
          issues.push(`on-line ${t.id}+${l.id}: "${t.cmd.op === "write" ? t.cmd.text : ""}" is written across a line`);
        }
      }
    }
    for (const x of auditPage(state, page, { divider: true })) {
      const k = `${x.kind}:${[...x.ids].sort().join("+")}`;
      if (!seen.has(k)) {
        seen.add(k);
        issues.push(fmt(x));
      }
    }
    const answer = placeAnswer(state);
    answers[answer.wipe]++;
    issues.push(...answer.issues.map((a) => `after step ${i + 1}: ${a}`));
    const sid = "id" in step ? step.id : `pause-${i + 1}`;
    steps.push({ i, id: sid, kind: step.kind, els: state.els, changed: chalk.some((c) => c.op !== "pause"), issues, answer });
    all.push(...issues.map((x) => `step ${i + 1} (${sid}): ${x}`));
  });
  // the answer: at some step an ellipse goes around yellow writing that is on the board, with a tick next to it (a
  // lesson may wipe the board after it for a practice question, so the last board is not the place to look)
  let finalCircled = false;
  let finalTicked = false;
  for (const st of steps) {
    const ring = st.els.filter((e) => e.cmd.op === "ellipse" || e.cmd.op === "circle").map((e) => measure(e.cmd as DrawCommand));
    const yellow = st.els.filter((e) => (e.cmd.op === "write" || e.cmd.op === "latex") && (e.cmd as { color?: string }).color === "yellow");
    const circled = ring.filter((r) => yellow.some((y) => within(center(measure(y.cmd)), r)));
    const ticks = st.els.filter((e) => e.cmd.op === "tick").map((e) => measure(e.cmd as DrawCommand));
    if (circled.length) finalCircled = true;
    if (ticks.some((t) => circled.some((r) => within(center(t), r, 140)))) finalTicked = true;
  }
  if (!finalCircled) all.push("final answer not circled");
  if (!finalTicked) all.push("no tick next to the circled answer");
  return { id: script.id, steps, issues: all, finalCircled, finalTicked, answers };
}
