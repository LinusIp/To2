// Push-to-talk recorder: MediaRecorder → webm/opus (or mp4 on Safari).
// Recordings are sent to /api/stt and never stored (CLAUDE.md §14 S4).
import { audioExt, baseMime, sniffAudioMime } from "./mime";
//
// A small state machine (createMic, unit-tested in recorder.test.ts):
//   off ──start()──▶ opening (getUserMedia, may show the permission prompt) ──▶ starting (MediaRecorder.start)
//       ──'start' event──▶ recording ──stop()──▶ stopping ──'stop' event──▶ ready (stream kept) │ off (released)
// - start() resolves only once the recorder has REALLY started (its 'start' event or its first audio chunk), so the
//   screen says "gapiring" only when the voice is being captured; a recorder that never starts throws MicStartError.
// - stop() keeps recording TAIL_MS more (the last word), and a second stop() gets the same promise (never two stops).
// - release() while the mic is still opening: the stream that lands afterwards is stopped at once (never kept on).
// - keepOpen(true) (the lesson): after the first grant the mic stream stays open between recordings, so the next press
//   records at once — on Android WebView getUserMedia takes ~0.3–1.5 s and the first words used to be cut off. The
//   lesson releases it (release()) on exit and when the app goes to the background. keepOpen(false) (default, other
//   screens): released after every recording, like before.
// - every chunk is kept (including the first, which carries the container header), and the last one arrives before
//   'stop' resolves the recording.

export type MicState = "off" | "opening" | "ready" | "starting" | "recording" | "stopping";

export interface MicDeps {
  getUserMedia(c: MediaStreamConstraints): Promise<MediaStream>;
  createRecorder(stream: MediaStream, opts?: MediaRecorderOptions): MediaRecorder;
  isTypeSupported?(mime: string): boolean;
  /** "granted" | "prompt" | "denied" | null (no Permissions API) */
  permission?(): Promise<PermissionState | null>;
  now(): number;
  /** keep recording this long after stop() is called (default TAIL_MS; tests pass 0) */
  tailMs?: number;
}

export interface Recording {
  blob: Blob;
  ms: number;
  /** the real container (read from the first bytes when the recorder reports none / a wrong one) */
  mime: string;
  /** the file extension for that container: webm · ogg · m4a · wav */
  ext: string;
}

const CONSTRAINTS: MediaStreamConstraints = { audio: { echoCancellation: true, noiseSuppression: true } };
/** VoiceLab's minimum clip length; shorter recordings (or near-empty blobs) are treated as "nothing said" */
export const MIN_MS = 500;
export const MIN_BYTES = 800;
/**
 * A recorder that has fired neither 'start' nor a first audio chunk by then has failed: start() throws MicStartError
 * (it used to count as started, and "gapiring" showed while nothing was being captured — the first words were lost).
 */
export const START_TIMEOUT_MS = 3000;
/** the recorder keeps running this long after the button is released, so the last word is not cut off */
export const TAIL_MS = 300;

/** the recorder never really started (no 'start' event, no audio) */
export class MicStartError extends Error {
  constructor() {
    super("mic did not start");
    this.name = "MicStartError";
  }
}
/** release() came while the mic was opening: start() ends quietly, nothing is kept open */
class Released extends Error {}

