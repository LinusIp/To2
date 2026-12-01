// Plays a lesson script (src/lib/lesson/script.ts, interfaces-v4 §4) on the classroom stage and drives the v4 lesson
// screens (LessonIntro → LessonWrite → LessonAsk / LessonType / LessonListen → LessonHint → LessonRight, LessonExit).
//
// It is the lesson screens' own player for scripted lessons. The general runner with the LLM + barge-in on the note
// layer (§5, src/lib/lesson/runner.ts) belongs to To2-ai-tutor; when it lands, this file can delegate to it and keep
// only the view state below.
//
// No React and no three.js in here: the stage, speech and answer check are injected (RunnerDeps), so vitest plays
// whole lessons with fakes. The screens subscribe to `view` (a tiny store).
import type { AskStep, LessonScript, SayStep, Step, WriteStep } from "@/lib/lesson/script";
import { answerModeOf } from "@/lib/lesson/script";
import type { BoardCommand } from "@/lib/ai/schema";
import type { StageHandle } from "@/components/stage/types";

/** What the tutor is doing (the label next to the tutor's name). */
export type TutorMode = "speaking" | "writing" | "listening" | "waiting" | "thinking";
/** Which bottom panel the lesson shows. */
export type Panel = "talk" | "ask" | "type" | "listen" | "hint" | "right" | "check" | "done";

export interface LessonView {
  panel: Panel;
  tutorMode: TutorMode;
  /** the line being spoken (karaoke caption) */
  caption: string;
  /** index of the current step, and how many steps there are (progress bar) */
  step: number;
  total: number;
  /** the open question (ask / type / listen / hint / right panels) */
  ask: AskStep | null;
  /** the choice the learner picked last (tile state) */
  picked: string | null;
  /** the hint sheet: the hint for this miss */
  hint: string | null;
  /** misses on the open question */
  misses: number;
  /** right answers in a row, and XP earned this lesson */
  combo: number;
  xp: number;
  /** XP from the last right answer (right sheet) */
  lastXp: number;
  /** live transcript while listening ("yigirma…") */
  heard: string;
  /** the exit dialog is open (the lesson is paused under it) */
  exitOpen: boolean;
  /** paused (exit dialog, app in the background) */
  paused: boolean;
}

export const initialView = (total: number): LessonView => ({
  panel: "talk",
  tutorMode: "waiting",
  caption: "",
  step: 0,
  total,
  ask: null,
  picked: null,
  hint: null,
  misses: 0,
  combo: 0,
  xp: 0,
  lastXp: 0,
  heard: "",
  exitOpen: false,
  paused: false,
});

/** The part of src/lib/audio/player.ts `Speech` the runner needs. */
export interface SpeechLike {
  started: Promise<number>;
  ended: Promise<void>;
  pause(): void;
  resume(): void;
  stop(): void;
  position(): number;
}

export type StageLike = Pick<StageHandle, "tutor" | "board" | "write" | "zoom" | "toFront">;

export interface RunnerDeps {
  stage: StageLike;
  /** start speaking (TTS / captions-only fallback) */
  speak(text: string): SpeechLike;
  /** check an answer; XP comes back from /api/answer (0 offline) */
  check(ask: AskStep, given: string, hintUsed: boolean): Promise<{ correct: boolean; xp: number }>;
  /** the lesson reached its end */
  onDone?(view: LessonView): void;
  /** a step started (resume point) */
  onStep?(index: number): void;
  /**
   * Barge-in: answer a learner's question asked mid-explanation (lines to speak, Uzbek). The general runner with
   * note-layer drawings is To2-ai-tutor's (§5); the screens pass /api/tutor mode "interrupt" here.
   */
  answerQuestion?(question: string, ctx: { step: number; caption: string; simpler: boolean }): Promise<string[]>;
  sleep?(ms: number): Promise<void>;
}

export class Stopped extends Error {
  constructor() {
    super("stopped");
  }
}

interface Waiter<T> {
  promise: Promise<T>;
  resolve(v: T): void;
}
function waiter<T>(): Waiter<T> {
  let resolve!: (v: T) => void;
  const promise = new Promise<T>((r) => (resolve = r));
  return { promise, resolve };
}

export const CHECK_LINE = "Tushunarli bo‘ldimi? Davom etamizmi?";
export const FALLBACK_ANSWER = "Yaxshi savol! Keling, avval shu qadamni tugatamiz, keyin yana so‘ra.";

/** Is a step's board work actually drawing (vs. erase/highlight only)? */
const hasChalk = (c?: BoardCommand[]) => !!c && c.length > 0;

