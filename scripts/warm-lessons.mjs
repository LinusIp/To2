// Pre-voice the v4 lessons (lesson scripts in src/data/lessons) for the Tripo tutors, so lessons play from the TTS cache.
// Usage: node scripts/warm-lessons.mjs [baseUrl] [--dry-run] [--max-credits=N] [--yes] [--list]
//          [--only=skill,skill] [--groups=lessons,fixed,pinned]
//   --dry-run   ask /api/tts?…&check=1 (free) what is uncached and what it costs; generate nothing
//   --list      print the lines, contact nothing
//   --max-credits=N  a real run refuses to spend more than N (default 0 = nothing) unless --yes
//   --only      lesson skill ids to include (default: every bundled lesson, in path order)
//   --groups    which line groups (default lessons,fixed,pinned; "speaking" = the voiced English speaking units)
//   --kinds     only these line kinds, e.g. say,ask,right,write (the lines every learner hears)
//   --persist   make the lines that are ALREADY cached permanent AND compact (/api/tts persist=1&compact=1): no
//               generation, 0 credits. Old 24 kHz PCM rows / clip-only lines are re-stored once, µ-law 16 kHz.
//   --db-mb=N   REQUIRED for a real run: the database size now (wrangler d1 info to2). The run refuses if N + the
//               estimated new audio would pass --db-limit-mb (default 400; the free plan stops at 500), and stops when
//               the stored bytes it measures reach it.
// A real run STOPS at the first line that was not stored (x-tts-stored: 0, or no confirmed store): no credits are
// spent on audio the database can't keep.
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
const DB_MB = opt("db-mb") != null ? Number(opt("db-mb")) : null;
const DB_LIMIT_MB = Number(opt("db-limit-mb") ?? 400);
const MB = (b) => b / 1024 / 1024;
const ONLY = opt("only")?.split(",").filter(Boolean);
const GROUPS = new Set((opt("groups") ?? "lessons,fixed,pinned").split(","));
// --kinds=say,ask,right,write: only these line kinds (warmLines.ts WarmKind); default every kind
/** lines generated at once (default 2); --parallel=1 when VoiceLab is slow */
const PARALLEL = Math.max(1, Number(opt("parallel") ?? 2));
/** free check=1 polls (20 s apart) for a line still generating after the 45 s wait; raise it when VoiceLab is slow so a
 *  pending line is never requested (and billed) twice */
const PENDING_CHECKS = Math.max(1, Number(opt("pending-checks") ?? 4));
const KINDS = opt("kinds")?.split(",").filter(Boolean);
const voices = (process.env.WARM_VOICES ?? "ziyo,lola,blokbek").split(",").map((v) => v.trim()).filter(Boolean);

