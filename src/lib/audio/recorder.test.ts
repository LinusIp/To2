import { describe, expect, it, vi } from "vitest";
import { createMic, MicStartError, START_TIMEOUT_MS, TAIL_MS, type MicDeps, type MicState } from "./recorder";
import { sniffAudioMime } from "./mime";

/** a MediaRecorder stand-in: start() fires 'start' (now or when told), stop() delivers the last chunk then 'stop' */
class FakeRecorder {
  state: "inactive" | "recording" = "inactive";
  mimeType = "audio/webm";
  stops = 0;
  /** the first chunk's first bytes (a container header), zeros when unset */
  head: number[] | null = null;
  ondataavailable: ((e: { data: Blob }) => void) | null = null;
  onstart: (() => void) | null = null;
  onstop: ((e: Event) => void) | null = null;
  constructor(
    private chunkBytes: number[],
    private autoStart: boolean,
  ) {}
  start() {
    this.state = "recording";
    if (this.autoStart) queueMicrotask(() => this.onstart?.());
  }
  fireStart() {
    this.onstart?.();
  }
  stop() {
    this.state = "inactive";
    this.stops++;
    queueMicrotask(() => {
      this.chunkBytes.forEach((n, i) => {
        const b = new Uint8Array(n);
        if (i === 0 && this.head) b.set(this.head);
        this.ondataavailable?.({ data: new Blob([b]) });
      });
      this.onstop?.(new Event("stop"));
    });
  }
}

function setup(o: { permission?: PermissionState | null; chunks?: number[]; autoStart?: boolean; gumDelay?: number; deny?: boolean; tailMs?: number; mimeType?: string; head?: number[] } = {}) {
  let t = 0;
  const tracks: { readyState: string; stop: () => void }[] = [];
  const recorders: FakeRecorder[] = [];
  let gumCalls = 0;
  const deps: MicDeps = {
    getUserMedia: async () => {
      gumCalls++;
      if (o.deny) throw new Error("NotAllowedError");
      if (o.gumDelay) await new Promise((r) => setTimeout(r, o.gumDelay));
      const track = { readyState: "live", stop: vi.fn(() => (track.readyState = "ended")) };
      tracks.push(track);
      return { getAudioTracks: () => [track], getTracks: () => [track] } as unknown as MediaStream;
    },
    createRecorder: () => {
      const r = new FakeRecorder(o.chunks ?? [500, 600], o.autoStart ?? true);
      if (o.mimeType != null) r.mimeType = o.mimeType;
      if (o.head) r.head = o.head;
      recorders.push(r);
      return r as unknown as MediaRecorder;
    },
    isTypeSupported: (m) => m === "audio/webm;codecs=opus",
    permission: async () => (o.permission === undefined ? "granted" : o.permission),
    now: () => t,
    tailMs: o.tailMs ?? 0,
  };
  const mic = createMic(deps);
  const states: MicState[] = [];
  mic.subscribe((s) => states.push(s));
  return { mic, states, tracks, recorders, gum: () => gumCalls, tick: (ms: number) => (t += ms) };
}

