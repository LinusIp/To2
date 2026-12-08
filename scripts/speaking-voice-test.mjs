// Speaking tutor voice test (8 Dec 2026, owner-approved budget: ≤ 2,000 credits for this part).
//
//   node scripts/speaking-voice-test.mjs --list                  free: TTS languages + voice catalog (names, ids, tags)
//   node scripts/speaking-voice-test.mjs --dry-run [--plan=a|b]  prints the planned TTS calls + estimated credits
//   node scripts/speaking-voice-test.mjs --run [--plan=a|b]      voices them into voice-test/speaking/ (git-ignored)
//   node scripts/speaking-voice-test.mjs --check [--run]         pitch of each clip + STT round trip (dry run first)
//
// The key is read from .dev.vars (VOICELAB_ENV_FILE or the main checkout's .dev.vars) inside this script only; it is
// never printed or written anywhere. Every paid call is added to voice-test/speaking/tally.json; a run refuses to go
// over the part's cap (CAP) counting what the tally already has.
import { mkdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(ROOT, "voice-test", "speaking");
const TALLY = join(OUT, "tally.json");
const CAP = 2000;
const BASE = "https://api.voicelab.uz";
const args = new Set(process.argv.slice(2));
const plan = (process.argv.find((a) => a.startsWith("--plan=")) ?? "--plan=a").slice(7);

function key() {
  const candidates = [process.env.VOICELAB_ENV_FILE, join(ROOT, ".dev.vars"), resolve(ROOT, "../../../.dev.vars")].filter(Boolean);
  for (const f of candidates) {
    if (!existsSync(f)) continue;
    const m = /^VOICELAB_API_KEY\s*=\s*"?([^"\r\n]+)"?/m.exec(readFileSync(f, "utf8"));
    if (m) return m[1].trim();
  }
  throw new Error("no VOICELAB_API_KEY in .dev.vars");
}

async function get(path) {
  const r = await fetch(BASE + path, { headers: { Authorization: `Bearer ${key()}` } });
  const text = await r.text();
  try {
    return { status: r.status, json: JSON.parse(text) };
  } catch {
    return { status: r.status, json: null, text: text.slice(0, 200) };
  }
}

// ── the clips ────────────────────────────────────────────────────────────────
const UZ = "Bu iborani do'stingga aytasan, o'qituvchingga emas.";
const EN = "Hi! I'm new here. What's your name?";
const MIX = "Inglizchada shunday deymiz: Nice to meet you!";
const EN2 = "Nice to meet you! Where are you from?";

// ids from GET /v1/voices (8 Dec 2026). Both models are multilingual (34 languages incl. en + uz); a voice runs only
// on the models whose voice list has it (GET /v1/voices?model_id=…): Mirzaev is lison-v2 only (1.5 credits/char).
const MIRZAEV = { id: "voice_o4CgiZ5BBgy30YpCnmuHqbK5", name: "Mirzaev", tag: "mirzaev", model: "lison-v2" };
const EN_CANDIDATES = [
  { id: "voice_EI0IsJ4uXYLbzMt7T5M4ylCT", name: "Eric", tag: "eric", model: "lison-v2" }, // male · conversational
  { id: "voice_ba626fc6-18c5-408f-8376-d49b95047bd7", name: "Theo — Upbeat explainer", tag: "theo", model: "lison" }, // male · 28 · General American
  { id: "voice_fh1Saw85TbMMscaDD9sZKe4-", name: "Michael", tag: "michael", model: "lison-v2" }, // male · conversational
];

/** plan a: Mirzaev first — Uzbek line, English (language en and uz), mixed line */
function planA() {
  return [
    { voice: MIRZAEV, lang: "uz", line: "uz", text: UZ },
    { voice: MIRZAEV, lang: "en", line: "en", text: EN },
    { voice: MIRZAEV, lang: "en", line: "en2", text: EN2 },
    { voice: MIRZAEV, lang: "uz", line: "en-as-uz", text: EN },
    { voice: MIRZAEV, lang: "uz", line: "mix", text: MIX },
  ];
}
/** plan b: native English candidates, the two English lines only */
function planB() {
  return EN_CANDIDATES.flatMap((v) => [
    { voice: v, lang: "en", line: "en", text: EN },
    { voice: v, lang: "en", line: "en2", text: EN2 },
  ]);
}

