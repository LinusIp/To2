// Re-lay out the bundled lesson boards for the current FONT_PX (src/lib/board/model.ts). See README.md here.
//   ./node_modules/.bin/vitest run --config scripts/chalk-relayout/vitest.config.ts          (check only)
//   WRITE=1 ./node_modules/.bin/vitest run --config scripts/chalk-relayout/vitest.config.ts  (rewrite the lessons)
// Input: the lessons as laid out for the OLD chalk (FROM), read from git (BASE, default the commit before the 4 Dec 2026
// re-layout) or from IN_DIR. Output: src/data/lessons (OUT_DIR) — only `chalk` changes, same JSON style — and a report of
// every remaining problem (REPORT, default scripts/chalk-relayout/report.txt).
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { it } from "vitest";
import { FONT_PX } from "@/lib/board/model";
import { check, pageStats, relayout, type Font, type Lesson } from "./relayout";
import { DROPS, HINTS, SPLITS } from "./plan";

const ROOT = path.resolve(import.meta.dirname, "../..");
const IN_DIR = process.env.IN_DIR;
/** W1's lesson-stage head: the last commit with the lessons laid out for FONT_PX { s: 36, m: 57, l: 78 } */
const BASE = process.env.BASE ?? "68e79ba";
const git = (...args: string[]) => execFileSync("git", args, { cwd: ROOT, encoding: "utf8", maxBuffer: 1 << 24 });
const inputs = (): { file: string; text: string }[] =>
  IN_DIR
    ? fs.readdirSync(IN_DIR).filter((f) => f.endsWith(".json")).sort().map((file) => ({ file, text: fs.readFileSync(path.join(IN_DIR, file), "utf8") }))
    : git("ls-tree", "--name-only", `${BASE}:src/data/lessons`).split("\n").filter((f) => f.endsWith(".json")).sort().map((file) => ({ file, text: git("show", `${BASE}:src/data/lessons/${file}`) }));
const OUT_DIR = process.env.OUT_DIR ?? path.join(ROOT, "src/data/lessons");
const REPORT = process.env.REPORT ?? path.join(ROOT, "scripts/chalk-relayout/report.txt");
const [s, m, l] = (process.env.FROM ?? "36,57,78").split(",").map(Number);
const FROM: Font = { s, m, l };
const TO: Font = { ...FONT_PX };

// the JSON style of the lesson files (scripts/lessons/gen_subjects.py `fmt`): reproduces them byte for byte
const inline = (v: unknown): string =>
  Array.isArray(v)
    ? "[" + v.map(inline).join(", ") + "]"
    : v && typeof v === "object"
      ? "{ " + Object.entries(v).map(([k, x]) => JSON.stringify(k) + ": " + inline(x)).join(", ") + " }"
      : JSON.stringify(v);
function fmt(v: unknown, ind = 0, key: string | null = null): string {
  const pad = "  ".repeat(ind);
  const one = inline(v);
  if (!(v && typeof v === "object") || (ind >= 3 && pad.length + one.length <= 150) || (["expect", "skills", "choices"].includes(key ?? "") && pad.length + one.length <= 150)) return one;
  if (!Array.isArray(v)) return "{\n" + Object.entries(v).map(([k, x]) => `${pad}  ${JSON.stringify(k)}: ${fmt(x, ind + 1, k)}`).join(",\n") + "\n" + pad + "}";
  return "[\n" + v.map((x) => pad + "  " + fmt(x, ind + 1)).join(",\n") + "\n" + pad + "]";
}

it("re-lays out the lesson boards", () => {
  const out: string[] = [`FONT_PX ${JSON.stringify(FROM)} → ${JSON.stringify(TO)}`];
  const only = process.env.ONLY ? process.env.ONLY.split(",") : undefined;
  for (const { file, text } of inputs()) {
    const name = file.replace(/\.json$/, "");
    if (only && !only.includes(name)) continue;
    const src = JSON.parse(text) as Lesson;
    // splits: extra chalk at the start of a step (erase all + divider + what the new page needs to show again)
    const split = SPLITS[name] ?? {};
    const drop = new Set(DROPS[name] ?? []);
    const withSplits: Lesson = {
      ...src,
      steps: src.steps.map((st) => {
        const key = (c: Record<string, unknown>) => `${st.id}/${c.op === "erase" ? `erase:${c.target}` : c.id}`;
        if (!split[st.id] && !st.chalk?.some((c) => drop.has(key(c)))) return st;
        return { ...st, chalk: [...(split[st.id] ?? []), ...(st.chalk ?? []).filter((c) => !drop.has(key(c)))] };
      }),
    };
    const { lesson, notes } = relayout(withSplits, FROM, TO, HINTS[name] ?? {});
    const errs = check(lesson);
    out.push(`${errs.length || notes.length ? "✗" : "✓"} ${name}  [${pageStats(lesson)}]${Object.keys(split).length ? `  split at ${Object.keys(split).join(", ")}` : ""}`);
    for (const n of notes) out.push(`    note: ${n}`);
    for (const e of errs) out.push(`    ${e}`);
    if (process.env.WRITE === "1") fs.writeFileSync(path.join(OUT_DIR, file), fmt(lesson) + "\n");
  }
  fs.writeFileSync(REPORT, out.join("\n") + "\n");
});
