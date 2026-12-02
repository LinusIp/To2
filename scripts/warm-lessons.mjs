// Pre-voice the v4 lessons (lesson scripts in src/data/lessons) for the Tripo tutors, so lessons play from the TTS cache.
// Usage: node scripts/warm-lessons.mjs [baseUrl] [--dry-run] [--max-credits=N] [--yes] [--list]
//          [--only=skill,skill] [--groups=lessons,fixed,pinned]
//   --dry-run   ask /api/tts?…&check=1 (free) what is uncached and what it costs; generate nothing
//   --list      print the lines, contact nothing
//   --max-credits=N  a real run refuses to spend more than N (default 0 = nothing) unless --yes
//   --only      lesson skill ids to include (default: every bundled lesson, in path order)
//   --groups    which line groups (default lessons,fixed,pinned)
//   --persist   make the lines that are ALREADY cached permanent (/api/tts persist=1): no generation, 0 credits
//               (for clips warmed before keep=1 existed, e.g. nat-place-value)
//   WARM_VOICES=ziyo,lola,blokbek   the tutors (default: the 3 Tripo tutors)
// The lines come from src/lib/ai/warmLines.ts, which mirrors what the v4 runner says: {tutor} filled, ttsText, the
// runner's emotion per line, no lead; the URL is built by the app's own ttsUrl(), so the cache keys are the ones a
// lesson reads (warmLines.test.ts checks this against the runner). Each tutor's voice id + model are chosen by the
// server from the tutor id, like in a lesson.
import { build } from "esbuild";
import path from "node:path";
import fs from "node:fs";
import os from "node:os";

const args = process.argv.slice(2);
const base = args.find((a) => a.startsWith("http")) ?? "https://to2.locallabs-io.workers.dev";
const flag = (n) => args.includes(`--${n}`);
const opt = (n) => args.find((a) => a.startsWith(`--${n}=`))?.split("=")[1];
const DRY = flag("dry-run");
const PERSIST = flag("persist");
const LIST = flag("list");
const MAX = Number(opt("max-credits") ?? 0);
const ONLY = opt("only")?.split(",").filter(Boolean);
const GROUPS = new Set((opt("groups") ?? "lessons,fixed,pinned").split(","));
const voices = (process.env.WARM_VOICES ?? "ziyo,lola,blokbek").split(",").map((v) => v.trim()).filter(Boolean);

const out = path.join(os.tmpdir(), `to2-warm-lessons-${process.pid}.mjs`);
await build({
  stdin: {
    contents: `export { PATH_SCRIPTS, LESSON_SCRIPTS } from "@/data/lessons";
      export { lessonWarmLines, fixedWarmLines, pinnedWarmLines } from "@/lib/ai/warmLines";
      export { ttsUrl } from "@/lib/audio/player";`,
    resolveDir: path.resolve("."),
    loader: "ts",
  },
  bundle: true,
  format: "esm",
  platform: "node",
  outfile: out,
  alias: { "@": path.resolve("src") },
  logLevel: "silent",
});
const { PATH_SCRIPTS, LESSON_SCRIPTS, lessonWarmLines, fixedWarmLines, pinnedWarmLines, ttsUrl } = await import("file://" + out.replace(/\\/g, "/"));
const done = (code = 0) => {
  fs.rmSync(out, { force: true });
  process.exit(code);
};

// lessons in path order: the grade-5 path first (nat-place-value …), then the other bundled lessons
const pathIds = PATH_SCRIPTS.map((s) => s.skillId);
const order = [...pathIds, ...Object.keys(LESSON_SCRIPTS).filter((id) => !pathIds.includes(id))].filter((id) => !ONLY || ONLY.includes(id));

/** jobs: one per (tutor, group, line); the group is the lesson skill id, "fixed" or "pinned" */
const jobs = [];
for (const v of voices) {
  if (GROUPS.has("lessons")) for (const id of order) for (const l of lessonWarmLines(LESSON_SCRIPTS[id], v)) jobs.push({ v, group: id, l });
  if (GROUPS.has("fixed")) for (const l of fixedWarmLines()) jobs.push({ v, group: "fixed", l });
  if (GROUPS.has("pinned")) for (const l of pinnedWarmLines(v)) jobs.push({ v, group: "pinned", l });
}
// keep=1: lesson lines are stored forever (the runner sends the same for script and fixed lines; the key is unchanged)
const urlOf = (j) => base + ttsUrl(j.l.text, j.v, { emotion: j.l.emotion, keep: true });

if (LIST) {
  for (const j of jobs) console.log(`${j.v}\t${j.group}\t${j.l.kind}\t${j.l.emotion}\t${j.l.text}`);
  console.log(`\n${jobs.length} lines (${voices.join(", ")})`);
  done();
}

/** fetch with 3 retries (long runs sometimes get a reset) */
async function get(u) {
  for (let i = 0; ; i++) {
    try {
      const r = await fetch(u);
      return { r, body: await r.arrayBuffer() };
    } catch {
      if (i >= 3) return { r: { status: 0, headers: new Headers() }, body: new ArrayBuffer(0) };
      await new Promise((res) => setTimeout(res, 1500 * (i + 1)));
    }
  }
}

