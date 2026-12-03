// Compact storage for cached TTS audio (production D1 hit its 500 MB free-plan limit, Dec 2026).
//
// VoiceLab returns 16-bit mono PCM WAV at 24 kHz (≈ 47 KB/s; D1 stores it as base64 → ≈ 62 KB/s). Stored as:
//   mono · 16 kHz (speech band up to 8 kHz) · 8-bit G.711 µ-law  →  16 KB/s (≈ 21 KB/s in base64): ≈ ⅓ of the size.
// It is a standard WAV (format 7, µ-law), but browser support for µ-law WAV is uneven, so /api/tts EXPANDS it back to
// 16-bit PCM WAV when serving (expandWav: a 256-entry table lookup — cheap on the Workers CPU budget). Old rows that
// hold PCM are served unchanged, so reading stays backward compatible.
//
// Pure + unit-tested (audioCompact.test.ts). No dependencies; runs in Workers and Node.

/** stored sample rate: 16 kHz keeps the speech band (to 8 kHz) and is a clean 2:3 of VoiceLab's 24 kHz */
export const STORE_RATE = 16_000;
const WAV_MULAW = 7;
const WAV_PCM = 1;

// ── WAV container (any format) ──────────────────────────────────────────────────────────────────────────────────

interface WavInfo {
  format: number;
  channels: number;
  sampleRate: number;
  bits: number;
  data: Uint8Array;
}

function readWav(buf: ArrayBuffer): WavInfo {
  const v = new DataView(buf);
  const tag = (o: number) => String.fromCharCode(v.getUint8(o), v.getUint8(o + 1), v.getUint8(o + 2), v.getUint8(o + 3));
  if (buf.byteLength < 12 || tag(0) !== "RIFF" || tag(8) !== "WAVE") throw new Error("not a WAV file");
  let off = 12;
  let fmt: Omit<WavInfo, "data"> | null = null;
  while (off + 8 <= buf.byteLength) {
    const id = tag(off);
    const size = v.getUint32(off + 4, true);
    if (id === "fmt ") fmt = { format: v.getUint16(off + 8, true), channels: v.getUint16(off + 10, true), sampleRate: v.getUint32(off + 12, true), bits: v.getUint16(off + 22, true) };
    if (id === "data") {
      if (!fmt) throw new Error("WAV: data before fmt");
      return { ...fmt, data: new Uint8Array(buf, off + 8, Math.min(size, buf.byteLength - off - 8)) };
    }
    off += 8 + size + (size & 1);
  }
  throw new Error("WAV: no data chunk");
}

function writeWav(format: number, sampleRate: number, bits: number, data: Uint8Array): ArrayBuffer {
  // format 7 needs the 18-byte fmt chunk (cbSize = 0) + a fact chunk by the spec; PCM uses the classic 16-byte fmt
  const ext = format !== WAV_PCM;
  const fmtSize = ext ? 18 : 16;
  const fact = ext ? 12 : 0;
  const head = 12 + 8 + fmtSize + fact + 8;
  const out = new ArrayBuffer(head + data.byteLength + (data.byteLength & 1));
  const v = new DataView(out);
  const w = (o: number, s: string) => [...s].forEach((ch, i) => v.setUint8(o + i, ch.charCodeAt(0)));
  const frame = bits / 8;
  w(0, "RIFF");
  v.setUint32(4, out.byteLength - 8, true);
  w(8, "WAVE");
  w(12, "fmt ");
  v.setUint32(16, fmtSize, true);
  v.setUint16(20, format, true);
  v.setUint16(22, 1, true);
  v.setUint32(24, sampleRate, true);
  v.setUint32(28, sampleRate * frame, true);
  v.setUint16(32, frame, true);
  v.setUint16(34, bits, true);
  let o = 36;
  if (ext) {
    v.setUint16(36, 0, true);
    o = 38;
    w(o, "fact");
    v.setUint32(o + 4, 4, true);
    v.setUint32(o + 8, data.byteLength, true);
    o += 12;
  }
  w(o, "data");
  v.setUint32(o + 4, data.byteLength, true);
  new Uint8Array(out).set(data, o + 8);
  return out;
}