export class ScriptRunner {
  view: LessonView;
  private subs = new Set<() => void>();
  private stopped = false;
  private paused = false;
  private resumeW: Waiter<void> | null = null;
  private speech: SpeechLike | null = null;
  /** the learner's answer for the open question */
  private answerW: Waiter<string> | null = null;
  /** "Davom etish" on the right sheet / "Qayta urinish" on the hint sheet */
  private tapW: Waiter<"next" | "retry" | "show"> | null = null;
  /** the speech "Qayta" stopped, to be said again */
  private replayOf: SpeechLike | null = null;
  /** the tutor stands at the board (so a talk step walks back first) */
  private atBoard = false;
  private readonly sleep: (ms: number) => Promise<void>;
  /** the caption's start time + duration (karaoke), read by the caption every frame */
  private captionClock = { text: "", dur: 1 };

  constructor(
    readonly script: LessonScript,
    private deps: RunnerDeps,
  ) {
    this.view = initialView(script.steps.length);
    this.sleep = deps.sleep ?? ((ms) => new Promise((r) => setTimeout(r, ms)));
  }

  // ── store ────────────────────────────────────────────────────────────────────────────────
  subscribe = (fn: () => void) => {
    this.subs.add(fn);
    return () => void this.subs.delete(fn);
  };
  snapshot = () => this.view;
  private set(p: Partial<LessonView>) {
    this.view = { ...this.view, ...p };
    this.subs.forEach((f) => f());
  }

  /** Karaoke: 0–1 through the caption being spoken (1 when nothing is). */
  captionProgress(): number {
    const sp = this.speech;
    if (!sp || !this.captionClock.text) return 1;
    return Math.max(0, Math.min(1, sp.position() / this.captionClock.dur));
  }

  // ── control (from the screens) ─────────────────────────────────────────────────────────────
  /** Play from `from` (a saved step) to the end. Resolves when done or stopped. */
  async play(from = 0): Promise<void> {
    const steps = this.script.steps;
    try {
      for (let i = Math.max(0, Math.min(from, steps.length - 1)); i < steps.length; i++) {
        await this.gate();
        this.set({ step: i });
        this.deps.onStep?.(i);
        await this.runStep(steps[i]);
      }
      await this.gate();
      await this.toFront();
      this.deps.stage.tutor.event("idle");
      void this.deps.stage.tutor.gesture("celebrate");
      this.set({ panel: "done", tutorMode: "waiting", step: steps.length, ask: null, hint: null });
      this.deps.onDone?.(this.view);
    } catch (e) {
      if (!(e instanceof Stopped)) throw e;
    }
  }

  /** Pause at the current spot (exit dialog, app hidden): speech, chalk and the script all freeze. */
  pause() {
    if (this.paused || this.stopped) return;
    this.paused = true;
    this.resumeW = waiter();
    this.speech?.pause();
    this.deps.stage.board.setPaused(true);
    this.set({ paused: true });
  }
  resume() {
    if (!this.paused || this.stopped) return;
    this.paused = false;
    this.speech?.resume();
    this.deps.stage.board.setPaused(false);
    const w = this.resumeW;
    this.resumeW = null;
    this.set({ paused: false, exitOpen: false });
    w?.resolve();
  }
  openExit() {
    this.pause();
    this.set({ exitOpen: true });
  }
  closeExit() {
    this.set({ exitOpen: false });
    this.resume();
  }
  stop() {
    if (this.stopped) return;
    this.stopped = true;
    this.speech?.stop();
    this.deps.stage.board.setPaused(false);
    this.resumeW?.resolve();
    this.answerW?.resolve("");
    this.tapW?.resolve("next");
  }

