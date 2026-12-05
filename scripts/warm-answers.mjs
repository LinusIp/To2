#!/usr/bin/env node
// Warm the live-answer path through the PRODUCTION API (credits approved by the owner; no API key here):
//   fillers  every tutor's instant "I heard you" lines + wait line (src/lib/lesson/fillers.ts), voiced ONCE with keep=1
//            and emotion "thinking" — exactly the URL the runner asks for, so they play from the cache at once.
//   answers  the likely questions per step of the 4 demo maths lessons, asked as each tutor: the answer is generated
//            (and cached by /api/tutor, 7 days) and every answer line is voiced (/api/tts, 60 days).
// Re-run after a release that changes the answer-cache keys (v5, src/lib/ai/interruptKey.ts): every question hits
// its old entry and the route copies it to the new keys — 0 LLM calls, 0 TTS credits.
//
// Usage: NODE_USE_ENV_PROXY=1 node scripts/warm-answers.mjs [baseUrl] [--only fillers,answers] [--budget 15000]
//        [--tutors blokbek,lola,ziyo] [--dry] [--label warm]
// --dry: check=1 only (no credits): what is cached, what a real run would cost.
// Stops at the first line the server did not store (x-tts-stored: 0) and before the credit budget would be passed.
import fs from "node:fs";

const args = process.argv.slice(2);
const flag = (n, d) => {
  const i = args.indexOf(`--${n}`);
  return i >= 0 ? args[i + 1] : d;
};
const BASE = (args.find((a) => /^https?:/.test(a)) ?? "https://to2.locallabs-io.workers.dev").replace(/\/$/, "");
const ONLY = new Set(flag("only", "fillers,answers").split(","));
const TUTORS = flag("tutors", "blokbek,lola,ziyo").split(",");
const BUDGET = Number(flag("budget", "15000"));
const DRY = args.includes("--dry");
const LABEL = flag("label", "warm");
const OUT = flag("out", `docs/plan/answer-speed/${LABEL}.json`);

// [step (0-based), question] per lesson: definitions (self-contained: one answer serves the whole lesson after v5),
// the "why" at the step where learners stop, and the typical confusion. Set A of scripts/bench-answers.mjs included.
const WARM = {
  "frac-add-unlike": [
    [2, "Kasr nima o'zi?"],
    [2, "Nega bloklarni bir xil qilish kerak?"],
    [5, "Umumiy maxraj nima?"],
    [6, "Nega maxrajlarni ko'paytirdik?"],
    [6, "Nega oltiga keltirdik?"],
    [6, "Surat nima?"],
    [6, "Maxraj nima?"],
    [9, "Uchdan bir qanday qilib oltidan ikki bo'ldi?"],
    [9, "Suratni nechaga ko'paytiramiz?"],
    [10, "Nega faqat suratlarni qo'shamiz?"],
  ],
  "eq-two-step": [
    [2, "Tenglama nima?"],
    [2, "Iks nima degani?"],
    [2, "Nega tarozi deyapsiz?"],
    [4, "Nega uchni ayiramiz?"],
    [4, "Ikkala tomondan nega?"],
    [8, "Nega ikkiga bo'lamiz?"],
    [8, "Ikki iks degani nima?"],
  ],
  "pct-of-number": [
    [1, "Foiz nima?"],
    [1, "Yuzdan bir qism nima degani?"],
    [5, "Nega to'rtga bo'lamiz?"],
    [5, "Yigirma besh foiz nega chorak?"],
    [8, "Chorak nima?"],
    [8, "Bir yuz yigirmani to'rtga qanday bo'lamiz?"],
  ],
  "geo-area-rect": [
    [2, "Yuz nima degani?"],
    [4, "Nega besh karra uch?"],
    [7, "Kvadrat metr nima?"],
    [8, "Perimetr nima?"],
    [8, "Yuz bilan perimetrning farqi nima?"],
  ],
};