// ── PCM ↔ float, mono mix ───────────────────────────────────────────────────────────────────────────────────────

/** 16-bit (or 8-bit unsigned) PCM, any channel count → mono Float32 in [-1, 1] */
function toMono(w: WavInfo): Float32Array {
  const ch = Math.max(1, w.channels);
  const bytesPer = w.bits / 8;
  const frames = Math.floor(w.data.byteLength / (ch * bytesPer));
  const out = new Float32Array(frames);
  // fast path (VoiceLab): 16-bit mono, read through a typed view (copied if the data isn't 2-byte aligned)
  if (w.bits === 16 && ch === 1) {
    const src = w.data.byteOffset % 2 === 0 ? new Int16Array(w.data.buffer, w.data.byteOffset, frames) : new Int16Array(w.data.slice(0, frames * 2).buffer);
    for (let i = 0; i < frames; i++) out[i] = src[i] / 32768;
    return out;
  }
  const dv = new DataView(w.data.buffer, w.data.byteOffset, w.data.byteLength);
  for (let i = 0; i < frames; i++) {
    let s = 0;
    for (let c = 0; c < ch; c++) {
      const at = (i * ch + c) * bytesPer;
      s += w.bits === 16 ? dv.getInt16(at, true) / 32768 : (dv.getUint8(at) - 128) / 128;
    }
    out[i] = s / ch;
  }
  return out;
}

// ── resampling: windowed-sinc polyphase FIR (anti-aliased), tables cached per rate pair ─────────────────────────

const HALF_TAPS = 8; // 16 taps per output sample
const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);
const tables = new Map<string, Float32Array[]>();

function polyphase(inRate: number, outRate: number): Float32Array[] {
  const key = `${inRate}>${outRate}`;
  const hit = tables.get(key);
  if (hit) return hit;
  const L = outRate / gcd(inRate, outRate); // distinct fractional positions
  const cutoff = (0.95 * Math.min(inRate, outRate)) / 2 / inRate; // normalised to the input rate, a little under Nyquist
  const phases: Float32Array[] = [];
  for (let p = 0; p < L; p++) {
    const frac = ((p * inRate) / outRate) % 1;
    const taps = new Float32Array(2 * HALF_TAPS);
    let sum = 0;
    for (let k = -HALF_TAPS + 1; k <= HALF_TAPS; k++) {
      const x = k - frac; // distance from the output point, in input samples
      const sinc = x === 0 ? 2 * cutoff : Math.sin(2 * Math.PI * cutoff * x) / (Math.PI * x);
      const win = 0.5 * (1 + Math.cos((Math.PI * x) / (HALF_TAPS + 1))); // Hann
      taps[k + HALF_TAPS - 1] = sinc * win;
      sum += sinc * win;
    }
    for (let i = 0; i < taps.length; i++) taps[i] /= sum; // unity gain at DC
    phases.push(taps);
  }
  tables.set(key, phases);
  return phases;
}

export function resample(x: Float32Array, inRate: number, outRate: number): Float32Array {
  if (inRate === outRate) return x;
  const L = outRate / gcd(inRate, outRate);
  const M = inRate / gcd(inRate, outRate);
  const phases = polyphase(inRate, outRate);
  const n = Math.floor((x.length * outRate) / inRate);
  const out = new Float32Array(n);
  const T = 2 * HALF_TAPS;
  // zero-padded copy: no bounds checks in the inner loop
  const pad = new Float32Array(x.length + 2 * T);
  pad.set(x, T);
  const off = T - HALF_TAPS + 1;
  for (let i = 0; i < n; i++) {
    const base = Math.floor(i / L) * M + Math.floor(((i % L) * M) / L); // = floor(i·in/out), exact in integers
    const taps = phases[i % L];
    let s = 0;
    const j0 = base + off;
    for (let k = 0; k < T; k++) s += pad[j0 + k] * taps[k];
    out[i] = s;
  }
  return out;
}