describe("recorder state machine", () => {
  it("start resolves only once recording has really started", async () => {
    const { mic, states, recorders } = setup({ autoStart: false });
    let started = false;
    const p = mic.start().then(() => (started = true));
    await new Promise((r) => setTimeout(r, 0));
    expect(mic.state()).toBe("starting");
    expect(started).toBe(false);
    recorders[0].fireStart();
    await p;
    expect(mic.state()).toBe("recording");
    expect(states).toEqual(["opening", "starting", "recording"]);
  });

  it("keeps every chunk (the first one too) and returns the recording", async () => {
    const { mic, tick } = setup({ chunks: [700, 300, 200] });
    await mic.start();
    tick(1200);
    const r = await mic.stop();
    expect(r?.ms).toBe(1200);
    expect(r?.blob.size).toBe(1200);
  });

  it("too short or empty → null (nothing said)", async () => {
    const a = setup();
    await a.mic.start();
    a.tick(300);
    expect(await a.mic.stop()).toBeNull();
    const b = setup({ chunks: [100] });
    await b.mic.start();
    b.tick(2000);
    expect(await b.mic.stop()).toBeNull();
  });

  it("default (outside the lesson): the mic is released after every recording", async () => {
    const { mic, tracks, gum, tick } = setup();
    await mic.start();
    tick(1000);
    await mic.stop();
    expect(mic.state()).toBe("off");
    expect(tracks[0].readyState).toBe("ended");
    await mic.start();
    expect(gum()).toBe(2);
  });

  it("keepOpen (the lesson): the stream stays open, the next press records without getUserMedia", async () => {
    const { mic, tracks, gum, tick } = setup();
    mic.keepOpen(true);
    await mic.start();
    tick(1000);
    await mic.stop();
    expect(mic.state()).toBe("ready");
    expect(tracks[0].readyState).toBe("live");
    await mic.start();
    expect(gum()).toBe(1);
    expect(mic.state()).toBe("recording");
    mic.release();
    expect(mic.state()).toBe("off");
    expect(tracks[0].readyState).toBe("ended");
  });

  it("warm() opens the mic in advance only when it is already allowed (never a prompt)", async () => {
    const granted = setup();
    granted.mic.keepOpen(true);
    expect(await granted.mic.warm()).toBe(true);
    expect(granted.mic.state()).toBe("ready");
    const ask = setup({ permission: "prompt" });
    ask.mic.keepOpen(true);
    expect(await ask.mic.warm()).toBe(false);
    expect(ask.gum()).toBe(0);
    expect(ask.mic.state()).toBe("off");
  });

  it("reports the permission prompt so the first press switches to tap-to-stop", async () => {
    const { mic } = setup({ permission: "prompt" });
    mic.keepOpen(true);
    await mic.start();
    expect(mic.wasPrompted()).toBe(true);
    await mic.stop();
    await mic.start(); // stream already open: no prompt this time
    expect(mic.wasPrompted()).toBe(false);
  });

  it("a stop while the mic is still opening cancels cleanly (no recorder left running)", async () => {
    const { mic, recorders } = setup({ gumDelay: 20 });
    mic.keepOpen(true);
    const p = mic.start();
    await new Promise((r) => setTimeout(r, 0));
    expect(mic.state()).toBe("opening");
    expect(await mic.stop()).toBeNull();
    await p;
    expect(recorders.length).toBe(0);
    expect(mic.state()).toBe("ready");
  });

  it("a recorder that never fires 'start' but sends audio counts as started at its first chunk", async () => {
    const { mic, recorders } = setup({ autoStart: false });
    const p = mic.start();
    await new Promise((r) => setTimeout(r, 0));
    expect(mic.state()).toBe("starting"); // not "gapiring" yet
    recorders[0].ondataavailable?.({ data: new Blob([new Uint8Array(400)]) });
    await p;
    expect(mic.state()).toBe("recording");
  });

  it("a recorder that never starts (no 'start', no audio) throws MicStartError — never a fake 'recording'", async () => {
    vi.useFakeTimers();
    try {
      const { mic, tracks } = setup({ autoStart: false });
      mic.keepOpen(true);
      const p = mic.start();
      const seen = p.catch((e) => e);
      await vi.advanceTimersByTimeAsync(START_TIMEOUT_MS + 10);
      expect(await seen).toBeInstanceOf(MicStartError);
      expect(mic.state()).toBe("off");
      expect(tracks[0].readyState).toBe("ended"); // a broken stream is not kept for the next press
    } finally {
      vi.useRealTimers();
    }
  });

  it("keeps recording TAIL_MS after stop() so the last word is not cut", async () => {
    vi.useFakeTimers();
    try {
      const { mic, recorders, tick } = setup({ tailMs: TAIL_MS });
      const started = mic.start();
      await vi.advanceTimersByTimeAsync(0);
      await started;
      tick(1000);
      const p = mic.stop();
      expect(mic.state()).toBe("stopping");
      await vi.advanceTimersByTimeAsync(TAIL_MS - 20);
      expect(recorders[0].stops).toBe(0); // still recording the tail
      await vi.advanceTimersByTimeAsync(40);
      expect(recorders[0].stops).toBe(1);
      expect(await p).not.toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });

  it("double stop (hold-release + stop tap): one recorder stop, both get the same recording", async () => {
    const { mic, recorders, tick } = setup({ tailMs: 5 });
    await mic.start();
    tick(1000);
    const a = mic.stop();
    const b = mic.stop();
    expect(b).toBe(a);
    const [ra, rb] = await Promise.all([a, b]);
    expect(ra).not.toBeNull();
    expect(rb).toBe(ra);
    expect(recorders[0].stops).toBe(1);
  });

  it("release() while the mic is still opening: the stream that lands later is stopped, never kept", async () => {
    const { mic, tracks } = setup({ gumDelay: 20 });
    mic.keepOpen(true);
    const p = mic.start();
    await new Promise((r) => setTimeout(r, 0));
    expect(mic.state()).toBe("opening");
    mic.release(); // the app went to the background
    await p; // ends quietly
    expect(mic.state()).toBe("off");
    expect(tracks).toHaveLength(1);
    expect(tracks[0].readyState).toBe("ended");
  });

  it("release() during the tail drops the recording", async () => {
    const { mic, tick } = setup({ tailMs: 20 });
    await mic.start();
    tick(1000);
    const p = mic.stop();
    mic.release();
    expect(await p).toBeNull();
    expect(mic.state()).toBe("off");
  });

  it("an empty recorder mimeType: the real container is read from the bytes (mp4 is never labelled webm)", async () => {
    const mp4 = [0, 0, 0, 0x20, 0x66, 0x74, 0x79, 0x70, 0x4d, 0x34, 0x41, 0x20];
    const { mic, tick } = setup({ mimeType: "", head: mp4 });
    await mic.start();
    tick(1000);
    const r = await mic.stop();
    expect(r?.mime).toBe("audio/mp4");
    expect(r?.ext).toBe("m4a");
    expect(r?.blob.type).toBe("audio/mp4");
    const w = setup({ head: [0x1a, 0x45, 0xdf, 0xa3] });
    await w.mic.start();
    w.tick(1000);
    expect((await w.mic.stop())?.ext).toBe("webm");
  });

  it("sniffAudioMime knows webm / ogg / mp4 / wav", () => {
    const b = (s: string, at = 0) => {
      const u = new Uint8Array(12);
      [...s].forEach((c, i) => (u[at + i] = c.charCodeAt(0)));
      return u;
    };
    expect(sniffAudioMime(new Uint8Array([0x1a, 0x45, 0xdf, 0xa3, 0, 0, 0, 0]))).toBe("audio/webm");
    expect(sniffAudioMime(b("OggS"))).toBe("audio/ogg");
    expect(sniffAudioMime(b("ftyp", 4))).toBe("audio/mp4");
    const wav = b("RIFF");
    wav.set(b("WAVE").slice(0, 4), 8);
    expect(sniffAudioMime(wav)).toBe("audio/wav");
    expect(sniffAudioMime(new Uint8Array(12))).toBeNull();
  });

  it("a blocked mic throws and goes back to off", async () => {
    const { mic } = setup({ deny: true });
    await expect(mic.start()).rejects.toThrow();
    expect(mic.state()).toBe("off");
  });

  it("a new press while the last recording is closing starts right after it", async () => {
    const { mic, tick } = setup();
    mic.keepOpen(true);
    await mic.start();
    tick(1000);
    const stopped = mic.stop();
    const again = mic.start();
    expect((await stopped)?.ms).toBe(1000);
    await again;
    expect(mic.state()).toBe("recording");
  });
});
