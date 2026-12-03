// Before/after listening samples for the compact TTS store (0 credits: the real VoiceLab samples in docs/voice-samples).
// Usage: node scripts/compact-ab.mjs
// Writes docs/voice-samples/compact-ab/<name>-before.wav   the original VoiceLab audio (24 kHz 16-bit PCM)
//                                       <name>-after.wav    what a learner hears now: compactWav → expandWav
//                                                           (stored 16 kHz 8-bit µ-law, served as 16-bit PCM)
//                                       <name>-alt-22k-mulaw.wav   next step up A: 22.05 kHz µ-law
//                                       <name>-alt-16k-pcm16.wav   next step up B: 16 kHz 16-bit PCM (no µ-law)
// and prints objective measures (it can't judge by ear): the energy the 16 kHz rate removes above 8 kHz, the µ-law
// signal-to-noise ratio (overall and per 20 ms frame), the noise in the quietest frames, and KB per 4.8 s line.
import { build } from "esbuild";
import path from "node:path";
import fs from "node:fs";
import os from "node:os";

const out = path.join(os.tmpdir(), `to2-compact-ab-${process.pid}.mjs`);
await build({
  stdin: { contents: `export * from "@/lib/ai/audioCompact"; export { parseWav } from "@/lib/audio/wav";`, resolveDir: path.resolve("."), loader: "ts" },
  bundle: true,
  format: "esm",
  platform: "node",
  outfile: out,
  alias: { "@": path.resolve("src") },
  logLevel: "silent",
});
const { compactWav, expandWav, resample, mulawEncode, mulawDecode, parseWav } = await import("file://" + out.replace(/\\/g, "/"));
fs.rmSync(out, { force: true });

const SRC = "docs/voice-samples";
const DST = path.join(SRC, "compact-ab");
fs.mkdirSync(DST, { recursive: true });

const ab = (b) => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength);
function pcm16(buf) {
  const p = parseWav(buf);
  const dv = new DataView(p.data.buffer, p.data.byteOffset, p.data.byteLength);
  return { rate: p.sampleRate, x: Float32Array.from({ length: p.data.byteLength / 2 }, (_, i) => dv.getInt16(i * 2, true) / 32768) };
}
function wav16(x, rate) {
  const n = x.length;
  const b = Buffer.alloc(44 + n * 2);
  b.write("RIFF", 0);
  b.writeUInt32LE(36 + n * 2, 4);
  b.write("WAVEfmt ", 8);
  b.writeUInt32LE(16, 16);
  b.writeUInt16LE(1, 20);
  b.writeUInt16LE(1, 22);
  b.writeUInt32LE(rate, 24);
  b.writeUInt32LE(rate * 2, 28);
  b.writeUInt16LE(2, 32);
  b.writeUInt16LE(16, 34);
  b.write("data", 36);
  b.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) b.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(x[i] * 32768))), 44 + i * 2);
  return b;
}
const mulaw = (x) => Float32Array.from(x, (v) => mulawDecode(mulawEncode(v * 32768)) / 32768);
const energy = (x) => x.reduce((a, v) => a + v * v, 0);
const db = (r) => (10 * Math.log10(r)).toFixed(1);
/** per 20 ms frame: signal and error energy */
function frames(ref, test, rate) {
  const n = Math.round(rate * 0.02);
  const out = [];
  for (let i = 0; i + n <= Math.min(ref.length, test.length); i += n) {
    let s = 0,
      e = 0;
    for (let k = i; k < i + n; k++) {
      s += ref[k] * ref[k];
      e += (ref[k] - test[k]) ** 2;
    }
    out.push({ s: s / n, e: e / n });
  }
  return out;
}
const storedKbPerLine = (bytesPerSec) => ((Math.ceil((bytesPerSec * 4.8) / 3) * 4) / 1024).toFixed(0);

for (const name of ["blokbek", "lola", "ziyo"]) {
  const file = path.join(SRC, `${name}.wav`);
  if (!fs.existsSync(file)) continue;
  const buf = ab(fs.readFileSync(file));
  const orig = pcm16(buf);
  // the four files
  fs.copyFileSync(file, path.join(DST, `${name}-before.wav`));
  const after = Buffer.from(expandWav(compactWav(buf)));
  fs.writeFileSync(path.join(DST, `${name}-after.wav`), after);
  const r22 = resample(orig.x, orig.rate, 22050);
  fs.writeFileSync(path.join(DST, `${name}-alt-22k-mulaw.wav`), wav16(mulaw(r22), 22050));
  const r16 = resample(orig.x, orig.rate, 16000);
  fs.writeFileSync(path.join(DST, `${name}-alt-16k-pcm16.wav`), wav16(r16, 16000));

  // 1. what the 16 kHz rate removes: energy above 8 kHz (original vs band-limited back at 24 kHz)
  const band = resample(r16, 16000, orig.rate);
  const m = Math.min(band.length, orig.x.length);
  let hf = 0;
  for (let i = 0; i < m; i++) hf += (orig.x[i] - band[i]) ** 2;
  const hfShare = hf / energy(orig.x.subarray(0, m));
  // 2. µ-law noise on the 16 kHz signal (what "after" adds on top of the band limit)
  const ser = pcm16(ab(after)).x;
  const fr = frames(r16, ser, 16000);
  const loud = fr.filter((f) => f.s > 1e-5);
  const segSnr = loud.reduce((a, f) => a + 10 * Math.log10(f.s / Math.max(f.e, 1e-12)), 0) / Math.max(1, loud.length);
  const quiet = [...fr].sort((a, b) => a.s - b.s).slice(0, Math.max(1, Math.round(fr.length * 0.1)));
  const quietNoise = quiet.reduce((a, f) => a + f.e, 0) / quiet.length;
  // 22.05 kHz option: energy above 11 kHz
  const band22 = resample(r22, 22050, orig.rate);
  let hf22 = 0;
  for (let i = 0; i < Math.min(band22.length, m); i++) hf22 += (orig.x[i] - band22[i]) ** 2;
  console.log(
    `${name}: ${(orig.x.length / orig.rate).toFixed(1)} s · above 8 kHz (lost at 16 kHz): ${(hfShare * 100).toFixed(2)} % of the energy (${db(hfShare)} dB) · ` +
      `above 11 kHz (lost at 22.05 kHz): ${((hf22 / energy(orig.x.subarray(0, m))) * 100).toFixed(2)} % · ` +
      `µ-law SNR ${db(energy(r16) / energy(r16.map((v, i) => v - (ser[i] ?? 0))))} dB overall, ${segSnr.toFixed(1)} dB per 20 ms frame · ` +
      `noise in the quietest 10 % of frames ${db(quietNoise)} dBFS`,
  );
}
console.log(
  `\nKB per 4.8 s line as stored in D1 (base64): before (24 kHz 16-bit, ×2 copies) ${storedKbPerLine(48000) * 2} · ` +
    `now 16 kHz µ-law ${storedKbPerLine(16000)} · alt 22.05 kHz µ-law ${storedKbPerLine(22050)} · alt 16 kHz 16-bit ${storedKbPerLine(32000)} · 24 kHz µ-law ${storedKbPerLine(24000)}`,
);
console.log(`\nwrote ${DST}/<name>-{before,after,alt-22k-mulaw,alt-16k-pcm16}.wav`);
