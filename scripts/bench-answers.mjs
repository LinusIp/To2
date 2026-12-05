// Answer-speed benchmark against a running app (production by default). SPENDS VoiceLab credits (LLM + TTS + STT).
//
//   NODE_USE_ENV_PROXY=1 node scripts/bench-answers.mjs [baseUrl] [--set A|B] [--only interrupt,tts,stt,filler,warm]
//        [--tutors blokbek,lola,ziyo] [--out docs/plan/answer-speed/bench-<label>.json] [--label baseline]
//
// What it measures (one guest session, sequential calls so timings don't disturb each other):
//   interrupt  POST /api/tutor { mode: "interrupt", format: "steps" } for ~10 realistic learner questions at 3 steps of
//              3 bundled lessons → time to the first SSE `step`, time to `done`, steps, words, meta.source. Then the same
//              questions again (exact repeat) and a paraphrase of each (normaliser hit rate).
//   tts        GET /api/tts for every answer line exactly as the lesson player asks for it (voice = tutor, emotion, no lead /
//              keep): first time (fresh, ≤ 11 s budget, 204 = captions only) and again (cached). check=1 first for credits.
//   wait       what the learner waited before the tutor's voice: done + first line's TTS (the runner collects every step
//              before playing and voices each line when it starts) — the "thinks a lot" number.
//   stt        Uzbek audio made with /api/tts, sent to /api/stt (5×).
//   filler     the instant filler lines (src/lib/lesson/fillers.ts) via check=1: cached or not.
// Credits: /dev/credits before and after (today's total, by source).
// Set A = baseline questions; set B = different questions with the same intent (use B after a release so the answer
// cache warmed by A doesn't flatter the numbers).
import fs from "node:fs";
import path from "node:path";

const args = process.argv.slice(2);
const flag = (n, d) => {
  const i = args.indexOf(`--${n}`);
  return i >= 0 ? args[i + 1] : d;
};
const BASE = (args.find((a) => /^https?:/.test(a)) ?? "https://to2.locallabs-io.workers.dev").replace(/\/$/, "");
const SET = flag("set", "A");
const ONLY = new Set((flag("only", "interrupt,tts,stt,filler") ?? "").split(","));
const TUTORS = flag("tutors", "blokbek,lola,ziyo").split(",");
const LABEL = flag("label", "baseline");
const OUT = flag("out", `docs/plan/answer-speed/bench-${LABEL}.json`);

// ── the questions: realistic phrasings (what a 10–15 year old types or says) ──────────────────────────────────────
// step = 0-based step index in the bundled script; each entry: [set A question, set B question, paraphrase of A]
const PLAN = [
  {
    skillId: "frac-add-unlike",
    steps: [
      { step: 2, qs: [
        ["Nega bloklarni bir xil qilish kerak?", "Bloklar nega teng bo'lishi kerak?", "nega bloklar bir xil bo'lishi kerak"],
        ["Kasr nima o'zi?", "Kasr degani nima?", "kasr nima"],
        ["Tushunmadim, qaytadan tushuntiring", "Yana bir marta tushuntirib bering", "tushunmadim qayta tushuntiring"],
      ] },
      { step: 6, qs: [
        ["Nega maxrajlarni ko'paytirdik?", "Maxrajlarni nega ko'paytiramiz?", "nega maxrajlarni ko'paytirdik"],
        ["Nega oltiga keltirdik?", "Nega aynan olti?", "nega oltiga"],
        ["Surat nima?", "Surat degani nima?", "surat nima o'zi"],
      ] },
      { step: 9, qs: [
        ["Uchdan bir qanday qilib oltidan ikki bo'ldi?", "Nega uchdan bir oltidan ikkiga teng?", "uchdan bir qanday oltidan ikki bo'ldi"],
        ["Suratni nechaga ko'paytiramiz?", "Suratni nimaga ko'paytirish kerak?", "suratni nechaga ko'paytiramiz"],
      ] },
    ],
  },
  {
    skillId: "eq-two-step",
    steps: [
      { step: 2, qs: [
        ["Tenglama nima?", "Tenglama degani nima?", "tenglama nima o'zi"],
        ["Iks nima degani?", "X harfi nimani bildiradi?", "iks nima"],
        ["Nega tarozi deyapsiz?", "Tenglama nega tarozi?", "nega tarozi"],
      ] },
      { step: 4, qs: [
        ["Nega uchni ayiramiz?", "Uchni nega ayirish kerak?", "nega uchni ayirdik"],
        ["Ikkala tomondan nega?", "Nega ikkala tomondan ayiramiz?", "nega ikkala tomondan"],
      ] },
      { step: 8, qs: [
        ["Nega ikkiga bo'lamiz?", "Ikkiga bo'lish nega kerak?", "nega ikkiga bo'ldik"],
        ["Ikki iks degani nima?", "Ikki iks bu nima?", "ikki iks nima degani"],
      ] },
    ],
  },
  {
    skillId: "pct-of-number",
    steps: [
      { step: 1, qs: [
        ["Foiz nima?", "Foiz degani nima?", "foiz nima o'zi"],
        ["Yuzdan bir qism nima degani?", "Yuzdan bir degani nima?", "yuzdan bir qism nima"],
      ] },
      { step: 5, qs: [
        ["Nega to'rtga bo'lamiz?", "To'rtga nega bo'lish kerak?", "nega to'rtga bo'ldik"],
        ["Yigirma besh foiz nega chorak?", "Nega yigirma besh foiz to'rtdan bir?", "yigirma besh foiz nega chorak"],
      ] },
      { step: 8, qs: [
        ["Chorak nima?", "Chorak degani nima?", "chorak nima o'zi"],
        ["Bir yuz yigirmani to'rtga qanday bo'lamiz?", "Yuz yigirma to'rtga qanday bo'linadi?", "bir yuz yigirmani to'rtga qanday bo'lamiz"],
      ] },
    ],
  },
];

