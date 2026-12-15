// Runner state-machine tests with a fake stage, fake voice and fake board (no three.js, no audio, 0 credits).
import { describe, expect, it } from "vitest";
import type { BoardCommand } from "@/lib/ai/schema";
import { applyCommand, emptyBoard, type BoardState, type Layer } from "@/lib/board/model";
import { measure } from "@/lib/board/layout";
import { checkAnswer } from "@/lib/learning/checker";
import { DEMO_SCRIPTS } from "@/data/lessons";
import type { LessonScript, Step } from "./script";
import { boardOnlyStage, boardOnlyWrite } from "./boardOnly";
import {
  BEAT_MS,
  asksReady,
  beatBefore,
  CHECK_LINE,
  chalkSchedule,
  classifyError,
  checkpointStore,
  REVEAL_PREFIX,
  resumeIndex,
  runLesson,
  stateBeforeStep,
  wordTimings,
  type Checkpoint,
  type RunnerEvent,
  type RunnerIO,
  type RunnerSpeech,
  type RunnerStage,
  type RunnerState,
  THINK_BEAT_MS,
  WIPE_BEAT_MS,
} from "./runner";

const tick = () => new Promise<void>((r) => setTimeout(r, 0));

// ── fakes ─────────────────────────────────────────────────────────────────────────────────────────────────────────

interface FakeSpeech extends RunnerSpeech {
  text: string;
  fromMs: number;
  paused: boolean;
  stopped: boolean;
  finished: boolean;
}

/** A voice line: "plays" for `ticks` macrotasks unless paused; stop() ends it at once. */
function fakeSpeech(text: string, fromMs: number, ticks: number): FakeSpeech {
  let endR!: () => void;
  const ended = new Promise<void>((r) => (endR = r));
  let left = ticks;
  let pos = fromMs;
  const sp: FakeSpeech = {
    text,
    fromMs,
    paused: false,
    stopped: false,
    finished: false,
    started: Promise.resolve(text.length * 50),
    ended,
    pause: () => void (sp.paused = true),
    resume: () => {
      sp.paused = false;
      run();
    },
    stop: () => {
      sp.stopped = true;
      finish();
    },
    position: () => pos,
    audio: null,
  };
  const finish = () => {
    if (sp.finished) return;
    sp.finished = true;
    endR();
  };
  const run = () => {
    setTimeout(() => {
      if (sp.finished || sp.paused) return;
      pos += 100;
      if (--left <= 0) finish();
      else run();
    }, 0);
  };
  run();
  return sp;
}

interface Fake {
  stage: RunnerStage<{ x: number; y: number }>;
  io: RunnerIO;
  log: string[];
  spoken: FakeSpeech[];
  drawn: { id: string; layer: Layer }[];
  events: RunnerEvent[];
  board: () => BoardState;
  interrupts: { question: string; step: number; simpler: boolean; segment: string }[];
  saved: (Checkpoint | null)[];
  calm: boolean[];
  camera: string[];
}

function fake(opts: { speechTicks?: number; drawTicks?: number; withStageWrite?: boolean; answer?: Step[] } = {}): Fake {
  const log: string[] = [];
  const spoken: FakeSpeech[] = [];
  const drawn: { id: string; layer: Layer }[] = [];
  const events: RunnerEvent[] = [];
  const interrupts: Fake["interrupts"] = [];
  const saved: (Checkpoint | null)[] = [];
  const calm: boolean[] = [];
  const camera: string[] = [];
  let state = emptyBoard();
  let boardPaused = false;
  const waiting: (() => void)[] = [];
  const run = (cmd: BoardCommand, o?: { layer?: Layer; ms?: number }) =>
    new Promise<void>((resolve) => {
      let left = o?.ms === 0 ? 0 : (opts.drawTicks ?? 2);
      const layer = o?.layer ?? "main";
      const done = () => {
        state = applyCommand(state, cmd, layer);
        drawn.push({ id: "id" in cmd ? cmd.id : cmd.op, layer });
        log.push(`draw:${layer}:${"id" in cmd ? cmd.id : cmd.op}`);
        resolve();
      };
      const step = () => {
        if (boardPaused) return void waiting.push(step);
        if (left-- <= 0) return done();
        setTimeout(step, 0);
      };
      step();
    });
  const tutor = {
    say: async () => {},
    lookAt: (t: unknown) => void log.push(`look:${typeof t === "string" ? t : "pt"}`),
    gesture: async (g: string) => void log.push(`gesture:${g}`),
    walkTo: async () => void log.push("walk"),
    write: async () => void log.push("tutor.write"),
    penUp: () => {},
    event: (e: string) => void log.push(`event:${e}`),
    setCalm: (c: boolean) => void calm.push(c),
  };
  const stage: Fake["stage"] = {
    tutor,
    board: {
      run,
      clear: async () => {
        state = emptyBoard();
        log.push("board.clear");
      },
      strokePath: (cmd) => ("x" in cmd && "y" in cmd ? [[{ x: cmd.x, y: cmd.y }, { x: cmd.x + 50, y: cmd.y }]] : []),
      durationMs: () => 400,
      setPaused: (p) => {
        boardPaused = p;
        log.push(`board.paused:${p}`);
        if (!p) waiting.splice(0).forEach((f) => setTimeout(f, 0));
      },
      getState: () => state,
      setState: (s) => void (state = s),
    },
    camera: {
      pushIn: async (t) => void camera.push(`pushIn:${t}`),
      reset: async () => void camera.push("reset"),
    },
    flatToWorld: (x, y) => ({ x, y }),
    spots: { board: { x: 0, y: 0 }, front: { x: 1, y: 1 } },
  };
  if (opts.withStageWrite) {
    stage.write = async (cmds, o) => {
      log.push("stage.write");
      if (o?.ends === false) log.push("write:ends=false");
      for (const c of Array.isArray(cmds) ? cmds : [cmds]) await run(c as BoardCommand, o);
    };
    stage.toFront = async () => void log.push("stage.toFront");
  }
  const io: RunnerIO = {
    speak: (text, o) => {
      const sp = fakeSpeech(text, o.fromMs ?? 0, opts.speechTicks ?? 3);
      spoken.push(sp);
      log.push(`say:${o.layer}:${text}`);
      return sp;
    },
    check: async (step, given) => ({ correct: checkAnswer(step.expect, given).correct, xp: 10 }),
    interrupt: async (req) => {
      interrupts.push({ question: req.question, step: req.step, simpler: req.simpler, segment: req.segment });
      return (
        opts.answer ?? [
          { kind: "say", id: "n1", text: "Chunki maxrajlar teng bo'lishi kerak.", chalk: [{ op: "write", id: "n-a", x: 600, y: 480, text: "6", size: "s", color: "orange" }] },
        ]
      );
    },
    emit: (e) => void events.push(e),
    save: (cp) => void saved.push(cp),
    spokenAnswer: (a) => a.replace("/", " dan "),
    sleep: () => tick(),
  };
  return { stage, io, log, spoken, drawn, events, board: () => state, interrupts, saved, calm, camera };
}

async function until(run: { state(): RunnerState }, pred: (s: RunnerState) => boolean, max = 1500) {
  for (let i = 0; i < max; i++) {
    if (pred(run.state())) return;
    await tick();
  }
  throw new Error(`timeout; state = ${JSON.stringify({ ...run.state(), ask: run.state().ask?.step.id })}`);
}

const W = (id: string, x = 40, y = 40, text = "1/2"): BoardCommand => ({ op: "write", id, x, y, text, size: "m" });

const script = (steps: Step[]): LessonScript => ({ id: "t", skillId: "frac-add-unlike", title: "Test", steps });

const ASK: Step = {
  kind: "ask",
  id: "q",
  text: "Ikkidan bir qo'shuv uchdan bir nechchi?",
  expect: { kind: "fraction", answer: "5/6", choices: ["5/6", "2/5", "1/6"] },
  hints: ["Avval umumiy maxraj top.", "Umumiy maxraj oltiga teng."],
  right: "Barakalla!",
  wrong: "Hechqisi yo'q.",
};

// ── pure helpers ──────────────────────────────────────────────────────────────────────────────────────────────────

describe("pure helpers", () => {
  it("word timings are proportional, ordered and fill ~95% of the line", () => {
    const w = wordTimings("Salom! Bugun kasrlarni qo'shamiz.", 2000);
    expect(w.map((x) => x.word)).toEqual(["Salom!", "Bugun", "kasrlarni", "qo'shamiz."]);
    for (let i = 1; i < w.length; i++) expect(w[i].start).toBe(w[i - 1].end);
    expect(w.at(-1)!.end).toBeGreaterThan(1850);
    expect(w.at(-1)!.end).toBeLessThanOrEqual(1900);
    expect(w[2].end - w[2].start).toBeGreaterThan(w[1].end - w[1].start); // longer word → longer slot
  });

  it("chalk is spread over the audio by weight, never faster than the hand, pauses keep their ms", () => {
    const cmds: BoardCommand[] = [W("a", 40, 40, "1/2 + 1/3"), { op: "pause", ms: 200 }, { op: "tick", id: "t", x: 10, y: 10 }];
    const ms = chalkSchedule(cmds, 4000, undefined, 300);
    expect(ms[1]).toBe(200);
    expect(ms[0]).toBeGreaterThan(ms[2]);
    expect(ms[0] + ms[2]).toBeCloseTo(4000 * 0.95 - 300 - 200, 0);
    const handMs = chalkSchedule(cmds, 100, () => 700, 300); // audio too short → hand speed
    expect(handMs).toEqual([700, 200, 700]);
  });

  it("board before a step = all earlier main chalk (resume after refresh)", () => {
    const s = DEMO_SCRIPTS["frac-add-unlike"];
    const b = stateBeforeStep(s, 3);
    expect(b.els.map((e) => e.id)).toEqual(["q", "div", "fb1", "fb2"]);
    expect(stateBeforeStep(s, 0).els).toEqual([]);
  });

  it("resume index: same script & fresh only, clamped", () => {
    const s = script([{ kind: "say", id: "a", text: "Salom." }, { kind: "say", id: "b", text: "Xayr." }]);
    const cp = { scriptId: "t", skillId: "x", index: 9, xp: 0, at: 1000 };
    expect(resumeIndex(s, cp, 2000)).toBe(1);
    expect(resumeIndex(s, { ...cp, scriptId: "other" }, 2000)).toBe(0);
    expect(resumeIndex(s, cp, 1000 + 7 * 3600_000)).toBe(0);
    expect(resumeIndex(s, null)).toBe(0);
  });

  it("checkpoint store survives bad storage", () => {
    const m = new Map<string, string>();
    const st = checkpointStore({ getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v), removeItem: (k) => void m.delete(k) });
    st.save("t", { scriptId: "t", skillId: "x", index: 3, xp: 5, at: 1 });
    expect(st.load("t")?.index).toBe(3);
    st.save("t", null);
    expect(st.load("t")).toBeNull();
    m.set("to2:lesson:t", "{not json");
    expect(st.load("t")).toBeNull();
    const broken = checkpointStore({ getItem: () => { throw new Error("x"); }, setItem: () => { throw new Error("full"); }, removeItem: () => {} });
    expect(() => broken.save("t", { scriptId: "t", skillId: "x", index: 1, xp: 0, at: 1 })).not.toThrow();
    expect(broken.load("t")).toBeNull();
  });
});

