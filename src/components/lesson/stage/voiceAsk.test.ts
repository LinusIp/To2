// The lesson's push-to-talk flow (voiceAsk.ts) against a fake mic + /api/stt, with the REAL runner where the
// screen ↔ runner wiring matters (error screen, resume, the tutor frozen before the mic records).
import { describe, expect, it, vi } from "vitest";
import { emptyBoard } from "@/lib/board/model";
import { runLesson, type LessonRun, type RunnerIO, type RunnerSpeech, type RunnerStage } from "@/lib/lesson/runner";
import type { LessonScript, Step } from "@/lib/lesson/script";
import { MicStartError, type Recording } from "@/lib/audio/recorder";
import type { SttResult } from "@/lib/audio/transcribe";
import { answeringNow, createVoiceAsk, type ListenView, type VoiceMic } from "./voiceAsk";
import { errorView } from "./voiceError";

const tick = () => new Promise<void>((r) => setTimeout(r, 0));
async function until(pred: () => boolean, max = 2000) {
  for (let i = 0; i < max; i++) {
    if (pred()) return;
    await tick();
  }
  throw new Error("timeout");
}

// ── a minimal stage + voice for the real runner ─────────────────────────────────────────────────────────────────

interface Line extends RunnerSpeech {
  text: string;
  paused: boolean;
  stopped: boolean;
}
function world(o: { answer?: Step[]; interruptFails?: () => boolean } = {}) {
  const lines: Line[] = [];
  const log: string[] = [];
  let board = emptyBoard();
  const stage: RunnerStage<{ x: number; y: number }> = {
    tutor: { say: async () => {}, lookAt: () => {}, gesture: async () => {}, walkTo: async () => {}, write: async () => {}, penUp: () => {}, event: () => {}, setCalm: () => {} },
    board: {
      run: async () => {},
      clear: async () => void (board = emptyBoard()),
      strokePath: () => [],
      durationMs: () => 100,
      setPaused: (p) => void log.push(`board.paused:${p}`),
      getState: () => board,
      setState: (s) => void (board = s),
    },
    camera: { pushIn: async () => {}, reset: async () => {} },
    flatToWorld: (x, y) => ({ x, y }),
    spots: { board: { x: 0, y: 0 }, front: { x: 1, y: 1 } },
  };
  const io: RunnerIO = {
    speak: (text, so) => {
      let endR!: () => void;
      const ended = new Promise<void>((r) => (endR = r));
      let left = 40;
      let pos = so.fromMs ?? 0;
      let done = false;
      const finish = () => {
        if (!done) (done = true), endR();
      };
      const sp: Line = {
        text,
        paused: false,
        stopped: false,
        started: Promise.resolve(2000),
        ended,
        audio: null,
        position: () => pos,
        pause: () => void (sp.paused = true),
        resume: () => {
          sp.paused = false;
          step();
        },
        stop: () => {
          sp.stopped = true;
          finish();
        },
      };
      const step = () =>
        setTimeout(() => {
          if (done || sp.paused) return;
          pos += 50;
          if (--left <= 0) finish();
          else step();
        }, 0);
      step();
      lines.push(sp);
      log.push(`say:${so.layer}:${text}`);
      return sp;
    },
    check: async (step, given) => ({ correct: given === step.expect.answer, xp: 10 }),
    interrupt: async () => {
      if (o.interruptFails?.()) throw new Error("tutor 502");
      return o.answer ?? [{ kind: "say", id: "n1", text: "Chunki maxrajlar teng bo'lishi kerak." }];
    },
    emit: () => {},
    sleep: () => tick(),
  };
  return { stage, io, lines, log };
}

const ASK: Step = {
  kind: "ask",
  id: "q",
  text: "Ikkidan bir qo'shuv uchdan bir nechchi?",
  expect: { kind: "fraction", answer: "5/6", choices: ["5/6", "2/5", "1/6"] },
  hints: ["Avval umumiy maxraj top."],
  right: "Barakalla!",
  wrong: "Hechqisi yo'q.",
};
const script = (steps: Step[]): LessonScript => ({ id: "t", skillId: "frac-add-unlike", title: "Test", steps });
const LESSON = () =>
  script([
    { kind: "say", id: "s0", text: "Salom!" },
    { kind: "say", id: "s1", text: "Mana uchta yozuv bor endi doskada." },
    { kind: "say", id: "s2", text: "Tamom." },
  ]);

// ── a fake mic + /api/stt ──────────────────────────────────────────────────────────────────────────────────────────

