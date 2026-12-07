// Board monitor screenshots (opt-in): renders boards through the real board model + handwriting engine into static
// HTML pages (one chalkboard SVG each), which scripts/board-monitor-shots.mjs turns into PNGs. Skipped unless
// BOARD_SHOTS=<dir> is set:  BOARD_SHOTS=tmp/board pnpm vitest run src/lib/board/audit.shots.test.ts
import fs from "node:fs";
import path from "node:path";
import { it } from "vitest";
import { parseBoard, type BoardCommand, type LessonSegment } from "@/lib/ai/schema";
import { pathD, rngFrom, strokesFor } from "@/components/board/handwriting";
import { auditLesson } from "./audit";
import { mainLayouter } from "./layout";
import { applyAll, emptyBoard, type BoardEl } from "./model";
import bug from "./__fixtures__/coord-bug-7dec.json";
import pctBug from "./__fixtures__/pct-intro-cache-7dec.json";
import coordLive from "./__fixtures__/coord-live-7dec.json";

const OUT = process.env.BOARD_SHOTS;
// the board's chalk colours (Board.tsx CHALK)
const CHALK: Record<string, string> = { ink: "#f3f0e6", blue: "#7cc7ff", red: "#ff9bb0", green: "#8be28b", orange: "#ff9f43", purple: "#cdb2ff", yellow: "#f2c94c", dim: "rgba(243,240,230,.35)" };
const PHONE_TOOLBAR = { x: 470, y: 0, w: 530, h: 112 };
const PHONE_BACK = { x: 0, y: 0, w: 92, h: 76 };

function svg(els: BoardEl[]) {
  const paths = els.flatMap((e) =>
    strokesFor(e.cmd, rngFrom(11)).map(
      (s) => `<path d="${pathD(s.pts)}" stroke="${CHALK[s.color] ?? CHALK.ink}" stroke-width="${s.width}" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`,
    ),
  );
  return `<svg viewBox="0 0 1000 625" width="1000" height="625" style="display:block;background:#233029">${paths.join("")}</svg>`;
}
function page(name: string, title: string, els: BoardEl[]) {
  const html = `<!doctype html><meta charset="utf-8"><body style="margin:0;background:#233029"><div style="font:600 18px system-ui;color:#cfd8cf;padding:8px 12px">${title}</div>${svg(els)}</body>`;
  fs.writeFileSync(path.join(OUT!, `${name}.html`), html);
}
const play = (lists: { board: BoardCommand[] }[]) => lists.reduce((st, l) => applyAll(st, l.board), emptyBoard()).els;

it.skipIf(!OUT)("board monitor shots", () => {
  fs.mkdirSync(OUT!, { recursive: true });
  // 1. the 7 Dec coordinates board, replayed: as laid out without the repair, and repaired
  const steps = (bug.steps as unknown[][]).map((s) => ({ board: parseBoard(s) }));
  for (const repair of [false, true]) {
    const lay = mainLayouter({ repair: repair ? { coordinates: true } : false });
    const r = auditLesson(steps.map((s) => lay(s)));
    page(`coord-replay-${repair ? "after" : "before"}`, `7 Dec coordinates board (replayed) — ${repair ? "repaired" : "no repair"} · audit: ${r.issues.length} issue(s)`, r.pages.at(-1)!.els);
  }
  // 2. number lines: a squeezed 180-px line with every number marked, as the LLM wrote it (labels step up, marks
  //    on labelled ticks get no second number) and as the repair widens it
  const nl = parseBoard([{ op: "numberline", id: "n", x: 60, y: 120, w: 180, min: -5, max: 5, marks: [-5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5] }])[0];
  const lay = mainLayouter();
  const nlFixed = lay({ board: [{ ...nl, id: "n2", y: 380 } as BoardCommand] }).board;
  page("numberline-after", "Number lines — top: w 180 as written (no overlap, each number once) · bottom: repaired (w 340, marks dropped)", play([{ board: [nl, ...nlFixed] }]));
  // 3. a real LLM lesson's first page with the phone reserves (title × definition used to overlap)
  const raw = JSON.parse(fs.readFileSync(path.join(__dirname, "__fixtures__", "geo-perimeter-llm-1.json"), "utf8")) as LessonSegment[];
  const lp = mainLayouter({ reserve: [PHONE_TOOLBAR, PHONE_BACK] });
  page("geo-perimeter-after", "geo-perimeter LLM lesson, first segment, laid out with the phone reserves", play([lp({ board: parseBoard(raw[0].board) })]));
  // 4. plane sizes and ranges
  const planes = parseBoard([
    { op: "plane", id: "a", x: 20, y: 40, xRange: [-5, 5], yRange: [-5, 5] },
    { op: "point", id: "pa", plane: "a", x: 2, y: 3, label: "A" },
    { op: "point", id: "pb", plane: "a", x: -3, y: 2, label: "B" },
    { op: "plane", id: "b", x: 520, y: 40, w: 300, h: 300, xRange: [0, 8], yRange: [0, 6] },
    { op: "point", id: "pc", plane: "b", x: 5, y: 4, label: "C" },
  ]);
  // 5. the owner's 7 Dec percentages board (cached LLM steps): as main sent it (raw) and through the route's layout
  const pct = (pctBug.steps as { chalk?: unknown[] }[]).map((s) => ({ board: parseBoard(s.chalk ?? []) }));
  page("pct-cache-before", "7 Dec percentages board (pct-intro, Ziyo, from the step cache) — as main sent it, no layout", play(pct));
  const lpct = mainLayouter({ repair: { coordinates: false } });
  page("pct-cache-after", "Same cached steps through the route's layout (this branch)", play(pct.map((l) => lpct(l))));
  // 6. the real LLM's coordinates lesson: its last page (the plane was erased on page 2), without and with the repair
  const live = (coordLive.steps as { chalk?: unknown[] }[]).filter((s) => s.chalk?.length).map((s) => ({ board: parseBoard(s.chalk!) }));
  for (const repair of [false, true]) {
    const lay = mainLayouter({ repair: repair ? { coordinates: true } : false });
    const r = auditLesson(live.map((l) => lay(l)));
    page(`coord-live-${repair ? "after" : "before"}`, `Real LLM coord-plane lesson, last page — ${repair ? "repaired: main-plane comes back, A, B, C plotted" : "no repair: the plane was erased, nothing plotted"}`, r.pages.at(-1)!.els);
  }
  page("plane-variants", "Planes: default 470×400, −5…5 (A, B) · 300×300, 0…8 × 0…6 (C)", play([{ board: planes }]));
});