// ── flows ─────────────────────────────────────────────────────────────────────────────────────────────────────────

describe("say / write / pause", () => {
  it("say with chalk: voice first, chalk drawn while speaking, karaoke caption, events", async () => {
    const f = fake();
    const run = runLesson(script([{ kind: "say", id: "a", text: "Mana ikkidan bir.", chalk: [W("x"), W("y", 40, 120)] }]), f.stage, f.io);
    const r = await run.done;
    expect(r.finished).toBe(true);
    const iSay = f.log.indexOf("say:main:Mana ikkidan bir.");
    const iDraw = f.log.indexOf("draw:main:x");
    expect(iSay).toBeGreaterThanOrEqual(0);
    expect(iDraw).toBeGreaterThan(iSay);
    expect(f.drawn.map((d) => d.id)).toEqual(["x", "y"]);
    expect(f.log).toContain("event:speakStart");
    expect(f.log).toContain("event:writeStart");
    expect(f.log).toContain("event:writeEnd");
    const cap = f.events.find((e) => e.type === "caption");
    expect(cap && cap.type === "caption" && cap.words.length).toBe(3);
    expect(f.events.at(-1)).toMatchObject({ type: "done" });
    expect(run.state().status).toBe("done");
  });

  it("{tutor} becomes the learner's tutor name in speech, captions, the ask, hints and interrupt answers (QA M2)", async () => {
    const f = fake({
      answer: [{ kind: "say", id: "n1", text: "{tutor} tushuntiradi: chunki teng." }],
    });
    const s: LessonScript = {
      id: "t",
      skillId: "x",
      title: "T",
      tutorId: "lola",
      steps: [
        { kind: "say", id: "hi", text: "Salom! Men {tutor}man." },
        { ...(ASK as Extract<Step, { kind: "ask" }>), text: "{tutor} so‘raydi: nechchi?", hints: ["{tutor} maslahati: maxraj."] },
      ],
    };
    const run = runLesson(s, f.stage, f.io, { tutorId: "ziyo" }); // the learner picked Ziyo; the script was written for Lola
    const captions: string[] = [];
    run.subscribe(() => {
      const c = run.state().caption?.text;
      if (c && captions.at(-1) !== c) captions.push(c);
    });
    await until(run, (st) => st.status === "awaiting");
    expect(f.spoken[0].text).toBe("Salom! Men Ziyoman.");
    expect(captions[0]).toBe("Salom! Men Ziyoman.");
    expect(f.events.find((e) => e.type === "ask")).toMatchObject({ text: "Ziyo so‘raydi: nechchi?" });
    run.answer("1");
    await until(run, (st) => st.ask?.misses === 1);
    expect(run.state().ask?.hint).toBe("Ziyo maslahati: maxraj.");
    run.bargeIn();
    void run.question("Nega?");
    await until(run, (st) => st.status === "checking");
    expect(f.log).toContain("say:note:Ziyo tushuntiradi: chunki teng.");
    expect(JSON.stringify(f.log)).not.toContain("{tutor}");
    run.stop();
    // no tutorId: NEVER the script's own tutor (QA B1 — "men Lola" in Ziyo's voice), a neutral word instead
    const g = fake();
    await runLesson({ ...s, steps: [s.steps[0]] }, g.stage, g.io).done;
    expect(g.spoken[0].text).toBe("Salom! Men ustozman.");
    expect(g.spoken[0].text).not.toContain("Lola");
  });

  it("the voice gets the TTS text (‘ → '), the caption keeps the typographic ‘", async () => {
    const f = fake();
    const run = runLesson(script([{ kind: "say", id: "a", text: "Bo‘lakni o‘nga bo‘lamiz." }]), f.stage, f.io);
    let caption = "";
    run.subscribe(() => void (run.state().caption && (caption = run.state().caption!.text)));
    await run.done;
    expect(f.spoken[0].text).toBe("Bo'lakni o'nga bo'lamiz.");
    expect(caption).toBe("Bo‘lakni o‘nga bo‘lamiz.");
  });

  it("write: walks to the board, the tutor's hand follows the strokes, then back to the front (the camera never moves)", async () => {
    const f = fake();
    const run = runLesson(
      script([
        { kind: "write", id: "w", chalk: [W("x")] },
        { kind: "say", id: "s", text: "Endi senga savol." },
      ]),
      f.stage,
      f.io,
    );
    await run.done;
    const iWalk = f.log.indexOf("walk");
    expect(iWalk).toBeGreaterThanOrEqual(0);
    expect(f.log.indexOf("tutor.write")).toBeGreaterThan(iWalk);
    expect(f.camera).toEqual([]); // one camera framing for the whole lesson
    expect(f.log.filter((l) => l === "walk")).toHaveLength(2); // to the board, back to the front
    expect(f.log.indexOf("say:main:Endi senga savol.")).toBeGreaterThan(f.log.indexOf("draw:main:x"));
  });

  it("uses the stage's own write (walk + IK + push-in) when it has one", async () => {
    const f = fake({ withStageWrite: true });
    await runLesson(script([{ kind: "write", id: "w", text: "Yozamiz.", chalk: [W("x")] }, { kind: "say", id: "s", text: "Tayyor." }]), f.stage, f.io).done;
    expect(f.log).toContain("stage.write");
    expect(f.log).toContain("stage.toFront");
    expect(f.log).not.toContain("tutor.write");
  });

  it("the stage's write never ends the writing itself: one writeStart / writeEnd around all of a step's chalk", async () => {
    const f = fake({ withStageWrite: true });
    await runLesson(script([{ kind: "write", id: "w", text: "Yozamiz.", chalk: [W("x"), W("y", 40, 120), W("z", 40, 200)] }]), f.stage, f.io).done;
    // each command: ends=false, so the tutor stays at the board between lines (no arm drop / turn away and back)
    expect(f.log.filter((l) => l === "write:ends=false")).toHaveLength(3);
    const ev = f.log.filter((l) => l === "event:writeStart" || l === "event:writeEnd");
    expect(ev).toEqual(["event:writeStart", "event:writeEnd"]);
    expect(f.log.lastIndexOf("event:writeEnd")).toBeGreaterThan(f.log.lastIndexOf("draw:main:z"));
  });

  it("plays a whole demo lesson (answers every question right)", async () => {
    const f = fake({ speechTicks: 1, drawTicks: 0 });
    const s = DEMO_SCRIPTS["frac-add-unlike"];
    const run = runLesson(s, f.stage, f.io);
    const stop = run.subscribe(() => {
      const st = run.state();
      if (st.status === "awaiting" && st.ask && st.ask.misses === 0) queueMicrotask(() => run.answer(st.ask!.step.expect.answer));
    });
    const r = await run.done;
    stop();
    expect(r).toMatchObject({ finished: true });
    expect(r.right).toBe(s.steps.filter((x) => x.kind === "ask").length);
    expect(r.xp).toBe(r.right * 10);
    expect(f.saved.at(-1)).toBeNull(); // finished → resume point forgotten
  });
});

describe("ask", () => {
  it("right answer: answerRight event, cheer, XP, `right` line", async () => {
    const f = fake();
    const run = runLesson(script([ASK]), f.stage, f.io);
    await until(run, (s) => s.status === "awaiting");
    expect(f.events.find((e) => e.type === "ask")).toMatchObject({ mode: "choice", choices: ["5/6", "2/5", "1/6"] });
    expect(f.log).toContain("event:askQuestion");
    run.answer("5/6");
    const r = await run.done;
    expect(r).toMatchObject({ xp: 10, right: 1, asked: 1 });
    expect(f.log).toContain("event:answerRight");
    expect(f.log).toContain("gesture:cheer");
    expect(f.log).toContain("say:main:Barakalla!");
  });

  it("hints after misses: wrong + hints[0], then hints[1], then the last hint repeats; show answer after 2", async () => {
    const f = fake();
    const run = runLesson(script([ASK]), f.stage, f.io);
    await until(run, (s) => s.status === "awaiting");
    run.answer("2/5");
    await until(run, (s) => s.ask?.misses === 1 && s.activity === "waiting");
    expect(run.state().ask).toMatchObject({ hint: ASK.hints[0], canShowAnswer: false });
    expect(f.log).toContain("say:main:Hechqisi yo'q.");
    expect(f.log).toContain(`say:main:${ASK.hints[0]}`);
    expect(f.log).toContain("event:answerWrong");
    run.showAnswer(); // not offered yet → ignored
    run.answer("1/6");
    await until(run, (s) => s.ask?.misses === 2);
    expect(run.state().ask).toMatchObject({ hint: ASK.hints[1], canShowAnswer: true });
    run.answer("7");
    await until(run, (s) => s.ask?.misses === 3);
    expect(run.state().ask?.hint).toBe(ASK.hints[1]);
    expect(run.state().combo).toBe(0);
    run.answer("5/6");
    const r = await run.done;
    expect(r).toMatchObject({ right: 1, xp: 10 });
    expect(f.log).toContain("gesture:thumbsUp");
  });

  it("a named distractor gets its own feedback line and reports its misconception (script v4.1)", async () => {
    const f = fake();
    const ask: Step = {
      ...(ASK as Extract<Step, { kind: "ask" }>),
      distractors: [{ answer: "2/5", misconception: "add-denominators", feedback: "Surat va maxrajni alohida qo'shib bo'lmaydi." }],
    };
    const run = runLesson(script([ask]), f.stage, f.io);
    await until(run, (s) => s.status === "awaiting");
    run.answer("2/5");
    await until(run, (s) => s.ask?.misses === 1 && s.activity === "waiting");
    expect(f.log).toContain("say:main:Surat va maxrajni alohida qo'shib bo'lmaydi.");
    expect(f.log).not.toContain("say:main:Hechqisi yo'q.");
    expect(f.events.find((e) => e.type === "answer")).toMatchObject({ correct: false, misconception: "add-denominators" });
    run.answer("1/6"); // not a named distractor → the generic `wrong`
    await until(run, (s) => s.ask?.misses === 2);
    await until(run, () => f.log.includes("say:main:Hechqisi yo'q."));
    run.answer("5/6");
    expect((await run.done).right).toBe(1);
  });

  it("'Ko'rsatib ber' after 2 misses says the answer, no XP, and the lesson goes on", async () => {
    const f = fake();
    const run = runLesson(script([ASK, { kind: "say", id: "end", text: "Davom etamiz." }]), f.stage, f.io);
    await until(run, (s) => s.status === "awaiting");
    run.answer("1");
    await until(run, (s) => s.ask?.misses === 1);
    run.answer("2");
    await until(run, (s) => !!s.ask?.canShowAnswer);
    run.showAnswer();
    const r = await run.done;
    expect(r).toMatchObject({ xp: 0, right: 0, asked: 1 });
    expect(f.events).toContainEqual({ type: "reveal", stepId: "q", answer: "5/6" });
    expect(f.log).toContain(`say:main:${REVEAL_PREFIX} 5 dan 6.`);
    expect(f.log).toContain("say:main:Davom etamiz.");
  });

  it("confirmRight waits for 'Davom etish'", async () => {
    const f = fake();
    const run = runLesson(script([ASK, { kind: "say", id: "end", text: "Keyingisi." }]), f.stage, f.io, { confirmRight: true });
    await until(run, (s) => s.status === "awaiting");
    run.answer("5/6");
    await until(run, (s) => s.awaitingNext);
    for (let i = 0; i < 20; i++) await tick();
    expect(f.log).not.toContain("say:main:Keyingisi.");
    run.next();
    await run.done;
    expect(f.log).toContain("say:main:Keyingisi.");
  });

  it("answers outside an open question are ignored", async () => {
    const f = fake();
    const run = runLesson(script([{ kind: "say", id: "a", text: "Salom." }]), f.stage, f.io);
    run.answer("5");
    await run.done;
    expect(f.events.some((e) => e.type === "answer")).toBe(false);
  });
});

