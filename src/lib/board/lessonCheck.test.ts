// Every bundled lesson, step by step (board monitor, 7 Dec 2026): layout, maths, final answer, and a live answer at
// every step. BOARD_CHECK=<file> also writes the per-lesson table (markdown) used in docs/plan/board-monitor/report.md;
// BOARD_SHOTS=<dir> writes one HTML contact sheet per lesson (every step's board + the answer after the last step) for
// scripts/board-monitor-shots.mjs.
import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { LESSON_SCRIPTS, PRONUNCIATION_SCRIPTS } from "@/data/lessons";
import { pathD, rngFrom, strokesFor } from "@/components/board/handwriting";
import { TYPICAL_ANSWER, checkLesson, wrongMaths } from "./lessonCheck";
import { SIDE_BOARD, SIDE_PAD_X, applyAll, sideSpot, type BoardEl } from "./model";

describe("wrongMaths", () => {
  it.each([
    ["1/2 + 1/3 = 3/6 + 2/6 = 5/6", null],
    ["2x + 3 = 11", null],
    ["12 × 4 = 48", null],
    ["48 : 6 = 8", null],
    ["2,5 + 1,5 = 4", null],
    ["v = 60 km/soat", null],
    ["1/2 + 1/3 = 2/5", '"1/2 + 1/3 = 2/5": 1/2 + 1/3 ≠ 2/5'],
    ["7 − 9 = 2", '"7 − 9 = 2": 7 − 9 ≠ 2'],
  ])("%s", (t, want) => expect(wrongMaths(t)).toBe(want));
});

// Pronunciation drills (en-say-*) have no "final answer": the child says each item
// aloud and moves on, so the circled-answer + tick rule does not apply to them.
const DRILLS = new Set(PRONUNCIATION_SCRIPTS.map((s) => s.id));
const NO_FINAL = new Set(["final answer not circled", "no tick next to the circled answer"]);
const results = Object.values(LESSON_SCRIPTS).map((s) => {
  const r = checkLesson(s);
  return DRILLS.has(s.id) ? { ...r, issues: r.issues.filter((i) => !NO_FINAL.has(i)) } : r;
});

describe("every bundled lesson, step by step", () => {
  for (const r of results) it(r.id, () => expect(r.issues).toEqual([]));
});

const CHALK: Record<string, string> = { ink: "#f3f0e6", blue: "#7cc7ff", red: "#ff9bb0", green: "#8be28b", orange: "#ff9f43", purple: "#cdb2ff", yellow: "#f2c94c", dim: "rgba(243,240,230,.35)" };
const ink = (els: BoardEl[]) =>
  els
    .flatMap((e) => strokesFor(e.cmd, rngFrom(11)).map((s) => `<path d="${pathD(s.pts)}" stroke="${CHALK[s.color] ?? CHALK.ink}" stroke-width="${s.width}" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`))
    .join("");
/** `slate` = the old "Savolingiz" side board (Board.tsx SideBoard, simplified): frame + label, drawn before the notes */
const svg = (els: BoardEl[], w: number, slate?: { x: number; y: number }) => {
  const frame = slate
    ? `<rect x="${slate.x - 8}" y="${slate.y - 8}" width="${SIDE_BOARD.w + 16}" height="${SIDE_BOARD.h + 16}" rx="7" fill="#8a5a2c"/><rect x="${slate.x}" y="${slate.y}" width="${SIDE_BOARD.w}" height="${SIDE_BOARD.h}" rx="5" fill="#2b3a32"/>` +
      ink([{ key: "_side", id: "_side", layer: "note", cmd: { op: "write", id: "_side", x: slate.x + SIDE_PAD_X, y: slate.y + 8, text: "Savolingiz", size: "s", color: "yellow" } } as BoardEl])
    : "";
  const main = els.filter((e) => !slate || e.layer === "main");
  const notes = slate ? els.filter((e) => e.layer === "note") : [];
  return `<svg viewBox="0 0 1000 625" width="${w}" height="${(w * 625) / 1000}" style="display:block;background:#233029;border-radius:6px">${ink(main)}${frame}${ink(notes)}</svg>`;
};

