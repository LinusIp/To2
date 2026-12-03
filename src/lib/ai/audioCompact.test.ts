import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { compactWav, estimateStoredBytes, expandWav, isCompact, mulawDecode, mulawEncode, resample, STORE_RATE, storedBytes } from "./audioCompact";
import { parseWav } from "@/lib/audio/wav";
import { computeEnvelope } from "@/lib/audio/envelope";

/** 16-bit mono PCM WAV from samples */
function pcmWav(samples: Float32Array, rate: number): ArrayBuffer {
  const n = samples.length;
  const b = new DataView(new ArrayBuffer(44 + n * 2));
  const s = (o: number, t: string) => [...t].forEach((c, i) => b.setUint8(o + i, c.charCodeAt(0)));
  s(0, "RIFF");
  b.setUint32(4, 36 + n * 2, true);
  s(8, "WAVE");
  s(12, "fmt ");
  b.setUint32(16, 16, true);
  b.setUint16(20, 1, true);
  b.setUint16(22, 1, true);
  b.setUint32(24, rate, true);
  b.setUint32(28, rate * 2, true);
  b.setUint16(32, 2, true);
  b.setUint16(34, 16, true);
  s(36, "data");
  b.setUint32(40, n * 2, true);
  for (let i = 0; i < n; i++) b.setInt16(44 + i * 2, Math.round(Math.max(-1, Math.min(1, samples[i])) * 32767), true);
  return b.buffer;
}
const sine = (hz: number, rate: number, secs: number, amp = 0.5) => Float32Array.from({ length: Math.round(rate * secs) }, (_, i) => amp * Math.sin((2 * Math.PI * hz * i) / rate));
const pcmOf = (buf: ArrayBuffer) => {
  const p = parseWav(buf);
  const dv = new DataView(p.data.buffer, p.data.byteOffset, p.data.byteLength);
  return { rate: p.sampleRate, x: Float32Array.from({ length: p.data.byteLength / 2 }, (_, i) => dv.getInt16(i * 2, true) / 32768) };
};
const rms = (x: Float32Array) => Math.sqrt(x.reduce((a, v) => a + v * v, 0) / Math.max(1, x.length));

describe("µ-law", () => {
  it("round-trips within G.711 error and keeps the sign", () => {
    for (const s of [0, 1, -1, 100, -100, 1000, -5000, 20000, -32768, 32767]) {
      const back = mulawDecode(mulawEncode(s));
      if (Math.abs(s) >= 100) expect(Math.sign(back)).toBe(Math.sign(s)); // ±1 rounds to 0: fine
      expect(Math.abs(back - s)).toBeLessThanOrEqual(Math.max(8, Math.abs(s) * 0.07));
    }
  });
});

describe("compactWav / expandWav", () => {
  it("24 kHz speech-band tone → 16 kHz µ-law, expands to clean 16-bit PCM (SNR > 30 dB)", () => {
    const src = sine(440, 24000, 1);
    const stored = compactWav(pcmWav(src, 24000));
    expect(isCompact(stored)).toBe(true);
    const out = pcmOf(expandWav(stored));
    expect(out.rate).toBe(STORE_RATE);
    const ref = sine(440, STORE_RATE, 1);
    const n = Math.min(ref.length, out.x.length) - 40;
    const err = Float32Array.from({ length: n - 40 }, (_, i) => out.x[i + 40] - ref[i + 40]);
    const snr = 20 * Math.log10(rms(ref.subarray(40, n)) / rms(err));
    expect(snr).toBeGreaterThan(30);
    expect(stored.byteLength).toBeLessThan(pcmWav(src, 24000).byteLength / 2.9); // ≈ ⅓
  });

  it("anti-aliasing: a 10 kHz tone (above the new 8 kHz Nyquist) is filtered out, not folded back", () => {
    const out = pcmOf(expandWav(compactWav(pcmWav(sine(10_000, 24000, 0.5), 24000))));
    expect(rms(out.x.subarray(100, out.x.length - 100))).toBeLessThan(0.02); // was 0.35 rms
  });

  it("old PCM rows are served unchanged; compact input is not compacted twice; the envelope still works", () => {
    const pcm = pcmWav(sine(300, 24000, 0.3), 24000);
    expect(expandWav(pcm)).toBe(pcm);
    const c = compactWav(pcm);
    expect(compactWav(c)).toBe(c);
    expect(computeEnvelope(expandWav(c)).length).toBeGreaterThan(0);
  });

  it("resample keeps the length ratio", () => {
    expect(resample(new Float32Array(24000), 24000, 16000).length).toBe(16000);
    expect(resample(new Float32Array(44100), 44100, 16000).length).toBe(16000);
  });
});

describe("measured on the real VoiceLab samples (docs/voice-samples, 0 credits)", () => {
  const files = ["blokbek.wav", "lola.wav", "ziyo.wav"].map((f) => path.resolve("docs/voice-samples", f)).filter((f) => fs.existsSync(f));
  it.skipIf(!files.length)("KB per second and per 4.8 s line, before (base64 PCM 24 kHz) → after (base64 µ-law 16 kHz)", () => {
    for (const f of files) {
      const raw = fs.readFileSync(f);
      const buf = raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength);
      const secs = parseWav(buf).data.byteLength / (24000 * 2);
      compactWav(buf); // warm up (JIT, filter tables): a Worker isolate stays warm across requests
      const t0 = performance.now();
      const c = compactWav(buf);
      const ms = performance.now() - t0;
      const t1 = performance.now();
      expandWav(c);
      const msExpand = performance.now() - t1;
      const before = storedBytes(buf.byteLength) / secs / 1024;
      const after = storedBytes(c.byteLength) / secs / 1024;
      console.log(`${path.basename(f)} ${secs.toFixed(1)} s: ${before.toFixed(1)} → ${after.toFixed(1)} KB/s stored (×${(before / after).toFixed(2)}), 4.8 s line ${(before * 4.8).toFixed(0)} → ${(after * 4.8).toFixed(0)} KB, compact ${ms.toFixed(1)} ms, expand ${msExpand.toFixed(1)} ms (for ${secs.toFixed(1)} s)`);
      expect(after * 4.8).toBeLessThan(150);
    }
  });

  it("the dry-run estimate is in the right range", () => {
    expect(estimateStoredBytes(80) / 1024).toBeGreaterThan(80);
    expect(estimateStoredBytes(80) / 1024).toBeLessThan(150);
  });
});
