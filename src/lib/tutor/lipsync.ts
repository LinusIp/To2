// Lip-sync for the Tripo tutors: audio amplitude → mouth frame (mouth_0..3, or mouth_rest).
//
// 1. Amplitude source (chosen by the controller's say(), always on the AUDIO clock, and only once the
//    line's sound has started — the mouth rests while TTS loads):
//    a. the server's lip-sync envelope (x-tts-env, one byte per 20 ms) at audio.currentTime + AUDIO_LEAD_MS;
//    b. a level callback / the app mouth (src/lib/audio/lipsync.ts, driven by the player from the same envelope);
//    c. a Web Audio AnalyserNode on the playing <audio> element (RMS, preallocated buffer);
//    d. none of those (element already wired to another AudioContext, CORS, captions only) → a text
//       envelope: vowels open, consonants half, spaces and punctuation close, timed by audio.currentTime
//       or by the line's own duration.
// 2. Smoothing (MouthState): fast attack (30 ms) / slower release (90 ms) envelope, hysteresis
//    between frames, a 60 ms minimum hold per frame (no flicker), back to mouth_rest after 120 ms
//    of silence at the end of a sentence.
// 3. Beats: when the fast envelope jumps above a slow (350 ms) average, a stressed syllable is
//    flagged (≥ 380 ms apart) — the controller turns it into a small nod or hand lift.
import { envelope } from "./math";

export const ATTACK_MS = 30;
export const RELEASE_MS = 90;
export const MIN_HOLD_MS = 60;
export const REST_AFTER_MS = 120;
export const BEAT_GAP_MS = 380;
const UP = [0.1, 0.28, 0.5]; // thresholds to open to frame 1, 2, 3
const DOWN = [0.07, 0.22, 0.42]; // thresholds to close back below them

export interface MouthState {
  env: number;
  slow: number;
  /** −1 = mouth_rest, 0..3 = mouth_0..3 */
  frame: number;
  changedAt: number;
  silentSince: number;
  lastBeat: number;
  /** true for the one step in which a beat was detected */
  beat: boolean;
}

export const newMouth = (): MouthState => ({ env: 0, slow: 0, frame: -1, changedAt: -1e9, silentSince: 0, lastBeat: -1e9, beat: false });

/** Frame for an envelope value, given the current frame (hysteresis). Exported for tests. */
export function levelFor(env: number, cur: number): number {
  let f = Math.max(0, cur);
  while (f < 3 && env >= UP[f]) f++;
  while (f > 0 && env < DOWN[f - 1]) f--;
  return f;
}

/** Advance the mouth by dtMs. `amp` is the raw 0..1 level; `speaking` = a line is playing. Returns the frame. */
export function stepMouth(m: MouthState, now: number, dtMs: number, speaking: boolean, amp: number): number {
  m.env = envelope(m.env, speaking ? amp : 0, dtMs, ATTACK_MS, RELEASE_MS);
  m.slow = envelope(m.slow, m.env, dtMs, 350, 350);
  m.beat = false;
  if (speaking && m.env > m.slow * 1.35 + 0.06 && now - m.lastBeat >= BEAT_GAP_MS) {
    m.beat = true;
    m.lastBeat = now;
  }
  let want: number;
  if (speaking) {
    m.silentSince = -1;
    want = levelFor(m.env, m.frame);
  } else if (m.silentSince >= 0 && now - m.silentSince >= REST_AFTER_MS) {
    want = -1;
  } else {
    if (m.silentSince < 0) m.silentSince = now;
    want = m.frame < 0 ? -1 : levelFor(m.env, m.frame);
  }
  if (want !== m.frame && (now - m.changedAt >= MIN_HOLD_MS || m.frame === -1)) {
    m.frame = want;
    m.changedAt = now;
  }
  return m.frame;
}

// ── amplitude sources ─────────────────────────────────────────────────────────────────────
let ctx: AudioContext | null = null;
const wired = new WeakMap<HTMLAudioElement, AnalyserNode | null>();
let buf: Float32Array<ArrayBuffer> | null = null;

/** Wire an <audio> element to a shared AnalyserNode (once per element). Null when not possible. */
export function analyserFor(el: HTMLAudioElement): AnalyserNode | null {
  if (wired.has(el)) return wired.get(el) ?? null;
  let an: AnalyserNode | null = null;
  try {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (AC) {
      ctx ??= new AC();
      const src = ctx.createMediaElementSource(el);
      an = ctx.createAnalyser();
      an.fftSize = 512;
      src.connect(an);
      an.connect(ctx.destination);
      if (ctx.state === "suspended") void ctx.resume();
    }
  } catch {
    an = null; // e.g. the element already belongs to another AudioContext → text envelope
  }
  wired.set(el, an);
  return an;
}

/** RMS level 0..1 of what the analyser hears right now (no allocation after the first call). */
export function analyserLevel(an: AnalyserNode): number {
  if (!buf || buf.length !== an.fftSize) buf = new Float32Array(new ArrayBuffer(an.fftSize * 4));
  an.getFloatTimeDomainData(buf);
  let sum = 0;
  for (let i = 0; i < buf.length; i++) sum += buf[i] * buf[i];
  return Math.min(1, Math.sqrt(sum / buf.length) * 4.5);
}

/** The server's lip-sync envelope (x-tts-env): one byte (0..255) per 20 ms of the clip. */
export const ENV_STEP_MS = 20;
/**
 * How far the mouth leads the sound (ms of wall time). The envelope is read ahead so the attack smoothing
 * (ATTACK_MS) never makes the mouth open after the voice; same value as the app player (src/lib/audio/lipsync.ts).
 */
export const AUDIO_LEAD_MS = 45;

/**
 * Envelope value (0..1) for audio time `tSec` (audio.currentTime), read `leadMs` ahead. Indexed by the AUDIO clock,
 * so the mouth follows what is actually playing (seeks, stalls and playbackRate included), never a timer.
 */
export function envelopeLevel(env: Uint8Array, tSec: number, leadMs = AUDIO_LEAD_MS, stepMs = ENV_STEP_MS): number {
  const i = Math.floor((tSec * 1000 + leadMs) / stepMs);
  return i >= 0 && i < env.length ? env[i] / 255 : 0;
}

const VOWELS = "aeiouoʻ'‘’AEIOU";
/** Estimated speaking time for a caption (ms): ~13 chars/s with pauses, at least 800 ms. */
export function estimateSpeechMs(text: string): number {
  let ms = 0;
  for (const ch of text) ms += /[.!?]/.test(ch) ? 260 : /[,;:—]/.test(ch) ? 150 : 72;
  return Math.max(800, ms);
}

/** Text → amplitude per character (built once per line). */
export function textEnvelope(text: string): Float32Array {
  const out = new Float32Array(Math.max(1, text.length));
  let i = 0;
  for (const ch of text) {
    if (i >= out.length) break;
    out[i++] = /\s/.test(ch) ? 0.05 : /[.,!?;:—]/.test(ch) ? 0 : VOWELS.includes(ch) ? 0.72 : /[0-9]/.test(ch) ? 0.6 : 0.34;
  }
  return out;
}

/** Sample a text envelope at progress p (0..1), with a little seeded-free flutter so it isn't flat. */
export function sampleTextEnvelope(env: Float32Array, p: number, tSec: number): number {
  if (p < 0 || p >= 1) return 0;
  const x = p * env.length;
  const i = Math.floor(x);
  const a = env[i];
  const b = i + 1 < env.length ? env[i + 1] : 0;
  const v = a + (b - a) * (x - i);
  return v * (0.85 + 0.15 * Math.sin(tSec * 23));
}