  /** A choice tile, the typed answer, or the transcript of a voice answer. */
  answer(given: string) {
    if (!this.answerW || !given.trim()) return;
    const w = this.answerW;
    this.answerW = null;
    w.resolve(given.trim());
  }
  /** Switch the open question between choices / keypad / voice (the keyboard + mic buttons). */
  setAnswerPanel(p: "ask" | "type" | "listen") {
    if (!this.view.ask || !["ask", "type", "listen"].includes(this.view.panel)) return;
    this.set({ panel: p, tutorMode: p === "listen" ? "listening" : "waiting", heard: "" });
    if (p === "listen") this.deps.stage.tutor.lookAt("learner");
  }
  setHeard(text: string) {
    this.set({ heard: text });
  }
  /** "Qayta": say the current line again from its start; with nothing playing, repeat the last line (the question). */
  replayLine() {
    if (this.stopped || this.paused) return;
    if (this.speech) {
      this.replayOf = this.speech;
      this.speech.stop();
      return;
    }
    const text = this.view.caption;
    if (text) void this.speakLine(text, this.view.tutorMode === "writing" ? "writing" : "speaking").then(() => {
      if (this.view.ask) this.set({ tutorMode: this.view.panel === "listen" ? "listening" : "waiting" });
    }, () => {});
  }
  /** "Davom etish" (right sheet) */
  next() {
    this.tapW?.resolve("next");
  }
  /** "Qayta urinish" (hint sheet) */
  retry() {
    this.tapW?.resolve("retry");
  }
  /**
   * The learner asked something in the middle of the explanation (the lesson is paused): the tutor answers in a few
   * spoken lines, then asks "Tushunarli bo‘ldimi?" — Davom et resumes from the exact spot, Yana tushuntir explains again.
   */
  async interject(question: string): Promise<void> {
    if (this.stopped || !question.trim()) return this.resume();
    if (!this.paused) this.pause();
    const { tutor } = this.deps.stage;
    const main = this.speech; // the paused line of the lesson, resumed afterwards
    const before = { panel: this.view.panel, caption: this.view.caption, tutorMode: this.view.tutorMode, clock: { ...this.captionClock } };
    for (let simpler = false; ; simpler = true) {
      this.set({ panel: "talk", tutorMode: "thinking", heard: question });
      tutor.lookAt("learner");
      void tutor.gesture("think");
      let lines: string[] = [];
      try {
        lines = (await this.deps.answerQuestion?.(question, { step: this.view.step, caption: before.caption, simpler })) ?? [];
      } catch {
        lines = [];
      }
      if (this.stopped) return;
      if (!lines.length) lines = [FALLBACK_ANSWER];
      for (const line of lines) {
        if (this.stopped) return;
        await this.beginLine(line, "speaking").done;
      }
      if (this.stopped) return;
      this.set({ panel: "check" });
      this.tapW = waiter();
      const asking = this.beginLine(CHECK_LINE, "speaking").done;
      const tap = await this.tapW.promise;
      this.tapW = null;
      this.speech?.stop();
      await asking;
      if (this.stopped) return;
      if (tap !== "retry") break; // "Yana tushuntir" → a simpler explanation, then ask again
    }
    // back to the lesson, exactly where it stopped
    this.speech = main;
    this.captionClock = before.clock;
    this.set({ panel: before.panel, caption: before.caption, tutorMode: before.tutorMode, heard: "" });
    this.resume();
  }
  /** "Javobni ko‘rsat" after 2 misses (hint sheet) */
  showAnswer() {
    this.tapW?.resolve("show");
  }

  // ── steps ────────────────────────────────────────────────────────────────────────────────
  private async gate() {
    if (this.stopped) throw new Stopped();
    while (this.paused) {
      await this.resumeW?.promise;
      if (this.stopped) throw new Stopped();
    }
  }

  private async runStep(s: Step) {
    switch (s.kind) {
      case "say":
        return this.say(s);
      case "write":
        return this.write(s);
      case "pause":
        await this.sleep(s.ms);
        return;
      case "ask":
        return this.ask(s);
    }
  }

  /** Start one line now (synchronously: `this.speech` is set on return); `done` resolves when it has been said. */
  private beginLine(text: string, mode: TutorMode): { sp: SpeechLike; done: Promise<number> } {
    const { tutor } = this.deps.stage;
    const sp = this.deps.speak(text);
    this.speech = sp;
    this.captionClock = { text, dur: 1 };
    this.set({ caption: text, tutorMode: mode });
    const done = (async () => {
      let cur = sp;
      let dur = 0;
      for (;;) {
        dur = await cur.started;
        if (this.speech === cur) this.captionClock.dur = Math.max(1, dur);
        tutor.event("speakStart");
        void tutor.say(text, null);
        await cur.ended;
        tutor.event("speakEnd");
        if (this.replayOf !== cur || this.stopped) break;
        // "Qayta": the same line again from the start (the step waits for it)
        this.replayOf = null;
        await this.gate().catch(() => {});
        if (this.stopped) break;
        cur = this.deps.speak(text);
        this.speech = cur;
        this.captionClock = { text, dur: 1 };
        this.set({ caption: text });
      }
      if (this.speech === cur) this.speech = null;
      return dur;
    })();
    return { sp, done };
  }