function fakeMic(o: { startFails?: Error; startDelay?: number } = {}) {
  const calls: string[] = [];
  let recording = false;
  let release: (() => void) | null = null;
  const mic: VoiceMic & { calls: string[]; letStart: () => void } = {
    calls,
    letStart: () => release?.(),
    start: vi.fn(async () => {
      calls.push("start");
      if (o.startFails) throw o.startFails;
      if (o.startDelay != null) await new Promise<void>((r) => (release = r));
      recording = true;
    }),
    stop: vi.fn(async () => {
      calls.push("stop");
      const was = recording;
      recording = false;
      await tick();
      return was ? ({ blob: new Blob([new Uint8Array(2000)]), ms: 1500, mime: "audio/webm", ext: "webm" } as Recording) : null;
    }),
    isRecording: () => recording,
    wasPrompted: () => false,
    release: vi.fn(() => {
      calls.push("release");
      recording = false;
    }),
  };
  return mic;
}

function harness(run: LessonRun, mic: VoiceMic, stt: () => Promise<SttResult>, now?: () => number) {
  let clock = 0; // by default every step takes 2 s: nobody in the other tests presses too briefly
  const views: (ListenView | null)[] = [];
  const failed: [boolean, string][] = [];
  const transcribe = vi.fn(stt);
  const v = createVoiceAsk({
    run,
    mic,
    transcribe,
    onView: (x) => views.push(x),
    onMicFailed: (a, k) => failed.push([a, k]),
    answerFor: (t) => (t === "oltidan besh" ? "5/6" : t),
    heardMs: 0,
    sleep: () => tick(),
    now: now ?? (() => (clock += 2000)),
  });
  return { v, views, failed, transcribe };
}

describe("voice ask: the tutor is frozen before the mic records (never records his own voice)", () => {
  it("a question mid-line: bargeIn freezes voice + chalk BEFORE mic.start", async () => {
    const w = world();
    const run = runLesson(LESSON(), w.stage, w.io);
    await until(() => run.state().index === 1 && w.lines.length === 2);
    const line = w.lines[1];
    const mic = fakeMic();
    const pausedAtStart: boolean[] = [];
    const start = mic.start;
    mic.start = async () => {
      pausedAtStart.push(line.paused);
      await start();
    };
    const { v } = harness(run, mic, async () => ({ ok: true, text: "Nega?" }));
    await v.press(true);
    expect(pausedAtStart).toEqual([true]);
    expect(run.state().status).toBe("listening");
    run.stop();
  });

  it("an answer while the question is still being said: listenAnswer freezes it first, the heard answer is checked", async () => {
    const w = world();
    const run = runLesson(script([ASK]), w.stage, w.io);
    await until(() => !!run.state().ask && w.lines.length > 0);
    const q = w.lines[0];
    expect(answeringNow(run.state())).toBe(true);
    const mic = fakeMic();
    const pausedAtStart: boolean[] = [];
    const start = mic.start;
    mic.start = async () => {
      pausedAtStart.push(q.paused);
      await start();
    };
    const { v } = harness(run, mic, async () => ({ ok: true, text: "oltidan besh" }));
    expect(await v.press(true)).toBe("started");
    expect(pausedAtStart).toEqual([true]);
    expect(v.view()?.phase).toBe("recording");
    await v.finish();
    expect((await run.done).right).toBe(1);
    expect(q.stopped).toBe(true); // the rest of the question is never said over the reply
  });

  it("while an interruption answer plays (st.ask kept), the mic is a nested question, never an answer", async () => {
    const w = world();
    const run = runLesson(script([ASK]), w.stage, w.io);
    await until(() => run.state().status === "awaiting");
    run.bargeIn();
    void run.question("Nega?");
    await until(() => run.state().status === "answering");
    expect(run.state().ask).not.toBeNull();
    expect(answeringNow(run.state())).toBe(false);
    const answerLine = w.lines.at(-1)!;
    const { v } = harness(run, fakeMic(), async () => ({ ok: true, text: "yana" }));
    await v.press(true);
    expect(answerLine.paused).toBe(true);
    expect(run.state().depth).toBe(1);
    run.stop();
  });
});