describe("voice timing: prefetch the next line, talk + chalk on real playback, keep", () => {
  it("prefetches the next line with exactly the text + options speak() then uses", async () => {
    const f = fake();
    const pre: { text: string; opts: object }[] = [];
    const said: { text: string; opts: object }[] = [];
    const speak = f.io.speak;
    f.io.speak = (text, o) => (said.push({ text, opts: { ...o } }), speak(text, o));
    f.io.prefetch = (text, o) => void pre.push({ text, opts: { ...o } });
    const run = runLesson(
      script([
        { kind: "say", id: "a", text: "Salom!", emotion: "happy" },
        { kind: "pause", ms: 10 },
        { kind: "write", id: "w", chalk: [W("x")] }, // silent: skipped by the prefetch
        { kind: "say", id: "b", text: "Bo‘laklar teng.", emotion: "thinking" },
        ASK,
      ]),
      f.stage,
      f.io,
    );
    await until(run, (st) => st.status === "awaiting");
    run.answer("5/6");
    await run.done;
    const key = (x: { text: string; opts: object }) => JSON.stringify([x.text, x.opts]);
    // step a prefetches b; b prefetches the question; the question prefetches right / wrong / hint 1
    expect(pre[0].text).toBe("Bo'laklar teng."); // the first prefetch is the next spoken line (pause + silent write skipped)
    for (const t of ["Bo'laklar teng.", "Ikkidan bir qo'shuv uchdan bir nechchi?", "Barakalla!"]) {
      const p = pre.find((x) => x.text === t);
      const s2 = said.find((x) => x.text === t);
      expect(p, t).toBeTruthy();
      expect(key(p!)).toBe(key({ text: s2!.text, opts: Object.fromEntries(Object.entries(s2!.opts).filter(([k]) => k !== "fromMs")) }));
    }
    expect(pre.some((x) => x.text === "Avval umumiy maxraj top.")).toBe(true);
    expect(said.every((x) => (x.opts as { keep?: boolean }).keep === true)).toBe(true); // script lines are kept
  });

  it("the tutor starts talking and the chalk starts only when the voice really plays", async () => {
    const f = fake({ drawTicks: 0 });
    let release!: () => void;
    const gate = new Promise<void>((r) => (release = r));
    f.io.sleep = (ms) => (ms > 5000 ? new Promise<void>(() => {}) : tick()); // the 16 s safety cap never fires here
    const speak = f.io.speak;
    f.io.speak = (text, o) => {
      const sp = speak(text, o);
      const started = gate.then(() => sp.started); // the audio arrives later
      return { ...sp, started, ended: started.then(() => new Promise<void>((r) => setTimeout(r, 5))) }; // and ends after it starts
    };
    const run = runLesson(script([{ kind: "say", id: "a", text: "Mana yozamiz.", chalk: [W("x")] }]), f.stage, f.io);
    await until(run, (st) => st.voice === "loading");
    for (let i = 0; i < 30; i++) await tick();
    expect(f.log).not.toContain("event:speakStart"); // no mouth before the voice
    expect(f.drawn).toEqual([]); // no chalk before the voice
    release();
    await until(run, (st) => st.voice === "playing" || st.status === "done");
    await run.done;
    expect(f.log.indexOf("event:speakStart")).toBeGreaterThanOrEqual(0);
    expect(f.log.indexOf("draw:main:x")).toBeGreaterThan(f.log.indexOf("event:speakStart"));
  });

  it("m3: the lines loaded ahead are dropped when the lesson ends or stops", async () => {
    const f = fake();
    let cleared = 0;
    f.io.clearPrefetch = () => void cleared++;
    await runLesson(script([{ kind: "say", id: "a", text: "Bir." }]), f.stage, f.io).done;
    expect(cleared).toBe(1);
    const g = fake({ speechTicks: 1000 });
    let cleared2 = 0;
    g.io.clearPrefetch = () => void cleared2++;
    const run = runLesson(script([{ kind: "say", id: "a", text: "Uzun." }]), g.stage, g.io);
    run.stop();
    await run.done;
    expect(cleared2).toBe(1);
  });

  it("keep: script + check lines are kept, free-form interrupt answers are not", async () => {
    const f = fake();
    const said: { text: string; keep?: boolean }[] = [];
    const speak = f.io.speak;
    f.io.speak = (text, o) => (said.push({ text, keep: o.keep }), speak(text, o));
    const run = runLesson(script([{ kind: "say", id: "a", text: "Birinchi gap juda uzun bo'lsin.", chalk: [W("x")] }, { kind: "say", id: "b", text: "Ikkinchi." }]), f.stage, f.io);
    await until(run, (st) => st.index === 0 && st.voice === "playing");
    run.bargeIn();
    void run.question("Nega?");
    await until(run, (st) => st.status === "checking");
    run.continue();
    await run.done;
    expect(said.find((x) => x.text.startsWith("Chunki"))?.keep).toBe(false);
    expect(said.find((x) => x.text === CHECK_LINE)?.keep).toBe(true);
    expect(said.find((x) => x.text === "Ikkinchi.")?.keep).toBe(true);
  });
});

