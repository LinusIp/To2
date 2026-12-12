// One shared <audio> element for all tutor speech (so the Web Audio analyser is wired once).
// Falls back to a silent timer (captions still show) if TTS audio fails.
import { ttsText } from "@/lib/ai/ttsText";
import { attachAnalyser, resumeAudioContext, startMouth, startTextMouth, stopMouth } from "./lipsync";
import { decodeEnvelope } from "./envelope";

/** blob URL of the clip playing now (revoked when the next one starts) */
let objUrl: string | null = null;

let el: HTMLAudioElement | null = null;

function audioEl(): HTMLAudioElement {
  if (!el) {
    el = new Audio();
    el.preload = "auto";
    el.crossOrigin = "anonymous";
  }
  return el;
}

const SILENT = "data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQAAAAA=";
let unlocked = false;
/** lines currently speaking (speak() → finish()): unlockAudio never touches the element under one */
let speaking = 0;

/** Call from a user gesture (Start button, a tutor tap) to unlock audio on mobile. Safe to call often. */
export function unlockAudio() {
  const a = audioEl();
  attachAnalyser(a);
  resumeAudioContext();
  if (unlocked) return; // the element is unlocked for good: never touch a clip that may be playing
  // a line is speaking right now (in-app navigation: the page already had a gesture, so it played without one): the
  // element works, and swapping in the silent clip would cut that line and restart it (QA M1). Leave it alone.
  if (speaking > 0 || !a.paused) {
    if (!a.paused) unlocked = true;
    return;
  }
  unlocked = true;
  // play a tiny silent buffer to unlock iOS
  a.muted = true;
  a.src = SILENT;
  void a.play().catch(() => {}).finally(() => {
    // a speak() in the same tap may already have put its own clip in: only pause our silent one
    if (a.src === SILENT) a.pause();
    a.muted = false;
  });
}

/** Tone of a line: emotion drives speed/tags server-side; lead = short "thinking" pause first. */
export interface Tone {
  emotion?: string;
  lead?: boolean;
  /** a lesson-script / fixed line: the server keeps its audio forever (keep=1; the cache key is the same) */
  keep?: boolean;
}

export function ttsUrl(text: string, voice: string, tone: Tone = {}) {
  const em = tone.emotion && tone.emotion !== "neutral" ? `&emotion=${encodeURIComponent(tone.emotion)}` : "";
  // the TTS text (‘ → '): speak, prefetch and check=1 share one URL (and one browser-cache entry) per line
  return `/api/tts?voice=${encodeURIComponent(voice)}&text=${encodeURIComponent(ttsText(text))}${em}${tone.lead ? "&lead=1" : ""}${tone.keep ? "&keep=1" : ""}`;
}

/** A line's audio, loaded ahead (blob + its lip-sync envelope). */
export interface Clip {
  blob: Blob;
  env: Uint8Array | null;
}
/** the result of a load: a clip, "none" (the server says this line has no audio: muted/mock/cap/error) or null (not yet) */
type Load = Clip | "none" | null;

/** one request per line, shared by the prefetch and the player (no double generation) */
const inflight = new Map<string, Promise<Load>>();
/** when each entry was asked for (insertion order = oldest first), for eviction */
const bornAt = new Map<string, number>();
/** prefetched clips nobody played (unused right / wrong / hint lines) don't pile up for the whole page session */
export const PREFETCH_MAX = 12;
export const PREFETCH_TTL_MS = 5 * 60_000;

function forget(u: string) {
  inflight.delete(u);
  bornAt.delete(u);
}
function evictPrefetches(now = Date.now()) {
  for (const [u, t] of bornAt) if (now - t > PREFETCH_TTL_MS) forget(u);
  while (bornAt.size > PREFETCH_MAX) forget(bornAt.keys().next().value as string);
}
/** Drop every loaded-ahead clip (the runner calls it when a lesson ends or stops). */
export function clearPrefetch() {
  inflight.clear();
  bornAt.clear();
}
/** how many lines are loaded ahead (tests / dev) */
export const prefetchSize = () => inflight.size;

const load = (u: string, signal?: AbortSignal): Promise<Load> =>
  fetch(u, signal ? { signal } : undefined)
    .then(async (r): Promise<Load> => {
      if (r.status !== 200) return "none";
      const e = r.headers.get("x-tts-env");
      return { blob: await r.blob(), env: e ? decodeEnvelope(e) : null };
    })
    .catch((): Load => null);

function fetchClip(u: string): Promise<Load> {
  let p = inflight.get(u);
  if (!p) {
    p = load(u);
    inflight.set(u, p);
    bornAt.set(u, Date.now());
    evictPrefetches();
    void p.then((x) => {
      if ((x === null || x === "none") && inflight.get(u) === p) forget(u); // let a later attempt try again
    });
  }
  return p;
}

// wait=long: nobody is waiting on a prefetch, so the server holds out for the expressive voice (and caches it)
const longUrl = (text: string, voice: string, tone: Tone) => ttsUrl(text, voice, tone) + "&wait=long";