export function createMic(deps: MicDeps) {
  let state: MicState = "off";
  let stream: MediaStream | null = null;
  let rec: MediaRecorder | null = null;
  let chunks: Blob[] = [];
  let startedAt = 0;
  let keep = false;
  /** start() had to ask for permission (the first press): the caller switches to tap-to-stop */
  let prompted = false;
  /** a stop() / release() that came while still opening or starting */
  let cancelled = false;
  /** bumped by release(): a getUserMedia still in flight from before must not land and keep the mic open */
  let epoch = 0;
  /** the stop() in progress: a second stop() (hold-release + stop tap) gets the same recording, never a second stop */
  let stopping: Promise<Recording | null> | null = null;
  /** the mime type asked of the recorder (its own mimeType may be empty) */
  let asked = "";
  const tail = deps.tailMs ?? TAIL_MS;
  const subs = new Set<(s: MicState) => void>();
  const set = (s: MicState) => {
    state = s;
    for (const f of subs) f(s);
  };
  const live = () => !!stream && stream.getAudioTracks().some((t) => t.readyState === "live");
  const pickMime = () => ["audio/webm;codecs=opus", "audio/webm", "audio/ogg;codecs=opus", "audio/mp4"].find((m) => deps.isTypeSupported?.(m)) ?? "";
  const dropStream = () => {
    stream?.getTracks().forEach((t) => t.stop());
    stream = null;
  };

  async function open(): Promise<MediaStream> {
    if (stream && live()) return stream;
    dropStream();
    set("opening");
    const e = epoch;
    const p = await deps.permission?.().catch(() => null);
    if (e !== epoch) throw new Released();
    prompted = p !== "granted";
    const s = await deps.getUserMedia(CONSTRAINTS);
    if (e !== epoch) {
      s.getTracks().forEach((t) => t.stop());
      throw new Released();
    }
    stream = s;
    return s;
  }

  /** the recording from its chunks, typed by its real container; null when nothing usable was said */
  async function finish(parts: Blob[], reported: string, ms: number): Promise<Recording | null> {
    let mime = reported;
    try {
      const sniffed = parts.length ? sniffAudioMime(new Uint8Array(await parts[0].slice(0, 12).arrayBuffer())) : null;
      if (sniffed && sniffed !== baseMime(reported)) mime = sniffed;
    } catch {
      /* unreadable: keep what the recorder said */
    }
    mime ||= "audio/webm";
    const blob = new Blob(parts, { type: mime });
    if (ms < MIN_MS || blob.size < MIN_BYTES) return null;
    return { blob, ms, mime, ext: audioExt(mime) };
  }

  return {
    state: () => state,
    subscribe(fn: (s: MicState) => void) {
      subs.add(fn);
      return () => void subs.delete(fn);
    },
    /** true when the last start() showed (or may have shown) the permission prompt */
    wasPrompted: () => prompted,
    isRecording: () => state === "recording",
    /** the mic is busy (opening, starting, recording or closing a recording) */
    isBusy: () => state === "opening" || state === "starting" || state === "recording" || state === "stopping",
    /** keep the stream open between recordings (the lesson) or release it after each one (default) */
    keepOpen(on: boolean) {
      keep = on;
      if (!on && (state === "ready" || state === "off")) {
        dropStream();
        set("off");
      }
    },
    /** open the stream now only if the mic is already allowed (never a prompt): the first press then records at once */
    async warm(): Promise<boolean> {
      if (state !== "off") return live();
      const p = await deps.permission?.().catch(() => null);
      if (p !== "granted" || (state as MicState) !== "off") return false;
      try {
        await open();
        if ((state as MicState) === "opening") set(keep ? "ready" : "off");
        if (!keep) dropStream();
        return keep;
      } catch {
        if ((state as MicState) === "opening") set("off");
        return false;
      }
    },
    /**
     * Start recording; resolves once the recorder has really started (its 'start' event or its first audio chunk).
     * Throws if the mic is blocked, or MicStartError if the recorder never started. Resolves without recording when
     * stop() / release() came first (check isRecording()).
     */
    async start(): Promise<void> {
      if (state === "recording" || state === "starting" || state === "opening") return;
      if (state === "stopping") {
        // the last recording is still closing: start right after it
        await new Promise<void>((res) => {
          const f = (s: MicState) => s !== "stopping" && (subs.delete(f), res());
          subs.add(f);
        });
      }
      cancelled = false;
      prompted = false;
      let s: MediaStream;
      try {
        s = await open();
      } catch (e) {
        if (e instanceof Released) return;
        dropStream();
        set("off");
        throw e;
      }
      if (cancelled) {
        if (!keep) dropStream();
        set(keep && stream ? "ready" : "off");
        return;
      }
      chunks = [];
      asked = pickMime();
      const r = deps.createRecorder(s, asked ? { mimeType: asked } : undefined);
      rec = r;
      set("starting");
      const ok = await new Promise<boolean>((resolve) => {
        let settled = false;
        const done = (v: boolean) => {
          if (settled) return;
          settled = true;
          clearTimeout(timer);
          resolve(v);
        };
        const timer = setTimeout(() => done(false), START_TIMEOUT_MS);
        r.onstart = () => done(true);
        r.ondataavailable = (e) => {
          if (e.data && e.data.size) {
            chunks.push(e.data);
            done(true); // audio is arriving: it records, even if 'start' never fired (old WebViews)
          }
        };
        try {
          r.start(250);
        } catch {
          done(false);
        }
      });
      if (rec !== r) return; // stopped / released meanwhile
      if (!ok) {
        rec = null;
        chunks = [];
        try {
          if (r.state !== "inactive") r.stop();
        } catch {
          /* already stopped */
        }
        dropStream();
        set("off");
        throw new MicStartError();
      }
      startedAt = deps.now();
      set("recording");
    },
    /**
     * Stop (after TAIL_MS more of recording) and return the audio; null if nothing usable was said (too short / empty /
     * never started). A second call while stopping returns the same promise.
     */
    stop(): Promise<Recording | null> {
      if (stopping) return stopping;
      if (state === "opening" || state === "starting") {
        // released before the recorder ran: nothing was captured
        cancelled = true;
        const r = rec;
        rec = null;
        if (r && r.state !== "inactive") {
          r.onstop = null;
          try {
            r.stop();
          } catch {
            /* already stopped */
          }
        }
        if (state === "starting") {
          if (!keep) dropStream();
          set(keep && stream ? "ready" : "off");
        }
        return Promise.resolve(null);
      }
      const r = rec;
      if (!r || state !== "recording") return Promise.resolve(null);
      set("stopping");
      const p = (async (): Promise<Recording | null> => {
        if (tail > 0) await new Promise((res) => setTimeout(res, tail));
        if (rec !== r) return null; // released during the tail
        const ms = deps.now() - startedAt;
        const parts = await new Promise<Blob[]>((resolve) => {
          r.onstop = () => {
            const got = chunks;
            chunks = [];
            if (rec === r) {
              rec = null;
              // outside the lesson: release the mic so the browser's "recording" indicator turns off
              if (!keep) dropStream();
              set(keep && stream ? "ready" : "off");
            }
            resolve(got);
          };
          try {
            r.stop();
          } catch {
            r.onstop(new Event("stop"));
          }
        });
        return finish(parts, r.mimeType || asked, ms);
      })().finally(() => {
        if (stopping === p) stopping = null;
      });
      stopping = p;
      return p;
    },
    /** let go of the mic (lesson exit, app hidden): the next start() opens it again */
    release() {
      epoch++;
      cancelled = true;
      const r = rec;
      rec = null;
      chunks = [];
      if (r && r.state !== "inactive") {
        r.onstop = null;
        try {
          r.stop();
        } catch {
          /* already stopped */
        }
      }
      dropStream();
      set("off");
    },
  };
}