// ── tiny helpers ──────────────────────────────────────────────────────────────────────────────────────────────────
let cookie = "";
const now = () => performance.now();
async function req(p, init = {}) {
  const res = await fetch(BASE + p, { ...init, headers: { ...(init.headers ?? {}), ...(cookie ? { cookie } : {}) } });
  const sc = res.headers.get("set-cookie");
  if (sc) cookie = sc.split(";")[0];
  return res;
}
const pct = (xs, p) => {
  const a = xs.filter((x) => Number.isFinite(x)).sort((x, y) => x - y);
  if (!a.length) return null;
  return Math.round(a[Math.min(a.length - 1, Math.max(0, Math.ceil((p / 100) * a.length) - 1))]);
};
const stats = (xs) => ({ n: xs.filter(Number.isFinite).length, median: pct(xs, 50), p90: pct(xs, 90), max: pct(xs, 100) });
const words = (s) => (s ?? "").split(/\s+/).filter(Boolean).length;
const load = (skillId) => JSON.parse(fs.readFileSync(`src/data/lessons/${skillId}.json`, "utf8"));
const ttsText = (s) => s.replace(/[ʻʼ’‘`]/g, "'");

async function credits() {
  const r = await req("/dev/credits");
  return r.ok ? r.json() : null;
}

/** one interrupt question → timings + the answer steps */
async function ask({ skillId, step, question, tutor, script }) {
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
    segment: (st.text ?? "").replace(/\{tutor\}/g, tutor),
    board: [],
    history: [],
  };
  const t0 = now();
  const res = await req("/api/tutor", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const out = { skillId, step, question, tutor, status: res.status, firstStepMs: null, metaMs: null, doneMs: null, steps: [], meta: {} };
  if (!res.ok || !res.body) return out;
  const reader = res.body.getReader();
  const dec = new TextDecoder();
  let buf = "";
  for (;;) {
    const { value, done } = await reader.read();
    if (value) buf += dec.decode(value, { stream: true });
    let i;
    while ((i = buf.indexOf("\n\n")) >= 0) {
      const block = buf.slice(0, i);
      buf = buf.slice(i + 2);
      const ev = /^event: (.*)$/m.exec(block)?.[1];
      const data = /^data: (.*)$/m.exec(block)?.[1];
      const t = Math.round(now() - t0);
      if (ev === "meta") {
        out.metaMs ??= t;
        out.meta = { ...out.meta, ...JSON.parse(data) };
      } else if (ev === "step") {
        out.firstStepMs ??= t;
        out.steps.push({ ...JSON.parse(data), atMs: t });
      } else if (ev === "done") out.doneMs = t;
    }
    if (done) break;
  }
  out.doneMs ??= Math.round(now() - t0);
  return out;
}

/** the answer line's audio exactly as the lesson player asks for it */
async function tts(text, tutor, emotion, extra = "") {
  const em = emotion && emotion !== "neutral" ? `&emotion=${encodeURIComponent(emotion)}` : "";
  const u = `/api/tts?voice=${encodeURIComponent(tutor)}&text=${encodeURIComponent(ttsText(text))}${em}${extra}`;
  const t0 = now();
  const r = await req(u);
  const buf = r.status === 200 && !extra.includes("check=1") ? await r.arrayBuffer() : null;
  const j = extra.includes("check=1") ? await r.json().catch(() => null) : null;
  return { ms: Math.round(now() - t0), status: r.status, cache: r.headers.get("x-tts-cache"), bytes: buf?.byteLength ?? 0, check: j, audio: buf };
}

// ── run ───────────────────────────────────────────────────────────────────────────────────────────────────────────
const report = { base: BASE, set: SET, label: LABEL, at: new Date().toISOString(), version: null, credits: {}, interrupt: [], repeat: [], paraphrase: [], tts: [], stt: [], filler: [], summary: {} };
report.version = await (await req("/version")).json().catch(() => null);
const c0 = await credits();
report.credits.before = c0?.today ?? null;
console.log(`bench ${LABEL} on ${BASE} (${report.version?.short ?? "?"}), set ${SET}; credits today before: ${c0?.today?.credits ?? "?"}`);

const u = await req("/api/user", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ nickname: "Bench", grade: 6, characterId: TUTORS[0] }) });
if (!u.ok) throw new Error(`guest: ${u.status}`);

const col = SET === "B" ? 1 : 0;
let k = 0;
if (ONLY.has("interrupt") || ONLY.has("tts")) {
  for (const lesson of PLAN) {
    const script = load(lesson.skillId);
    for (const s of lesson.steps) {
      for (const q of s.qs) {
        const tutor = TUTORS[k++ % TUTORS.length];
        const r = await ask({ skillId: lesson.skillId, step: s.step, question: q[col], tutor, script });
        const say = r.steps.filter((x) => x.text);
        r.words = say.reduce((n, x) => n + words(x.text), 0);
        r.firstWords = words(say[0]?.text);
        console.log(
          `  ${lesson.skillId}#${s.step} ${tutor.padEnd(7)} "${q[col]}" → ${r.meta.source ?? r.status} first step ${r.firstStepMs} ms, done ${r.doneMs} ms, ${r.steps.length} steps, ${r.words} words`,
        );
        // the answer's voice, line by line, as the player would ask for it (fresh, then cached)
        if (ONLY.has("tts")) {
          r.tts = [];
          for (const x of say) {
            const chk = await tts(x.text, tutor, x.emotion, "&check=1");
            const fresh = await tts(x.text, tutor, x.emotion);
            const again = await tts(x.text, tutor, x.emotion);
            const row = { text: x.text, tutor, chars: x.text.length, wasCached: chk.check?.cached ?? null, credits: chk.check?.credits ?? 0, freshMs: fresh.ms, freshStatus: fresh.status, freshCache: fresh.cache, againMs: again.ms, againStatus: again.status, againCache: again.cache };
            r.tts.push(row);
            report.tts.push(row);
            console.log(`      tts ${row.wasCached ? "cached" : "fresh "} ${String(row.freshMs).padStart(6)} ms (${fresh.status} ${fresh.cache}) → again ${row.againMs} ms (${again.status} ${again.cache})  ${x.text.slice(0, 50)}`);
          }
          // what the learner waited before hearing the tutor: the runner collects every step (done), then voices line 1
          const t1 = r.tts[0];
          r.waitMs = t1 ? r.doneMs + (t1.freshStatus === 200 ? t1.freshMs : NaN) : NaN;
          r.firstVoiced = t1 ? t1.freshStatus === 200 : false;
        }
        report.interrupt.push(r);
      }
    }
  }
  // the same questions again (exact repeat → answer cache) and a paraphrase (normaliser hit rate)
  if (ONLY.has("interrupt")) {
    k = 0;
    for (const lesson of PLAN) {
      const script = load(lesson.skillId);
      for (const s of lesson.steps) {
        for (const q of s.qs) {
          const tutor = TUTORS[k++ % TUTORS.length];
          const rep = await ask({ skillId: lesson.skillId, step: s.step, question: q[col], tutor, script });
          const par = await ask({ skillId: lesson.skillId, step: s.step, question: q[2], tutor, script });
          for (const [arr, r] of [[report.repeat, rep], [report.paraphrase, par]]) {
            arr.push({ question: r.question, source: r.meta.source, firstStepMs: r.firstStepMs, doneMs: r.doneMs, steps: r.steps.length });
          }
          console.log(`  repeat ${rep.meta.source} ${rep.doneMs} ms · paraphrase "${q[2]}" ${par.meta.source} ${par.doneMs} ms`);
        }
      }
    }
  }
}