  /** Speak one line with the karaoke caption; resolves when it has been said (pauses included). */
  private async speakLine(text: string, mode: TutorMode = "speaking"): Promise<number> {
    await this.gate();
    const dur = await this.beginLine(text, mode).done;
    await this.gate();
    return dur;
  }

  private async toFront() {
    if (!this.atBoard) return this.deps.stage.zoom("rest", 600);
    this.atBoard = false;
    await this.deps.stage.toFront();
  }

  /** chalk while speaking: the tutor writes at hand speed or stretched to the line's length */
  private async speakAndWrite(text: string | undefined, chalk: BoardCommand[]) {
    const { stage } = this.deps;
    stage.tutor.lookAt("board");
    this.atBoard = true;
    if (!text) {
      this.set({ tutorMode: "writing" });
      await stage.write(chalk);
      return;
    }
    const natural = chalk.reduce((a, c) => a + stage.board.durationMs(c), 0);
    await this.gate();
    const { sp, done } = this.beginLine(text, "writing");
    // writing time ≈ speaking time (CLAUDE.md §3), never faster than the hand; don't wait long for slow TTS
    const dur = await Promise.race([sp.started, this.sleep(1500).then(() => natural)]);
    await Promise.all([done, stage.write(chalk, { ms: Math.max(natural, dur * 0.95) })]);
    await this.gate();
  }

  private async say(s: SayStep) {
    const { tutor } = this.deps.stage;
    if (hasChalk(s.chalk)) return this.speakAndWrite(s.text, s.chalk!);
    this.set({ panel: "talk", ask: null, hint: null });
    await this.toFront();
    tutor.lookAt(s.look === "board" ? "board" : "learner");
    if (s.gesture) void tutor.gesture(s.gesture);
    await this.speakLine(s.text);
  }

  private async write(s: WriteStep) {
    if (this.view.panel !== "right") this.set({ panel: "talk", ask: null, hint: null });
    await this.speakAndWrite(s.text, s.chalk);
  }

  private async ask(s: AskStep) {
    const { tutor } = this.deps.stage;
    const mode = answerModeOf(s);
    const panel: Panel = mode === "type" ? "type" : "ask";
    this.set({ panel: "talk", ask: null, hint: null, picked: null, misses: 0 });
    await this.toFront();
    tutor.lookAt("learner");
    tutor.event("askQuestion");
    // the question is spoken with the answer UI already up (so a quick learner can answer during it)
    this.set({ panel, ask: s, caption: s.text, heard: "" });
    void this.speakLine(s.text, "speaking")
      .then(() => {
        if (this.view.ask === s && (this.view.panel === "ask" || this.view.panel === "type")) this.set({ tutorMode: "waiting" });
      })
      .catch(() => {});
    let misses = 0;
    for (;;) {
      this.answerW = waiter<string>();
      const given = await this.answerW.promise;
      await this.gate();
      this.speech?.stop(); // answering cuts the question short
      this.set({ picked: given, tutorMode: "thinking" });
      const { correct, xp } = await this.deps.check(s, given, misses > 0);
      await this.gate();
      if (correct) {
        tutor.event("answerRight");
        void tutor.gesture(misses ? "thumbsUp" : "cheer");
        const combo = this.view.combo + 1;
        this.set({ panel: "right", combo, xp: this.view.xp + xp, lastXp: xp, hint: null });
        this.tapW = waiter();
        const spoken = this.speakLine(s.right).catch(() => 0);
        await this.tapW.promise;
        this.tapW = null;
        this.speech?.stop();
        await spoken;
        await this.gate();
        this.set({ ask: null, panel: "talk" });
        return;
      }
      misses++;
      tutor.event("answerWrong");
      void tutor.gesture("encourage");
      const hint = s.hints.length ? s.hints[Math.min(misses - 1, s.hints.length - 1)] : s.wrong;
      this.set({ panel: "hint", combo: 0, misses, hint });
      this.tapW = waiter();
      const spoken = (async () => {
        await this.speakLine(s.wrong);
        if (hint !== s.wrong) await this.speakLine(hint);
      })().catch(() => {});
      const tap = await this.tapW.promise;
      this.tapW = null;
      this.speech?.stop();
      await spoken;
      await this.gate();
      if (tap === "show") {
        // say the answer, then move on without XP (the learner saw it, the board shows it next)
        this.set({ panel: "talk", ask: null, hint: null, combo: 0 });
        await this.speakLine(`To‘g‘ri javob: ${s.expect.answer}.`);
        return;
      }
      this.set({ panel, picked: null, hint: null, tutorMode: "waiting" });
    }
  }
}