/** credits: max(chars × the model's rate (lison 1, lison-v2 1.5), est. seconds × 16.5); ~13 chars per second */
function estimate(c) {
  const secs = c.text.length / 13;
  return Math.ceil(Math.max(c.text.length * (c.voice.model === "lison-v2" ? 1.5 : 1), secs * 16.5));
}

function readTally() {
  return existsSync(TALLY) ? JSON.parse(readFileSync(TALLY, "utf8")) : { cap: CAP, used: 0, calls: [] };
}

async function voices(lang = "uz") {
  const out = [];
  for (let page = 1; page <= 5; page++) {
    const r = await get(`/v1/voices?language=${lang}&page_size=100&page=${page}`);
    const list = r.json?.voices ?? r.json?.data ?? r.json?.items ?? (Array.isArray(r.json) ? r.json : []);
    out.push(...list);
    if (list.length < 100) break;
  }
  return out;
}

/** median F0 (Hz) of a 16-bit mono WAV by autocorrelation over voiced 40 ms frames (a rough "how young" signal) */
function medianF0(buf) {
  const sr = buf.readUInt32LE(24);
  const data = buf.indexOf("data") + 8;
  const n = Math.floor((buf.length - data) / 2);
  const x = new Float32Array(n);
  for (let i = 0; i < n; i++) x[i] = buf.readInt16LE(data + i * 2) / 32768;
  const frame = Math.round(sr * 0.04);
  const f0s = [];
  for (let s = 0; s + frame * 2 < n; s += frame) {
    let e = 0;
    for (let i = 0; i < frame; i++) e += x[s + i] ** 2;
    if (e / frame < 1e-3) continue;
    let best = 0;
    let lag = 0;
    for (let l = Math.round(sr / 400); l <= Math.round(sr / 70); l++) {
      let c = 0;
      for (let i = 0; i < frame; i++) c += x[s + i] * x[s + i + l];
      if (c > best) (best = c), (lag = l);
    }
    if (lag && best / e > 0.5) f0s.push(sr / lag);
  }
  f0s.sort((a, b) => a - b);
  return f0s.length ? Math.round(f0s[Math.floor(f0s.length / 2)]) : null;
}

/** STT round trip (language en for English clips, uz otherwise): ≈ 1.65 credits per second of audio */
async function transcribe(file, lang) {
  const audio = readFileSync(file);
  const fd = new FormData();
  fd.append("audio", new Blob([audio], { type: "audio/wav" }), "clip.wav");
  fd.append("language", lang);
  const r = await fetch(BASE + "/v1/stt", { method: "POST", headers: { Authorization: `Bearer ${key()}`, "Idempotency-Key": crypto.randomUUID() }, body: fd });
  let job = await r.json();
  if (r.status >= 300) return `HTTP ${r.status} ${JSON.stringify(job).slice(0, 160)}`;
  for (let i = 0; i < 40 && job.status !== "completed" && job.status !== "failed"; i++) {
    await new Promise((s) => setTimeout(s, 600));
    job = await (await fetch(`${BASE}/v1/stt/transcriptions/${job.id}`, { headers: { Authorization: `Bearer ${key()}` } })).json();
  }
  return job.status === "completed" ? (job.transcript ?? "").trim() : `(${job.status})`;
}