describe("barge-in", () => {
  const LESSON = () =>
    script([
      { kind: "say", id: "s0", text: "Salom!" },
      { kind: "say", id: "s1", text: "Mana uchta yozuv bor endi doskada.", chalk: [W("a", 40, 40), W("b", 40, 120), W("c", 40, 200)] },
      { kind: "say", id: "s2", text: "Tamom." },
    ]);

  it("N2: while held (listening / answering) the runner starts NO chalk command; it resumes at the next element", async () => {
    for (const viaStage of [false, true]) {
      const f = fake({ speechTicks: 30, drawTicks: 3, withStageWrite: viaStage });
      const starts = () => f.log.filter((l) => l === "stage.write").length + f.drawn.length;
      const run = runLesson(LESSON(), f.stage, f.io);
      await until(run, (s) => s.index === 1 && f.drawn.length === 1);
      run.bargeIn();
      const heldAt = f.drawn.length;
      const writes = f.log.filter((l) => l === "stage.write").length;
      for (let i = 0; i < 40; i++) await tick(); // the question box stays open a while
      expect(f.drawn.length).toBe(heldAt); // nothing more on the board (the in-flight element is frozen by the board)
      expect(f.log.filter((l) => l === "stage.write").length).toBe(writes); // and no new write started
      // a question + its answer: the main chalk still doesn't move on
      void run.question("Nega?");
      await until(run, (s) => s.status === "checking");
      expect(f.drawn.filter((d) => d.layer === "main").length).toBeLessThanOrEqual(heldAt + 1); // only the frozen in-flight one may finish
      run.continue();
      await run.done;
      expect(f.drawn.filter((d) => d.layer === "main").map((d) => d.id)).toEqual(["a", "b", "c"]);
      void starts;
    }
  }, 20_000);

  it("cancel (no question) resumes exactly where it froze: same speech, no redraw", async () => {
    const f = fake({ speechTicks: 30, drawTicks: 4 });
    const run = runLesson(LESSON(), f.stage, f.io);
    await until(run, (s) => s.index === 1 && f.drawn.length >= 1);
    expect(run.bargeIn()).toBe(true);
    expect(run.state().status).toBe("listening");
    const sp = f.spoken.at(-1)!;
    expect(sp.paused).toBe(true);
    expect(f.log).toContain("board.paused:true");
    const before = f.drawn.length;
    for (let i = 0; i < 30; i++) await tick();
    expect(f.drawn.length).toBe(before); // frozen
    run.cancel();
    expect(run.state().status).toBe("speaking");
    await run.done;
    expect(sp.stopped).toBe(false);
    expect(f.drawn.map((d) => d.id)).toEqual(["a", "b", "c"]);
    expect(f.spoken.filter((s) => s.text.startsWith("Mana"))).toHaveLength(1);
  });

  it("question → note-layer answer → check → Davom et: resumes at the same step, mid-line, from the next chalk", async () => {
    const f = fake({ speechTicks: 30, drawTicks: 4 });
    const run = runLesson(LESSON(), f.stage, f.io);
    await until(run, (s) => s.index === 1 && f.drawn.length === 1);
    run.bargeIn();
    const p = run.question("Nega maxrajlarni ko'paytirdik?");
    await until(run, (s) => s.status === "checking");
    await p;
    expect(f.interrupts).toEqual([{ question: "Nega maxrajlarni ko'paytirdik?", step: 1, simpler: false, segment: "Mana uchta yozuv bor endi doskada." }]);
    expect(f.drawn.filter((d) => d.layer === "note").map((d) => d.id)).toEqual(["n-a"]);
    expect(f.log).toContain(`say:note:${CHECK_LINE}`);
    expect(f.events.some((e) => e.type === "check")).toBe(true);
    // the main step is on hold while the answer plays
    expect(f.drawn.filter((d) => d.layer === "main").length).toBeLessThanOrEqual(2);
    run.continue();
    await run.done;
    // note cleared, main chalk each drawn ONCE, line picked up mid-way (fromMs > 0), lesson finished
    expect(f.board().els.some((e) => e.layer === "note")).toBe(false);
    expect(f.drawn.filter((d) => d.layer === "main").map((d) => d.id)).toEqual(["a", "b", "c"]);
    const lines = f.spoken.filter((s) => s.text.startsWith("Mana"));
    expect(lines).toHaveLength(2);
    expect(lines[1].fromMs).toBeGreaterThan(0);
    expect(f.log).toContain("say:main:Tamom.");
    expect(run.state().status).toBe("done");
  });

  // Bug 2 (board monitor, 7 Dec 2026): answers used to go to a small "Savolingiz" slate in the bottom-right corner
  it("an answer is written on the MAIN board beside the lesson, full size, orange; Davom et wipes it, the lesson stays", async () => {
    const f = fake({ speechTicks: 30, drawTicks: 2, answer: [{ kind: "say", id: "n1", text: "Chunki teng bo'lishi kerak.", chalk: [{ op: "write", id: "n-a", x: 50, y: 130, text: "6 : 2 = 3", size: "m" }] }] });
    const run = runLesson(LESSON(), f.stage, f.io);
    await until(run, (s) => s.index === 1 && f.drawn.length === 1);
    run.bargeIn();
    void run.question("Nega?");
    await until(run, (s) => s.status === "checking");
    const b = f.board();
    const note = b.els.find((e) => e.layer === "note")!;
    expect(b.notesOnBoard).toBe(true);
    expect(note.row).toBeUndefined(); // not a slate row
    expect(note.cmd).toMatchObject({ op: "write", size: "m", color: "orange" });
    const nb = measure(note.cmd);
    for (const m of b.els.filter((e) => e.layer === "main")) {
      const mb = measure(m.cmd);
      expect(nb.x < mb.x + mb.w && mb.x < nb.x + nb.w && nb.y < mb.y + mb.h && mb.y < nb.y + nb.h).toBe(false);
    }
    expect(f.events.some((e) => e.type === "answerWipe")).toBe(false); // there was room: the lesson stayed
    run.continue();
    await run.done;
    expect(f.board().els.some((e) => e.layer === "note")).toBe(false);
    expect(f.board().notesOnBoard).toBe(false);
    expect(f.drawn.filter((d) => d.layer === "main").map((d) => d.id)).toEqual(["a", "b", "c"]);
  });

  it("no room beside the lesson: its work is wiped for the answer, and Davom et wipes the answer and puts the work back before resuming", async () => {
    const full: BoardCommand = { op: "rect", id: "full", x: 20, y: 20, w: 960, h: 585 };
    const lesson = script([
      { kind: "say", id: "s0", text: "Salom!", chalk: [full] },
      { kind: "say", id: "s1", text: "Mana uchta yozuv bor endi doskada.", chalk: [W("a", 40, 40), W("b", 40, 120), W("c", 40, 200)] },
      { kind: "say", id: "s2", text: "Tamom." },
    ]);
    const answer: Step[] = [
      { kind: "say", id: "n1", text: "Birinchi.", chalk: [{ op: "write", id: "n-a", x: 50, y: 130, text: "bir xil bo'lak = oson", size: "m" }] },
      { kind: "say", id: "n2", text: "Ikkinchi.", chalk: [{ op: "write", id: "n-b", x: 50, y: 230, text: "6 : 2 = 3", size: "m" }] },
    ];
    const f = fake({ speechTicks: 30, drawTicks: 2, answer });
    const run = runLesson(lesson, f.stage, f.io);
    await until(run, (s) => s.index === 1 && f.drawn.filter((d) => d.layer === "main").length === 2);
    run.bargeIn();
    void run.question("Nega?");
    await until(run, (s) => s.status === "checking");
    // what the lesson had written by then (the chalk in flight at the question finished first)
    const before = f.drawn.filter((d) => d.layer === "main").map((d) => `main:${d.id}`);
    // the lesson's work made room: only the answer is on the board, both lines, full size, the second under the first
    expect(f.events.filter((e) => e.type === "answerWipe")).toEqual([{ type: "answerWipe", wipe: "main" }]);
    const els = f.board().els;
    expect(els.every((e) => e.layer === "note")).toBe(true);
    const [na, nb] = ["n-a", "n-b"].map((id) => measure(els.find((e) => e.id === id)!.cmd));
    expect(nb.y).toBeGreaterThanOrEqual(na.y + na.h);
    expect(Math.abs(nb.x - na.x)).toBeLessThan(1); // same left edge (whole board px)
    run.continue();
    // the answer wipes out first; the lesson waits until its work is back
    expect(f.board().els).toEqual([]);
    const drawnAt = f.drawn.length;
    await until(run, () => f.events.some((e) => e.type === "boardRestored"));
    expect(f.drawn.length).toBe(drawnAt); // nothing was written on the half-restored board
    expect(f.board().els.filter((e) => e.layer === "main").map((e) => e.key)).toEqual(before);
    await run.done;
    expect(f.drawn.filter((d) => d.layer === "main").map((d) => d.id)).toEqual(["full", "a", "b", "c"]);
    expect(f.board().els.map((e) => e.id)).toEqual(["full", "a", "b", "c"]);
  });

  it("barge-in during an ask comes back to the same question (misses kept)", async () => {
    const f = fake({ speechTicks: 2 });
    const run = runLesson(script([ASK]), f.stage, f.io);
    await until(run, (s) => s.status === "awaiting");
    run.answer("1");
    await until(run, (s) => s.ask?.misses === 1);
    run.bargeIn();
    void run.question("Maxraj nima?");
    await until(run, (s) => s.status === "checking");
    run.answer("5/6"); // the answer UI is not live during the interruption
    expect(run.state().right).toBe(0);
    run.continue();
    await until(run, (s) => s.status === "awaiting" && s.ask?.misses === 1);
    run.answer("5/6");
    expect((await run.done).right).toBe(1);
  });

  it("Yana tushuntir asks for a simpler answer; a question during the answer replaces it (nesting 1)", async () => {
    const f = fake({ speechTicks: 6 });
    const run = runLesson(LESSON(), f.stage, f.io);
    await until(run, (s) => s.index === 1);
    run.bargeIn();
    void run.question("Nega?");
    await until(run, (s) => s.status === "checking");
    void run.explainAgain();
    await until(run, (s) => f.interrupts.length === 2 && s.status === "answering");
    expect(f.interrupts[1]).toMatchObject({ question: "Nega?", simpler: true });
    // interrupt the answer itself
    expect(run.bargeIn()).toBe(true);
    expect(run.state().depth).toBe(1);
    void run.question("Yana bitta savol");
    await until(run, (s) => s.status === "checking" && f.interrupts.length === 3);
    run.continue();
    await run.done;
    expect(run.state().status).toBe("done");
    expect(f.drawn.filter((d) => d.layer === "main").map((d) => d.id)).toEqual(["a", "b", "c"]);
  });

  it("cancel during the answer goes back to the answer, not the lesson", async () => {
    const f = fake({ speechTicks: 8 });
    const run = runLesson(LESSON(), f.stage, f.io);
    await until(run, (s) => s.index === 1);
    run.bargeIn();
    void run.question("Nega?");
    await until(run, (s) => s.status === "answering");
    run.bargeIn();
    run.cancel();
    expect(run.state().status).toBe("answering");
    await until(run, (s) => s.status === "checking");
    run.continue();
    await run.done;
  });

  it("interrupt failure → the AIErrorScreen state (reason + retry), retry sends the same question again", async () => {
    const f = fake();
    let fail = true;
    const answer = f.io.interrupt!;
    f.io.interrupt = async (req) => {
      if (fail) throw Object.assign(new Error("The operation was aborted"), { name: "AbortError" });
      return answer(req);
    };
    const run = runLesson(LESSON(), f.stage, f.io);
    await until(run, (s) => s.index === 1);
    run.bargeIn();
    await run.question("Nega?");
    expect(run.state().error).toEqual({ reason: "llm-timeout", context: "question", question: "Nega?", simpler: false, retry: "again" });
    expect(run.state().status).toBe("listening");
    expect(f.events.some((e) => e.type === "aiError")).toBe(true);
    for (let i = 0; i < 20; i++) await tick();
    expect(f.log).not.toContain("say:main:Tamom."); // the lesson waits under the error screen
    fail = false;
    await run.retry();
    expect(run.state().error).toBeNull();
    await until(run, (s) => s.status === "checking");
    expect(f.interrupts.map((x) => x.question)).toEqual(["Nega?"]);
    run.continue();
    expect((await run.done).finished).toBe(true);
  });

  it("dismissing an LLM error resumes the lesson at its resume point (no answer, no dead end)", async () => {
    const f = fake();
    f.io.interrupt = async () => {
      throw new TypeError("Failed to fetch");
    };
    const run = runLesson(LESSON(), f.stage, f.io);
    await until(run, (s) => s.index === 1);
    run.bargeIn();
    await run.question("Nega?");
    expect(run.state().error?.reason).toBe("offline");
    run.dismissError();
    expect(run.state().error).toBeNull();
    expect((await run.done).finished).toBe(true);
    expect(f.drawn.filter((d) => d.layer === "main").map((d) => d.id)).toEqual(["a", "b", "c"]);
  });

  it("STT failure / empty transcript reported by the screen: speak again keeps listening, dismiss resumes exactly", async () => {
    const f = fake({ speechTicks: 30 });
    const run = runLesson(LESSON(), f.stage, f.io);
    await until(run, (s) => s.index === 1 && s.activity !== "idle");
    run.bargeIn();
    run.reportError("stt-failed");
    expect(run.state().error).toEqual({ reason: "stt-failed", context: "question", retry: "speak" });
    await run.retry(); // the mic opens again: still listening, no LLM call
    expect(run.state()).toMatchObject({ error: null, status: "listening" });
    run.reportError("empty-transcript");
    run.dismissError();
    expect(run.state().status).toBe("speaking");
    await run.done;
    expect(f.interrupts).toHaveLength(0);
    expect(f.spoken.filter((s) => s.text.startsWith("Mana"))).toHaveLength(1); // resumed mid-line, not restarted
  });

  it("a voice answer that wasn't heard: answer-context error, a typed answer clears it", async () => {
    const f = fake();
    const run = runLesson(script([ASK]), f.stage, f.io);
    await until(run, (s) => s.status === "awaiting");
    run.reportError("empty-transcript");
    expect(run.state().error).toMatchObject({ reason: "empty-transcript", context: "answer" });
    run.answer("5/6");
    expect(run.state().error).toBeNull();
    expect((await run.done).right).toBe(1);
  });

  it("an answer mic freezes the tutor's voice BEFORE recording (never records him), the answer stops that line", async () => {
    const f = fake({ speechTicks: 40 });
    const run = runLesson(script([ASK]), f.stage, f.io);
    await until(run, (s) => !!s.ask && f.spoken.length > 0 && !f.spoken.at(-1)!.finished); // the question is still being said
    const q = f.spoken.at(-1)!;
    expect(q.paused).toBe(false);
    expect(run.listenAnswer()).toBe(true);
    expect(q.paused).toBe(true); // frozen before the screen opens the mic
    expect(f.log).toContain("board.paused:true");
    expect(run.state().activity).toBe("listening");
    run.resume(); // a resume (app back / sheet closed) never thaws the line while the mic is open
    expect(q.paused).toBe(true);
    run.answer("5/6");
    await until(run, (s) => s.right === 1);
    expect(q.stopped).toBe(true); // the rest of the question is never said over the reply
    expect(f.log).toContain("board.paused:false");
    expect((await run.done).right).toBe(1);
  });

  it("an answer mic that heard nothing: endListen goes on mid-line; an STT error there keeps it frozen until dismissed", async () => {
    const f = fake({ speechTicks: 40 });
    const run = runLesson(script([ASK]), f.stage, f.io);
    await until(run, (s) => !!s.ask && f.spoken.length > 0 && !f.spoken.at(-1)!.finished);
    const q = f.spoken.at(-1)!;
    run.listenAnswer();
    run.endListen();
    expect(q.paused).toBe(false);
    expect(q.stopped).toBe(false);
    run.listenAnswer();
    run.reportError("stt-timeout"); // the tutor is still mid-question: it is an answer error
    expect(run.state().error).toMatchObject({ reason: "stt-timeout", context: "answer", retry: "speak" });
    expect(q.paused).toBe(true);
    expect(q.stopped).toBe(false);
    run.dismissError({ resume: false }); // "Yozib javob berish": stays frozen for the keypad
    expect(run.state().error).toBeNull();
    expect(q.paused).toBe(true);
    run.reportError("stt-failed");
    run.dismissError(); // "Darsga qaytish": the question goes on from where it froze
    expect(q.paused).toBe(false);
    run.answer("5/6");
    expect((await run.done).right).toBe(1);
  });

  it("no answer mic outside the main lesson (an interruption answer playing keeps st.ask, but the voice is a question)", async () => {
    const f = fake({ speechTicks: 30, answer: [{ kind: "say", id: "n1", text: "Chunki shunday." }] });
    const run = runLesson(script([ASK]), f.stage, f.io);
    await until(run, (s) => s.status === "awaiting");
    run.bargeIn();
    void run.question("Nega?");
    await until(run, (s) => s.status === "answering");
    expect(run.state().ask).not.toBeNull(); // the open question stays…
    expect(run.listenAnswer()).toBe(false); // …but the mic is not an answer mic here
    expect(run.bargeIn()).toBe(true); // it is a (nested) question: the answer's voice freezes
    run.cancel();
    run.stop();
  });

  it("an LLM error with 'type instead' keeps the lesson frozen; a typed question then gets its answer", async () => {
    const f = fake();
    let fail = true;
    const answer = f.io.interrupt!;
    f.io.interrupt = async (req) => {
      if (fail) throw new Error("tutor 502");
      return answer(req);
    };
    const run = runLesson(LESSON(), f.stage, f.io);
    await until(run, (s) => s.index === 1);
    run.bargeIn();
    await run.question("Nega?");
    expect(run.state().error?.reason).toBe("llm-failed");
    run.dismissError({ resume: false });
    expect(run.state()).toMatchObject({ error: null, status: "listening" });
    for (let i = 0; i < 10; i++) await tick();
    expect(f.log).not.toContain("say:main:Tamom.");
    fail = false;
    await run.question("Nega oltiga?");
    await until(run, (s) => s.status === "checking");
    run.continue();
    expect((await run.done).finished).toBe(true);
  });

  it("classifyError maps fetch / abort / stream errors", () => {
    expect(classifyError(Object.assign(new Error("x"), { name: "AbortError" }))).toBe("llm-timeout");
    expect(classifyError(new TypeError("Failed to fetch"))).toBe("offline");
    expect(classifyError(new Error("tutor 500"), false)).toBe("offline");
    expect(classifyError(new Error("tutor 500"))).toBe("llm-failed");
  });

  it("'boshidan' restarts the lesson from step 1 with a clean board (no LLM call)", async () => {
    const f = fake({ speechTicks: 4 });
    const run = runLesson(LESSON(), f.stage, f.io);
    await until(run, (s) => s.index === 2);
    run.bargeIn();
    await run.question("Boshidan tushuntir");
    expect(f.interrupts).toHaveLength(0);
    expect(f.log).toContain("board.clear");
    await run.done;
    expect(f.spoken.filter((s) => s.text === "Salom!")).toHaveLength(2);
  });

  it("no barge-in when idle, held or done", async () => {
    const f = fake();
    const run = runLesson(script([{ kind: "say", id: "a", text: "Salom." }]), f.stage, f.io);
    await run.done;
    expect(run.bargeIn()).toBe(false);
  });
});

