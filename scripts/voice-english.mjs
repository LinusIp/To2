// The English voicing plan for the one English teacher (speaking-buddy, VoiceLab lison-v2, 1.5 credits / character):
// exact characters and credits per lesson, counted OFFLINE from the same line list the warm-up uses
// (src/lib/ai/warmLines.ts: every line the runner can say, {tutor} = Buddy, ttsText). Contacts nothing, spends nothing.
//
//   node scripts/voice-english.mjs              the table + the totals per budget group
//   node scripts/voice-english.mjs --list       every line (lesson, kind, emotion, text)
//   node scripts/voice-english.mjs --json       the same numbers as JSON
//
// Then (main session, after release, owner budget 11 Dec 2026: ~21,200 credits for the 5 rewritten lessons):
//   1. free check against production (what is already cached, what it would cost):
//        WARM_VOICES=speaking-buddy node scripts/warm-lessons.mjs --dry-run --groups=lessons --only=<ids printed below>
//   2. the paid run, capped at the number printed below:
//        WARM_VOICES=speaking-buddy node scripts/warm-lessons.mjs --groups=lessons --only=<ids> --max-credits=<N> --db-mb=<size>
//   3. add the voiced skill ids to VOICED_ENGLISH_LESSONS (src/config/courses/english/speaking/voice.ts): until then
//      the lessons play captions-only (the Uzbek lines) — English lines always use the English (Gemini) voice.
// English lines (talks, «Tinglash») are NOT VoiceLab: /api/english/say (Gemini TTS, cached in D1) — listed separately.
import { build } from "esbuild";
import path from "node:path";
import fs from "node:fs";
import os from "node:os";

