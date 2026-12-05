import { describe, expect, it, vi } from "vitest";
import { createMic, START_TIMEOUT_MS, type MicDeps, type MicState } from "./recorder";

/** a MediaRecorder stand-in: start() fires 'start' (now or when told), stop() delivers the last chunk then 'stop' */
class FakeRecorder {
  state: "inactive" | "recording" = "inactive";
  mimeType = "audio/webm";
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
    queueMicrotask(() => {
      for (const n of this.chunkBytes) this.ondataavailable?.({ data: new Blob([new Uint8Array(n)]) });
      this.onstop?.(new Event("stop"));
    });
  }
}

function setup(o: { permission?: PermissionState | null; chunks?: number[]; autoStart?: boolean; gumDelay?: number; deny?: boolean } = {}) {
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
      recorders.push(r);
      return r as unknown as MediaRecorder;
    },
    isTypeSupported: (m) => m === "audio/webm;codecs=opus",
    permission: async () => (o.permission === undefined ? "granted" : o.permission),
    now: () => t,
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

  it("a recorder that never fires 'start' still counts as started after the timeout", async () => {
    vi.useFakeTimers();
    try {
      const { mic } = setup({ autoStart: false });
      const p = mic.start();
      await vi.advanceTimersByTimeAsync(START_TIMEOUT_MS + 10);
      await p;
      expect(mic.state()).toBe("recording");
    } finally {
      vi.useRealTimers();
    }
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
