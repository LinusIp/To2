// The lesson's push-to-talk flow, without React (unit-tested in voiceAsk.test.ts). StageLesson renders `view` and
// the runner's `state().error`; this module owns the order of things:
//   press  → the tutor's voice + chalk freeze FIRST (run.listenAnswer() for an answer to the open question,
//            run.bargeIn() for a question), then the mic opens. "Gapiring" (phase "recording") only once the recorder
//            really runs (recorder.ts start()).
//   finish → once (a synchronous flag: hold-release + stop tap never stop twice) → mic.stop() (300 ms tail) →
//            /api/stt with a 15 s limit (transcribe.ts) → the text goes to run.answer / run.question, or the failure
//            goes to run.reportError → the runner's error → the one error screen (retry · type · back to the lesson).
//   A press that can't hold any speech yet never counts as a whole one: let go (or tapped again) too soon after the
//            recorder started → it keeps listening as tap-to-stop, instead of "seni eshitmadi" (MIN_SPEECH_MS).
//   abort  → the app went to the background / the screen closed while recording: the mic is let go, the lesson
//            goes on where it froze (nothing half-recorded is sent).
import type { LessonRun, RunnerErrorReason, RunnerState } from "@/lib/lesson/runner";
import { MicStartError, type Mic, type Recording } from "@/lib/audio/recorder";
import type { SttFailure, SttResult } from "@/lib/audio/transcribe";

export interface ListenView {
  /** an answer to the open question (else a question mid-lesson) */
  forAnswer: boolean;
  /** hold-to-talk (release sends) — else tap-to-stop */
  held: boolean;
  /** starting: the mic is opening · recording: "Gapiring" · sending: "Tushunyapman…" · heard: the text, shown briefly */
  phase: "starting" | "recording" | "sending" | "heard";
  heard?: string;
  /** the mic was ready only after the press (permission prompt, slow opening): tap-to-stop, the card says "speak now" */
  switchedToTap?: boolean;
}

export type VoiceRun = Pick<LessonRun, "state" | "bargeIn" | "listenAnswer" | "endListen" | "cancel" | "answer" | "question" | "reportError">;
export type VoiceMic = Pick<Mic, "start" | "stop" | "isRecording" | "wasPrompted" | "release">;

export interface VoiceAskDeps {
  run: VoiceRun;
  mic: VoiceMic;
  transcribe(rec: Recording): Promise<SttResult>;
  /** the listening card (null = closed) */
  onView(v: ListenView | null): void;
  /** the mic is blocked / never started: the screen offers typing at once (with a hint how to allow the mic) */
  onMicFailed(forAnswer: boolean, kind: "blocked" | "broken"): void;
  /** a heard answer → what the checker reads ("oltidan besh" → "5/6"); also lets the screen mark the pick */
  answerFor(text: string): string;
  /** how long the heard text stays on the card before it is sent */
  heardMs?: number;
  sleep?(ms: number): Promise<void>;
  now?(): number;
}

/** a hold / stop tap this soon after the recorder started holds no speech (the recorder itself needs 0.5 s) */
export const MIN_SPEECH_MS = 600;
/** the mic took longer than this to open: words said on the press were lost */
export const SLOW_OPEN_MS = 250;
/** …so a hold has to go on this long after the recorder started to be taken as the whole answer */
export const MIN_SPEECH_AFTER_SLOW_OPEN_MS = 1200;

/** an open question takes the voice as its answer — only in the main lesson (not while an interruption answer plays) */
export function answeringNow(st: RunnerState): boolean {
  return !!st.ask && !st.awaitingNext && st.depth === 0 && (st.status === "awaiting" || st.status === "speaking") && !st.held;
}

export const STT_REASON: Record<SttFailure, RunnerErrorReason> = {
  empty: "empty-transcript",
  timeout: "stt-timeout",
  busy: "stt-busy",
  offline: "offline",
  failed: "stt-failed",
};

/** why a press did nothing: the screen says it (never a silent dead button) */
export type PressResult = "started" | "busy" | "listening";