describe("calm mode, skip / replay, pause, resume after refresh", () => {
  it("calm: no big gestures (and no camera moves)", async () => {
    const f = fake();
    const run = runLesson(
      script([{ kind: "say", id: "h", text: "Salom!", gesture: "wave" }, { kind: "write", id: "w", chalk: [W("x")] }, ASK]),
      f.stage,
      f.io,
      { calm: true },
    );
    await until(run, (s) => s.status === "awaiting");
    run.answer("5/6");
    await run.done;
    expect(f.calm).toEqual([true]);
    expect(f.camera).toEqual([]);
    expect(f.log).not.toContain("gesture:wave");
    expect(f.log).not.toContain("gesture:cheer");
    expect(f.log).not.toContain("gesture:celebrate");
    expect(f.log).toContain("gesture:nod");
  });

  it("setCalm at runtime reaches the tutor", async () => {
    const f = fake();
    const run = runLesson(script([{ kind: "say", id: "a", text: "Salom." }]), f.stage, f.io);
    run.setCalm(true);
    await run.done;
    expect(f.calm).toEqual([false, true]);
    expect(run.state().calm).toBe(true);
  });

  it("skip finishes the current step's chalk instantly and moves on; skipping an ask reveals it", async () => {
    const f = fake({ speechTicks: 40, drawTicks: 6 });
    const run = runLesson(
      script([{ kind: "say", id: "s", text: "Uzun gap.", chalk: [W("a"), W("b", 40, 120)] }, ASK, { kind: "say", id: "e", text: "Oxiri." }]),
      f.stage,
      f.io,
    );
    await until(run, (s) => s.index === 0 && s.activity === "writing");
    run.skip();
    await until(run, (s) => s.status === "awaiting");
    expect(f.board().els.map((e) => e.id).sort()).toEqual(["a", "b"]);
    run.skip();
    const r = await run.done;
    expect(r.xp).toBe(0);
    expect(f.events.some((e) => e.type === "reveal")).toBe(true);
    expect(f.log).toContain("say:main:Oxiri.");
  });

  it("replay plays the current step again from its first word, board restored first", async () => {
    const f = fake({ speechTicks: 20, drawTicks: 3 });
    const run = runLesson(script([{ kind: "say", id: "s", text: "Qayta eshit.", chalk: [W("a"), W("b", 40, 120)] }]), f.stage, f.io);
    await until(run, () => f.drawn.length === 1);
    run.replay();
    await run.done;
    const lines = f.spoken.filter((s) => s.text === "Qayta eshit.");
    expect(lines).toHaveLength(2);
    expect(lines[0].stopped).toBe(true);
    expect(lines[1].fromMs).toBe(0);
    expect(f.board().els.map((e) => e.id)).toEqual(["a", "b"]);
  });

  it("pause() holds everything until resume()", async () => {
    const f = fake({ speechTicks: 10 });
    const run = runLesson(script([{ kind: "say", id: "a", text: "Bir." }, { kind: "say", id: "b", text: "Ikki." }]), f.stage, f.io);
    await until(run, (s) => s.activity === "speaking");
    run.pause();
    expect(run.state().held).toBe(true);
    expect(run.bargeIn()).toBe(false);
    for (let i = 0; i < 40; i++) await tick();
    expect(f.log).not.toContain("say:main:Ikki.");
    run.resume();
    await run.done;
    expect(f.log).toContain("say:main:Ikki.");
  });

  it("saves a checkpoint per step and resumes after a refresh with the board rebuilt", async () => {
    const s = DEMO_SCRIPTS["frac-add-unlike"];
    const f1 = fake({ speechTicks: 1, drawTicks: 0 });
    const run1 = runLesson(s, f1.stage, f1.io);
    await until(run1, (st) => st.index === 3);
    run1.stop();
    expect((await run1.done).finished).toBe(false);
    const cp = f1.saved.filter(Boolean).at(-1)!;
    expect(cp).toMatchObject({ scriptId: s.id, index: 3 });

    // "refresh": a new stage, a new runner from the checkpoint
    const f2 = fake({ speechTicks: 1, drawTicks: 0 });
    const run2 = runLesson(s, f2.stage, f2.io, { from: resumeIndex(s, cp, cp.at) });
    await until(run2, (st) => st.index === 3);
    expect(f2.board().els.map((e) => e.id)).toEqual(["q", "div", "fb1", "fb2"]);
    expect(f2.spoken.some((x) => x.text === (s.steps[0] as { text: string }).text)).toBe(false); // step 0 not replayed
    run2.stop();
  });

  it("stop() ends the lesson at once", async () => {
    const f = fake({ speechTicks: 1000 });
    const run = runLesson(script([{ kind: "say", id: "a", text: "Juda uzun." }, ASK]), f.stage, f.io);
    await until(run, (s) => s.activity === "speaking");
    run.stop();
    expect(await run.done).toMatchObject({ finished: false });
    expect(f.spoken[0].stopped).toBe(true);
  });
});

// ── answer speed (fix/answer-speed): streaming answers, voices loaded in parallel, fillers, answers cut talk ──────────

