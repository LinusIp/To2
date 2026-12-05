// Push-to-talk recorder: MediaRecorder → webm/opus (or mp4 on Safari).
// Recordings are sent to /api/stt and never stored (CLAUDE.md §14 S4).
//
// A small state machine (createMic, unit-tested in recorder.test.ts):
//   off ──start()──▶ opening (getUserMedia, may show the permission prompt) ──▶ starting (MediaRecorder.start)
//       ──'start' event──▶ recording ──stop()──▶ stopping ──'stop' event──▶ ready (stream kept) │ off (released)
// - start() resolves only once the recorder has REALLY started (its 'start' event), so the screen says "gapiring"
//   only when the voice is being captured: nothing said before that is silently lost.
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
}

export interface Recording {
  blob: Blob;
  ms: number;
}

const CONSTRAINTS: MediaStreamConstraints = { audio: { echoCancellation: true, noiseSuppression: true } };
/** VoiceLab's minimum clip length; shorter recordings (or near-empty blobs) are treated as "nothing said" */
export const MIN_MS = 500;
export const MIN_BYTES = 800;
/** a recorder that never fires 'start' (seen on old WebViews) counts as started after this */
export const START_TIMEOUT_MS = 1500;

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
    const p = await deps.permission?.().catch(() => null);
    prompted = p !== "granted";
    stream = await deps.getUserMedia(CONSTRAINTS);
    return stream;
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
      if (p !== "granted") return false;
      try {
        await open();
        if ((state as MicState) === "opening") set(keep ? "ready" : "off");
        if (!keep) dropStream();
        return keep;
      } catch {
        set("off");
        return false;
      }
    },
    /** Start recording; resolves once the recorder has really started. Throws if the mic is blocked. */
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
      const mimeType = pickMime();
      const r = deps.createRecorder(s, mimeType ? { mimeType } : undefined);
      rec = r;
      r.ondataavailable = (e) => {
        if (e.data && e.data.size) chunks.push(e.data);
      };
      set("starting");
      await new Promise<void>((resolve) => {
        const done = () => {
          clearTimeout(timer);
          resolve();
        };
        const timer = setTimeout(done, START_TIMEOUT_MS);
        r.onstart = done;
        try {
          r.start(250);
        } catch {
          done();
        }
      });
      if (rec !== r) return; // stopped / released meanwhile
      startedAt = deps.now();
      set("recording");
    },
    /** Stop and return the audio; null if nothing usable was said (too short / empty / never started). */
    stop(): Promise<Recording | null> {
      return new Promise((resolve) => {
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
          return resolve(null);
        }
        const r = rec;
        if (!r || state !== "recording") return resolve(null);
        const ms = deps.now() - startedAt;
        set("stopping");
        r.onstop = () => {
          const blob = new Blob(chunks, { type: r.mimeType || "audio/webm" });
          chunks = [];
          if (rec === r) {
            rec = null;
            // outside the lesson: release the mic so the browser's "recording" indicator turns off
            if (!keep) dropStream();
            set(keep && stream ? "ready" : "off");
          }
          resolve(ms < MIN_MS || blob.size < MIN_BYTES ? null : { blob, ms });
        };
        try {
          r.stop();
        } catch {
          r.onstop(new Event("stop"));
        }
      });
    },
    /** let go of the mic (lesson exit, app hidden): the next start() opens it again */
    release() {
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