/** Start loading a line's audio now (the next segment, a live answer as it arrives). */
export function prefetchSpeech(text: string, voice: string, tone: Tone = {}) {
  void fetchClip(longUrl(text, voice, tone));
}

/**
 * Load the NEXT line ahead on exactly the URL speak() will use (v4 runner, io.prefetch): when speak() comes, it takes
 * the loaded clip at once instead of a new request — the voice starts with the mouth and the chalk.
 */
export function prefetchLine(text: string, voice: string, tone: Tone = {}) {
  void fetchClip(ttsUrl(text, voice, tone));
}

/**
 * The speak() request for a line: a prefetched clip if there is one (taken out of the map: used once, a replay asks
 * again and the browser cache answers), else its OWN fetch with the speech's abort signal (stop() cancels it).
 */
function takeClip(u: string, signal: AbortSignal): Promise<Load> {
  const p = inflight.get(u);
  if (p) {
    forget(u);
    return p;
  }
  return load(u, signal);
}

/**
 * Wait (at most `timeoutMs`) for a line's audio. A fresh expressive line takes ~11 s; the caller keeps
 * the tutor thinking (fillers) meanwhile. Resolves the clip, "none" when the server says there is no
 * audio for this line (then waiting is pointless), or null when the time ran out.
 */
export async function loadSpeech(text: string, voice: string, tone: Tone, timeoutMs: number): Promise<Load> {
  const deadline = performance.now() + timeoutMs;
  const u = longUrl(text, voice, tone);
  while (performance.now() < deadline) {
    const left = deadline - performance.now();
    const r = await Promise.race([fetchClip(u), new Promise<"timeout">((res) => setTimeout(() => res("timeout"), left))]);
    if (r === "timeout") return null;
    if (r) return r; // a clip, or "none"
    await new Promise((res) => setTimeout(res, 600)); // network error: try again shortly
  }
  return null;
}

export const estimateMs = (text: string, rate = 1) => Math.max(1200, (text.length * 62) / rate);
/**
 * How long a line stays up when there is no voice (captions-only): the child READS it, slower than a voice says it,
 * and the English inside ("ay em pleying") slows them more. At the speaking pace (estimateMs) the English lessons'
 * captions flipped before a 10-year-old finished them (owner, 12 Dec 2026: "sudden cuts"). ≈ 14 characters a second,
 * plus a short hold at the end.
 */
export const captionMs = (text: string, rate = 1) => Math.max(1800, (text.length * 72 + 400) / rate);

export interface Speech {
  /** resolves when speech has STARTED, with its duration */
  started: Promise<number>;
  /** resolves when finished (or stopped) */
  ended: Promise<void>;
  pause(): void;
  resume(): void;
  stop(): void;
  /** ms elapsed in this speech */
  position(): number;
  setRate(r: number): void;
  /**
   * The element playing THIS line's sound, once it plays (the tutor's lip-sync follows it); null before that, after it
   * ended, and when the line went captions-only.
   */
  readonly audio: HTMLAudioElement | null;
}

/**
 * Speak `text` with the character voice via /api/tts. `fromMs` seeks (resume after interruption). `src`: play this
 * URL's audio instead (an English line in the English voice, /api/english/say); a failing src goes captions-only.
 */