export function createVoiceAsk(d: VoiceAskDeps) {
  let view: ListenView | null = null;
  /** bumped by every new press / abort: a late await from an older recording does nothing */
  let token = 0;
  /** finish() is running (set synchronously, unlike React state) */
  let finishing = false;
  /** when the recorder really started, and whether the mic was slow to open for it */
  let startedAt = 0;
  let slowOpen = false;
  const now = d.now ?? (() => performance.now());
  const sleep = d.sleep ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)));
  const show = (v: ListenView | null) => {
    view = v;
    d.onView(v);
  };
  /** the lesson goes on where it froze (no question, no answer) */
  const unfreeze = (forAnswer: boolean) => (forAnswer ? d.run.endListen() : d.run.cancel());

  async function press(held: boolean): Promise<PressResult> {
    if (view) return "listening";
    const st = d.run.state();
    if (st.error) return "busy";
    const forAnswer = answeringNow(st);
    // the tutor stops talking BEFORE the mic opens, on every path: his own voice is never recorded
    const frozen = forAnswer ? d.run.listenAnswer() : st.status === "listening" || st.status === "paused" || d.run.bargeIn();
    if (!frozen) return "busy";
    const t = ++token;
    finishing = false;
    show({ forAnswer, held, phase: "starting" });
    const askedAt = now();
    try {
      await d.mic.start();
    } catch (e) {
      if (t !== token) return "started";
      show(null);
      // a question stays frozen for the typed one; an answer lets the tutor finish the question over the keypad
      if (forAnswer) d.run.endListen();
      d.onMicFailed(forAnswer, e instanceof MicStartError ? "broken" : "blocked");
      return "started";
    }
    const cur = view as ListenView | null; // (reassigned by show() across the await)
    if (t !== token || !cur) return "started";
    if (!d.mic.isRecording()) {
      // stopped before the recorder ran (a stop tap while it was still opening): nothing was said
      show(null);
      unfreeze(forAnswer);
      return "started";
    }
    startedAt = now();
    slowOpen = startedAt - askedAt > SLOW_OPEN_MS;
    const prompted = d.mic.wasPrompted();
    show({ ...cur, phase: "recording", held: prompted ? false : cur.held, switchedToTap: cur.switchedToTap || (prompted && cur.held) });
    return "started";
  }

  /** the finger lifted: a hold long enough to hold speech sends; anything else (a tap, a release while starting) = tap mode */
  function release(heldGesture: boolean) {
    if (!view || finishing) return;
    if (!view.held) return;
    const recording = view.phase === "recording";
    const enough = recording && now() - startedAt >= (slowOpen ? MIN_SPEECH_AFTER_SLOW_OPEN_MS : MIN_SPEECH_MS);
    if (heldGesture && enough) void finish();
    else show({ ...view, held: false, switchedToTap: heldGesture && (!recording || slowOpen) });
  }

  async function finish(): Promise<void> {
    if (!view || finishing) return;
    if (view.phase === "recording" && now() - startedAt < MIN_SPEECH_MS) return; // a double tap: nothing said yet, keep listening
    finishing = true;
    const t = token;
    const { forAnswer } = view;
    const wasRecording = view.phase === "recording";
    show({ ...view, held: false, phase: "sending" });
    const rec = await d.mic.stop();
    if (t !== token) return;
    if (!rec) {
      finishing = false;
      show(null);
      if (!wasRecording) return unfreeze(forAnswer); // stopped before it recorded: just go on
      return fail(forAnswer, "empty-transcript");
    }
    const res = await d.transcribe(rec);
    if (t !== token) return;
    if (!res.ok) {
      finishing = false;
      show(null);
      return fail(forAnswer, STT_REASON[res.reason]);
    }
    show({ ...view!, phase: "heard", heard: res.text });
    await sleep(d.heardMs ?? 250);
    if (t !== token) return;
    finishing = false;
    show(null);
    if (forAnswer) d.run.answer(d.answerFor(res.text));
    else void d.run.question(res.text);
  }

  /** the runner shows its error screen; if it can't hold one now (the lesson moved on), just go on */
  function fail(forAnswer: boolean, reason: RunnerErrorReason) {
    d.run.reportError(reason);
    if (!d.run.state().error) unfreeze(forAnswer);
  }

  /**
   * Let go of the mic now (app hidden, screen closed). A recording still opening / running is dropped and the lesson
   * goes on where it froze; one already sent to /api/stt (phase sending / heard) carries on.
   */
  function abort(): boolean {
    if (!view || view.phase === "sending" || view.phase === "heard") return false;
    const { forAnswer } = view;
    token++;
    finishing = false;
    d.mic.release();
    show(null);
    unfreeze(forAnswer);
    return true;
  }

  return { press, release, finish, abort, view: () => view, busy: () => !!view };
}

export type VoiceAsk = ReturnType<typeof createVoiceAsk>;