// --persist: re-store what is cached as permanent (no TTL). Never generates: the server answers persist=1 before any TTS.
if (PERSIST) {
  const rows = new Map(); // `${group}|${v}` → { lines, kept, missing }
  const q = [...jobs];
  let errs = 0;
  await Promise.all(
    Array.from({ length: 4 }, async () => {
      while (q.length) {
        const j = q.shift();
        // check=1 too: a server without persist=1 then only does a free dry run, never a generation
        const { r, body } = await get(urlOf(j) + "&check=1&persist=1");
        const row = rows.get(`${j.group}|${j.v}`) ?? { lines: 0, kept: 0, missing: 0 };
        rows.set(`${j.group}|${j.v}`, row);
        row.lines++;
        if (r.status !== 200) {
          errs++;
          continue;
        }
        const c = JSON.parse(new TextDecoder().decode(body));
        if (c.persisted === undefined) {
          errs++; // a server without persist=1 answered the dry run (check=1): nothing kept, nothing spent
          continue;
        }
        if (c.persisted) row.kept++;
        else row.missing++;
      }
    }),
  );
  console.log(`${base}  ·  persist (0 credits)${errs ? `  ·  ${errs} errors (server without persist=1?)` : ""}`);
  for (const [k, r] of rows) console.log(`  ${k.replace("|", " × ")}: ${r.kept}/${r.lines} kept, ${r.missing} not cached`);
  done(errs ? 3 : 0);
}

// 1. dry run (free): which lines are not cached, and what they would cost (the server prices them per model)
const todo = [];
const table = new Map(); // `${group}|${v}` → { lines, uncached, chars, credits }
let credits = 0;
let errors = 0;
const models = new Map(); // tutor → model(s) the server reports
{
  const q = [...jobs];
  await Promise.all(
    Array.from({ length: 6 }, async () => {
      while (q.length) {
        const j = q.shift();
        const { r, body } = await get(urlOf(j) + "&check=1");
        const row = table.get(`${j.group}|${j.v}`) ?? { lines: 0, uncached: 0, chars: 0, credits: 0 };
        table.set(`${j.group}|${j.v}`, row);
        row.lines++;
        if (r.status !== 200) {
          errors++;
          continue;
        }
        const c = JSON.parse(new TextDecoder().decode(body));
        if (c.model) models.set(j.v, new Set([...(models.get(j.v) ?? []), c.model]));
        if (!c.cached) {
          todo.push(j);
          row.uncached++;
          row.chars += c.chars;
          row.credits += c.credits;
          credits += c.credits;
        }
      }
    }),
  );
}

const groups = [...(GROUPS.has("lessons") ? order : []), ...(GROUPS.has("fixed") ? ["fixed"] : []), ...(GROUPS.has("pinned") ? ["pinned"] : [])];
const pad = (s, n) => String(s).padEnd(n);
console.log(`${base}  ·  ${jobs.length} lines × tutors  ·  ${todo.length} not cached  ·  ≈ ${Math.round(credits)} credits${errors ? `  ·  ${errors} check errors` : ""}`);
console.log(`models: ${[...models].map(([v, m]) => `${v}=${[...m].join("+")}`).join("  ")}`);
console.log(`\n${pad("lesson", 18)}${voices.map((v) => pad(v, 26)).join("")}${pad("total", 14)}`);
for (const g of groups) {
  let tot = 0;
  const cells = voices.map((v) => {
    const r = table.get(`${g}|${v}`) ?? { lines: 0, uncached: 0, credits: 0 };
    tot += r.credits;
    return pad(`${r.uncached}/${r.lines} lines ${Math.round(r.credits)} cr`, 26);
  });
  console.log(`${pad(g, 18)}${cells.join("")}${pad(Math.round(tot), 14)}`);
}
const perTutor = voices.map((v) => `${v} ≈ ${Math.round([...table].filter(([k]) => k.endsWith(`|${v}`)).reduce((a, [, r]) => a + r.credits, 0))}`);
console.log(`\nper tutor: ${perTutor.join("  ·  ")}`);

if (DRY) done();
if (errors) {
  console.error(`✘ ${errors} lines could not be checked: fix that first (nothing generated)`);
  done(3);
}
if (credits > MAX && !flag("yes")) {
  console.error(`✘ ≈ ${Math.round(credits)} credits is over --max-credits=${MAX}: nothing generated (ask first, then re-run with --max-credits / --yes)`);
  done(2);
}

// 2. generate the missing ones, 2 at a time (more parallel lison-v2 jobs slow VoiceLab down); stop at the budget
let ok = 0,
  fail = 0,
  spent = 0;
{
  const q = [...todo];
  await Promise.all(
    Array.from({ length: 2 }, async () => {
      while (q.length) {
        const j = q.shift();
        const { r } = await get(urlOf(j) + "&wait=long&src=warm");
        const c = r.headers.get("x-tts-cache");
        if (r.status === 200) ok++;
        else fail++;
        process.stdout.write(r.status === 200 ? (c === "hit" ? "." : "+") : "x");
        spent++;
      }
    }),
  );
}
console.log(`\nok=${ok} fail=${fail} (requested ${spent})`);
done();