describe("voice ask: 'Gapiring' only once the recorder runs", () => {
  it("phase stays 'starting' until mic.start resolves", async () => {
    const w = world();
    const run = runLesson(LESSON(), w.stage, w.io);
    await until(() => run.state().index === 1);
    const mic = fakeMic({ startDelay: 1 });
    const { v, views } = harness(run, mic, async () => ({ ok: true, text: "Nega?" }));
    const p = v.press(true);
    await tick();
    expect(v.view()?.phase).toBe("starting");
    expect(views.some((x) => x?.phase === "recording")).toBe(false);
    mic.letStart();
    await p;
    expect(v.view()?.phase).toBe("recording");
    run.stop();
  });

  it("a mic that never starts / is blocked: typing is offered at once; an answer lets the tutor go on", async () => {
    const w = world();
    const run = runLesson(script([ASK]), w.stage, w.io);
    await until(() => !!run.state().ask && w.lines.length > 0);
    const q = w.lines[0];
    const { v, failed } = harness(run, fakeMic({ startFails: new MicStartError() }), async () => ({ ok: true, text: "x" }));
    await v.press(true);
    expect(failed).toEqual([[true, "broken"]]);
    expect(v.view()).toBeNull();
    expect(q.paused).toBe(false); // endListen: the question goes on under the keypad
    const b = harness(run, fakeMic({ startFails: Object.assign(new Error("denied"), { name: "NotAllowedError" }) }), async () => ({ ok: true, text: "x" }));
    await b.v.press(true);
    expect(b.failed).toEqual([[true, "blocked"]]);
    run.stop();
  });
});

describe("voice ask: double stop, failures → the one error screen, back to the lesson", () => {
  it("hold-release + stop tap: one mic.stop, one /api/stt, one question", async () => {
    const w = world();
    const run = runLesson(LESSON(), w.stage, w.io);
    await until(() => run.state().index === 1);
    const mic = fakeMic();
    const { v, transcribe } = harness(run, mic, async () => ({ ok: true, text: "Nega?" }));
    await v.press(true);
    v.release(true); // the finger lifts → finish
    void v.finish(); // …and a stop tap lands in the same frame
    void v.finish();
    await until(() => run.state().status === "answering" || run.state().status === "checking");
    expect(mic.stop).toHaveBeenCalledTimes(1);
    expect(transcribe).toHaveBeenCalledTimes(1);
    expect(run.state().error ?? null).toBeNull();
    run.stop();
  });

  for (const [reason, runnerReason] of [
    ["timeout", "stt-timeout"],
    ["failed", "stt-failed"],
    ["busy", "stt-busy"],
    ["empty", "empty-transcript"],
  ] as const) {
    it(`STT ${reason} → runner error "${runnerReason}" → error screen with retry / type / «Darsga qaytish» → resumes mid-line`, async () => {
      const w = world();
      const run = runLesson(LESSON(), w.stage, w.io);
      await until(() => run.state().index === 1 && w.lines.length === 2);
      const line = w.lines[1];
      const { v } = harness(run, fakeMic(), async () => ({ ok: false, reason }));
      await v.press(true);
      await v.finish();
      const err = run.state().error!;
      expect(err).toMatchObject({ reason: runnerReason, context: "question" });
      const ev = errorView(err, "Ziyo");
      expect([ev.retry, ev.type, ev.back]).toEqual(["Qayta so‘rash", "Yozib so‘rash", "Darsga qaytish"]);
      // the talk button can't start a second recording under the error screen
      expect(await v.press(true)).toBe("busy");
      run.dismissError(); // «Darsga qaytish»
      expect(run.state().error).toBeNull();
      expect(line.paused).toBe(false);
      expect(line.stopped).toBe(false); // resumed where it froze, not restarted
      await run.done;
      expect(w.log.filter((l) => l === "say:main:Tamom.")).toHaveLength(1);
    });
  }

  it("LLM failure after a heard question → error screen; «Qayta so‘rash» sends it again; «Darsga qaytish» resumes", async () => {
    let fail = true;
    const w = world({ interruptFails: () => fail });
    const run = runLesson(LESSON(), w.stage, w.io);
    await until(() => run.state().index === 1);
    const { v } = harness(run, fakeMic(), async () => ({ ok: true, text: "Nega?" }));
    await v.press(true);
    await v.finish();
    await until(() => !!run.state().error);
    const ev = errorView(run.state().error!, "Ziyo");
    expect(ev.title).toBe("Ziyo javob bera olmadi");
    expect(ev.back).toBe("Darsga qaytish");
    fail = false;
    await run.retry();
    await until(() => run.state().status === "checking");
    run.continue();
    expect((await run.done).finished).toBe(true);
  });

  it("an STT failure on an answer: answer-context error, «Darsga qaytish» lets the tutor finish the question", async () => {
    const w = world();
    const run = runLesson(script([ASK]), w.stage, w.io);
    await until(() => !!run.state().ask && w.lines.length > 0);
    const q = w.lines[0];
    const { v } = harness(run, fakeMic(), async () => ({ ok: false, reason: "timeout" }));
    await v.press(true);
    await v.finish();
    const err = run.state().error!;
    expect(err).toMatchObject({ reason: "stt-timeout", context: "answer" });
    expect(errorView(err, "Ziyo").type).toBe("Yozib javob berish");
    expect(q.paused).toBe(true);
    run.dismissError();
    expect(q.paused).toBe(false);
    run.answer("5/6");
    expect((await run.done).right).toBe(1);
  });

  it("app hidden mid-recording: the mic is let go and nothing is sent; the lesson goes on", async () => {
    const w = world();
    const run = runLesson(LESSON(), w.stage, w.io);
    await until(() => run.state().index === 1);
    const mic = fakeMic();
    const { v, transcribe } = harness(run, mic, async () => ({ ok: true, text: "Nega?" }));
    await v.press(true);
    expect(v.abort()).toBe(true);
    expect(mic.release).toHaveBeenCalled();
    expect(v.view()).toBeNull();
    expect(transcribe).not.toHaveBeenCalled();
    expect(run.state().status).toBe("speaking");
    run.stop();
  });

  it("presses that can't start now say so ('busy') instead of a dead button", async () => {
    const w = world();
    let answer!: (s: Step[]) => void;
    w.io.interrupt = () => new Promise((r) => (answer = r));
    const run = runLesson(LESSON(), w.stage, w.io);
    await until(() => run.state().index === 1);
    run.bargeIn();
    void run.question("Nega?");
    await until(() => run.state().status === "thinking");
    const { v } = harness(run, fakeMic(), async () => ({ ok: true, text: "x" }));
    expect(await v.press(true)).toBe("busy");
    answer([{ kind: "say", id: "n", text: "Shunday." }]);
    run.stop();
  });
});


