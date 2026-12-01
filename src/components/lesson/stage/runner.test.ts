import { describe, expect, it, vi } from "vitest";
import { ScriptRunner, type RunnerDeps, type SpeechLike, type StageLike } from "./runner";
import { spokenToAnswer, voiceAnswer, wordsToNumber } from "./spoken";
import { checkAnswer } from "@/lib/learning/checker";
import { DEMO_SCRIPTS } from "@/data/lessons";
import type { LessonScript } from "@/lib/lesson/script";

const tick = () => new Promise((r) => setTimeout(r, 0));
async function until(cond: () => boolean, max = 3000) {
  for (let i = 0; i < max && !cond(); i++) await tick();
  if (!cond()) throw new Error("timed out");
}

function fakeSpeech(log: string[], text: string): SpeechLike {
  log.push(`say:${text}`);
  let end!: () => void;
  const ended = new Promise<void>((r) => (end = r));
  let paused = false;
  setTimeout(() => !paused && end(), 0);
  return {
    started: Promise.resolve(1000),
    ended,
    pause: () => void (paused = true),
    resume: () => {
      paused = false;
      end();
    },
    stop: () => end(),
    position: () => 500,
  };
}

function fakeStage(log: string[]): StageLike {
  const noop = () => {};
  return {
    tutor: {
      root: {} as never,
      update: noop,
      say: async () => {},
      lookAt: noop,
      gesture: async (g: string) => void log.push(`gesture:${g}`),
      walkTo: async () => {},
      write: async () => {},
      penUp: noop,
      event: (e: string) => void log.push(`event:${e}`),
      setCalm: noop,
      dispose: noop,
    },
    board: {
      run: async () => {},
      clear: async () => {},
      strokePath: () => [],
      durationMs: () => 300,
      strokes: () => [],
      setPaused: (p: boolean) => void log.push(`board:${p ? "pause" : "go"}`),
      getState: () => ({}) as never,
      setState: noop,
    },
    write: async (c) => void log.push(`write:${(Array.isArray(c) ? c : [c]).map((x) => ("id" in x ? x.id : x.op)).join(",")}`),
    zoom: async (m) => void log.push(`zoom:${m}`),
    toFront: async () => void log.push("front"),
  };
}

const SCRIPT: LessonScript = {
  id: "t",
  skillId: "t",
  title: "Test",
  steps: [
    { kind: "say", id: "hi", text: "Salom!", gesture: "wave" },
    { kind: "write", id: "w", text: "Doskaga qara.", chalk: [{ op: "write", id: "sum", x: 40, y: 60, text: "4*5" }] },
    { kind: "ask", id: "q", text: "To‘rt karra besh?", expect: { kind: "number", answer: "20", choices: ["15", "20", "25"] }, hints: ["To‘rtta beshlikni qo‘sh."], right: "Barakalla!", wrong: "Deyarli!" },
    { kind: "write", id: "a", chalk: [{ op: "write", id: "ans", x: 40, y: 140, text: "= 20" }] },
    { kind: "say", id: "bye", text: "Zo‘r!" },
  ],
};

function make(script = SCRIPT) {
  const log: string[] = [];
  const deps: RunnerDeps = {
    stage: fakeStage(log),
    speak: (t) => fakeSpeech(log, t),
    check: async (ask, given) => ({ correct: checkAnswer(ask.expect, voiceAnswer(given, ask.expect.choices)).correct, xp: 10 }),
    sleep: () => tick() as Promise<void>,
  };
  const done = vi.fn();
  deps.onDone = done;
  return { r: new ScriptRunner(script, deps), log, done };
}

describe("ScriptRunner", () => {
  it("plays say → write → ask (wrong → hint → retry → right) → write → say → done", async () => {
    const { r, log, done } = make();
    const play = r.play();
    await until(() => r.view.panel === "ask");
    expect(r.view.ask?.id).toBe("q");
    expect(log).toContain("write:sum");
    expect(log).toContain("event:askQuestion");

    r.answer("15");
    await until(() => r.view.panel === "hint");
    expect(r.view.hint).toBe("To‘rtta beshlikni qo‘sh.");
    expect(r.view.misses).toBe(1);
    expect(log).toContain("event:answerWrong");

    r.retry();
    await until(() => r.view.panel === "ask");
    expect(r.view.picked).toBeNull();

    r.answer("yigirma"); // a voice answer
    await until(() => r.view.panel === "right");
    expect(r.view.lastXp).toBe(10);
    expect(r.view.combo).toBe(1);
    expect(log).toContain("event:answerRight");

    r.next();
    await play;
    expect(r.view.panel).toBe("done");
    expect(done).toHaveBeenCalledOnce();
    expect(log).toContain("write:ans");
    expect(log.filter((l) => l.startsWith("say:"))).toContain("say:Zo‘r!");
  });

  it("walks back to the front before talking or asking after writing", async () => {
    const { r, log } = make();
    const play = r.play();
    await until(() => r.view.panel === "ask");
    const iw = log.indexOf("write:sum");
    const iFront = log.indexOf("front", iw);
    const iAsk = log.indexOf("event:askQuestion");
    expect(iFront).toBeGreaterThan(iw);
    expect(iAsk).toBeGreaterThan(iFront);
    r.answer("20");
    await until(() => r.view.panel === "right");
    r.next();
    await play;
  });

  it("“Javobni ko‘rsat” says the answer and moves on without XP", async () => {
    const { r, log } = make();
    const play = r.play();
    await until(() => r.view.panel === "ask");
    r.answer("25");
    await until(() => r.view.panel === "hint");
    r.showAnswer();
    await play;
    expect(r.view.xp).toBe(0);
    expect(log).toContain("say:To‘g‘ri javob: 20.");
  });

  it("pause freezes the board and the script; resume carries on", async () => {
    const { r, log } = make();
    const play = r.play();
    await until(() => log.includes("say:Salom!"));
    r.openExit();
    expect(r.view.exitOpen).toBe(true);
    expect(r.view.paused).toBe(true);
    expect(log).toContain("board:pause");
    const before = log.length;
    for (let i = 0; i < 20; i++) await tick();
    expect(log.slice(before).some((l) => l.startsWith("write:"))).toBe(false);
    r.closeExit();
    expect(log).toContain("board:go");
    await until(() => r.view.panel === "ask");
    r.stop();
    await play;
  });

  it("plays every demo lesson script to the end with right answers", async () => {
    for (const script of Object.values(DEMO_SCRIPTS)) {
      const { r, done } = make(script);
      const play = r.play();
      for (let guard = 0; guard < 40 && r.view.panel !== "done"; guard++) {
        await until(() => r.view.panel === "ask" || r.view.panel === "type" || r.view.panel === "right" || r.view.panel === "done");
        if (r.view.panel === "right") r.next();
        else if (r.view.ask) r.answer(r.view.ask.expect.answer);
        await tick();
      }
      await play;
      expect(done, script.id).toHaveBeenCalledOnce();
    }
  });
});