describe("answer speed", () => {
  const LONG_LESSON = () => script([{ kind: "say", id: "s1", text: "Mana bu uzun tushuntirish." }, { kind: "say", id: "s2", text: "Tamom." }]);
  const STEPS: Step[] = [
    { kind: "say", id: "n1", text: "Birinchi qisqa gap.", emotion: "happy" },
    { kind: "say", id: "n2", text: "Ikkinchi gap.", emotion: "neutral" },
    { kind: "say", id: "n3", text: "Uchinchi gap." },
  ];

  /** an interrupt that streams STEPS one by one (onStep) and finishes only when told */
  function streaming(f: Fake) {
    let push!: (n: number) => void;
    let finish!: () => void;
    f.io.interrupt = (req) =>
      new Promise<Step[]>((resolve) => {
        let sent = 0;
        push = (n) => {
          for (; sent < n; sent++) req.onStep?.(STEPS[sent]);
        };
        finish = () => resolve(STEPS);
      });
    return { push: (n: number) => push(n), finish: () => finish() };
  }

  it("plays the first answer step as soon as it arrives, before the rest of the answer is written", async () => {
    const f = fake({ speechTicks: 3 });
    const s = streaming(f);
    const run = runLesson(LONG_LESSON(), f.stage, f.io);
    await until(run, (st) => st.activity === "speaking");
    run.bargeIn();
    void run.question("Nega?");
    await until(run, (st) => st.status === "thinking");
    s.push(1);
    await until(run, (st) => st.status === "answering" && f.log.includes("say:note:Birinchi qisqa gap."));
    expect(f.log).not.toContain("say:note:Ikkinchi gap.");
    s.push(3);
    s.finish();
    await until(run, (st) => st.status === "checking");
    const notes = f.log.filter((l) => l.startsWith("say:note:"));
    expect(notes).toEqual(["say:note:Birinchi qisqa gap.", "say:note:Ikkinchi gap.", "say:note:Uchinchi gap.", `say:note:${CHECK_LINE}`]);
    run.stop();
  });

  it("loads the voice of every answer step the moment it arrives (in parallel, same text + options as speak)", async () => {
    const f = fake({ speechTicks: 40 });
    const pre: { text: string; layer: string; emotion?: string; keep?: boolean }[] = [];
    f.io.prefetch = (text, o) => void pre.push({ text, layer: o.layer, emotion: o.emotion, keep: o.keep });
    const s = streaming(f);
    const run = runLesson(LONG_LESSON(), f.stage, f.io);
    await until(run, (st) => st.activity === "speaking");
    run.bargeIn();
    void run.question("Nega?");
    s.push(3);
    // the first line is still being said, all three are already loading
    await until(run, () => f.log.includes("say:note:Birinchi qisqa gap."));
    expect(f.log).not.toContain("say:note:Ikkinchi gap.");
    const answer = pre.filter((p) => p.layer === "note" && /gap\.$/.test(p.text));
    expect(answer.map((p) => p.text)).toEqual(["Birinchi qisqa gap.", "Ikkinchi gap.", "Uchinchi gap."]);
    expect(answer[0]).toMatchObject({ emotion: "happy", keep: false });
    s.finish();
    run.stop();
  });

  it("a stream that breaks after part of the answer still plays that part (no error screen)", async () => {
    const f = fake({ speechTicks: 2 });
    f.io.interrupt = async (req) => {
      req.onStep?.(STEPS[0]);
      throw new Error("stream broke");
    };
    const run = runLesson(LONG_LESSON(), f.stage, f.io);
    await until(run, (st) => st.activity === "speaking");
    run.bargeIn();
    void run.question("Nega?");
    await until(run, (st) => st.status === "checking");
    expect(f.log).toContain("say:note:Birinchi qisqa gap.");
    expect(run.state().error ?? null).toBeNull();
    run.stop();
  });

  it("fillers: a slow answer gets the tutor's pre-voiced filler at once (kept forever), outside the LLM history", async () => {
    const f = fake({ speechTicks: 2 });
    const pre: { text: string; keep?: boolean }[] = [];
    f.io.prefetch = (text, o) => void pre.push({ text, keep: o.keep });
    const reqs: { history: { text: string }[] }[] = [];
    let release!: () => void;
    const gate = new Promise<void>((r) => (release = r));
    f.io.interrupt = async (req) => {
      reqs.push(req);
      await gate;
      return [STEPS[0]];
    };
    const run = runLesson(LONG_LESSON(), f.stage, f.io, { tutorId: "lola", fillers: true });
    await until(run, (st) => st.activity === "speaking");
    run.bargeIn();
    // loaded ahead while the learner speaks
    expect(pre.some((p) => p.text === "Yaxshi savol! Hozir tushuntiraman." && p.keep)).toBe(true);
    void run.question("Nega?");
    await until(run, () => f.log.includes("say:note:Yaxshi savol! Hozir tushuntiraman."));
    expect(run.state().activity).toBe("thinking");
    release();
    await until(run, (st) => st.status === "checking");
    const notes = f.log.filter((l) => l.startsWith("say:note:"));
    expect(notes.indexOf("say:note:Yaxshi savol! Hozir tushuntiraman.")).toBeLessThan(notes.indexOf("say:note:Birinchi qisqa gap."));
    // the next question: the next filler, and the first filler is not in the history sent to the LLM
    run.continue();
    await until(run, (st) => st.status === "speaking");
    run.bargeIn();
    void run.question("Yana nega?");
    await until(run, () => reqs.length === 2);
    expect(reqs[1].history.some((h) => /Yaxshi savol/.test(h.text))).toBe(false);
    run.stop();
  });

  it("fillers: an answer that is already there (pinned / cached) plays at once, without a filler", async () => {
    const f = fake({ speechTicks: 2 });
    f.io.sleep = (ms) => (ms >= 400 ? new Promise<void>((r) => setTimeout(r, 50)) : tick());
    const run = runLesson(LONG_LESSON(), f.stage, f.io, { tutorId: "lola", fillers: true });
    await until(run, (st) => st.activity === "speaking");
    run.bargeIn();
    void run.question("Nega?");
    await until(run, (st) => st.status === "checking");
    expect(f.log.some((l) => /Yaxshi savol|Juda yaxshi|Ajoyib|keling, birga/.test(l))).toBe(false);
    run.stop();
  });

  it("the think pose is held while the answer is on its way, and a nod ends it with the first line", async () => {
    const f = fake({ speechTicks: 2 });
    const s = streaming(f);
    const run = runLesson(LONG_LESSON(), f.stage, f.io);
    await until(run, (st) => st.activity === "speaking");
    run.bargeIn();
    void run.question("Nega?");
    await until(run, () => f.log.includes("gesture:ponder"));
    s.push(1);
    s.finish();
    await until(run, (st) => st.status === "checking");
    expect(f.log.indexOf("gesture:nod")).toBeGreaterThan(f.log.indexOf("gesture:ponder"));
    run.stop();
  });

  it("an answer stops the WHOLE background talk: a stopped feedback line never lets its hint start", async () => {
    const f = fake({ speechTicks: 40 });
    const run = runLesson(script([ASK]), f.stage, f.io);
    await until(run, (s) => s.status === "awaiting");
    run.answer("2/5"); // wrong → feedback + hint start talking
    await until(run, () => f.log.includes("say:main:Hechqisi yo'q."));
    run.answer("5/6"); // answered during the feedback line
    await run.done;
    expect(f.log).not.toContain("say:main:Avval umumiy maxraj top.");
  });

  it("the distractors' feedback lines are loaded ahead with the question", async () => {
    const f = fake({ speechTicks: 2 });
    const pre: string[] = [];
    f.io.prefetch = (text) => void pre.push(text);
    const ask: Step = { ...ASK, distractors: [{ answer: "2/5", misconception: "add-denominators", feedback: "Maxrajlarni qo'shib bo'lmaydi." }] } as Step;
    const run = runLesson(script([ask]), f.stage, f.io);
    await until(run, (s) => s.status === "awaiting");
    expect(pre).toContain("Maxrajlarni qo'shib bo'lmaydi.");
    run.answer("5/6");
    await run.done;
  });

  it("the question and its answer UI don't wait for the walk back to the front", async () => {
    const f = fake({ speechTicks: 2, withStageWrite: true });
    let walked!: () => void;
    f.stage.toFront = () => new Promise<void>((r) => (walked = r));
    const run = runLesson(script([{ kind: "write", id: "w", chalk: [W("a")] }, ASK]), f.stage, f.io);
    await until(run, (s) => s.status === "awaiting");
    expect(f.log).toContain(`say:main:${(ASK as { text: string }).text}`);
    walked?.();
    run.answer("5/6");
    await run.done;
  });
});