// ── helpers (the same request shapes as scripts/bench-answers.mjs and the lesson player) ─────────────────────────
let cookie = "";
async function req(p, init = {}) {
  const res = await fetch(BASE + p, { ...init, headers: { ...(init.headers ?? {}), ...(cookie ? { cookie } : {}) } });
  const sc = res.headers.get("set-cookie");
  if (sc) cookie = sc.split(";")[0];
  return res;
}
const ttsText = (s) => s.replace(/[ʻʼ’‘`]/g, "'");
const ttsPath = (text, tutor, emotion, extra) =>
  `/api/tts?voice=${encodeURIComponent(tutor)}&text=${encodeURIComponent(ttsText(text))}${emotion && emotion !== "neutral" ? `&emotion=${encodeURIComponent(emotion)}` : ""}${extra}`;
let asked = 0;
async function guest(tutor) {
  cookie = "";
  // a fresh guest every 50 questions: the live-answer rate limit is per learner (60 an hour)
  const u = await req("/api/user", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ nickname: "Warm", grade: 6, characterId: tutor }) });
  if (!u.ok) throw new Error(`guest: ${u.status}`);
}
async function credits() {
  const r = await req("/dev/credits");
  return r.ok ? (await r.json()).today : null;
}

let spent = 0;
let stop = "";
/** voice one line unless cached; false = stop the run (not stored / over budget) */
async function voice(text, tutor, emotion, extra) {
  const c = await (await req(ttsPath(text, tutor, emotion, `${extra}&check=1`))).json().catch(() => null);
  if (!c) return { cached: false, ok: false };
  if (c.cached) return { cached: true, ok: true, credits: 0 };
  if (DRY) {
    spent += c.credits ?? 0;
    return { cached: false, ok: true, credits: c.credits ?? 0 };
  }
  if (spent + (c.credits ?? 0) > BUDGET) {
    stop ||= `budget ${BUDGET} reached (${Math.round(spent)} spent)`;
    return { cached: false, ok: false };
  }
  const t0 = performance.now();
  const r = await req(ttsPath(text, tutor, emotion, `${extra}&wait=long&src=warm`));
  await r.arrayBuffer().catch(() => null);
  const cache = r.headers.get("x-tts-cache");
  const saved = r.status === 200 && (cache === "hit" || r.headers.get("x-tts-stored") === "1");
  if (!saved) {
    stop ||= `line not stored (HTTP ${r.status}, x-tts-stored=${r.headers.get("x-tts-stored") ?? "—"}, ${cache ?? r.headers.get("x-tts-error") ?? ""}): ${tutor} · ${text.slice(0, 50)}`;
    return { cached: false, ok: false };
  }
  spent += c.credits ?? 0;
  return { cached: false, ok: true, credits: c.credits ?? 0, ms: Math.round(performance.now() - t0) };
}

/** one interrupt question, exactly as the runner sends it → { source, steps, ms } */
async function ask(skillId, step, question, tutor, script) {
  if (asked++ % 50 === 0) await guest(tutor);
  const st = script.steps[step];
  const body = {
    mode: "interrupt",
    format: "steps",
    skillId,
    characterId: tutor,
    grade: 6,
    question,
    step,
    steps: script.steps.length,
    segment: (st?.text ?? "").replace(/\{tutor\}/g, tutor),
    board: [],
    history: [],
  };
  const t0 = performance.now();
  const res = await req("/api/tutor", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const text = await res.text();
  const ms = Math.round(performance.now() - t0);
  const ev = (name) => [...text.matchAll(new RegExp(`event: ${name}\\ndata: (.*)`, "g"))].map((m) => JSON.parse(m[1]));
  const meta = Object.assign({}, ...ev("meta"));
  return { source: meta.source ?? `http ${res.status}`, reason: meta.reason, steps: ev("step"), ms };
}

// ── run ───────────────────────────────────────────────────────────────────────────────────────────────────────────
const report = { base: BASE, label: LABEL, dry: DRY, at: new Date().toISOString(), version: null, budget: BUDGET, credits: {}, fillers: [], answers: [], summary: {} };
report.version = await (await req("/version")).json().catch(() => null);
report.credits.before = await credits();
console.log(`warm ${LABEL} on ${BASE} (${report.version?.short ?? "?"})${DRY ? " — DRY (check=1 only)" : ""}; budget ${BUDGET}; credits today ${report.credits.before?.credits ?? "?"}`);

if (ONLY.has("fillers")) {
  const src = fs.readFileSync("src/lib/lesson/fillers.ts", "utf8");
  const FILLERS = {};
  for (const name of ["FILLER_LINES", "WAIT_LINES"]) {
    const block = new RegExp(`export const ${name} = \\{([\\s\\S]*?)\\n\\} as const`).exec(src)?.[1] ?? "";
    for (const m of block.matchAll(/^\s{2}(\w+): (\[[\s\S]*?\]|"[^"]*")/gm)) (FILLERS[m[1]] ??= []).push(...[...m[2].matchAll(/"([^"]*)"/g)].map((x) => x[1]));
  }
  const emotion = /FILLER_EMOTION = "(\w+)"/.exec(src)?.[1] ?? "thinking";
  for (const tutor of TUTORS) {
    for (const line of FILLERS[tutor] ?? []) {
      if (stop) break;
      const v = await voice(line, tutor, emotion, "&keep=1");
      report.fillers.push({ tutor, line, ...v });
      console.log(`  filler ${tutor.padEnd(7)} ${v.cached ? "cached" : v.ok ? `voiced (${v.credits} cr${v.ms ? `, ${v.ms} ms` : ""})` : "SKIPPED"}  "${line}"`);
    }
  }
}

if (ONLY.has("answers")) {
  outer: for (const [skillId, qs] of Object.entries(WARM)) {
    const script = JSON.parse(fs.readFileSync(`src/data/lessons/${skillId}.json`, "utf8"));
    for (const [step, question] of qs) {
      for (const tutor of TUTORS) {
        if (stop) break outer;
        const a = await ask(skillId, step, question, tutor, script);
        const lines = a.steps.filter((s) => s.text);
        const row = { skillId, step, question, tutor, source: a.source, reason: a.reason, ms: a.ms, lines: [] };
        const answer = ["llm", "interrupt-cache", "pinned"].includes(a.source);
        if (answer)
          for (const s of lines) {
            const v = await voice(s.text, tutor, s.emotion, "");
            row.lines.push({ text: s.text, ...v });
            if (!v.ok) break;
          }
        report.answers.push(row);
        const voiced = row.lines.filter((l) => l.ok && !l.cached).length;
        const had = row.lines.filter((l) => l.cached).length;
        console.log(`  ${skillId}#${step} ${tutor.padEnd(7)} "${question}" → ${a.source}${a.reason ? ` (${a.reason})` : ""} ${a.ms} ms; voice: ${had} cached, ${voiced} new`);
      }
    }
  }
}

const by = (arr, f) => arr.reduce((m, x) => ((m[f(x)] = (m[f(x)] ?? 0) + 1), m), {});
const lines = report.answers.flatMap((r) => r.lines);
report.credits.after = await credits();
report.summary = {
  stop: stop || null,
  fillers: { total: report.fillers.length, cachedBefore: report.fillers.filter((f) => f.cached).length, voiced: report.fillers.filter((f) => f.ok && !f.cached).length },
  answers: { total: report.answers.length, sources: by(report.answers, (r) => r.source) },
  answerLines: { total: lines.length, cachedBefore: lines.filter((l) => l.cached).length, voiced: lines.filter((l) => l.ok && !l.cached).length },
  creditsEstimated: Math.round(spent),
  creditsTodayDelta: report.credits.after && report.credits.before ? Math.round(report.credits.after.credits - report.credits.before.credits) : null,
};
fs.mkdirSync("docs/plan/answer-speed", { recursive: true });
fs.writeFileSync(OUT, JSON.stringify(report, null, 2));
console.log(JSON.stringify(report.summary, null, 2));
console.log(`→ ${OUT}`);