async function main() {
  if (args.has("--list")) {
    const langs = await get("/v1/tts/languages");
    console.log("GET /v1/tts/languages →", langs.status, JSON.stringify(langs.json ?? langs.text).slice(0, 800));
    const lines = [];
    for (const lang of ["uz", "en"]) {
      const list = await voices(lang);
      console.log(`GET /v1/voices?language=${lang} → ${list.length} voices`);
      if (list[0]) console.log("  fields:", Object.keys(list[0]).join(", "));
      for (const x of list) lines.push([lang, x]);
    }
    for (const [lang, x] of lines) {
      process.stdout.write(lang + " ");
      const tags = [x.gender, x.age, x.accent, x.category, x.use_case, x.description].filter(Boolean).join(" · ");
      console.log(`- ${x.name} | ${x.id ?? x.voice_id} | ${JSON.stringify(x.language ?? x.languages ?? "")} | ${JSON.stringify(x.models ?? x.supported_models ?? "")} | ${tags.slice(0, 120)}`);
    }
    return;
  }
  if (args.has("--check")) {
    // the STT round trip + pitch of every clip in the tally (dry run unless --run)
    const tally = readTally();
    // a rejected request (HTTP 4xx, not billed) is retried; the tally keeps its estimate anyway (conservative)
    const clips = tally.calls.filter((c) => c.ok && c.file && (!c.stt || c.stt.startsWith("HTTP ")));
    const secs = clips.reduce((a, c) => a + (c.secs ?? 3), 0);
    const est = Math.ceil(secs * 1.65);
    console.log(`STT check: ${clips.length} clips, ${secs.toFixed(1)} s ≈ ${est} credits; tally ${tally.used} → ${tally.used + est} of ${CAP}`);
    for (const c of tally.calls.filter((c) => c.ok && c.file)) console.log(`  ${c.file}: median F0 ${medianF0(readFileSync(join(OUT, c.file)))} Hz`);
    if (!args.has("--run")) return console.log("(dry run: no STT calls)");
    if (tally.used + est > CAP) return console.log("STOP: over the cap");
    for (const c of clips) {
      c.stt = await transcribe(join(OUT, c.file), c.lang === "en" || c.line.startsWith("en") ? "en" : "uz");
      const cost = Math.ceil((c.secs ?? 3) * 1.65);
      tally.used += cost;
      c.sttEst = cost;
      console.log(`  ${c.file} → "${c.stt}" (≈ ${cost}, tally ${tally.used})`);
      writeFileSync(TALLY, JSON.stringify(tally, null, 2));
    }
    return;
  }
  const calls = plan === "b" ? planB() : planA();
  const tally = readTally();
  const est = calls.reduce((a, c) => a + estimate(c), 0);
  console.log(`plan ${plan}: ${calls.length} TTS calls`);
  for (const c of calls) console.log(`  ${c.voice.name} [${c.voice.model}, language ${c.lang}] ${c.line}: "${c.text}" (${c.text.length} chars) ≈ ${estimate(c)} credits`);
  console.log(`estimated ${est} credits; tally so far ${tally.used}; after ≈ ${tally.used + est} of the ${CAP} cap`);
  if (!args.has("--run")) return console.log("(dry run: nothing generated)");
  if (tally.used + est > CAP) return console.log("STOP: this batch would go over the cap; nothing generated");
  mkdirSync(OUT, { recursive: true });
  for (const c of calls) {
    const body = { text: c.text, language: c.lang, voice_id: c.voice.id, model_id: c.voice.model };
    const r = await fetch(BASE + "/v1/tts", { method: "POST", headers: { Authorization: `Bearer ${key()}`, "Content-Type": "application/json" }, body: JSON.stringify(body) });
    let audio = null;
    if (r.status === 200) audio = Buffer.from(await r.arrayBuffer());
    else if (r.status === 202) {
      const job = await r.json();
      for (let i = 0; i < 64 && !audio; i++) {
        await new Promise((s) => setTimeout(s, 700));
        const st = await (await fetch(`${BASE}/v1/tts/generations/${job.id}`, { headers: { Authorization: `Bearer ${key()}` } })).json();
        if (st.status === "completed" && st.audio_url) audio = Buffer.from(await (await fetch(st.audio_url)).arrayBuffer());
        if (st.status === "failed") break;
      }
    } else console.log(`  ${c.voice.tag} ${c.line}: HTTP ${r.status} ${(await r.text()).slice(0, 160)}`);
    const cost = estimate(c);
    tally.used += cost;
    const secs = audio && audio.length > 44 ? +((audio.length - 44) / (24000 * 2)).toFixed(2) : null;
    const file = `${c.voice.tag}-${c.line}.wav`;
    tally.calls.push({ at: new Date().toISOString(), voice: c.voice.name, model: c.voice.model, lang: c.lang, line: c.line, text: c.text, chars: c.text.length, secs, est: cost, ok: !!audio, file: audio ? file : undefined });
    if (audio) writeFileSync(join(OUT, file), audio);
    console.log(`  ${c.voice.tag} ${c.line}: ${audio ? `ok, ${secs}s` : "FAILED"}, ≈ ${cost} credits (tally ${tally.used})`);
    writeFileSync(TALLY, JSON.stringify(tally, null, 2));
  }
}

main().catch((e) => {
  console.error("error:", e.message);
  process.exit(1);
});