describe("step aside (the tutor leaves the board as soon as his chalk is done)", () => {
  const LONG = "Bu chiziq ikkita teng bo'lakka bo'lingan, qarab tur va eslab qol.";
  const at = (f: Fake, l: string) => f.log.indexOf(l);

  it("the chalk is done while the line goes on: he steps aside at once, during the voice", async () => {
    const f = fake({ withStageWrite: true, speechTicks: 60, drawTicks: 2 });
    await runLesson(script([{ kind: "write", id: "w", text: LONG, chalk: [W("x")] }, { kind: "say", id: "s", text: "Endi senga savol." }]), f.stage, f.io).done;
    const aside = at(f, "stage.toFront");
    expect(aside).toBeGreaterThan(f.log.lastIndexOf("draw:main:x"));
    expect(aside).toBeGreaterThan(at(f, "event:writeEnd"));
    expect(aside).toBeLessThan(at(f, "event:speakEnd")); // the line is still being said
    expect(f.log.filter((l) => l === "stage.toFront")).toHaveLength(1); // once; the next line is said from there
  });

  it("two written lines in a row (the voice nearly over): he stays at the board, one writeStart … writeEnd", async () => {
    const f = fake({ withStageWrite: true, speechTicks: 1, drawTicks: 2 });
    await runLesson(
      script([
        { kind: "write", id: "w1", text: "Ha.", chalk: [W("x")] },
        { kind: "write", id: "w2", text: "Yana.", chalk: [W("y", 40, 120)] },
        { kind: "say", id: "s", text: "Tayyor." },
      ]),
      f.stage,
      f.io,
    ).done;
    const ends = f.log.map((l, k) => (l === "event:writeEnd" ? k : -1)).filter((k) => k >= 0);
    expect(ends).toHaveLength(1);
    expect(ends[0]).toBeGreaterThan(at(f, "draw:main:y"));
    expect(at(f, "stage.toFront")).toBeGreaterThan(at(f, "draw:main:y")); // not between the two lines
  });

  it("a line with chalk still to come after a long rest: steps aside, then back to write (next step has chalk)", async () => {
    const f = fake({ withStageWrite: true, speechTicks: 60, drawTicks: 2 });
    await runLesson(
      script([
        { kind: "write", id: "w1", text: LONG, chalk: [W("x")] },
        { kind: "write", id: "w2", text: "Yana.", chalk: [W("y", 40, 120)] },
      ]),
      f.stage,
      f.io,
    ).done;
    expect(at(f, "stage.toFront")).toBeGreaterThan(at(f, "draw:main:x"));
    expect(at(f, "stage.toFront")).toBeLessThan(at(f, "draw:main:y"));
  });

  it("the step-aside walk never holds the line or the question (it starts with them)", async () => {
    const f = fake({ withStageWrite: true, speechTicks: 2, drawTicks: 1 });
    f.stage.toFront = () => {
      f.log.push("stage.toFront");
      return new Promise<void>(() => {}); // a walk that never ends
    };
    const run = runLesson(script([{ kind: "write", id: "w", text: "Ha.", chalk: [W("x")] }, { ...ASK }]), f.stage, f.io);
    await until(run, (s) => s.status === "awaiting");
    expect(f.log).toContain("stage.toFront");
    expect(f.log.some((l) => l.startsWith(`say:main:${ASK.text}`))).toBe(true);
    run.stop();
  });

  it("an erase-only step doesn't take him to the board (no writeStart)", async () => {
    const f = fake({ withStageWrite: true, speechTicks: 2 });
    await runLesson(script([{ kind: "write", id: "w", chalk: [W("x")] }, { kind: "say", id: "s", text: "O'chiramiz.", chalk: [{ op: "erase", target: "x" }] }]), f.stage, f.io).done;
    expect(f.log.filter((l) => l === "event:writeStart")).toHaveLength(1);
  });

  it("a question: once the chalk in flight is done he answers from beside the board, and steps aside after the note chalk", async () => {
    const f = fake({ withStageWrite: true, speechTicks: 30, drawTicks: 4 });
    const run = runLesson(
      script([
        { kind: "say", id: "s1", text: "Mana uchta yozuv bor endi doskada.", chalk: [W("a", 40, 40), W("b", 40, 120), W("c", 40, 200)] },
        { kind: "say", id: "s2", text: "Tamom." },
      ]),
      f.stage,
      f.io,
    );
    // the answer takes a while (as the LLM does): the main chalk in flight finishes during "thinking"
    const ask = f.io.interrupt!;
    f.io.interrupt = async (req) => {
      for (let k = 0; k < 40; k++) await tick();
      return ask(req);
    };
    await until(run, () => f.drawn.length === 1);
    run.bargeIn();
    void run.question("Nega?");
    await until(run, (s) => s.status === "checking");
    const asides = f.log.map((l, k) => (l === "stage.toFront" ? k : -1)).filter((k) => k >= 0);
    expect(asides.length).toBeGreaterThanOrEqual(2);
    expect(asides[0]).toBeGreaterThan(at(f, "draw:main:b")); // thinking: once the chalk in flight is on the board → aside
    expect(asides[0]).toBeLessThan(at(f, "draw:note:n-a"));
    expect(asides.at(-1)).toBeGreaterThan(at(f, "draw:note:n-a")); // after the orange chalk → aside again
    expect(asides.at(-1)).toBeLessThan(at(f, `say:note:${CHECK_LINE}`));
    run.continue();
    await run.done;
    expect(f.drawn.filter((d) => d.layer === "main").map((d) => d.id)).toEqual(["a", "b", "c"]);
  });

  it("a quick answer whose orange chalk starts while the main chalk in flight still finishes: no walk away mid-answer", async () => {
    const f = fake({ withStageWrite: true, speechTicks: 30, drawTicks: 4 });
    const run = runLesson(
      script([{ kind: "say", id: "s1", text: "Mana uchta yozuv bor endi doskada.", chalk: [W("a", 40, 40), W("b", 40, 120), W("c", 40, 200)] }]),
      f.stage,
      f.io,
    );
    await until(run, () => f.drawn.length === 1);
    run.bargeIn();
    void run.question("Nega?");
    await until(run, (s) => s.status === "checking");
    const from = f.log.indexOf("say:note:Chunki maxrajlar teng bo'lishi kerak.");
    const note = f.log.indexOf("draw:note:n-a");
    expect(f.log.indexOf("draw:main:b")).toBeLessThan(note); // the main chalk in flight finished during the answer's chalk
    expect(f.log.slice(from, note)).not.toContain("stage.toFront");
    expect(f.log.slice(from, note)).not.toContain("event:writeEnd");
    expect(f.log.slice(note)).toContain("stage.toFront");
    run.stop();
  });

  it("the lesson ends beside the board: the finish waits for the step-aside walk after the last chalk", async () => {
    const f = fake({ withStageWrite: true, speechTicks: 1, drawTicks: 1 });
    let arrive!: () => void;
    f.stage.toFront = () => {
      f.log.push("stage.toFront");
      return new Promise<void>((r) => (arrive = () => (f.log.push("arrived"), r())));
    };
    // a real clock for the end's safety cap (the fake sleep is one tick)
    f.io.sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    const run = runLesson(script([{ kind: "write", id: "w", text: "Ha.", chalk: [W("x")] }]), f.stage, f.io);
    await until(run, () => f.log.includes("stage.toFront"));
    for (let k = 0; k < 10; k++) await tick();
    expect(run.state().status).not.toBe("done");
    arrive();
    await run.done;
    expect(f.log.indexOf("event:idle")).toBeGreaterThan(f.log.indexOf("arrived"));
  });
});

// ── "Faqat doska": the lesson with no tutor (feat/lesson-fullscreen) ───────────────────────────────────────────────

describe("board only (no tutor): same steps, same order, no waits", () => {
  /** answer every question right, as soon as it is asked */
  const answerAll = (run: ReturnType<typeof runLesson>) =>
    run.subscribe(() => {
      const st = run.state();
      if (st.status === "awaiting" && st.ask && st.ask.misses === 0) queueMicrotask(() => run.answer(st.ask!.step.expect.answer));
    });
  const order = (f: Fake) => f.log.filter((l) => l.startsWith("say:") || l.startsWith("draw:"));

  it("a whole demo lesson: the same lines and chalk in the same order as with the tutor", async () => {
    const s = DEMO_SCRIPTS["frac-add-unlike"];
    const withTutor = fake({ speechTicks: 2, drawTicks: 1, withStageWrite: true });
    const a = runLesson(s, withTutor.stage, withTutor.io, { tutorId: "ziyo" });
    const stopA = answerAll(a);
    const ra = await a.done;
    stopA();
    const noTutor = fake({ speechTicks: 2, drawTicks: 1, withStageWrite: true });
    const b = runLesson(s, boardOnlyStage(noTutor.stage), noTutor.io, { tutorId: "ziyo" });
    const stopB = answerAll(b);
    const rb = await b.done;
    stopB();
    expect(rb).toEqual(ra);
    expect(order(noTutor)).toEqual(order(withTutor));
    expect(noTutor.events.map((e) => e.type)).toEqual(withTutor.events.map((e) => e.type));
    // nobody walked, turned, gestured or stepped aside (the fake tutor logs every call it gets)
    expect(withTutor.log.some((l) => l === "stage.toFront" || l.startsWith("look:") || l.startsWith("event:"))).toBe(true);
    expect(noTutor.log.filter((l) => l === "walk" || l === "tutor.write" || l === "stage.toFront" || l === "stage.write" || /^(look|gesture|event):/.test(l))).toEqual([]);
  });

  it("never waits for a walk: a tutor whose walks, gestures and step-aside never end can't hold the lesson", async () => {
    const f = fake({ speechTicks: 2, drawTicks: 1, withStageWrite: true });
    const never = () => new Promise<void>(() => {});
    f.stage.toFront = never;
    f.stage.tutor.walkTo = never;
    f.stage.tutor.gesture = never;
    f.stage.tutor.say = never;
    const run = runLesson(
      script([
        { kind: "say", id: "s0", text: "Salom!", gesture: "wave" },
        { kind: "write", id: "w", text: "Yozamiz.", chalk: [W("x"), W("y", 40, 120)] },
        { ...ASK },
        { kind: "say", id: "s1", text: "Tamom." },
      ]),
      boardOnlyStage(f.stage),
      f.io,
    );
    const stop = answerAll(run);
    // the runner's own sleeps are one tick each here: a held walk would show as a timeout, not as slowness
    await expect(Promise.race([run.done, new Promise((_, no) => setTimeout(() => no(new Error("the lesson waited")), 2000))])).resolves.toMatchObject({ finished: true, right: 1 });
    stop();
    expect(order(f)).toEqual(["say:main:Salom!", "say:main:Yozamiz.", "draw:main:x", "draw:main:y", `say:main:${ASK.kind === "ask" ? ASK.text : ""}`, "say:main:Barakalla!", "say:main:Tamom."]);
  });

  it("barge-in still works: question → orange note answer → Davom et → the main chalk goes on, once each", async () => {
    const f = fake({ speechTicks: 30, drawTicks: 4, withStageWrite: true });
    const run = runLesson(
      script([
        { kind: "say", id: "s0", text: "Salom!" },
        { kind: "say", id: "s1", text: "Mana uchta yozuv bor endi doskada.", chalk: [W("a", 40, 40), W("b", 40, 120), W("c", 40, 200)] },
        { kind: "say", id: "s2", text: "Tamom." },
      ]),
      boardOnlyStage(f.stage),
      f.io,
    );
    await until(run, (s) => s.index === 1 && f.drawn.length === 1);
    expect(run.bargeIn()).toBe(true);
    await run.question("Nega?");
    await until(run, (s) => s.status === "checking");
    expect(f.drawn.filter((d) => d.layer === "note").map((d) => d.id)).toEqual(["n-a"]);
    run.continue();
    await run.done;
    expect(f.drawn.filter((d) => d.layer === "main").map((d) => d.id)).toEqual(["a", "b", "c"]);
    expect(f.board().els.some((e) => e.layer === "note")).toBe(false);
  });
});

describe("boardOnlyWrite", () => {
  it("draws the commands in order, each after its voice gate and a running board; ms shared by natural length", async () => {
    const log: string[] = [];
    let held = true;
    let release!: () => void;
    const running = new Promise<void>((r) => (release = r));
    const board = {
      run: async (c: BoardCommand, o?: { layer?: Layer; ms?: number }) => void log.push(`run:${"id" in c ? c.id : c.op}:${o?.layer}:${o?.ms}`),
      durationMs: (c: BoardCommand) => ("id" in c && c.id === "a" ? 300 : 100),
      whenRunning: () => (held ? running : Promise.resolve()),
    };
    const p = boardOnlyWrite(board, [W("a"), W("b")], { layer: "note", ms: 800, chalkGate: async () => void log.push("gate") });
    await tick();
    expect(log).toEqual([]); // the lesson is held: nothing starts
    held = false;
    release();
    await p;
    expect(log).toEqual(["gate", "run:a:note:600", "gate", "run:b:note:200"]);
  });

  it("one command, no options: the board's own speed, main layer", async () => {
    const log: string[] = [];
    await boardOnlyWrite({ run: async (c, o) => void log.push(`${"id" in c ? c.id : c.op}:${o?.layer}:${o?.ms}`) }, W("x"));
    expect(log).toEqual(["x:main:undefined"]);
  });
});

// ── English: pronunciation asks and conversations (phase 2 wiring) ─────────────────────────────────────────────
import { pronunciationScript } from "@/config/courses/english/pronunciation/lesson";
import { CONVERSE_TO_BE } from "@/config/courses/english/converse/specs";
import { converseTurn } from "./converse";