export type Mic = ReturnType<typeof createMic>;

let mic: Mic | null = null;

export function micSupported() {
  return typeof navigator !== "undefined" && !!navigator.mediaDevices?.getUserMedia && typeof MediaRecorder !== "undefined";
}

/** the page's one mic (browser deps) */
export function getMic(): Mic {
  if (!mic) {
    mic = createMic({
      getUserMedia: (c) => navigator.mediaDevices.getUserMedia(c),
      createRecorder: (s, o) => new MediaRecorder(s, o),
      isTypeSupported: (m) => (typeof MediaRecorder !== "undefined" && MediaRecorder.isTypeSupported?.(m)) || false,
      permission: async () => {
        try {
          const p = await navigator.permissions?.query({ name: "microphone" as PermissionName });
          return p?.state ?? null;
        } catch {
          return null; // Safari / old WebViews: unknown
        }
      },
      now: () => performance.now(),
    });
  }
  return mic;
}

// ── the original function API (home / tutors / v1 engine keep using it; the mic is released after each recording) ──

export function startRecording(): Promise<void> {
  return getMic().start();
}

export function isRecording() {
  return getMic().isRecording();
}

/** Stop and return the audio. Returns null if shorter than 0.5s (VoiceLab minimum). */
export function stopRecording(): Promise<Recording | null> {
  return getMic().stop();
}
