import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { TutorController } from "@/lib/tutor/controller";
import { CHALK_LEAD_MS, GESTURE_WINDOW_MS, voiceSync, type SyncSpeech } from "./voiceSync";

/** a tutor that records what reaches it */
function fakeTutor() {
  const calls: string[] = [];
  const t = {
    root: {},
    update() {},
    say: vi.fn((text: string, audio?: unknown) => {
      calls.push(`say:${text}:${audio ? "audio" : "text"}`);
      return Promise.resolve();
    }),
    lookAt() {},
    gesture: vi.fn((g: string) => {
      calls.push(`gesture:${g}`);
      return Promise.resolve();
    }),
    walkTo: () => Promise.resolve(),
    write: () => Promise.resolve(),
    penUp() {},
    event: vi.fn((e: string) => void calls.push(`event:${e}`)),
    setCalm() {},
    dispose() {},
  } as unknown as TutorController;
  return { t, calls };
}

/** a speech whose start / end the test controls; `el` = the audio element once it plays */
function fakeSpeech() {
  let start!: (ms: number) => void;
  let end!: () => void;
  const el = Object.assign(new EventTarget(), { paused: false }) as unknown as HTMLAudioElement & { paused: boolean };
  let sounding = false;
  const sp = {
    started: new Promise<number>((r) => (start = r)),
    ended: new Promise<void>((r) => (end = r)),
    pause: vi.fn(),
    resume: vi.fn(),
    stop: vi.fn(),
    position: () => 0,
    setRate() {},
    get audio() {
      return sounding ? el : null;
    },
  } satisfies SyncSpeech;
  return {
    sp,
    el,
    /** the sound starts (or, voiced=false, the line goes captions-only) */
    play(voiced = true) {
      sounding = voiced;
      start(1000);
    },
    end() {
      sounding = false;
      end();
    },
  };
}

const flush = async () => {
  for (let i = 0; i < 5; i++) await Promise.resolve();
};

describe("voiceSync: the tutor moves with his voice", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("mouth and talk pose wait for the sound, then follow the playing element", async () => {
    const { t, calls } = fakeTutor();
    const s = voiceSync(t);
    const f = fakeSpeech();
    s.line(f.sp);
    // what the runner does right after io.speak
    s.tutor.event("speakStart");
    void s.tutor.say("Salom", null);
    await flush();
    expect(calls).toEqual([]); // still loading: mouth closed, no talk pose
    expect(s.waiting()).toBe(true);
    f.play();
    await flush();
    expect(calls).toEqual(["say:Salom:audio"]); // say turns the talk pose on with the mouth (one speakStart, not two)
    expect(s.waiting()).toBe(false);
  });

  it("a captions-only line talks from its text once its timer starts", async () => {
    const { t, calls } = fakeTutor();
    const s = voiceSync(t);
    const f = fakeSpeech();
    s.line(f.sp);
    void s.tutor.say("Salom", null);
    f.play(false);
    await flush();
    expect(calls).toEqual(["say:Salom:text"]);
  });

  it("a line stopped before its sound never moves the mouth, and drops its gesture", async () => {
    const { t, calls } = fakeTutor();
    const s = voiceSync(t);
    const f = fakeSpeech();
    s.line(f.sp);
    void s.tutor.gesture("point");
    s.tutor.event("speakStart");
    void s.tutor.say("Salom", null);
    f.end();
    await flush();
    expect(calls).toEqual([]);
  });

  it("a gesture given just before a line starts with that line's voice", async () => {
    const { t, calls } = fakeTutor();
    const s = voiceSync(t);
    void s.tutor.gesture("point"); // runner: gesture, then gate, then io.speak
    await vi.advanceTimersByTimeAsync(GESTURE_WINDOW_MS / 4);
    const f = fakeSpeech();
    s.line(f.sp);
    void s.tutor.say("Mana", null);
    await vi.advanceTimersByTimeAsync(GESTURE_WINDOW_MS * 3);
    expect(calls).toEqual([]);
    f.play();
    await flush();
    expect(calls).toEqual(["gesture:point", "say:Mana:audio"]);
  });

  it("a gesture with no line after it plays after the short window; think plays at once", async () => {
    const { t, calls } = fakeTutor();
    const s = voiceSync(t);
    void s.tutor.gesture("think");
    expect(calls).toEqual(["gesture:think"]);
    void s.tutor.gesture("celebrate");
    await vi.advanceTimersByTimeAsync(GESTURE_WINDOW_MS - 10);
    expect(calls).toEqual(["gesture:think"]);
    await vi.advanceTimersByTimeAsync(20);
    expect(calls).toEqual(["gesture:think", "gesture:celebrate"]);
  });

  it("an answer reaction waits for the praise line's voice; other events pass straight through", async () => {
    const { t, calls } = fakeTutor();
    const s = voiceSync(t);
    s.tutor.event("askQuestion");
    s.tutor.event("answerRight");
    expect(calls).toEqual(["event:askQuestion"]);
    const f = fakeSpeech();
    s.line(f.sp);
    f.play();
    await flush();
    expect(calls).toEqual(["event:askQuestion", "event:answerRight"]);
  });

  it("chalkGate holds the chalk until the voice starts (at once when no line is loading)", async () => {
    const { t } = fakeTutor();
    const s = voiceSync(t);
    let open = false;
    void s.chalkGate().then(() => (open = true));
    await flush();
    expect(open).toBe(true);
    const f = fakeSpeech();
    s.line(f.sp);
    open = false;
    void s.chalkGate().then(() => (open = true));
    await flush();
    expect(open).toBe(false);
    f.play();
    await flush();
    expect(open).toBe(false); // voice first, chalk a beat later
    await vi.advanceTimersByTimeAsync(CHALK_LEAD_MS);
    expect(open).toBe(true);
  });

  it("chalkGate never hangs on a line that is stopped before it plays", async () => {
    const { t } = fakeTutor();
    const s = voiceSync(t);
    const f = fakeSpeech();
    s.line(f.sp);
    let open = false;
    void s.chalkGate().then(() => (open = true));
    f.end();
    await flush();
    expect(open).toBe(true);
  });

  it("a resumed line moves the mouth again when its sound is back", async () => {
    const { t, calls } = fakeTutor();
    const s = voiceSync(t);
    const f = fakeSpeech();
    const sp = s.line(f.sp);
    void s.tutor.say("Salom", null);
    f.play();
    await flush();
    sp.pause();
    f.el.paused = true; // the controller ended the mouth on `pause`
    sp.resume();
    expect(f.sp.resume).toHaveBeenCalled();
    await flush();
    expect(calls).toEqual(["say:Salom:audio"]); // not until the element plays again
    f.el.paused = false;
    f.el.dispatchEvent(new Event("playing"));
    await flush();
    expect(calls).toEqual(["say:Salom:audio", "say:Salom:audio"]);
  });

  it("the speech the runner gets still reads the player's clock", () => {
    const { t } = fakeTutor();
    const s = voiceSync(t);
    const f = fakeSpeech();
    const sp = s.line(f.sp);
    expect(sp.started).toBe(f.sp.started);
    expect(sp.ended).toBe(f.sp.ended);
    expect(sp.position()).toBe(0);
    sp.stop();
    expect(f.sp.stop).toHaveBeenCalled();
  });
});