describe("spoken answers", () => {
  it.each([
    ["yigirma", "20"],
    ["yigirma bir", "21"],
    ["o‘n besh", "15"],
    ["olti", "6"],
    ["beshta", "5"],
    ["ikki yuz o'n", "210"],
    ["oltidan besh", "5/6"],
    ["ikkidan bir", "1/2"],
    ["bir butun ikkidan bir", "1 1/2"],
    ["nol butun besh", "0.5"],
    ["minus uch", "-3"],
    ["javob yigirma", "20"],
    ["5/6", "5/6"],
    ["20", "20"],
  ])("%s → %s", (said, want) => expect(spokenToAnswer(said)).toBe(want));

  it("matches a spoken choice to its tile", () => {
    const choices = ["Ikkala tomondan 3 ni ayiramiz", "Ikkala tomonni 2 ga bo‘lamiz"];
    expect(voiceAnswer("ikkala tomondan 3 ni ayiramiz", choices)).toBe(choices[0]);
    expect(voiceAnswer("menimcha ikkala tomondan 3 ni ayiramiz", choices)).toBe(choices[0]);
    expect(voiceAnswer("olti", ["5", "6", "12"])).toBe("6");
    expect(voiceAnswer("yigirma", undefined)).toBe("20");
  });

  it("keeps non-number speech as it is", () => {
    expect(spokenToAnswer("bilmayman")).toBe("bilmayman");
    expect(wordsToNumber(["salom"])).toBeNull();
  });
});

describe("replay", () => {
  it("“Qayta” says the current line again before the step moves on", async () => {
    const log: string[] = [];
    let held: (() => void) | null = null;
    const deps: RunnerDeps = {
      stage: fakeStage(log),
      speak: (t) => {
        log.push(`say:${t}`);
        let end!: () => void;
        const ended = new Promise<void>((r) => (end = r));
        held = end;
        return { started: Promise.resolve(800), ended, pause() {}, resume() {}, stop: () => end(), position: () => 0 };
      },
      check: async () => ({ correct: true, xp: 0 }),
      sleep: () => tick() as Promise<void>,
    };
    const r = new ScriptRunner({ id: "r", skillId: "r", title: "r", steps: [{ kind: "say", id: "a", text: "Bir" }, { kind: "say", id: "b", text: "Ikki" }] }, deps);
    const play = r.play();
    await until(() => log.includes("say:Bir"));
    r.replayLine();
    await until(() => log.filter((l) => l === "say:Bir").length === 2);
    expect(log.includes("say:Ikki")).toBe(false);
    held!();
    await until(() => log.includes("say:Ikki"));
    held!();
    await play;
    expect(r.view.panel).toBe("done");
  });
});

describe("barge-in", () => {
  it("pauses, answers the question, asks “Tushunarli bo‘ldimi?”, then resumes the same step", async () => {
    const { r, log } = make();
    const asked: string[] = [];
    (r as unknown as { deps: RunnerDeps }).deps.answerQuestion = async (q) => {
      asked.push(q);
      return ["Chunki bo‘laklar bir xil bo‘lishi kerak."];
    };
    const play = r.play();
    await until(() => log.includes("say:Salom!"));
    r.pause();
    const step = r.view.step;
    const answering = r.interject("Nega?");
    await until(() => r.view.panel === "check");
    expect(asked).toEqual(["Nega?"]);
    expect(log).toContain("say:Chunki bo‘laklar bir xil bo‘lishi kerak.");
    expect(log).toContain("say:Tushunarli bo‘ldimi? Davom etamizmi?");
    expect(r.view.step).toBe(step);
    // "Yana tushuntir" asks again (simpler), then "Davom et" goes back to the lesson
    r.retry();
    await until(() => asked.length === 2 && r.view.panel === "check");
    r.next();
    await answering;
    expect(r.view.paused).toBe(false);
    await until(() => r.view.panel === "ask");
    r.stop();
    await play;
  });

  it("no answer from the server → a friendly line, never silence", async () => {
    const { r, log } = make();
    (r as unknown as { deps: RunnerDeps }).deps.answerQuestion = async () => {
      throw new Error("offline");
    };
    const play = r.play();
    await until(() => log.includes("say:Salom!"));
    const answering = r.interject("Nega?");
    await until(() => r.view.panel === "check");
    expect(log.some((l) => l.startsWith("say:Yaxshi savol!"))).toBe(true);
    r.next();
    await answering;
    r.stop();
    await play;
  });
});
