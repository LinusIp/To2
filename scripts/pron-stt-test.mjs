// The pronunciation test set (docs/english/pronunciation.md §5, owner budget 11 Dec 2026: ~200 VoiceLab credits):
// recorded clips of children / the team saying the items right and the Uzbek way go through production /api/stt (the
// same STT a lesson uses), and each transcript through checkPronunciation — so we see how often the check is right
// before trusting it. Tunes the accept / near-miss lists in src/config/courses/english/pronunciation/items.ts.
//
// Clips: one folder, file names  <itemId>__<right|uzbek>__<anything>.wav|.webm|.m4a   e.g. letter-b__uzbek__aziz.wav
//   (item ids: letter-a … letter-z, sound-th, sound-w, sound-short-a, sound-h, word-apple, word-water, word-three,
//    word-teacher, word-school, phrase-1 … phrase-4). WAV durations are read exactly; other formats are estimated from
//   their size (~16 kB/s for webm/opus, a safe overestimate).
//
//   node scripts/pron-stt-test.mjs <folder>                      DRY RUN (default): clips, seconds, credits — sends nothing
//   node scripts/pron-stt-test.mjs <folder> --run --max-credits=220 [https://base]   the paid run, refuses above the cap
//
// STT costs ~1.65 credits per second of audio (REPORT.md bench). Clips are sent and dropped by the server (never stored).
import { build } from "esbuild";
import path from "node:path";
import fs from "node:fs";
import os from "node:os";

const args = process.argv.slice(2);
const dir = args.find((a) => !a.startsWith("-") && !a.startsWith("http"));
const base = args.find((a) => a.startsWith("http")) ?? "https://buddyapp.uz";
const RUN = args.includes("--run");
const MAX = Number(args.find((a) => a.startsWith("--max-credits="))?.split("=")[1] ?? 0);
const PER_SECOND = 1.65;
if (!dir || !fs.existsSync(dir)) {
  console.error("usage: node scripts/pron-stt-test.mjs <folder of clips> [--run --max-credits=N] [baseUrl]");
  process.exit(1);
}

const out = path.join(os.tmpdir(), `to2-pron-${process.pid}.mjs`);
await build({
  stdin: {
    contents: `export { pronItem } from "@/config/courses/english/pronunciation/items";
      export { checkPronunciation } from "@/config/courses/english/pronunciation/check";`,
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
const { pronItem, checkPronunciation } = await import("file://" + out);
fs.rmSync(out, { force: true });

/** seconds of a clip: exact for PCM WAV (byte rate in the header), an overestimate for compressed audio */
function seconds(file) {
  const b = fs.readFileSync(file);
  if (b.toString("ascii", 0, 4) === "RIFF" && b.toString("ascii", 8, 12) === "WAVE") {
    const byteRate = b.readUInt32LE(28);
    let off = 12;
    while (off + 8 <= b.length) {
      const id = b.toString("ascii", off, off + 4);
      const size = b.readUInt32LE(off + 4);
      if (id === "data") return size / byteRate;
      off += 8 + size + (size % 2);
    }
  }
  return b.length / 16_000;
}

const clips = fs
  .readdirSync(dir)
  .filter((f) => /\.(wav|webm|m4a|ogg|mp3)$/i.test(f))
  .map((f) => {
    const [item, want] = f.split("__");
    return { f, file: path.join(dir, f), item: pronItem(item), itemId: item, want, s: seconds(path.join(dir, f)) };
  });
const bad = clips.filter((c) => !c.item || !["right", "uzbek"].includes(c.want));
for (const c of bad) console.warn(`! skipped ${c.f}: unknown item "${c.itemId}" or kind "${c.want}" (right|uzbek)`);
const good = clips.filter((c) => !bad.includes(c));
const secs = good.reduce((n, c) => n + c.s, 0);
const credits = Math.ceil(secs * PER_SECOND);
console.log(`${good.length} clips, ${secs.toFixed(1)} s of audio → ~${credits} credits (${PER_SECOND}/s). ${RUN ? "" : "DRY RUN: nothing sent."}`);
if (!RUN) process.exit(0);
if (credits > MAX) {
  console.error(`refusing: ~${credits} credits is over --max-credits=${MAX}`);
  process.exit(1);
}

// the check is right when a "right" clip passes and an "uzbek" clip does not
const rows = [];
for (const c of good) {
  const fd = new FormData();
  fd.append("audio", new Blob([fs.readFileSync(c.file)]), c.f);
  const r = await fetch(`${base}/api/stt`, { method: "POST", body: fd });
  const text = r.ok ? ((await r.json()).text ?? "") : "";
  const verdict = checkPronunciation(c.item, text).verdict;
  const ok = c.want === "right" ? verdict === "right" : verdict !== "right";
  rows.push({ ...c, text, verdict, ok, status: r.status });
  console.log(`${ok ? "ok " : "BAD"}\t${c.itemId}\t${c.want}\t${verdict}\t${JSON.stringify(text)}${r.ok ? "" : `\t(status ${r.status})`}`);
}
const right = rows.filter((r) => r.want === "right");
const uz = rows.filter((r) => r.want === "uzbek");
const pct = (xs) => (xs.length ? Math.round((100 * xs.filter((r) => r.ok).length) / xs.length) : 0);
console.log(`\nright said right → passed: ${pct(right)}% of ${right.length}; said the Uzbek way → not passed: ${pct(uz)}% of ${uz.length}`);