const args = process.argv.slice(2);
const LIST = args.includes("--list");
const JSON_OUT = args.includes("--json");
const out = path.join(os.tmpdir(), `to2-voice-english-${process.pid}.mjs`);
await build({
  stdin: {
    contents: `export { ENGLISH_SCRIPTS, PRONUNCIATION_SCRIPTS } from "@/data/lessons";
      export { lessonWarmLines } from "@/lib/ai/warmLines";
      export { SPEAKING_TUTOR_ID } from "@/config/courses/english/speaking/tutor";
      export { SPEAKING_PERSONA } from "@/config/courses/english/speaking/persona";
      export { stepWithTutor } from "@/lib/lesson/tutorName";`,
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
const m = await import("file://" + out);
fs.rmSync(out, { force: true });
const { ENGLISH_SCRIPTS, PRONUNCIATION_SCRIPTS, lessonWarmLines, SPEAKING_TUTOR_ID, SPEAKING_PERSONA, stepWithTutor } = m;
/** = RATE in src/lib/server/credits.ts (not bundled here: it needs the Worker bindings) */
const RATE = { lison: 1, "lison-v2": 1.5 };
const creditsFor = (model, chars) => chars * (RATE[model] ?? 1);
const MODEL = SPEAKING_PERSONA.tts?.model ?? "lison-v2";

/** budget groups: what the owner approved, what is new on top */
/** the owner's approval, 11 Dec 2026 (re-voicing the 5 rewritten lessons in the one teacher's voice) */
const APPROVED = 21_200;
const REWRITTEN = ["en-alphabet", "en-pronouns", "en-to-be", "en-articles", "en-plurals"];
const groupOf = (id, kind) =>
  id.startsWith("en-say-") ? "C. pronunciation units (6)" : !REWRITTEN.includes(id) ? "B. new lessons (4)" : kind === "talk" ? "A2. talks in the 5 rewritten lessons" : "A1. the 5 rewritten lessons (approved ~21,200)";

const rows = [];
const lines = [];
const english = new Set();
for (const s of [...ENGLISH_SCRIPTS, ...PRONUNCIATION_SCRIPTS]) {
  const id = s.id.replace(/^path-/, "");
  // unique per lesson, like the warm-up (the cache is per text+emotion: a line shared by two lessons is paid once)
  for (const l of lessonWarmLines(s, SPEAKING_TUTOR_ID)) lines.push({ id, ...l, group: groupOf(id, l.kind) });
  for (const st of s.steps)
    if (st.kind === "converse") {
      const t = stepWithTutor(st, SPEAKING_PERSONA.name);
      for (const turn of t.turns) for (const l of [turn.ask, turn.react, turn.model, ...(turn.no ? [turn.no] : []), ...turn.traps.map((x) => x.recast)]) english.add(l.en);
    } else if (st.kind === "ask" && st.pronounce) english.add(st.english?.[0]?.word ?? "");
}
// one cache entry per (emotion, text) across all lessons: count each once, in the first lesson that says it
const seen = new Set();
const paid = lines.filter((l) => {
  const k = `${l.emotion}|${l.text}`;
  if (seen.has(k)) return false;
  seen.add(k);
  return true;
});
for (const s of [...ENGLISH_SCRIPTS, ...PRONUNCIATION_SCRIPTS]) {
  const id = s.id.replace(/^path-/, "");
  const mine = paid.filter((l) => l.id === id);
  const chars = mine.reduce((n, l) => n + l.text.length, 0);
  rows.push({ id, lines: mine.length, chars, credits: Math.round(creditsFor(MODEL, chars)) });
}
const groups = {};
for (const l of paid) {
  const g = (groups[l.group] ??= { lines: 0, chars: 0, credits: 0 });
  g.lines++;
  g.chars += l.text.length;
}
for (const g of Object.values(groups)) g.credits = Math.round(creditsFor(MODEL, g.chars));
const englishLines = [...english].filter(Boolean);
// talk lines with a slot ({name}, {number}) are filled at run time: each child's name is one new Gemini clip
const englishChars = englishLines.reduce((n, l) => n + l.length, 0);

if (JSON_OUT) {
  console.log(JSON.stringify({ voice: SPEAKING_TUTOR_ID, model: MODEL, rows, groups, gemini: { lines: englishLines.length, chars: englishChars } }, null, 2));
} else if (LIST) {
  for (const l of paid) console.log(`${l.id}\t${l.kind}\t${l.emotion}\t${l.text}`);
  for (const e of englishLines) console.log(`gemini\ten\t-\t${e}`);
} else {
  console.log(`Voice ${SPEAKING_TUTOR_ID} (${MODEL}, ${creditsFor(MODEL, 1)} credits/char). Offline count: nothing contacted, nothing spent.\n`);
  console.log("lesson".padEnd(24) + "lines".padStart(7) + "chars".padStart(9) + "credits".padStart(10));
  for (const r of rows) console.log(r.id.padEnd(24) + String(r.lines).padStart(7) + String(r.chars).padStart(9) + String(r.credits).padStart(10));
  console.log("\nby budget group:");
  for (const [k, g] of Object.entries(groups).sort()) console.log(`  ${k.padEnd(48)} ${String(g.lines).padStart(5)} lines ${String(g.chars).padStart(7)} chars ${String(g.credits).padStart(7)} credits`);
  const all = Object.values(groups).reduce((n, g) => n + g.credits, 0);
  console.log(`  ${"TOTAL".padEnd(48)} ${String(paid.length).padStart(5)} lines ${String(paid.reduce((n, l) => n + l.text.length, 0)).padStart(7)} chars ${String(all).padStart(7)} credits`);
  console.log(`\nEnglish voice (Gemini, not VoiceLab credits): ${englishLines.length} fixed English lines, ${englishChars} chars (+ one clip per new name/number a child says).`);
  const ids = (pred) => rows.filter((r) => pred(r.id)).map((r) => r.id).join(",");
  const five = ids((id) => REWRITTEN.includes(id));
  const credits = (pred) => Math.round(creditsFor(MODEL, paid.filter(pred).reduce((n, l) => n + l.text.length, 0)));
  const inFive = (l) => REWRITTEN.includes(l.id);
  const LATER = ["wrong", "feedback"]; // heard only after a wrong pick: the lines to leave for later if the budget is short
  const fullFive = credits(inFive);
  const coreFive = credits((l) => inFive(l) && !LATER.includes(l.kind));
  const kinds = [...new Set(paid.filter(inFive).map((l) => l.kind))].filter((k) => !LATER.includes(k)).join(",");
  console.log(`
the 5 rewritten lessons in his voice, talks included: ${fullFive} credits (owner approved ~${APPROVED}).`);
  console.log(`  every kind but ${LATER.join(" + ")} (heard only after a wrong pick): ${coreFive} credits; those two: ${fullFive - coreFive} more.`);
  console.log(`
free production check (main session):
  WARM_VOICES=${SPEAKING_TUTOR_ID} node scripts/warm-lessons.mjs --dry-run --groups=lessons --only=${five}`);
  console.log(`option 1, all of it (needs the owner to approve ${fullFive}):
  WARM_VOICES=${SPEAKING_TUTOR_ID} node scripts/warm-lessons.mjs --groups=lessons --only=${five} --max-credits=${fullFive} --db-mb=<wrangler d1 info to2>`);
  console.log(`option 2, inside the approved ${APPROVED} (wrong-answer lines then play captions-only or are voiced live on first use):
  WARM_VOICES=${SPEAKING_TUTOR_ID} node scripts/warm-lessons.mjs --groups=lessons --only=${five} --kinds=${kinds} --max-credits=${coreFive} --db-mb=<wrangler d1 info to2>`);
}