// STT: Uzbek audio from /api/tts (a question in the tutor's voice) → /api/stt
if (ONLY.has("stt")) {
  const lines = ["Nega maxrajlarni ko'paytirdik?", "Foiz nima degani?", "Tenglama nima?", "Nega to'rtga bo'lamiz?", "Tushunmadim, qaytadan tushuntiring."];
  for (const [i, line] of lines.entries()) {
    const a = await tts(line, TUTORS[i % TUTORS.length], "neutral");
    if (a.status !== 200 || !a.audio) {
      console.log(`  stt: no audio for "${line}" (${a.status} ${a.cache})`);
      continue;
    }
    const fd = new FormData();
    fd.append("audio", new Blob([a.audio], { type: "audio/wav" }), "q.wav");
    const t0 = now();
    const r = await req("/api/stt", { method: "POST", body: fd });
    const j = await r.json().catch(() => ({}));
    const row = { line, ms: Math.round(now() - t0), status: r.status, text: j.text ?? "", audioBytes: a.bytes };
    report.stt.push(row);
    console.log(`  stt ${row.ms} ms (${r.status}) "${line}" → "${row.text}"`);
  }
}

// fillers: are the instant lines cached for every tutor? (check=1, free)
if (ONLY.has("filler")) {
  // src/lib/lesson/fillers.ts: FILLER_LINES (tutor → lines) + WAIT_LINES (tutor → line), read as text (no TS loader)
  const FILLERS = {};
  try {
    const src = fs.readFileSync("src/lib/lesson/fillers.ts", "utf8");
    for (const name of ["FILLER_LINES", "WAIT_LINES"]) {
      const block = new RegExp(`export const ${name} = \\{([\\s\\S]*?)\\n\\} as const`).exec(src)?.[1] ?? "";
      for (const m of block.matchAll(/^\s{2}(\w+): (\[[\s\S]*?\]|"[^"]*")/gm)) {
        const lines = [...m[2].matchAll(/"([^"]*)"/g)].map((x) => x[1]);
        (FILLERS[m[1]] ??= []).push(...lines);
      }
    }
  } catch {
    /* no fillers on this commit */
  }
  for (const [tutor, lines] of Object.entries(FILLERS)) {
    if (!TUTORS.includes(tutor)) continue;
    for (const line of lines) {
      const c = await tts(line, tutor, "thinking", "&keep=1&check=1");
      const g = c.check?.cached ? await tts(line, tutor, "thinking", "&keep=1") : null;
      const row = { tutor, line, cached: !!c.check?.cached, credits: c.check?.credits ?? 0, ms: g?.ms ?? null, status: g?.status ?? null };
      report.filler.push(row);
      console.log(`  filler ${tutor} ${row.cached ? `cached ${row.ms} ms` : `NOT cached (${row.credits} cr)`} "${line}"`);
    }
  }
}

// ── summary ───────────────────────────────────────────────────────────────────────────────────────────────────────
const I = report.interrupt;
const live = I.filter((r) => r.meta.source === "llm");
const T = report.tts;
const by = (arr, f) => arr.reduce((m, x) => ((m[f(x)] = (m[f(x)] ?? 0) + 1), m), {});
report.summary = {
  interrupt: {
    sources: by(I, (r) => r.meta.source ?? `http ${r.status}`),
    llm_firstStepMs: stats(live.map((r) => r.firstStepMs)),
    llm_doneMs: stats(live.map((r) => r.doneMs)),
    all_firstStepMs: stats(I.map((r) => r.firstStepMs)),
    all_doneMs: stats(I.map((r) => r.doneMs)),
    steps: stats(I.map((r) => r.steps.length)),
    words: stats(I.map((r) => r.words)),
    firstLineWords: stats(I.map((r) => r.firstWords)),
    waitBeforeVoiceMs: stats(I.map((r) => r.waitMs)),
    firstLineVoiced: `${I.filter((r) => r.firstVoiced).length}/${I.length}`,
  },
  repeat: { sources: by(report.repeat, (r) => r.source), doneMs: stats(report.repeat.map((r) => r.doneMs)) },
  paraphrase: { sources: by(report.paraphrase, (r) => r.source), doneMs: stats(report.paraphrase.map((r) => r.doneMs)) },
  tts: {
    freshMs: stats(T.filter((t) => !t.wasCached).map((t) => t.freshMs)),
    freshVoiced: `${T.filter((t) => !t.wasCached && t.freshStatus === 200).length}/${T.filter((t) => !t.wasCached).length}`,
    cachedMs: stats(T.filter((t) => t.againStatus === 200).map((t) => t.againMs)),
    creditsEstimated: T.reduce((n, t) => n + (t.credits ?? 0), 0),
  },
  stt: { ms: stats(report.stt.map((s) => s.ms)) },
  filler: { cached: `${report.filler.filter((f) => f.cached).length}/${report.filler.length}`, ms: stats(report.filler.map((f) => f.ms)) },
};
const c1 = await credits();
report.credits.after = c1?.today ?? null;
report.credits.spent = (c1?.today?.credits ?? 0) - (c0?.today?.credits ?? 0);
report.credits.bySourceAfter = c1?.bySource ?? null;
fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, JSON.stringify(report, null, 1));
console.log(JSON.stringify(report.summary, null, 1));
console.log(`credits spent (today's total delta, includes other users): ${report.credits.spent} → ${OUT}`);