export function speak(text: string, voice: string, opts: { rate?: number; fromMs?: number; muted?: boolean; startTimeoutMs?: number; clip?: Clip; src?: string } & Tone = {}): Speech {
  // `started` resolves on REAL playback (the audio's `playing` event) or when the line goes captions-only: the v4
  // runner starts the tutor's talking and the chalk on it, so mouth, actions and voice stay together.
  const a = audioEl();
  let rate = opts.rate ?? 1;
  let fallback = false;
  let fbStart = 0;
  let fbOffset = opts.fromMs ?? 0;
  let fbRunning = false;
  let fbTimer: ReturnType<typeof setTimeout> | null = null;
  let fbDuration = estimateMs(text);
  let done = false;
  speaking++; // until finish()
  /**
   * THIS line's audio has started playing. Must be per speech: the <audio> element is shared, so its
   * paused/currentTime still describe the PREVIOUS clip (currentTime sits at that clip's end, never 0).
   * Checking those made the start timeout never fire after the first line → a hung TTS request or
   * play() froze the tutor for good.
   */
  let playing = false;
  /**
   * The shared element is playing THIS line's clip. Until then its events belong to whatever it held
   * before — e.g. unlockAudio()'s zero-length silent WAV, which ends at once: when unlockAudio() and
   * speak() run in the same tap (the tutor picker), that `ended` used to finish this line before its
   * audio arrived, so the greeting stayed silent although /api/tts answered 200 (25 Nov, C2).
   */
  let mine = false;
  /** lip-sync envelope of exactly this audio (x-tts-env header), null → live analyser */
  let envelope: Uint8Array | null = null;
  const ctrl = new AbortController();
  let resolveEnded!: () => void;
  let resolveStarted!: (ms: number) => void;
  const ended = new Promise<void>((r) => (resolveEnded = r));
  const started = new Promise<number>((r) => (resolveStarted = r));

  const onError = () => {
    if (mine) startFallback();
  };
  const onPlaying = () => {
    if (!mine) return;
    if (done || fallback) {
      a.pause(); // a late play() of a line that already went captions-only
      return;
    }
    playing = true;
    startMouth(a, envelope);
    const d = Number.isFinite(a.duration) ? a.duration * 1000 : estimateMs(text);
    resolveStarted(d);
  };
  const onEnded = () => {
    if (mine) finish();
  };

  const finish = () => {
    if (done) return;
    done = true;
    speaking = Math.max(0, speaking - 1);
    stopMouth();
    // only detach our own handlers: a newer line may already own the shared element
    if (a.onended === onEnded) a.onended = null;
    if (a.onerror === onError) a.onerror = null;
    if (a.onplaying === onPlaying) a.onplaying = null;
    resolveEnded();
  };

  const startFallback = () => {
    if (done || fallback) return;
    fallback = true;
    ctrl.abort(); // stop waiting for this line's audio
    if (a.onplaying === onPlaying) a.pause();
    fbDuration = captionMs(text, 1);
    fbStart = performance.now();
    fbRunning = true;
    startTextMouth(text, fbDuration, fbOffset, rate); // captions only: the mouth follows the caption text
    resolveStarted(fbDuration);
    const left = (fbDuration - fbOffset) / rate;
    fbTimer = setTimeout(finish, Math.max(0, left));
  };

  if (opts.muted) {
    startFallback();
  } else {
    a.onerror = onError;
    a.onplaying = onPlaying;
    a.onended = onEnded;
    a.playbackRate = rate;
    const seek = () => {
      if (opts.fromMs) a.currentTime = opts.fromMs / 1000;
    };
    // fetch (not <audio src>) so we can read the envelope header that belongs to exactly these bytes
    void (async () => {
      try {
        let blob: Blob;
        if (opts.clip) {
          // loaded ahead (loadSpeech): plays at once
          envelope = opts.clip.env;
          blob = opts.clip.blob;
        } else if (opts.src) {
          // another voice's audio (English lines): no envelope header, the live analyser drives the mouth
          const r = await fetch(opts.src, { signal: ctrl.signal });
          if (done || fallback) return;
          if (!r.ok) return startFallback();
          blob = await r.blob();
        } else {
          // shared with prefetchLine(): a line loaded ahead plays at once, never a second request
          const c = await takeClip(ttsUrl(text, voice, { emotion: opts.emotion, lead: opts.lead, keep: opts.keep }), ctrl.signal);
          if (done || fallback) return; // too late: this line already went captions-only
          if (!c || c === "none") return startFallback();
          envelope = c.env;
          blob = c.blob;
        }
        if (done || fallback) return;
        if (objUrl) URL.revokeObjectURL(objUrl);
        objUrl = URL.createObjectURL(blob);
        a.onloadedmetadata = seek;
        mine = true;
        a.src = objUrl;
        await a.play();
      } catch {
        if (!done) startFallback();
      }
    })();
    // If THIS line isn't playing within 13 s (the server waits up to 11 s for v2) — slow or hung
    // request, stuck play() — it goes captions-only. Live answers pass 4 s: never a frozen tutor.
    setTimeout(() => {
      if (!done && !fallback && !playing) startFallback();
    }, opts.startTimeoutMs ?? 13_000);
  }

  return {
    started,
    ended,
    get audio() {
      return playing && !fallback && !done ? a : null;
    },
    pause() {
      if (done) return;
      stopMouth();
      if (fallback) {
        if (fbRunning) {
          fbOffset += (performance.now() - fbStart) * rate;
          fbRunning = false;
          if (fbTimer) clearTimeout(fbTimer);
        }
      } else a.pause();
    },
    resume() {
      if (done) return;
      if (fallback) {
        if (!fbRunning) {
          fbRunning = true;
          fbStart = performance.now();
          startTextMouth(text, fbDuration, fbOffset, rate);
          fbTimer = setTimeout(finish, Math.max(0, (fbDuration - fbOffset) / rate));
        }
      } else {
        startMouth(a, envelope);
        void a.play().catch(() => startFallback());
      }
    },
    stop() {
      if (fbTimer) clearTimeout(fbTimer);
      ctrl.abort();
      if (!fallback) a.pause();
      finish();
    },
    position() {
      if (fallback) return fbOffset + (fbRunning ? (performance.now() - fbStart) * rate : 0);
      return a.currentTime * 1000;
    },
    setRate(r: number) {
      if (fallback && fbRunning) {
        fbOffset += (performance.now() - fbStart) * rate;
        fbStart = performance.now();
      }
      rate = r;
      if (!fallback) a.playbackRate = r;
    },
  };
}