it.skipIf(!process.env.BOARD_CHECK && !process.env.BOARD_SHOTS)("table + contact sheets", () => {
  if (process.env.BOARD_CHECK) {
    const rows = results.map((r) => {
      const a = r.answers;
      return `| ${r.id} | ${r.steps.length} | ${r.issues.length ? "still wrong" : "OK"} | ${r.finalCircled && r.finalTicked ? "yes" : "no"} | ${a.none} beside · ${a.main} lesson wiped · ${a.all} board wiped | ${r.issues.join("; ") || "—"} | [sheet](shots/lessons/${r.id}.png) |`;
    });
    fs.writeFileSync(process.env.BOARD_CHECK, rows.join("\n") + "\n");
  }
  const dir = process.env.BOARD_SHOTS;
  if (dir) {
    fs.mkdirSync(path.join(dir, "lessons"), { recursive: true });
    for (const r of results) {
      const cells = r.steps
        .filter((s) => s.changed)
        .map((s) => `<figure style="margin:0"><figcaption style="font:600 13px system-ui;color:#cfd8cf;padding:2px 0">${s.i + 1}. ${s.id}${s.issues.length ? " ⚠" : ""}</figcaption>${svg(s.els, 300)}</figure>`);
      // a question in the middle of the lesson and after its last step (orange = the live answer, Bug 2)
      for (const s of [r.steps[Math.floor(r.steps.length / 2)], r.steps.at(-1)!])
        cells.push(`<figure style="margin:0"><figcaption style="font:600 13px system-ui;color:#ffb35c;padding:2px 0">question after step ${s.i + 1} (${s.answer.wipe === "none" ? "beside the lesson" : "lesson wiped"})</figcaption>${svg(s.answer.els, 300)}</figure>`);
      const html = `<!doctype html><meta charset="utf-8"><body style="margin:0;background:#1a2320;padding:10px;width:1270px"><div style="font:700 18px system-ui;color:#fff;margin-bottom:8px">${r.id} — ${r.steps.length} steps · ${r.issues.length ? r.issues.length + " issue(s)" : "OK"}</div><div style="display:grid;grid-template-columns:repeat(4,300px);gap:12px 16px">${cells.join("")}</div></body>`;
      fs.writeFileSync(path.join(dir, "lessons", `${r.id}.html`), html);
    }
    // Bug 2 before/after: the same question asked at the same step — before = the old slate (size s, yellow, bottom
    // corner), after = on the board (full size, orange), and the board after "Davom et"
    const cases: [string, string][] = [["path-nat-add-sub", ""], ["demo-pct-of-number", "p-quarter"], ["demo-frac-add-unlike", "f-third"]];
    const rowsHtml = cases.map(([lid, sid]) => {
      const r = results.find((x) => x.id === lid)!;
      const s = (sid && r.steps.find((x) => x.id === sid)) || r.steps[Math.floor(r.steps.length / 2)];
      const side = sideSpot({ els: s.els }) ?? SIDE_BOARD;
      const before = applyAll({ els: s.els, side } as Parameters<typeof applyAll>[0], TYPICAL_ANSWER.flat(), "note").els;
      const cap = (t: string, c = "#cfd8cf") => `<figcaption style="font:600 14px system-ui;color:${c};padding:2px 0">${t}</figcaption>`;
      return `<div style="font:700 15px system-ui;color:#fff;margin:10px 0 4px">${lid}, question after step ${s.i + 1} (${s.id})</div><div style="display:grid;grid-template-columns:repeat(3,400px);gap:12px">` +
        `<figure style="margin:0">${cap("before: small slate in the corner", "#ff8a8a")}${svg(before, 400, side)}</figure>` +
        `<figure style="margin:0">${cap(`after: on the board, ${s.answer.wipe === "none" ? "beside the lesson" : "lesson wiped (comes back on Davom et)"}`, "#ffb35c")}${svg(s.answer.els, 400)}</figure>` +
        `<figure style="margin:0">${cap("after Davom et: the lesson as it was")}${svg(s.els, 400)}</figure></div>`;
    });
    fs.writeFileSync(path.join(dir, "bug2.html"), `<!doctype html><meta charset="utf-8"><body style="margin:0;background:#1a2320;padding:10px;width:1240px">${rowsHtml.join("")}</body>`);
  }
});