// ── G.711 µ-law ────────────────────────────────────────────────────────────────────────────────────────────────

const BIAS = 0x84;
const CLIP = 32635;

export function mulawEncode(sample: number): number {
  let s = Math.max(-32768, Math.min(32767, Math.round(sample)));
  const sign = s < 0 ? 0x80 : 0;
  if (sign) s = -s;
  if (s > CLIP) s = CLIP;
  s += BIAS;
  let exp = 7;
  for (let mask = 0x4000; (s & mask) === 0 && exp > 0; mask >>= 1) exp--;
  const mant = (s >> (exp + 3)) & 0x0f;
  return ~(sign | (exp << 4) | mant) & 0xff;
}

const MULAW_TABLE = (() => {
  const t = new Int16Array(256);
  for (let i = 0; i < 256; i++) {
    const u = ~i & 0xff;
    const sign = u & 0x80;
    const exp = (u >> 4) & 0x07;
    const mant = u & 0x0f;
    let s = ((mant << 3) + BIAS) << exp;
    s -= BIAS;
    t[i] = sign ? -s : s;
  }
  return t;
})();

export const mulawDecode = (b: number) => MULAW_TABLE[b & 0xff];

/** µ-law code for every 16-bit sample >> 2 (16 K entries): encoding is one lookup per sample */
const ENCODE_TABLE = (() => {
  const t = new Uint8Array(16384);
  for (let i = 0; i < 16384; i++) t[i] = mulawEncode((i - 8192) * 4);
  return t;
})();

// ── public API ─────────────────────────────────────────────────────────────────────────────────────────────────

/** Is this already the compact storage form (µ-law WAV)? */
export function isCompact(buf: ArrayBuffer): boolean {
  try {
    return readWav(buf).format === WAV_MULAW;
  } catch {
    return false;
  }
}

/**
 * Any PCM WAV (VoiceLab: 24 kHz 16-bit mono) → the compact storage form: mono, STORE_RATE, 8-bit µ-law WAV.
 * Already-compact input is returned as is. Rates at or below STORE_RATE are kept (never upsampled).
 */
export function compactWav(buf: ArrayBuffer): ArrayBuffer {
  const w = readWav(buf);
  if (w.format === WAV_MULAW) return buf;
  if (w.format !== WAV_PCM || (w.bits !== 16 && w.bits !== 8)) throw new Error(`compactWav: unsupported WAV (format ${w.format}, ${w.bits}-bit)`);
  const rate = Math.min(w.sampleRate, STORE_RATE);
  const mono = resample(toMono(w), w.sampleRate, rate);
  const out = new Uint8Array(mono.length);
  for (let i = 0; i < mono.length; i++) {
    const v = mono[i] * 8192 + 8192; // sample/4 + offset, as an index into ENCODE_TABLE
    out[i] = ENCODE_TABLE[v <= 0 ? 0 : v >= 16383 ? 16383 : v | 0];
  }
  return writeWav(WAV_MULAW, rate, 8, out);
}

/** Stored audio → what the browser gets: µ-law is expanded to 16-bit PCM WAV; PCM (old rows) is returned as is. */
export function expandWav(buf: ArrayBuffer): ArrayBuffer {
  const w = readWav(buf);
  if (w.format !== WAV_MULAW) return buf;
  const pcm = new Int16Array(w.data.byteLength); // little-endian on every platform Workers run on
  for (let i = 0; i < w.data.byteLength; i++) pcm[i] = MULAW_TABLE[w.data[i]];
  return writeWav(WAV_PCM, w.sampleRate, 16, new Uint8Array(pcm.buffer));
}

/** Bytes a stored value takes in D1 (base64 text, store.ts). */
export const storedBytes = (audioBytes: number) => Math.ceil(audioBytes / 3) * 4;

/** Rough stored size of a line from its text (dry-run estimate): ≈ 62 ms of speech per character (player estimateMs). */
export function estimateStoredBytes(chars: number): number {
  const seconds = Math.max(1.2, chars * 0.062);
  return storedBytes(Math.round(seconds * STORE_RATE) + 58);
}