const out = path.join(os.tmpdir(), `to2-warm-lessons-${process.pid}.mjs`);
await build({
  stdin: {
    contents: `export { PATH_SCRIPTS, LESSON_SCRIPTS } from "@/data/lessons";
      export { lessonWarmLines, fixedWarmLines, pinnedWarmLines } from "@/lib/ai/warmLines";
      export { ttsUrl } from "@/lib/audio/player";
      export { SPEAKING_UNITS, casesOf } from "@/config/courses/english/speaking";
      export { speakingScript } from "@/config/courses/english/speaking/lesson";
      export { speakingVoiced } from "@/config/courses/english/speaking/voice";
      export { SPEAKING_TUTOR_ID } from "@/config/courses/english/speaking/tutor";`,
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
const { PATH_SCRIPTS, LESSON_SCRIPTS, lessonWarmLines, fixedWarmLines, pinnedWarmLines, ttsUrl, SPEAKING_UNITS, casesOf, speakingScript, speakingVoiced, SPEAKING_TUTOR_ID } = await import(
  "file://" + out.replace(/\\/g, "/")
);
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
// --groups=speaking (opt-in): the VOICED English speaking units (speaking/voice.ts VOICED_SPEAKING_UNITS, owner budget
// 8 Dec), always as speaking-buddy whatever WARM_VOICES says; units that play captions-only are never voiced here
if (GROUPS.has("speaking"))
  for (const u of SPEAKING_UNITS)
    if (speakingVoiced(u.id) && (!ONLY || ONLY.includes(u.id))) for (const l of lessonWarmLines(speakingScript(u, casesOf), SPEAKING_TUTOR_ID)) jobs.push({ v: SPEAKING_TUTOR_ID, group: u.id, l });
if (KINDS) for (let i = jobs.length - 1; i >= 0; i--) if (!KINDS.includes(jobs[i].l.kind)) jobs.splice(i, 1);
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
  const rows = new Map(); // `${group}|${v}` → { lines, kept, missing, migrated, before, after }
  const q = [...jobs];
  let errs = 0;
  await Promise.all(
    Array.from({ length: 4 }, async () => {
      while (q.length) {
        const j = q.shift();
        // check=1 too: a server without persist=1 then only does a free dry run, never a generation
        const { r, body } = await get(urlOf(j) + "&check=1&persist=1&compact=1");
        const row = rows.get(`${j.group}|${j.v}`) ?? { lines: 0, kept: 0, missing: 0, migrated: 0, failed: 0, before: 0, after: 0 };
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
        else if (c.state === "failed") row.failed++;
        else row.missing++;
        if (c.state === "migrated" || c.state === "joined") {
          row.migrated++;
          row.before += c.before ?? 0;
          row.after += c.after ?? 0;
        }
      }
    }),
  );
  console.log(`${base}  ·  persist (0 credits)${errs ? `  ·  ${errs} errors (server without persist=1?)` : ""}`);
  let before = 0,
    after = 0,
    failed = 0;
  for (const [k, r] of rows) {
    console.log(`  ${k.replace("|", " × ")}: ${r.kept}/${r.lines} kept, ${r.missing} not cached${r.migrated ? `, ${r.migrated} compacted ${Math.round(r.before / 1024)} → ${Math.round(r.after / 1024)} KB` : ""}${r.failed ? `, ${r.failed} FAILED` : ""}`);
    before += r.before;
    after += r.after;
    failed += r.failed;
  }
  if (before) console.log(`compacted: ${MB(before).toFixed(1)} MB → ${MB(after).toFixed(1)} MB (freed ≈ ${MB(before - after).toFixed(1)} MB)`);
  done(errs || failed ? 3 : 0);
}

// 1. dry run (free): which lines are not cached, and what they would cost (the server prices them per model)
const todo = [];
const table = new Map(); // `${group}|${v}` → { lines, uncached, chars, credits }
let credits = 0;
let estBytes = 0;
let errors = 0;
const models = new Map(); // tutor → model(s) the server reports
{
  const q = [...jobs];
  await Promise.all(
    Array.from({ length: 6 }, async () => {
      while (q.length) {
        const j = q.shift();
        const { r, body } = await get(urlOf(j) + "&check=1");
        const row = table.get(`${j.group}|${j.v}`) ?? { lines: 0, uncached: 0, chars: 0, credits: 0, bytes: 0 };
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
          // stored size: the server's estimate (compact store); an older server without it → ≈ 21 KB/s of speech
          const b = c.estBytes ?? Math.round(Math.max(1.2, (c.chars || j.l.text.length) * 0.062) * 21_400);
          row.bytes += b;
          estBytes += b;
        }
      }
    }),
  );
}

const groups = [...(GROUPS.has("lessons") ? order : []), ...(GROUPS.has("fixed") ? ["fixed"] : []), ...(GROUPS.has("pinned") ? ["pinned"] : [])];
const pad = (s, n) => String(s).padEnd(n);
console.log(
  `${base}  ·  ${jobs.length} lines × tutors  ·  ${todo.length} not cached  ·  ≈ ${Math.round(credits)} credits  ·  ≈ ${MB(estBytes).toFixed(1)} MB to store` +
    (DB_MB != null ? `  ·  DB ${DB_MB} → ≈ ${(DB_MB + MB(estBytes)).toFixed(1)} MB (limit ${DB_LIMIT_MB})` : "") +
    (errors ? `  ·  ${errors} check errors` : ""),
);
console.log(`models: ${[...models].map(([v, m]) => `${v}=${[...m].join("+")}`).join("  ")}`);
console.log(`\n${pad("lesson", 18)}${voices.map((v) => pad(v, 26)).join("")}${pad("total", 14)}`);
for (const g of groups) {
  let tot = 0;
  const cells = voices.map((v) => {
    const r = table.get(`${g}|${v}`) ?? { lines: 0, uncached: 0, credits: 0 };
    tot += r.credits;
    return pad(`${r.uncached}/${r.lines} ${Math.round(r.credits)} cr ${MB(r.bytes ?? 0).toFixed(1)} MB`, 26);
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
if (DB_MB == null || !Number.isFinite(DB_MB)) {
  console.error("✘ a real run needs --db-mb=<current database size in MB> (wrangler d1 info to2): nothing generated");
  done(2);
}
if (DB_MB + MB(estBytes) > DB_LIMIT_MB) {
  console.error(`✘ ${DB_MB} MB + ≈ ${MB(estBytes).toFixed(1)} MB of new audio would pass ${DB_LIMIT_MB} MB: nothing generated (pick fewer lessons with --only)`);
  done(2);
}
if (credits > MAX && !flag("yes")) {
  console.error(`✘ ≈ ${Math.round(credits)} credits is over --max-credits=${MAX}: nothing generated (ask first, then re-run with --max-credits / --yes)`);
  done(2);
}

// 2. generate the missing ones, 2 at a time (more parallel lison-v2 jobs slow VoiceLab down). STOP at the first line
// that wasn't confirmed stored, and when the measured stored size reaches the database limit.
let ok = 0,
  fail = 0,
  spent = 0,
  stored = 0;
let stop = "";
/** VoiceLab failures in a row (v2-failed), and the lines skipped for them */
let vlFails = 0;
const skipped = [];
{
  const q = [...todo];
  await Promise.all(
    Array.from({ length: PARALLEL }, async () => {
      while (q.length && !stop) {
        const j = q.shift();
        const { r } = await get(urlOf(j) + "&wait=long&src=warm");
        spent++;
        const c = r.headers.get("x-tts-cache");
        let saved = r.status === 200 && (c === "hit" || r.headers.get("x-tts-stored") === "1");
        // slower than the 45 s wait: the server keeps generating it (after() → waitUntil) and stores it. Ask (free,
        // check=1) whether it landed before treating it as lost: 4 × 20 s.
        if (!saved && r.status === 204 && c === "v2-pending")
          for (let k = 0; k < PENDING_CHECKS && !saved; k++) {
            await new Promise((res) => setTimeout(res, 20_000));
            const { body } = await get(urlOf(j) + "&check=1");
            saved = JSON.parse(new TextDecoder().decode(body)).cached === true;
          }
        // VoiceLab refused the line twice (v2-failed): nothing was stored or billed for it; skip it and go on, but stop after
        // 3 in a row (VoiceLab down). A line that was made but not stored still stops the run at once (below).
        if (!saved && r.status === 204 && c === "v2-failed" && ++vlFails < 3) {
          fail++;
          skipped.push(`${j.group} · ${j.l.text.slice(0, 60)}`);
          process.stdout.write("s");
          continue;
        }
        if (saved) vlFails = 0;
        if (!saved) {
          fail++;
          process.stdout.write("x");
          stop ||= `line not stored (HTTP ${r.status}, x-tts-stored=${r.headers.get("x-tts-stored") ?? "—"}, ${r.headers.get("x-tts-cache") ?? r.headers.get("x-tts-error") ?? ""}): ${j.v} · ${j.group} · ${j.l.text.slice(0, 50)}`;
          break;
        }
        ok++;
        stored += Number(r.headers.get("x-tts-bytes") ?? 0);
        process.stdout.write(c === "hit" ? "." : "+");
        if (DB_MB + MB(stored) > DB_LIMIT_MB) stop ||= `database would pass ${DB_LIMIT_MB} MB (${DB_MB} + ${MB(stored).toFixed(1)} MB stored)`;
      }
    }),
  );
}
console.log(`\nok=${ok} fail=${fail} (requested ${spent})  ·  stored ≈ ${MB(stored).toFixed(1)} MB (${ok ? Math.round(stored / 1024 / ok) : 0} KB/line)`);
if (skipped.length) console.log(`skipped (VoiceLab failed, try again later):\n  ${skipped.join("\n  ")}`);
if (stop) {
  console.error(`✘ STOPPED: ${stop}`);
  done(4);
}
done();