describe("runner: pronunciation asks", () => {
  const unit = pronunciationScript("en-say-letters-1");
  const askB = unit.steps.find((s) => s.kind === "ask" && s.pronounce === "letter-b")!;
  const one = (steps: Step[]): LessonScript => ({ id: "pron", skillId: "en-alphabet", title: "Talaffuz", steps });

  it("a near-miss gets the 'fix this sound' line, then a right try gets praise; the runner's verdict is recorded", async () => {
    const f = fake();
    const verdicts: (boolean | undefined)[] = [];
    f.io.check = async (_s, _g, ctx) => {
      verdicts.push(ctx.verdict);
      return { correct: !!ctx.verdict, xp: 5 };
    };
    const run = runLesson(one([askB, { kind: "say", id: "after", text: "Davom etamiz." }]), f.stage, f.io);
    await until(run, (st) => st.status === "awaiting");
    run.answer("be");
    await until(run, () => f.log.some((l) => l.includes("Oxiri e emas, i: bi.")));
    const heard = f.events.find((e) => e.type === "pronounce");
    expect(heard).toMatchObject({ type: "pronounce", check: { verdict: "close" } });
    run.answer("bi");
    await run.done;
    expect(verdicts).toEqual([false, true]);
    expect(f.log.join("\n")).toMatch(/Juda yaqin!/);
    expect(f.log).toContain("say:main:Davom etamiz.");
  });

  it("two misses: the tutor models it slowly and the lesson goes on (no penalty, no 'show answer')", async () => {
    const f = fake();
    const run = runLesson(one([askB, { kind: "say", id: "after", text: "Davom etamiz." }]), f.stage, f.io);
    await until(run, (st) => st.status === "awaiting");
    run.answer("qwerty");
    await until(run, (st) => st.ask?.misses === 1);
    run.answer("zzz");
    await run.done;
    expect(f.log).toContain("say:main:Sekin eshit: bi.");
    expect(f.log).toContain("say:main:Davom etamiz.");
    expect(f.log.join("\n")).not.toContain(REVEAL_PREFIX);
  });

  it("«O‘tkazib yuborish» leaves the item politely", async () => {
    const f = fake();
    const run = runLesson(one([askB]), f.stage, f.io);
    await until(run, (st) => st.status === "awaiting");
    run.skip();
    await run.done;
    expect(f.log).toContain("say:main:Mayli, buni keyinroq birga aytamiz.");
  });

  it("every ask of the pronunciation units names a known item", () => {
    for (const id of ["en-say-letters-1", "en-say-letters-2", "en-say-letters-3", "en-say-sounds", "en-say-words", "en-say-phrases"] as const)
      for (const s of pronunciationScript(id).steps) if (s.kind === "ask") expect(s.pronounce, s.id).toBeTruthy();
  });
});

describe("runner: converse step", () => {
  const talk = (): LessonScript => ({ id: "talk", skillId: "en-to-be", title: "To be", steps: [CONVERSE_TO_BE, { kind: "say", id: "back", text: "Darsga qaytdik." }] });

  it("plays a whole talk: Uzbek intro in the tutor voice, English lines in the English voice, the learner's name reused", async () => {
    const f = fake();
    const english: string[] = [];
    f.io.speakEnglish = (line) => {
      english.push(line.en);
      return fakeSpeech(line.en, 0, 2);
    };
    const run = runLesson(talk(), f.stage, f.io, { tutorName: "Buddy" });
    for (const said of ["My name is Aziz", "Yes, I am", "I am twelve", "No"]) {
      await until(run, (st) => st.status === "awaiting");
      run.answer(said);
      await until(run, (st) => st.status !== "awaiting");
    }
    await run.done;
    expect(f.log[0] ?? "").not.toContain("{tutor}");
    expect(f.log.some((l) => l.startsWith("say:main:Savollarni yechib bo"))).toBe(true);
    expect(english[0]).toBe("I am Buddy. Who are you?");
    expect(english).toContain("Hi, Aziz! Nice to meet you.");
    expect(english).toContain("Okay! Thank you, now I know your family.");
    expect(f.events.find((e) => e.type === "converse" && e.phase === "done")).toMatchObject({ recap: { answered: 4 } });
    expect(f.log).toContain("say:main:Darsga qaytdik.");
    // English lines never went to the tutor's (VoiceLab) voice
    expect(f.log.some((l) => l.includes("Nice to meet you"))).toBe(false);
  });

  it("an answer the script did not expect goes to the live AI (io.converse); a failing AI falls back to the script", async () => {
    const f = fake();
    const asked: string[] = [];
    f.io.converse = async (req) => {
      asked.push(req.transcript);
      const r = await converseTurn(CONVERSE_TO_BE, req.state, "My name is Aziz");
      return { ...r, say: [{ en: "Cool name, Aziz!", say: "kul neym, Aziz!", uz: "Zo‘r ism!" }, ...r.say.slice(1)], source: "llm" };
    };
    const run = runLesson(talk(), f.stage, f.io);
    await until(run, (st) => st.status === "awaiting");
    run.answer("people call me Aziz at home");
    await until(run, (st) => st.status !== "awaiting");
    await until(run, (st) => st.status === "awaiting");
    expect(asked).toEqual(["people call me Aziz at home"]);
    expect(f.events.some((e) => e.type === "converse" && e.phase === "turn" && e.source === "llm")).toBe(true);
    // (no English voice here: the tutor reads the Uzbek-letters form)
    expect(f.log.some((l) => l.includes("kul neym, Aziz!"))).toBe(true);
    // the AI fails on the next unexpected answer → the scripted hint (no crash)
    f.io.converse = async () => {
      throw new Error("down");
    };
    run.answer("purple elephants dance on Tuesday");
    await until(run, () => f.events.some((e) => e.type === "error" && e.where === "converse"));
    await until(run, (st) => st.status === "awaiting");
    expect(run.state().ask?.hint).toContain("Yes, I am.");
    run.skip();
    await run.done;
    expect(f.log).toContain(`say:main:${CONVERSE_TO_BE.outro}`);
  });
});

describe("runner: teacher pace (English lessons, 12 Dec 2026)", () => {
  const WIPE: BoardCommand = { op: "erase", target: "all" } as BoardCommand;
  it("a breath before every spoken line, a longer one before a wipe, none around pauses or silent chalk", () => {
    const steps: Step[] = [
      { kind: "say", id: "a", text: "Salom." },
      { kind: "say", id: "b", text: "Bugun harflar." },
      { kind: "write", id: "c", chalk: [W("c1")] },
      { kind: "write", id: "d", text: "Doskani tozalaymiz.", chalk: [WIPE, W("d1")] },
      { kind: "pause", ms: 500 },
      { kind: "say", id: "e", text: "Endi sen." },
      ASK,
    ];
    expect(steps.map((_, i) => beatBefore(steps, i))).toEqual([0, BEAT_MS, 0, WIPE_BEAT_MS, 0, 0, BEAT_MS]);
  });

  it("leaves time to think after a question asked in passing, but not after «Tayyormisan?» (that one waits for the learner)", () => {
    const steps: Step[] = [
      { kind: "say", id: "a", text: "Nega harf yozamiz?" },
      { kind: "say", id: "b", text: "Chunki sonni bilmaymiz. Tayyormisan?" },
      { kind: "say", id: "c", text: "Ketdik!" },
    ];
    expect(steps.map((_, i) => beatBefore(steps, i))).toEqual([0, THINK_BEAT_MS, BEAT_MS]);
    expect(steps.map(asksReady)).toEqual([false, true, false]);
    expect(asksReady({ kind: "say", id: "d", text: "Sen tayyorsan." })).toBe(false);
  });

  it("«Tayyormisan?» waits until the learner answers, and never without confirmReady", async () => {
    const lesson = () => script([{ kind: "say", id: "a", text: "Men aytaman, sen takrorlaysan, tayyormisan?" }, { kind: "say", id: "b", text: "Ketdik!" }]);
    const f = fake();
    const run = runLesson(lesson(), f.stage, f.io, { teacherPace: true, confirmReady: true });
    await until(run, (s) => !!s.awaitingReady);
    for (let i = 0; i < 50; i++) await tick();
    expect(f.log.filter((l) => l.startsWith("say:main:"))).toHaveLength(1); // still waiting
    run.next();
    await run.done;
    expect(f.log.filter((l) => l.startsWith("say:main:")).map((l) => l.slice(9))).toEqual(["Men aytaman, sen takrorlaysan, tayyormisan?", "Ketdik!"]);
    expect(run.state().awaitingReady).toBe(false);
    const g = fake();
    await runLesson(lesson(), g.stage, g.io, {}).done; // returns on its own
  });

  it("stopping the lesson, or skipping on, while it waits for «Tayyorman!» does not hang", async () => {
    for (const act of ["stop", "skip"] as const) {
      const f = fake();
      const run = runLesson(script([{ kind: "say", id: "a", text: "Tayyormisan?" }, { kind: "say", id: "b", text: "Ketdik!" }]), f.stage, f.io, { confirmReady: true });
      await until(run, (s) => !!s.awaitingReady);
      run[act]();
      await run.done;
      expect(f.log.some((l) => l.includes("Ketdik")), act).toBe(act === "skip");
    }
  });

  it("waits the beat between two lines only with teacherPace", async () => {
    for (const teacherPace of [true, false]) {
      const f = fake();
      const slept: number[] = [];
      f.io.sleep = (ms) => (slept.push(ms), tick());
      const run = runLesson(script([{ kind: "say", id: "a", text: "Salom." }, { kind: "say", id: "b", text: "Bugun harflar." }]), f.stage, f.io, { teacherPace });
      await run.done;
      expect(slept.includes(BEAT_MS), `teacherPace ${teacherPace}`).toBe(teacherPace);
    }
  });

  it("connected lines: said in order, and each caption stays up through the beat until the next line replaces it", async () => {
    // owner, 12 Dec 2026: "poor contextual connections between his sentences" — the runner must not lose the link:
    // no reordering, and no blank caption between a line and the one that follows from it
    const f = fake();
    const lines = ["Bitta kitob: buk.", "Uning oxiriga s qo‘shasan: buks.", "Xuddi shunday: penz, kets."];
    let run: ReturnType<typeof runLesson> | null = null;
    const during: (string | undefined)[] = [];
    f.io.sleep = (ms) => {
      if (ms === BEAT_MS) during.push(run?.state().caption?.text);
      return tick();
    };
    run = runLesson(script(lines.map((text, i) => ({ kind: "say", id: `l${i}`, text }) as Step)), f.stage, f.io, { teacherPace: true });
    await run.done;
    expect(f.log.filter((l) => l.startsWith("say:main:")).map((l) => l.slice(9))).toEqual(lines.map((l) => l.replace(/‘/g, "'")));
    expect(during).toEqual(lines.slice(0, -1));
  });

  it("'Davom etish' never cuts the reaction to the answer with teacherPace (it did, and still does, without)", async () => {
    for (const teacherPace of [true, false]) {
      const f = fake({ speechTicks: 30 });
      const run = runLesson(script([ASK, { kind: "say", id: "end", text: "Keyingisi." }]), f.stage, f.io, { confirmRight: true, teacherPace });
      await until(run, (s) => s.status === "awaiting");
      run.answer("5/6");
      await until(run, (s) => s.awaitingNext);
      await tick();
      run.next();
      await run.done;
      const praise = f.spoken.find((sp) => sp.text === "Barakalla!");
      expect(praise?.stopped, `teacherPace ${teacherPace}`).toBe(!teacherPace);
      expect(f.log.indexOf("say:main:Keyingisi.")).toBeGreaterThan(f.log.indexOf("say:main:Barakalla!"));
    }
  });
});