// 16 Dec 2026, real learners: the first voice answer often ended in "seni eshitmadi", the second try worked. A press a bit
// longer than a tap counted as a whole hold (nothing recorded yet), or the word was said while the mic was still opening.
describe("voice ask: a press too short to hold any speech never ends in «eshitmadi»", () => {
  async function pressed(openMs: number, held = true) {
    const w = world();
    const run = runLesson(LESSON(), w.stage, w.io);
    await until(() => w.lines.length > 0);
    const mic = fakeMic({ startDelay: 1 });
    let t = 0;
    const h = harness(run, mic, async () => ({ ok: true, text: "Nega olti?" }), () => t);
    const p = h.v.press(held);
    const wait = (ms: number) => void (t += ms);
    const opened = async () => {
      wait(openMs);
      mic.letStart();
      await p;
    };
    return { run, mic, h, wait, opened };
  }

  it("a slow tap (released 0.2 s into the recording) keeps listening; the next tap sends", async () => {
    const { run, mic, h, wait, opened } = await pressed(50);
    await opened();
    wait(200);
    h.v.release(true);
    expect(h.v.view()).toMatchObject({ phase: "recording", held: false });
    expect(mic.calls).toEqual(["start"]);
    wait(1500);
    await h.v.finish();
    expect(h.transcribe).toHaveBeenCalledTimes(1);
    expect(run.state().error).toBeNull();
    run.stop();
  });

  it("a mic that opened slowly: a short hold may have lost its words, so the card asks to speak now", async () => {
    const { run, mic, h, wait, opened } = await pressed(900);
    await opened();
    wait(800); // enough for a warm mic, not for one that has just opened
    h.v.release(true);
    expect(h.v.view()).toMatchObject({ phase: "recording", held: false, switchedToTap: true });
    expect(mic.calls).toEqual(["start"]);
    run.stop();
  });

  it("let go while the mic was still opening: the card says to speak now", async () => {
    const { run, h, wait, opened } = await pressed(900);
    wait(600);
    h.v.release(true);
    await opened();
    expect(h.v.view()).toMatchObject({ phase: "recording", held: false, switchedToTap: true });
    run.stop();
  });

  it("a real hold still sends on release, also right after the mic opened", async () => {
    for (const [openMs, spokeMs] of [[50, 700], [900, 1300]]) {
      const { run, mic, h, wait, opened } = await pressed(openMs);
      await opened();
      wait(spokeMs);
      h.v.release(true);
      await until(() => h.transcribe.mock.calls.length === 1);
      expect(mic.calls).toEqual(["start", "stop"]);
      run.stop();
    }
  });

  it("a double tap doesn't stop the recording it has just started", async () => {
    const { run, mic, h, wait, opened } = await pressed(50);
    await opened();
    h.v.release(false);
    wait(150);
    await h.v.finish();
    expect(h.v.view()?.phase).toBe("recording");
    expect(mic.calls).toEqual(["start"]);
    run.stop();
  });
});
