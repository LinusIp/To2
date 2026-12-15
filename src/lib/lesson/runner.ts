// Lesson runner (docs/interfaces-v4.md §5): plays a lesson SCRIPT (src/lib/lesson/script.ts) on the classroom stage.
//
//   const run = runLesson(script, stage, io, { calm, from });
//   run.subscribe(() => render(run.state()));   // the lesson screens read the snapshot
//   run.answer("5/6"); run.bargeIn(); run.question("Nega?"); run.continue(); run.skip(); run.replay(); run.stop();
//
// - say   → io.speak (TTS) + tutor.say (lip-sync); any chalk is spread over the audio (CLAUDE.md §3: chalk starts
//           ~300 ms after the voice, writing time ≈ speaking time, each command gets a slot by its weight).
//           Karaoke word timings go out as a `caption` event (TTS word timestamps if the speech has them, else
//           proportional to word length).
// - write → the tutor walks to the board and writes (stage.write when the stage has it, else walkTo + board.run
//           with tutor.write following the stroke tips via strokePath/flatToWorld; one camera framing, no push-in); back to the
//           front when a later step faces the learner.
// - ask   → the answer UI gets an `ask` event; run.answer() checks it via io.check; `wrong` + hints[min(n-1, last)]
//           after the n-th miss, "Ko'rsatib ber" after 2 misses, `right` + tutor reaction on success.
// - pause → waits.
// - barge-in (CLAUDE.md §3): bargeIn() freezes voice + chalk mid-word/mid-stroke and turns the tutor to the learner.
//           cancel() resumes exactly there. question(text) asks io.interrupt for Step[] and plays them on the NOTE
//           layer, then asks "Tushunarli bo'ldimi?" → continue() clears the note and resumes the main lesson at the
//           step it stopped in, from the first chalk command not yet on the board; explainAgain() asks for a simpler
//           answer. A question during the answer replaces the answer (nesting max 1, player.ts).
// - voice answers: listenAnswer() freezes the voice + chalk BEFORE the mic records an answer to the open question (the
//           tutor's own voice is never recorded); answer() takes it, endListen() goes on where it froze.
// - calm mode: no big gestures (tutor.setCalm also damps motion). The camera never moves (one framing per lesson).
// - resume after refresh: io.save(checkpoint) at every step; runLesson(…, { from }) rebuilds the board instantly
//   (stateBeforeStep) and continues there.
// - skip / replay: skip() finishes the current step instantly (an ask is revealed, no XP); replay() plays the
//   current step again from its first word.
//
// Pure: no React, no three.js, no fetch. The stage, the voice, the answer check and the LLM are injected, so vitest
// plays whole lessons with fakes (runner.test.ts). The status machine for barge-in is player.ts.
import type { AskStep, ConverseStepT as ConverseStep, LessonScript, Step } from "./script";
import { converseTurn, hear, startConverse, type ConverseState, type Line as TalkLine, type Recap, type TurnResult } from "./converse";
import { pronItem } from "@/config/courses/english/pronunciation/items";
import { checkPronunciation, teacherMove, type PronCheck } from "@/config/courses/english/pronunciation/check";
import { answerModeOf, distractorFor, feedbackFor, type AnswerMode, type GestureName, type LookTarget } from "./script";
import type { BoardCommand, Emotion } from "@/lib/ai/schema";
import { applyCommand, clearNotes, commandWeight, describeBoard, emptyBoard, isDraw, isWipe, LEAD_MS, type BoardEl, type BoardState, type Layer } from "@/lib/board/model";
import { placeAnswerChalk } from "@/lib/board/answerPlace";
import { canBargeIn, initialPlayer, transition, type PlayerEvent, type PlayerState, type PlayerStatus } from "./player";
import { ttsText } from "@/lib/ai/ttsText";
import { hasTutorToken, NEUTRAL_TUTOR_NAME, scriptWithTutor, stepsWithTutor, tutorDisplayName } from "./tutorName";
import { isRestartRequest } from "./intents";
import { ALL_FILLER_LINES, FILLER_EMOTION, FILLER_GRACE_MS, FILLER_START_MS, WAIT_LINE_AFTER_MS, fillerFor, waitLineFor } from "./fillers";

// ── the stage, as the runner needs it (structural: StageHandle from To2-scene is assignable) ─────────────────────

export type LessonEvent = "speakStart" | "speakEnd" | "writeStart" | "writeEnd" | "askQuestion" | "answerRight" | "answerWrong" | "idle";

/** The part of TutorController (§2) the runner uses. `P` = the world point type (THREE.Vector3 on the real stage). */
export interface RunnerTutor<P> {
  say(text: string, audio?: HTMLAudioElement | null): Promise<void>;
  lookAt(target: P | LookTarget | null): void;
  /** "ponder" = the long think pose held while an answer is on its way (never in a script) */
  gesture(name: GestureName | "ponder"): Promise<void>;
  /** optional: a script line's animation cue (tutors with their own clips); `fallback` for the others */
  cue?(name: string, fallback?: GestureName): Promise<void>;
  walkTo(spot: P): Promise<void>;
  write(path: P[], durationMs: number): Promise<void>;
  penUp(): void;
  event(e: LessonEvent): void;
  setCalm(calm: boolean): void;
}

/** BoardSurface (§3). The optional extras are used when present (To2-scene's board has them all). */
export interface RunnerBoard {
  run(cmd: BoardCommand, opts?: { layer?: Layer; ms?: number }): Promise<void>;
  clear(): Promise<void>;
  strokePath(cmd: BoardCommand, layer?: Layer): { x: number; y: number }[][];
  durationMs?(cmd: BoardCommand, layer?: Layer): number;
  setPaused?(paused: boolean): void;
  getState?(): BoardState;
  setState?(s: BoardState): void;
}

export interface RunnerStage<P = unknown> {
  tutor: RunnerTutor<P>;
  board: RunnerBoard;
  /** not used: one camera framing for the whole lesson (user decision, To2-scene 1 Dec); kept optional so §3 stages fit */
  camera?: { pushIn(target: "board" | "tutor", ms?: number): Promise<void>; reset(ms?: number): Promise<void> };
  flatToWorld(x: number, y: number): P;
  spots: { board: P; front: P };
  /** To2-scene's short API: walk + IK write for a list of commands. Used instead of the primitives when present. */
  write?(cmds: BoardCommand | readonly BoardCommand[], opts?: { layer?: Layer; walk?: boolean; ms?: number; ends?: boolean }): Promise<void>;
  /** Walk back to the front spot facing the learner. */
  toFront?(opts?: { ms?: number }): Promise<void>;
}

// ── io ───────────────────────────────────────────────────────────────────────────────────────────────────────────

/** One word of a caption, in ms from the start of the line (karaoke). */
export interface WordTiming {
  word: string;
  start: number;
  end: number;
}

/** One spoken line (src/lib/audio/player.ts `Speech` fits, plus the optional extras). */
export interface RunnerSpeech {
  /** resolves when the voice has started, with the line's duration in ms */
  started: Promise<number>;
  /** resolves when the line has been said (or was stopped) */
  ended: Promise<void>;
  pause(): void;
  resume(): void;
  stop(): void;
  /** ms into the line */
  position(): number;
  /** the audio element, for the tutor's lip-sync (null = captions-only / speechSynthesis) */
  audio?: HTMLAudioElement | null;
  /** TTS word timestamps if the provider returns them */
  words?: WordTiming[] | Promise<WordTiming[] | null> | null;
}

export interface InterruptRequest {
  question: string;
  /** "Yana tushuntir": a simpler answer to the same question */
  simpler: boolean;
  scriptId: string;
  skillId: string;
  /** the main step the learner stopped at (0-based) and how many there are */
  step: number;
  steps: number;
  stepId?: string;
  /** what the tutor was saying when interrupted */
  segment: string;
  /** what is on the board (ids + text), CLAUDE.md §3 */
  board: { id: string; op: string; text?: string; x: number; y: number }[];
  /** the last 6 turns */
  history: { role: "tutor" | "learner"; text: string }[];
  /**
   * Called with each answer step as it arrives (streaming): the runner starts playing the first one and loads the
   * voice of every one at once. The returned Step[] is still the whole answer; steps not passed here are played from it.
   */
  onStep?(step: Step): void;
}

export interface ConverseRequest {
  scriptId: string;
  skillId: string;
  stepId: string;
  state: ConverseState;
  transcript: string;
}

export interface Checkpoint {
  scriptId: string;
  skillId: string;
  /** the step to start at after a refresh */
  index: number;
  xp: number;
  at: number;
}

/** How a line is said. `keep` = a lesson-script or fixed line: its audio is stored forever (ttsUrl keep=1). */
export interface SpeakOpts {
  layer: Layer;
  emotion?: Emotion;
  stepId?: string;
  fromMs?: number;
  keep?: boolean;
}

export interface RunnerIO {
  /** Start saying a line now (TTS, or captions-only). `text` is already the TTS text (ttsText: ‘ → '). */
  speak(text: string, opts: SpeakOpts): RunnerSpeech;
  /**
   * Load a line's audio ahead (the runner asks for the NEXT line while the current one plays). Must request exactly
   * what speak(text, opts) will (StageLesson: player prefetchLine(text, tutorId, { emotion, keep })), so it plays at once.
   */
  prefetch?(text: string, opts: SpeakOpts): void;
  /** Drop the lines loaded ahead that were never said (StageLesson: player clearPrefetch). Called when the lesson ends / stops. */
  clearPrefetch?(): void;
  /**
   * Check an answer (mathjs locally / POST /api/answer). XP for the right sheet. `verdict`: the runner already decided
   * (a pronunciation ask, checkPronunciation): use it, only record the attempt.
   */
  check(step: AskStep, given: string, ctx: { misses: number; hintUsed: boolean; verdict?: boolean }): Promise<{ correct: boolean; xp?: number }>;
  /**
   * Say an English line (a `converse` step) in the English voice (StageLesson: Gemini, /api/english/say, cached); the
   * caption shows `en — uz`. Missing → the tutor's own voice reads `say` (the Uzbek-letters form).
   */
  speakEnglish?(line: TalkLine, opts: SpeakOpts): RunnerSpeech;
  /**
   * A conversation answer the script did not expect (hear() → "unclear"): the live AI, POST /api/converse (≤ 2
   * sentences, on topic, capped). Missing / failing → the scripted stuck path (hint + starters, then the model answer).
   */
  converse?(req: ConverseRequest): Promise<TurnResult>;
  /** Barge-in answer: POST /api/tutor { mode: "interrupt", format: "steps" } → Step[]. Missing → a polite line. */
  interrupt?(req: InterruptRequest): Promise<Step[]>;
  /** One-shot events for the screens (captions, ask, answer result, hint, check, done…). */
  emit?(ev: RunnerEvent): void;
  /** Resume point after a refresh (null = lesson finished, forget it). */
  save?(cp: Checkpoint | null): void;
  /** Answer → spoken form ("5/6" → "oltidan besh"), for "To'g'ri javob: …". Default: as written. */
  spokenAnswer?(answer: string): string;
  sleep?(ms: number): Promise<void>;
}

export type RunnerEvent =
  | { type: "step"; index: number; step: Step }
  | { type: "caption"; text: string; layer: Layer; words: WordTiming[]; durationMs: number; fromMs: number }
  | { type: "ask"; stepId: string; text: string; mode: AnswerMode; choices?: string[]; prompt?: string }
  /** `misconception`: the named distractor the wrong answer matched (script v4.1) — report it to To2-plans */
  | { type: "answer"; stepId: string; given: string; correct: boolean; xp: number; misses: number; misconception?: string }
  | { type: "hint"; stepId: string; text: string | null; misses: number; canShowAnswer: boolean }
  | { type: "reveal"; stepId: string; answer: string }
  | { type: "listening" }
  | { type: "thinking"; question: string }
  | { type: "check"; text: string }
  | { type: "noteCleared" }
  /** a live answer needed the room: "main" = the lesson's work was wiped (comes back on "Davom et"), "all" = everything */
  | { type: "answerWipe"; wipe: "main" | "all" }
  /** the lesson's work is back on the board after an answer that had wiped it */
  | { type: "boardRestored" }
  | { type: "restart" }
  /** a pronunciation ask was checked: the heard words, coloured (right / close / missing) */
  | { type: "pronounce"; stepId: string; check: PronCheck }
  /** a `converse` step: started, one turn done (its source), finished (the recap) */
  | { type: "converse"; stepId: string; phase: "start" | "turn" | "done"; source?: TurnResult["source"]; starters?: string[]; recap?: Recap }
  | { type: "done"; xp: number; right: number; asked: number }
  | { type: "error"; where: string; message: string }
  /** show the v4 AIErrorScreen ("Ustoz eshitmadi"): `state().error` holds the same object until retry / dismiss */
  | { type: "aiError"; error: RunnerError };

// ── state ────────────────────────────────────────────────────────────────────────────────────────────────────────

export type Activity = "idle" | "speaking" | "writing" | "waiting" | "listening" | "thinking";

export interface RunnerState {
  /** player.ts status: idle · speaking · awaiting · paused · listening · thinking · answering · checking · done */
  status: PlayerStatus;
  /** what the tutor is doing right now (label next to the tutor) */
  activity: Activity;
  index: number;
  total: number;
  /**
   * The voice of the current line: "loading" (asked for, not audible yet — the tutor waits, no mouth, no chalk),
   * "playing" (real playback or captions-only started: talking + chalk run now), "idle" (between lines).
   */
  voice?: "idle" | "loading" | "playing";
  /** the line being said; `fromMs` > 0 when it resumed mid-line after a barge-in (karaoke starts there) */
  caption: { text: string; layer: Layer; words: WordTiming[]; durationMs: number; fromMs: number } | null;
  ask: { step: AskStep; mode: AnswerMode; misses: number; hint: string | null; canShowAnswer: boolean } | null;
  /** waiting for run.next() after a right answer (opts.confirmRight) */
  awaitingNext: boolean;
  /** the tutor asked «Tayyormisan?»: waiting for the learner's run.next() (opts.confirmReady) */
  awaitingReady?: boolean;
  /** 1 = an interruption answer is playing / being asked about */
  depth: 0 | 1;
  /** soft pause (exit dialog, app hidden) */
  held: boolean;
  calm: boolean;
  xp: number;
  combo: number;
  right: number;
  asked: number;
  /** the tutor couldn't hear / answer: show the AIErrorScreen until retry() / dismissError() (null / absent = none) */
  error?: RunnerError | null;
}

/**
 * Why the tutor couldn't go on (→ AIErrorScreen):
 * - "stt-failed"       /api/stt failed (the screen reports it with reportError)
 * - "stt-timeout"      /api/stt gave no answer within the client limit (src/lib/audio/transcribe.ts)
 * - "stt-busy"         /api/stt said "too many requests" (429)
 * - "empty-transcript" the mic heard nothing usable (reported by the screen)
 * - "llm-timeout"      the answer took too long (interruptVia: no step within 34 s, or the stream silent for 20 s)
 * - "offline"          no network
 * - "llm-failed"       the server answered with an error / a broken stream with nothing in it
 */
export type RunnerErrorReason = "stt-failed" | "stt-timeout" | "stt-busy" | "empty-transcript" | "llm-timeout" | "offline" | "llm-failed";

export interface RunnerError {
  reason: RunnerErrorReason;
  /** "question" = a barge-in question (mic / typed); "answer" = a spoken answer to an open ask */
  context: "question" | "answer";
  /** the question that was sent (LLM errors): retry() sends it again */
  question?: string;
  simpler?: boolean;
  /** the primary button: "speak" = open the mic again ("Qaytadan gapir"); "again" = send the same question again */
  retry: "speak" | "again";
}

/** Map a thrown error to a reason (fetch / stream / abort). `online` defaults to navigator.onLine. */
export function classifyError(e: unknown, online: boolean = typeof navigator === "undefined" ? true : navigator.onLine !== false): RunnerErrorReason {
  const err = e as { name?: string; message?: string } | null;
  const name = err?.name ?? "";
  const msg = String(err?.message ?? e ?? "");
  if (!online) return "offline";
  if (name === "AbortError" || name === "TimeoutError" || /time ?out|timed out/i.test(msg)) return "llm-timeout";
  if (name === "TypeError" && /fetch|network|load failed/i.test(msg)) return "offline";
  if (/network|offline|failed to fetch/i.test(msg)) return "offline";
  return "llm-failed";
}

export interface RunnerOptions {
  /** start at this step (resume after refresh) */
  from?: number;
  /**
   * The learner's tutor: `{tutor}` in every script / answer text becomes this display name (QA M2). Give `tutorName`
   * directly, or `tutorId` (→ src/config/characters.ts name, the same name warm-lessons.mjs uses). The script's own
   * `tutorId` is NEVER used for the name (QA B1): without either, {tutor} is the neutral "ustoz" (and a warning).
   */
  tutorName?: string;
  tutorId?: string;
  calm?: boolean;
  /** wait for run.next() ("Davom etish") after a right answer (default false: move on after `right` is said) */
  confirmRight?: boolean;
  /**
   * After a line that asks «Tayyormisan?» the lesson waits for run.next() («Tayyorman!») instead of carrying on
   * (tester, 14 Dec 2026: "it asks 'Are you ready?' then, without waiting even a second, 'Let's go!'"). Default false.
   */
  confirmReady?: boolean;
  /** misses before "Ko'rsatib ber" is offered (CLAUDE.md §10 rule 6: 2) */
  showAnswerAfter?: number;
  /** voice first, chalk this much later (CLAUDE.md §5b rule 6) */
  chalkLeadMs?: number;
  /**
   * Instant pre-voiced "I heard you" lines (src/lib/lesson/fillers.ts) for the tutor `tutorId` while an answer is being
   * written (default false; the lesson screen turns it on).
   */
  fillers?: boolean;
  /**
   * Teacher pace (the English lessons; owner, 12 Dec 2026: "not smooth like a human teaching, it has sudden cuts"):
   * a breath between two lines (beatBefore), and "Davom etish" never cuts the tutor's reaction to the child's answer —
   * he finishes the sentence, then the lesson moves on.
   */
  teacherPace?: boolean;
}

export interface RunResult {
  finished: boolean;
  xp: number;
  right: number;
  asked: number;
}

export interface LessonRun {
  /** resolves when the lesson finishes or is stopped */
  done: Promise<RunResult>;
  state(): RunnerState;
  subscribe(fn: () => void): () => void;
  /** a choice tile / typed answer / voice transcript for the open question */
  answer(given: string): void;
  /** "Ko'rsatib ber" (after 2 misses): the tutor says the answer, no XP */
  showAnswer(): void;
  /** "Davom etish" after a right answer (confirmRight) */
  next(): void;
  /** mic pressed / typing started: freeze voice + chalk, tutor turns to the learner. false = not now. */
  bargeIn(): boolean;
  /** mic released without a question: resume exactly where it froze */
  cancel(): void;
  /**
   * The mic opens for an ANSWER to the open question (no barge-in): voice + chalk freeze first, so the tutor's own
   * voice is never recorded. false = not now (no open question / held / not in the main lesson).
   */
  listenAnswer(): boolean;
  /** the answer mic closed without an answer (nothing heard, cancelled): voice + chalk go on where they froze */
  endListen(): void;
  /** the learner's question (STT text or typed) */
  question(text: string): Promise<void>;
  /** [Davom et] */
  continue(): void;
  /** [Yana tushuntir] */
  explainAgain(): Promise<void>;
  /**
   * The screen reports a voice failure: "stt-failed" or "empty-transcript" (also any reason it classified itself).
   * While listening (barge-in) it is a question error; while an ask is open, an answer error. Shows the AIErrorScreen.
   */
  reportError(reason: RunnerErrorReason): void;
  /** AIErrorScreen primary button: speak again (mic re-opens, the runner keeps listening) / send the same question again */
  retry(): Promise<void>;
  /**
   * Clear the error. Default ("Darsga qaytish"): a question error resumes the lesson, an answer error lets the tutor go
   * on. `{ resume: false }` ("Yozib so'rash"): only the error goes, the lesson stays frozen for a typed question /
   * answer (question() / answer() / cancel() / endListen() then carry on).
   */
  dismissError(opts?: { resume?: boolean }): void;
  pause(): void;
  resume(): void;
  skip(): void;
  replay(): void;
  setCalm(calm: boolean): void;
  stop(): void;
}

export const CHECK_LINE = "Tushunarli bo'ldimi? Davom etamizmi?";
export const NO_ANSWER_LINE = "Kechirasan, hozir javob bera olmadim. Savolingni yana bir bor ber.";
export const REVEAL_PREFIX = "To'g'ri javob:";
/** runner lines that are the same in every lesson: kept forever like script lines (keep) */
const FIXED_LINES = new Set<string>([CHECK_LINE, NO_ANSWER_LINE, ...ALL_FILLER_LINES]);
const BIG_GESTURES = new Set<GestureName>(["cheer", "celebrate", "wave"]);

// ── pure helpers (tested) ────────────────────────────────────────────────────────────────────────────────────────

/** Karaoke word timings proportional to word length; punctuation adds a short pause. Fills 95 % of the line. */
export function wordTimings(text: string, durationMs: number): WordTiming[] {
  const words = text.split(/\s+/).filter(Boolean);
  if (!words.length || durationMs <= 0) return words.map((w) => ({ word: w, start: 0, end: 0 }));
  const weight = (w: string) => w.replace(/[^\p{L}\p{N}']/gu, "").length + 2 + (/[,;:]$/.test(w) ? 2 : /[.!?…]$/.test(w) ? 4 : 0);
  const ws = words.map(weight);
  const total = ws.reduce((a, b) => a + b, 0);
  const unit = (durationMs * 0.95) / total;
  let t = 0;
  return words.map((w, i) => {
    const start = t;
    t += ws[i] * unit;
    return { word: w, start: Math.round(start), end: Math.round(t) };
  });
}

/**
 * Per-command writing time for chalk drawn while a line is spoken (CLAUDE.md §3): commands share the audio in
 * proportion to their weight (natural hand time if known), never faster than the hand; `pause` keeps its ms.
 */
export function chalkSchedule(cmds: readonly BoardCommand[], audioMs: number, natural?: (c: BoardCommand) => number, leadMs = LEAD_MS): number[] {
  const w = cmds.map((c) => (c.op === "pause" ? 0 : natural ? natural(c) : commandWeight(c)));
  const pauses = cmds.reduce((a, c) => a + (c.op === "pause" ? c.ms : 0), 0);
  const W = w.reduce((a, b) => a + b, 0);
  const budget = Math.max(0, audioMs * 0.95 - leadMs - pauses);
  return cmds.map((c, i) => {
    if (c.op === "pause") return c.ms;
    if (W <= 0) return 0;
    const share = (budget * w[i]) / W;
    return natural ? Math.max(natural(c), share) : Math.max(250, share);
  });
}

/**
 * After a step's chalk, the tutor stays at the board only if the line has less than this left (wall ms) and the next
 * step writes too: a walk aside and back takes ~2 s, so a shorter rest is not worth it (he would turn round and come
 * straight back).
 */
export const STAY_AT_BOARD_MS = 1500;

/** teacher pace: the breath between two spoken lines (a teacher never starts the next sentence the instant one ends) */
export const BEAT_MS = 600;
/** teacher pace: before a line that wipes the board, so the wipe never lands on the end of the last thought */
export const WIPE_BEAT_MS = 900;
/** teacher pace: after a question the tutor asks in passing (no answer tiles): time to think about it */
export const THINK_BEAT_MS = 1800;

/** the line asks the learner whether they are ready: «Tayyormisan?» / «tayyormiz?» */
const READY_QUESTION = /(^|[^\p{L}])tayyormi(san|siz)?\s*\?/iu;
export function asksReady(step: Step | undefined): boolean {
  return !!step && (step.kind === "say" || step.kind === "write") && READY_QUESTION.test(step.text ?? "");
}

/** teacher pace: the pause before step `i` (0 = none: the first step, after a pause step, or a silent write) */
export function beatBefore(steps: readonly Step[], i: number): number {
  const st = steps[i];
  const prev = steps[i - 1];
  if (!st || !prev || st.kind === "pause" || prev.kind === "pause") return 0;
  const speaks = st.kind === "ask" || st.kind === "converse" || !!st.text?.trim();
  if (!speaks) return 0; // an answer's silent chalk follows the reaction straight away
  if ((prev.kind === "say" || prev.kind === "write") && !asksReady(prev) && /\?\s*$/.test(prev.text ?? "")) return THINK_BEAT_MS;
  const wipes = (st.kind === "say" || st.kind === "write") && (st.chalk ?? []).some(isWipe);
  return wipes ? WIPE_BEAT_MS : BEAT_MS;
}

/**
 * Wall ms of a line still to be said: its length (`dur`, line ms) minus where it is now, at the rate the line has
 * actually played since `elapsed` ms ago (speed / slow voice change the rate; the runner is not told it).
 */
export function voiceLeftMs(sp: Pick<RunnerSpeech, "position">, playing: boolean, dur: number, fromMs: number, elapsed: number): number {
  if (!playing) return 0;
  const pos = sp.position();
  const rate = elapsed > 200 && pos > fromMs ? (pos - fromMs) / elapsed : 1;
  return Math.max(0, (dur - pos) / Math.max(0.25, rate));
}

/** Chalk of a step on the main layer (say/write). */
export function chalkOf(step: Step): BoardCommand[] {
  return step.kind === "say" ? (step.chalk ?? []) : step.kind === "write" ? step.chalk : [];
}

/** The main board as it is before `index` (resume after refresh, replay). */
export function stateBeforeStep(script: LessonScript, index: number, base: BoardState = emptyBoard()): BoardState {
  let s = base;
  for (const step of script.steps.slice(0, Math.max(0, index))) for (const c of chalkOf(step)) s = applyCommand(s, c, "main");
  return s;
}

/** Where to start after a refresh: a saved index for the same script, clamped; anything else → 0. */
export function resumeIndex(script: LessonScript, cp: Checkpoint | null | undefined, now = Date.now(), maxAgeMs = 6 * 3600_000): number {
  if (!cp || cp.scriptId !== script.id || now - cp.at > maxAgeMs) return 0;
  return Math.max(0, Math.min(Math.floor(cp.index), script.steps.length - 1));
}

/** localStorage-backed checkpoints (inject any Storage-like object). */
export function checkpointStore(storage: Pick<Storage, "getItem" | "setItem" | "removeItem">, prefix = "to2:lesson:") {
  return {
    load(scriptId: string): Checkpoint | null {
      try {
        const raw = storage.getItem(prefix + scriptId);
        const cp = raw ? (JSON.parse(raw) as Checkpoint) : null;
        return cp && typeof cp.index === "number" ? cp : null;
      } catch {
        return null;
      }
    },
    save(scriptId: string, cp: Checkpoint | null) {
      try {
        if (cp) storage.setItem(prefix + scriptId, JSON.stringify(cp));
        else storage.removeItem(prefix + scriptId);
      } catch {
        /* storage full / private mode: no resume, never a crash */
      }
    },
  };
}

// ── control flow ─────────────────────────────────────────────────────────────────────────────────────────────────

/** The step was taken away (barge-in question, skip, replay, restart): the loop decides what runs next. */
class Aborted extends Error {
  constructor() {
    super("aborted");
  }
}
class Stopped extends Error {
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

/** `skip`: «O‘tkazib yuborish» on a pronunciation ask, or leaving a conversation early */
type AnswerInput = { kind: "answer"; text: string } | { kind: "show" } | { kind: "skip" } | { kind: "abort" };

/**
 * The steps of one interruption answer as they stream in: the runner plays step 1 while step 2 is still being written.
 * `settled` resolves at the first step, or when the answer ends / fails without one.
 */
export class StepFeed {
  private items: Step[] = [];
  private pos = 0;
  private closed = false;
  private wakeW: Waiter<void> = waiter();
  private settleW: Waiter<void> = waiter();
  error: unknown = null;
  readonly settled = this.settleW.promise;
  /** steps received so far */
  get count() {
    return this.items.length;
  }
  get done() {
    return this.closed;
  }
  /** the steps that have arrived but not been taken yet */
  ahead(): readonly Step[] {
    return this.items.slice(this.pos);
  }
  push(s: Step) {
    if (this.closed) return;
    this.items.push(s);
    this.settleW.resolve();
    this.poke();
  }
  /** the whole answer is in: `all` (in order) adds the steps that never came through push */
  end(all: readonly Step[] = []) {
    for (const s of all.slice(this.items.length)) this.push(s);
    this.closed = true;
    this.settleW.resolve();
    this.poke();
  }
  fail(e: unknown) {
    this.error = e;
    this.closed = true;
    this.settleW.resolve();
    this.poke();
  }
  /** the next step, or null once the answer is over */
  async next(): Promise<Step | null> {
    for (;;) {
      if (this.pos < this.items.length) return this.items[this.pos++];
      if (this.closed) return null;
      await this.wakeW.promise;
    }
  }
  private poke() {
    const w = this.wakeW;
    this.wakeW = waiter();
    w.resolve();
  }
}

const MAIN_STATUSES: PlayerStatus[] = ["speaking", "awaiting", "idle"];

/** the board's wipe-out animation (BoardInk / boardSurface WIPE_MS): an answer waits for it before writing */
export const ANSWER_WIPE_MS = 520;

class Runner<P> implements LessonRun {
  readonly done: Promise<RunResult>;
  private s: RunnerState;
  private player: PlayerState = initialPlayer;
  /**
   * The lesson's own board work while a live answer has it wiped (no room beside it for the answer): put back on
   * "Davom et" (board monitor, 7 Dec 2026 — answers are written on the main board, lib/board/answerPlace.ts).
   */
  private answerStash: BoardEl[] | null = null;
  /** "Davom et" after a wiped board: the answer wipes out, then the lesson's work comes back; the lesson waits */
  private boardComingBack = false;
  private subs = new Set<() => void>();
  private stopped = false;
  /** main-step generation: bumping it aborts the step that is running */
  private gen = 0;
  /** interruption-answer generation */
  private agen = 0;
  private idx: number;
  /** chalk commands of a main step already on the board (exact resume) */
  private chalkDone = new Map<number, number>();
  private misses = new Map<number, number>();
  /** the chalk command being drawn (awaited before a step is re-entered) */
  private inflight: Promise<unknown> = Promise.resolve();
  private speech: RunnerSpeech | null = null;
  private atBoard = false;
  /** the tutor is in board mode (writeStart sent, no writeEnd yet): kept across two written lines in a row */
  private boardMode = false;
  /**
   * drawAll runs in progress. A question's answer can start its orange chalk while the main step's chalk in flight is
   * still finishing: only the LAST one to finish ends the board mode and steps aside (else he walked off mid-answer).
   */
  private drawing = 0;
  /** the step-aside walk in progress (the lesson's end waits for it: he celebrates beside the board, not on it) */
  private aside: Promise<void> = Promise.resolve();
  private answerW: Waiter<AnswerInput> | null = null;
  /** an answer given while the question was being (re)opened: used as soon as it is */
  private pendingAnswer: AnswerInput | null = null;
  /** bumped by skip / replay / restart: chalk finishing after that doesn't move the step's cursor */
  private chalkEpoch = 0;
  private nextW: Waiter<void> | null = null;
  private checkW: Waiter<"continue" | "abort"> | null = null;
  /** wakes the loop when the lesson may go on (barge-in over, resumed) */
  private wake: Waiter<void> = waiter();
  private history: { role: "tutor" | "learner"; text: string }[] = [];
  private lastQuestion = "";
  /** the main line that was interrupted (sent as context) */
  private mainLine = "";
  /** the main line being said, and where to pick it up after an interruption (exact resume) */
  private mainSpeech: { sp: RunnerSpeech; i: number; text: string } | null = null;
  private resumeAt: { i: number; text: string; ms: number } | null = null;
  /** status before a barge-in that happened inside an interruption answer */
  private preBarge: PlayerStatus = "idle";
  /** listenAnswer(): voice + chalk frozen while the mic records an answer; the activity to go back to */
  private micHold: Activity | null = null;
  /** bumped when the learner answers: the background talk() (question / feedback + hint) stops as a whole */
  private talkGen = 0;
  /** fillers said so far (they rotate) */
  private fillerK = 0;
  /** the answer (agen) the think pose belongs to (0 = none) */
  private pondering = 0;
  /** the answer (agen) whose first line is about to be / being voiced: the think pose stops once it plays */
  private answerVoicing = 0;
  private readonly sleep: (ms: number) => Promise<void>;
  private readonly lead: number;
  private readonly tutorName: string;

  constructor(
    private script: LessonScript,
    private stage: RunnerStage<P>,
    private io: RunnerIO,
    private opts: RunnerOptions,
  ) {
    // {tutor} → the learner's tutor name, once, so captions, events, hints and TTS all see the filled text
    const known = opts.tutorName ?? (opts.tutorId ? tutorDisplayName(opts.tutorId) : null);
    if (!known && hasTutorToken(script)) console.warn(`[runner] ${script.id}: no tutorId given — {tutor} is said as "${NEUTRAL_TUTOR_NAME}"`);
    this.tutorName = known ?? NEUTRAL_TUTOR_NAME;
    this.script = script = scriptWithTutor(script, this.tutorName);
    this.idx = Math.max(0, Math.min(opts.from ?? 0, script.steps.length));
    this.sleep = io.sleep ?? ((ms) => new Promise((r) => setTimeout(r, ms)));
    this.lead = opts.chalkLeadMs ?? LEAD_MS;
    this.s = {
      status: "idle",
      activity: "idle",
      index: this.idx,
      total: script.steps.length,
      caption: null,
      ask: null,
      awaitingNext: false,
      depth: 0,
      held: false,
      calm: !!opts.calm,
      xp: 0,
      combo: 0,
      right: 0,
      asked: 0,
      error: null,
    };
    stage.tutor.setCalm(!!opts.calm);
    this.done = this.loop();
  }

  // ── store ──
  state = () => this.s;
  subscribe = (fn: () => void) => {
    this.subs.add(fn);
    return () => void this.subs.delete(fn);
  };
  private set(p: Partial<RunnerState>) {
    this.s = { ...this.s, ...p };
    this.subs.forEach((f) => f());
  }
  private fire(e: PlayerEvent) {
    this.player = transition(this.player, e);
    this.set({ status: this.player.status, depth: this.player.depth });
  }
  private emit(ev: RunnerEvent) {
    try {
      this.io.emit?.(ev);
    } catch (e) {
      console.warn("[runner] emit failed", e);
    }
  }
  private remember(role: "tutor" | "learner", text: string) {
    this.history.push({ role, text });
    if (this.history.length > 6) this.history.splice(0, this.history.length - 6);
  }

  // ── gates ──
  private inMain() {
    return MAIN_STATUSES.includes(this.player.status) && !this.s.held && !this.boardComingBack;
  }
  /** throws if the main step was taken away; waits while held / during a barge-in */
  private async gate(g: number) {
    for (;;) {
      if (this.stopped) throw new Stopped();
      if (g !== this.gen) throw new Aborted();
      if (this.inMain()) return;
      await this.wake.promise;
    }
  }
  /** gate for the interruption answer */
  private async agate(a: number) {
    for (;;) {
      if (this.stopped) throw new Stopped();
      if (a !== this.agen) throw new Aborted();
      if (!this.s.held && (this.player.status === "answering" || this.player.status === "checking")) return;
      if (this.player.status !== "paused" && this.player.status !== "listening" && !this.s.held) throw new Aborted();
      await this.wake.promise;
    }
  }
  private poke() {
    const w = this.wake;
    this.wake = waiter();
    w.resolve();
  }
  /** abort the running main step (its in-flight chalk still finishes, so the board stays consistent) */
  private abortMain() {
    this.gen++;
    this.answerW?.resolve({ kind: "abort" });
    this.answerW = null;
    this.pendingAnswer = null;
    this.nextW?.resolve();
    this.nextW = null;
    this.poke();
  }
  private freeze() {
    this.speech?.pause();
    this.stage.board.setPaused?.(true);
  }
  private thaw() {
    this.speech?.resume();
    this.stage.board.setPaused?.(false);
  }
  private hush() {
    this.speech?.stop();
    this.speech = null;
    this.stage.board.setPaused?.(false);
  }

  // ── loop ──
  private async loop(): Promise<RunResult> {
    const steps = this.script.steps;
    try {
      await this.restoreBoard(this.idx);
      this.fire({ type: "START" });
      let ran = false; // a step ran in this loop (no breath before the first one, or after a resume)
      while (this.idx < steps.length) {
        const g = this.gen;
        try {
          await this.gate(g);
          await this.inflight;
          await this.gate(g);
          if (this.opts.teacherPace && ran) {
            const beat = beatBefore(steps, this.idx);
            if (beat) {
              await this.sleep(beat);
              await this.gate(g);
            }
          }
          const i = this.idx;
          this.set({ index: i, ask: null, awaitingNext: false, awaitingReady: false });
          this.emit({ type: "step", index: i, step: steps[i] });
          this.io.save?.({ scriptId: this.script.id, skillId: this.script.skillId, index: i, xp: this.s.xp, at: Date.now() });
          await this.runStep(i, g);
          if (this.opts.confirmReady && asksReady(steps[i])) await this.waitReady(g);
          ran = true;
          if (g === this.gen) {
            this.idx = i + 1;
            this.chalkDone.delete(i);
            this.misses.delete(i);
          }
        } catch (e) {
          if (e instanceof Stopped) throw e;
          if (e instanceof Aborted) continue; // whoever aborted set idx / chalk; the gate waits for the barge-in to end
          // a broken step never dead-ends the lesson
          console.warn("[runner] step failed", e);
          this.emit({ type: "error", where: `step ${this.idx}`, message: (e as Error).message });
          if (g === this.gen) this.idx++;
        }
      }
      await this.toFront();
      await Promise.race([this.aside, this.sleep(3500)]); // a walk is ≤ 3 s; never hold the end on a stuck one
      this.stage.tutor.event("idle");
      void this.stage.tutor.gesture(this.s.calm ? "nod" : "celebrate").catch(() => {});
      this.fire({ type: "FINISH" });
      this.set({ index: steps.length, activity: "idle", ask: null, caption: null });
      this.io.save?.(null);
      this.io.clearPrefetch?.();
      this.emit({ type: "done", xp: this.s.xp, right: this.s.right, asked: this.s.asked });
      return { finished: true, xp: this.s.xp, right: this.s.right, asked: this.s.asked };
    } catch (e) {
      if (!(e instanceof Stopped)) throw e;
      return { finished: false, xp: this.s.xp, right: this.s.right, asked: this.s.asked };
    }
  }

  /** rebuild the board up to step `index` instantly (resume after refresh / replay) */
  private async restoreBoard(index: number) {
    const { board } = this.stage;
    if (index <= 0) return;
    if (board.setState) {
      board.setState(stateBeforeStep(this.script, index));
      return;
    }
    for (const step of this.script.steps.slice(0, index)) for (const c of chalkOf(step)) if (c.op !== "pause") await board.run(c, { ms: 0 });
  }

  private async runStep(i: number, g: number) {
    const step = this.script.steps[i];
    this.prefetchAfter(i); // the next line loads while this one plays
    switch (step.kind) {
      case "say": {
        const chalk = step.chalk ?? [];
        if (!chalk.length) {
          // he steps aside as the line starts (the walk overlaps the voice, it never delays it)
          void this.toFront();
          this.stage.tutor.lookAt(step.look ?? "learner");
        }
        if (step.cue && this.stage.tutor.cue) void this.stage.tutor.cue(step.cue, step.gesture).catch(() => {});
        else if (step.gesture) this.gesture(step.gesture);
        await this.speakWithChalk(step.text, chalk, "main", g, i, step.emotion, step.id);
        return;
      }
      case "write":
        await this.speakWithChalk(step.text, step.chalk, "main", g, i, undefined, step.id);
        return;
      case "pause":
        await this.sleep(step.ms);
        await this.gate(g);
        return;
      case "ask":
        return this.ask(step, i, g);
      case "converse":
        return this.converse(step, g);
    }
  }

  /** «Tayyormisan?» was said: nothing moves until the learner taps «Tayyorman!» (next()), or the step is taken away */
  private async waitReady(g: number) {
    await this.gate(g);
    const w = (this.nextW = waiter<void>());
    this.set({ awaitingReady: true, activity: "waiting" });
    await w.promise;
    if (this.nextW === w) this.nextW = null;
    this.set({ awaitingReady: false });
    await this.gate(g);
  }

  private gesture(name: GestureName) {
    if (this.s.calm && BIG_GESTURES.has(name)) name = "nod";
    void this.stage.tutor.gesture(name).catch(() => {});
  }

  // ── speaking + chalk ──

  /** Start a line; resolves with its duration once the voice has started (or 0 if it ended first). */
  private beginLine(
    text: string,
    layer: Layer,
    emotion?: Emotion,
    stepId?: string,
    fromMs = 0,
    remember = true,
    voice?: () => RunnerSpeech,
  ): { sp: RunnerSpeech; started: Promise<number> } {
    const { tutor } = this.stage;
    // the voice gets the TTS text (‘ → ', one cache entry per line); the caption below keeps the original.
    // `voice`: another voice for this caption (an English line of a conversation)
    const sp = voice ? voice() : this.io.speak(ttsText(text), this.speakOpts(text, layer, emotion, stepId, fromMs));
    this.speech = sp;
    if (layer === "main") this.mainLine = text;
    if (!fromMs && remember) this.remember("tutor", text);
    this.set({ caption: { text, layer, words: [], durationMs: 0, fromMs }, voice: "loading" });
    const started = (async () => {
      const dur = await Promise.race([sp.started, sp.ended.then(() => 0)]);
      // the tutor starts talking on REAL playback (or captions-only start), not when the line was asked for:
      // mouth, gestures and voice stay together (the voice-lag fix)
      if (this.speech === sp && dur > 0) {
        this.set({ voice: "playing" });
        tutor.event("speakStart");
        void tutor.say(text, sp.audio ?? null).catch(() => {});
      }
      let words: WordTiming[] | null = null;
      try {
        words = (await sp.words) ?? null;
      } catch {
        words = null;
      }
      const w = words?.length ? words : wordTimings(text, dur);
      if (this.speech === sp) {
        this.set({ caption: { text, layer, words: w, durationMs: dur, fromMs } });
        this.emit({ type: "caption", text, layer, words: w, durationMs: dur, fromMs });
      }
      return dur;
    })();
    void sp.ended.then(() => {
      tutor.event("speakEnd");
      if (this.speech === sp) {
        this.speech = null;
        this.set({ voice: "idle" });
      }
    });
    return { sp, started };
  }

  /** speak / prefetch options for a line: script (main) lines and the fixed lines are kept forever */
  private speakOpts(text: string, layer: Layer, emotion?: Emotion, stepId?: string, fromMs = 0): SpeakOpts {
    const keep = layer === "main" || FIXED_LINES.has(text);
    return { layer, ...(emotion ? { emotion } : {}), ...(stepId ? { stepId } : {}), ...(fromMs > 0 ? { fromMs } : {}), keep };
  }

  /** ask for a line's audio ahead, with exactly the text + options speak() will use */
  private prefetch(text: string | undefined, layer: Layer, emotion?: Emotion, stepId?: string) {
    if (!text || !this.io.prefetch) return;
    try {
      const { fromMs: _f, ...opts } = this.speakOpts(text, layer, emotion, stepId);
      this.io.prefetch(ttsText(text), opts);
    } catch (e) {
      console.warn("[runner] prefetch failed", e);
    }
  }

  /** The first line the lesson will say after step `i` (skipping pauses and silent writes), loaded ahead. */
  private prefetchAfter(i: number) {
    for (let k = i + 1; k < this.script.steps.length; k++) {
      const st = this.script.steps[k];
      if (st.kind === "say") return this.prefetch(st.text, "main", st.emotion, st.id);
      if (st.kind === "write" && st.text) return this.prefetch(st.text, "main", undefined, st.id);
      if (st.kind === "ask") return this.prefetch(st.text, "main", "encouraging", st.id);
      if (st.kind === "converse") return this.prefetch(st.intro, "main", "happy", st.id);
    }
  }

  /**
   * Say `text` (optional) while drawing `chalk` from the first command not yet on the board. Used for main say/write
   * steps (g = main generation, i = step index) and for note answers (layer "note", i = -1).
   */
  private async speakWithChalk(
    text: string | undefined,
    chalk: readonly BoardCommand[],
    layer: Layer,
    g: number,
    i: number,
    emotion?: Emotion,
    stepId?: string,
    gate: (g: number) => Promise<void> = (x) => this.gate(x),
  ) {
    const from = i >= 0 ? (this.chalkDone.get(i) ?? 0) : 0;
    const todo = chalk.slice(from);
    await gate(g);
    if (!text) {
      if (!todo.length) return;
      this.set({ activity: "writing" });
      const ms = todo.map((c) => (c.op === "pause" ? c.ms : (this.stage.board.durationMs?.(c, layer) ?? 0)));
      await this.drawAll(todo, ms, layer, g, i, from, gate, () => 0);
      return;
    }
    this.set({ activity: todo.length ? "writing" : "speaking" });
    if (todo.length) this.stage.tutor.lookAt("board");
    // after an interruption the same line picks up at the word where it stopped
    const r = i >= 0 ? this.resumeAt : null;
    if (i >= 0) this.resumeAt = null;
    const fromMs = r && r.i === i && r.text === text ? r.ms : 0;
    const { sp, started } = this.beginLine(text, layer, emotion, stepId, fromMs);
    if (i >= 0 && layer === "main") this.mainSpeech = { sp, i, text };
    if (!todo.length) {
      await sp.ended;
      await gate(g);
      return;
    }
    // voice first; writing time ≈ speaking time; don't wait long for a slow TTS start
    const natural = this.stage.board.durationMs ? (c: BoardCommand) => this.stage.board.durationMs!(c, layer) : undefined;
    const fallbackMs = todo.reduce((a, c) => a + (natural ? natural(c) : commandWeight(c) * 600), 0) + this.lead;
    // chalk starts with the REAL voice (+ lead), not before it; the player resolves `started` within its own start
    // timeout (captions-only after 13 s), so this cap only guards a broken io
    const dur = await Promise.race([started, this.sleep(16_000).then(() => fallbackMs + fromMs)]);
    const voiceT0 = Date.now();
    await this.sleep(this.lead);
    await gate(g);
    const ms = chalkSchedule(todo, Math.max(0, dur - fromMs), natural, this.lead);
    await Promise.all([sp.ended, this.drawAll(todo, ms, layer, g, i, from, gate, () => voiceLeftMs(sp, this.speech === sp, dur, fromMs, Date.now() - voiceT0))]);
    await gate(g);
  }

  /**
   * A step's chalk, with the tutor at the board. When it is done he steps aside at once (toFront: a spot clear of the
   * chalk, facing the learner) while the rest of the line is said — everything without chalk happens from there. He
   * stays at the board only when the next line writes straight away (the voice is nearly over and the next main step
   * has chalk): stepping away and back would cost two walks and show nothing new. `voiceLeft` = wall ms of the line
   * still to say.
   */
  private async drawAll(
    cmds: readonly BoardCommand[],
    ms: number[],
    layer: Layer,
    g: number,
    i: number,
    from: number,
    gate: (g: number) => Promise<void>,
    voiceLeft: () => number = () => 0,
  ) {
    const { tutor } = this.stage;
    const epoch = this.chalkEpoch;
    // only chalk that draws takes him to the board (an erase / highlight alone is done from where he stands)
    const draws = cmds.some(isDraw);
    if (draws) {
      tutor.event("writeStart");
      this.boardMode = true;
    }
    this.drawing++;
    let finished = false;
    try {
      for (let k = 0; k < cmds.length; k++) {
        await gate(g);
        const c = cmds[k];
        if (c.op === "pause") {
          await this.sleep(c.ms);
          continue;
        }
        const p = this.drawOne(c, layer, ms[k]).then(() => {
          if (i >= 0 && epoch === this.chalkEpoch) this.chalkDone.set(i, Math.max(this.chalkDone.get(i) ?? 0, from + k + 1));
        });
        this.inflight = p.catch(() => {});
        await p;
      }
      finished = true;
    } finally {
      this.drawing--;
      const stay = this.drawing > 0 || (finished && layer === "main" && i >= 0 && this.atBoard && this.nextWrites(i) && voiceLeft() < STAY_AT_BOARD_MS);
      if (!stay && (draws || this.boardMode)) {
        this.boardMode = false;
        tutor.event("writeEnd");
        // aborted (a question, skip, replay): the chalk in flight is done, so he steps aside for what comes next
        if (!this.stopped) void this.toFront();
      }
    }
  }

  /** the next main step (pauses skipped) writes on the board */
  private nextWrites(i: number): boolean {
    for (let k = i + 1; k < this.script.steps.length; k++) {
      const st = this.script.steps[k];
      if (st.kind === "pause") continue;
      if (st.kind === "ask" || st.kind === "converse") return false;
      return (st.chalk ?? []).some(isDraw);
    }
    return false;
  }

  /** One chalk command: the stage's own write (walk + IK) or the §3 primitives. No camera moves (one framing). */
  private async drawOne(c: BoardCommand, layer: Layer, ms: number) {
    const st = this.stage;
    if (st.write) {
      this.atBoard = this.atBoard || isDraw(c);
      // ends: false — drawAll sends writeEnd itself after the step's last command (he stays at the board in between)
      await st.write(c, { layer, ms: ms > 0 ? ms : undefined, ends: false });
      return;
    }
    if (!isDraw(c)) {
      await st.board.run(c, { layer });
      return;
    }
    if (!this.atBoard) {
      this.atBoard = true;
      await st.tutor.walkTo(st.spots.board);
    }
    const strokes = st.board.strokePath(c, layer).filter((s) => s.length > 1);
    const len = (s: { x: number; y: number }[]) => s.reduce((a, p, k) => (k ? a + Math.hypot(p.x - s[k - 1].x, p.y - s[k - 1].y) : 0), 0);
    const lens = strokes.map(len);
    const total = lens.reduce((a, b) => a + b, 0) || 1;
    const dur = ms > 0 ? ms : (st.board.durationMs?.(c, layer) ?? 600);
    const follow = (async () => {
      for (let k = 0; k < strokes.length; k++) {
        await st.tutor.write(
          strokes[k].map((p) => st.flatToWorld(p.x, p.y)),
          (dur * lens[k]) / total,
        );
        st.tutor.penUp();
      }
    })();
    await Promise.all([st.board.run(c, { layer, ms: ms > 0 ? ms : undefined }), follow]);
  }

  /**
   * Step aside: to a spot clear of the chalk (the stage picks it from what is written), facing the learner. Callers
   * don't wait for the walk: it starts with the line it is for. Never throws.
   */
  private async toFront() {
    const st = this.stage;
    if (this.boardMode) {
      this.boardMode = false;
      st.tutor.event("writeEnd");
    }
    if (!this.atBoard) return;
    this.atBoard = false;
    const walk = (async () => {
      try {
        if (st.toFront) await st.toFront();
        else await st.tutor.walkTo(st.spots.front);
      } catch (e) {
        console.warn("[runner] step aside failed", e);
      }
    })();
    this.aside = walk;
    await walk;
  }

  // ── ask ──

  private async ask(step: AskStep, i: number, g: number) {
    const { tutor } = this.stage;
    const mode = answerModeOf(step);
    // the walk back to the front (up to ~3 s) runs WITH the question: the answer UI and the question's voice don't wait
    void this.toFront().catch(() => {});
    await this.gate(g);
    tutor.lookAt("learner");
    tutor.event("askQuestion");
    let misses = this.misses.get(i) ?? 0;
    const canShow = () => misses >= (this.opts.showAnswerAfter ?? 2);
    // a pronunciation ask: the spoken answer is judged here (checkPronunciation + teacherMove), not by io's checker
    const item = step.pronounce ? pronItem(step.pronounce) : undefined;
    const tries: PronCheck[] = [];
    this.fire({ type: "ASK_REACHED" });
    this.set({ activity: "speaking", ask: { step, mode, misses, hint: null, canShowAnswer: canShow() } });
    this.emit({ type: "ask", stepId: step.id, text: step.text, mode, choices: step.expect.choices, prompt: step.expect.prompt });
    // the question is said with the answer UI already up: a quick learner may answer during it
    let talk = this.talk([step.text], g, "encouraging", step.id);
    // whatever the learner answers, the reply plays at once: right, the generic wrong line and the first hint
    this.prefetch(step.right, "main", "excited", step.id);
    this.prefetch(step.wrong, "main", "encouraging", step.id);
    this.prefetch(step.hints[0], "main", "encouraging", step.id);
    // a wrong pick says ITS distractor's feedback (script v4.1): those lines load ahead too
    for (const d of step.distractors ?? []) if (d.feedback) this.prefetch(d.feedback, "main", "encouraging", step.id);
    for (;;) {
      this.answerW = waiter<AnswerInput>();
      if (this.pendingAnswer) this.answerW.resolve(this.pendingAnswer);
      this.pendingAnswer = null;
      const input = await this.answerW.promise;
      this.answerW = null;
      await this.gate(g);
      // the learner answered: whatever the tutor was saying (the question, a feedback + hint) ends here, all of it
      this.talkGen++;
      this.speech?.stop();
      await talk;
      if (input.kind === "abort") throw new Aborted();
      if (input.kind === "skip" && item) {
        const mv = teacherMove(item, tries, true);
        this.set({ ask: null, combo: 0, asked: this.s.asked + 1 });
        this.fire({ type: "ANSWER_CORRECT" }); // back to "speaking": the lesson goes on
        await this.speakWithChalk(mv.lines[0], [], "main", g, -1, "encouraging", step.id);
        return;
      }
      if (input.kind === "show" || input.kind === "skip") {
        const ans = this.io.spokenAnswer?.(step.expect.answer) ?? step.expect.answer;
        this.emit({ type: "reveal", stepId: step.id, answer: step.expect.answer });
        this.set({ ask: null, combo: 0 });
        this.fire({ type: "ANSWER_CORRECT" }); // back to "speaking": the lesson goes on
        this.set({ asked: this.s.asked + 1 });
        await this.speakWithChalk(`${REVEAL_PREFIX} ${ans}.`, [], "main", g, -1, "encouraging", step.id);
        return;
      }
      this.remember("learner", input.text);
      this.set({ activity: "thinking" });
      let res: { correct: boolean; xp?: number };
      const heard = item ? checkPronunciation(item, input.text) : null;
      const move = item && heard ? (tries.push(heard), teacherMove(item, tries, false, i)) : null;
      if (heard) this.emit({ type: "pronounce", stepId: step.id, check: heard });
      try {
        res = await this.io.check(step, input.text, { misses, hintUsed: misses > 0, ...(move ? { verdict: move.move === "praise" } : {}) });
      } catch (e) {
        this.emit({ type: "error", where: "check", message: (e as Error).message });
        this.set({ activity: "waiting" });
        talk = Promise.resolve();
        continue;
      }
      await this.gate(g);
      if (res.correct) {
        const xp = res.xp ?? 0;
        tutor.event("answerRight");
        this.gesture(misses ? "thumbsUp" : "cheer");
        this.fire({ type: "ANSWER_CORRECT" });
        this.set({ ask: null, xp: this.s.xp + xp, combo: this.s.combo + 1, right: this.s.right + 1, asked: this.s.asked + 1 });
        this.emit({ type: "answer", stepId: step.id, given: input.text, correct: true, xp, misses });
        if (this.opts.confirmRight) {
          this.nextW = waiter();
          this.set({ awaitingNext: true });
          const said = this.talk([move?.move === "praise" ? move.lines[0] : step.right], g, "excited", step.id);
          await this.nextW.promise;
          this.nextW = null;
          this.set({ awaitingNext: false });
          // teacher pace: he finishes the reaction (it names what the child said) before the next idea starts
          if (!this.opts.teacherPace) this.speech?.stop();
          await said;
          await this.gate(g);
        } else {
          await this.speakWithChalk(move?.move === "praise" ? move.lines[0] : step.right, [], "main", g, -1, "excited", step.id);
        }
        return;
      }
      misses++;
      this.misses.set(i, misses);
      tutor.event("answerWrong");
      this.gesture("encourage");
      const hint = step.hints.length ? step.hints[Math.min(misses - 1, step.hints.length - 1)] : null;
      this.set({ combo: 0, activity: "speaking", ask: { step, mode, misses, hint, canShowAnswer: canShow() } });
      const misconception = distractorFor(step, input.text)?.misconception;
      this.emit({ type: "answer", stepId: step.id, given: input.text, correct: false, xp: 0, misses, ...(misconception ? { misconception } : {}) });
      this.emit({ type: "hint", stepId: step.id, text: hint, misses, canShowAnswer: canShow() });
      if (move && move.move === "model-and-move-on") {
        // two misses on a sound: the tutor says it slowly once more and the lesson goes on (no penalty)
        this.set({ ask: null, asked: this.s.asked + 1 });
        this.fire({ type: "ANSWER_CORRECT" });
        for (const line of move.lines) await this.speakWithChalk(line, [], "main", g, -1, "encouraging", step.id);
        return;
      }
      if (move) {
        // the teacher's move: "Juda yaqin! <fix this sound>", "Eshitmadim…", "Qani, birga aytamiz: bi."
        talk = this.talk(move.lines, g, "encouraging", step.id);
        continue;
      }
      // script v4.1: the matching distractor's feedback (why it's tempting + the fix), else the generic `wrong`
      const feedback = feedbackFor(step, input.text);
      talk = this.talk(hint ? [feedback, hint] : [feedback], g, "encouraging", step.id);
    }
  }

  // ── converse ──

  /**
   * A short real conversation in English (src/lib/lesson/converse.ts): the Uzbek intro, then turn by turn — the
   * question in the English voice, the learner answers by voice or typing (the answer UI shows starter phrases when
   * stuck), the script matches it (or, for an answer it did not expect, the live AI via io.converse), the tutor
   * reacts with the learner's own words. Ends with the recap + outro, or «O‘tkazib yuborish» (skip) → the outro.
   */
  private async converse(step: ConverseStep, g: number) {
    const { tutor } = this.stage;
    void this.toFront().catch(() => {});
    await this.gate(g);
    tutor.lookAt("learner");
    const start = startConverse(step);
    let state: ConverseState = start.state;
    this.emit({ type: "converse", stepId: step.id, phase: "start" });
    for (const t of step.turns) this.prefetch(t.hint_uz, "main", "encouraging", step.id);
    await this.speakWithChalk(start.uz, [], "main", g, -1, "happy", step.id);
    await this.sayEnglish(start.say, g, step.id);
    let starters: string[] = [];
    for (;;) {
      const turn = step.turns[state.turn];
      const ask = this.talkAsk(step, state.turn);
      const hint = starters.length ? starters.join(" · ") : null;
      this.fire({ type: "ASK_REACHED" });
      this.set({ activity: "waiting", ask: { step: ask, mode: "voice", misses: state.misses, hint, canShowAnswer: true } });
      this.emit({ type: "ask", stepId: ask.id, text: turn.ask.en, mode: "voice", prompt: ask.expect.prompt });
      if (hint) this.emit({ type: "hint", stepId: ask.id, text: hint, misses: state.misses, canShowAnswer: true });
      this.answerW = waiter<AnswerInput>();
      if (this.pendingAnswer) this.answerW.resolve(this.pendingAnswer);
      this.pendingAnswer = null;
      const input = await this.answerW.promise;
      this.answerW = null;
      await this.gate(g);
      if (input.kind === "abort") throw new Aborted();
      this.fire({ type: "ANSWER_CORRECT" }); // the player leaves "asking": the tutor talks again
      this.set({ ask: null });
      if (input.kind === "skip") {
        this.emit({ type: "converse", stepId: step.id, phase: "done" });
        await this.speakWithChalk(step.outro, [], "main", g, -1, "encouraging", step.id);
        return;
      }
      // "Javobni ko‘rsat" in a talk = "bilmayman": the stuck path (hint + starters, then the model answer)
      const said = input.kind === "show" ? "bilmayman" : input.text;
      this.remember("learner", said);
      this.set({ activity: "thinking" });
      let r: TurnResult;
      const live = this.io.converse && hear(turn, said).kind === "unclear";
      try {
        r = live
          ? await this.io.converse!({ scriptId: this.script.id, skillId: this.script.skillId, stepId: step.id, state, transcript: said })
          : await converseTurn(step, state, said);
      } catch (e) {
        this.emit({ type: "error", where: "converse", message: (e as Error).message });
        r = await converseTurn(step, state, said);
      }
      await this.gate(g);
      state = r.state;
      starters = r.starters ?? [];
      this.emit({ type: "converse", stepId: step.id, phase: "turn", source: r.source, ...(starters.length ? { starters } : {}) });
      if (r.lead_uz) await this.speakWithChalk(r.lead_uz, [], "main", g, -1, "encouraging", step.id);
      await this.sayEnglish(r.say, g, step.id);
      if (r.done) {
        this.emit({ type: "converse", stepId: step.id, phase: "done", ...(r.recap ? { recap: r.recap } : {}) });
        if (r.recap?.well) this.gesture("cheer");
        if (r.uz) await this.speakWithChalk(r.uz, [], "main", g, -1, "excited", step.id);
        return;
      }
    }
  }

  /** the answer UI's view of a conversation turn: a voice question, its model answer as "the answer" */
  private talkAsk(step: ConverseStep, k: number): AskStep {
    const turn = step.turns[k];
    return {
      kind: "ask",
      id: `${step.id}-${turn.id}`,
      text: turn.ask.en,
      expect: { kind: "phrase", answer: turn.model.en, prompt: "Inglizcha javob ber…" },
      hints: [],
      right: turn.react.en,
      wrong: turn.hint_uz,
      answerMode: "voice",
    };
  }

  /** English lines in the English voice (io.speakEnglish), caption "en — uz"; without it the tutor reads `say` */
  private async sayEnglish(lines: TalkLine[], g: number, stepId: string) {
    for (const l of lines) {
      await this.gate(g);
      const opts: SpeakOpts = { layer: "main", emotion: "happy", stepId, keep: true };
      const voice = this.io.speakEnglish ? () => this.io.speakEnglish!(l, opts) : () => this.io.speak(ttsText(l.say), opts);
      const { sp } = this.beginLine(l.uz && l.uz !== l.en ? `${l.en} — ${l.uz}` : l.en, "main", "happy", stepId, 0, true, voice);
      await sp.ended;
    }
  }

  /**
   * Say lines one after another in the background (an answer may cut them short: bumping talkGen ends the whole talk,
   * not just the line playing — a stopped feedback line never lets its hint start). Never throws.
   */
  private talk(lines: string[], g: number, emotion: Emotion, stepId: string): Promise<void> {
    const t = ++this.talkGen;
    return (async () => {
      for (const line of lines) {
        await this.gate(g);
        if (t !== this.talkGen) return;
        const { sp } = this.beginLine(line, "main", emotion, stepId);
        await sp.ended;
        if (t !== this.talkGen) return;
      }
      if (g === this.gen && this.inMain()) this.set({ activity: "waiting" });
    })().catch(() => {});
  }

  // ── controls ──

  answer(given: string) {
    const t = given.trim();
    if (t && this.s.error?.context === "answer") this.set({ error: null });
    if (!t || !this.s.ask || !this.inMain()) return this.endListen();
    // the frozen line is never thawed (the ask loop stops whatever the tutor was saying as it takes the answer); the
    // board is let go now, so the reply's chalk can run
    if (this.micHold) {
      this.micHold = null;
      this.stage.board.setPaused?.(false);
    }
    if (this.answerW) this.answerW.resolve({ kind: "answer", text: t });
    else this.pendingAnswer = { kind: "answer", text: t };
  }
  showAnswer() {
    if (!this.s.ask?.canShowAnswer || !this.inMain()) return;
    if (this.answerW) this.answerW.resolve({ kind: "show" });
    else this.pendingAnswer = { kind: "show" };
  }
  next() {
    this.nextW?.resolve();
  }

  bargeIn(): boolean {
    if (this.stopped || this.s.held || !canBargeIn(this.player)) return false;
    this.preBarge = this.player.status;
    this.freeze();
    this.fire({ type: "BARGE_IN" });
    this.fire({ type: "LISTEN" });
    this.stage.tutor.event("idle");
    this.stage.tutor.lookAt("learner");
    this.set({ activity: "listening" });
    this.emit({ type: "listening" });
    // the filler for the question being asked loads now (while the learner speaks / types): it plays at once
    const f = this.opts.fillers ? fillerFor(this.opts.tutorId, this.fillerK) : null;
    if (f) this.prefetch(f, "note", FILLER_EMOTION, "filler");
    return true;
  }

  listenAnswer(): boolean {
    if (this.micHold) return true;
    if (this.stopped || this.s.held || !this.s.ask || this.s.awaitingNext || !this.inMain()) return false;
    this.micHold = this.s.activity === "listening" ? "waiting" : this.s.activity;
    this.freeze();
    this.set({ activity: "listening" });
    return true;
  }

  endListen() {
    const back = this.micHold;
    if (!back) return;
    this.micHold = null;
    if (this.stopped) return;
    if (!this.s.held) this.thaw();
    this.set({ activity: back });
  }

  cancel() {
    if (this.player.status !== "paused" && this.player.status !== "listening") return;
    if (this.player.depth === 1) {
      // the mic closed during an interruption answer: back to that answer (or its check), same resume point
      this.player = { status: this.preBarge, resumeTo: this.player.resumeTo, depth: 0 };
      this.set({ status: this.player.status, depth: 0 });
    } else this.fire({ type: "CANCEL" });
    this.thaw();
    this.set({ activity: this.s.ask ? "waiting" : "speaking" });
    this.poke();
  }

  async question(text: string) {
    const q = text.trim();
    if (this.stopped) return;
    if (this.s.error?.context === "question") this.set({ error: null });
    if (this.player.status !== "paused" && this.player.status !== "listening" && this.player.status !== "checking") {
      if (!this.bargeIn()) return;
    }
    if (!q) return this.cancel();
    this.remember("learner", q);
    if (isRestartRequest(q)) return this.restart();
    this.lastQuestion = q;
    await this.answerQuestion(q, false);
  }

  async explainAgain() {
    if (this.player.status !== "checking" || !this.lastQuestion) return;
    this.fire({ type: "EXPLAIN_AGAIN" });
    await this.answerQuestion(this.lastQuestion, true, true);
  }

  /**
   * The interruption: main step aborted (resumes at its chalk cursor), answer played on the note layer, then the check.
   * The answer STREAMS: its first step plays as soon as it arrives, and the voice of every step is loaded the moment it
   * arrives (in parallel), so the lines follow each other without a gap. Meanwhile the tutor holds a think pose, says
   * a short pre-voiced filler (opts.fillers), and the screen shows the thinking state.
   */
  private async answerQuestion(q: string, simpler: boolean, already = false) {
    // the main line stops here; its in-flight chalk command finishes so nothing is half-drawn
    this.agen++;
    const a = this.agen;
    this.checkW?.resolve("abort");
    const ms = this.mainSpeech && this.speech === this.mainSpeech.sp ? this.mainSpeech.sp.position() : -1;
    if (ms >= 0 && this.mainSpeech) {
      // back to the start of the word it stopped in
      const words = this.s.caption?.text === this.mainSpeech.text ? this.s.caption.words : [];
      const w = [...words].reverse().find((x) => x.start <= ms);
      this.resumeAt = { i: this.mainSpeech.i, text: this.mainSpeech.text, ms: Math.max(0, w ? w.start : ms - 300) };
    }
    this.hush();
    this.abortMain();
    if (!already) this.fire({ type: "QUESTION_SENT" });
    this.set({ activity: "thinking", ask: this.s.ask, caption: null });
    this.emit({ type: "thinking", question: q });
    // he answers from beside the board: once the chalk in flight is done, he steps aside while he thinks
    void this.inflight.then(() => {
      if (a === this.agen && !this.stopped && !this.drawing) void this.toFront().catch(() => {});
    });
    this.stage.tutor.lookAt("learner");
    void this.ponder(a);
    const i = Math.min(this.idx, this.script.steps.length - 1);
    const st = this.script.steps[i];
    const feed = new StepFeed();
    const take = (s: Step) => {
      if (a !== this.agen) return;
      // {tutor} filled once; the voice of this step starts loading NOW, while the earlier steps are still playing
      const [step] = stepsWithTutor([s], this.tutorName);
      this.prefetchAnswerStep(step);
      feed.push(step);
    };
    if (this.io.interrupt) {
      this.io
        .interrupt({
          question: q,
          simpler,
          scriptId: this.script.id,
          skillId: this.script.skillId,
          step: i,
          steps: this.script.steps.length,
          stepId: st && "id" in st ? st.id : undefined,
          segment: this.mainLine,
          board: describeBoard(this.stage.board.getState?.() ?? stateBeforeStep(this.script, i)),
          history: [...this.history],
          onStep: take,
        })
        .then(
          (all) => {
            for (const s of all.slice(feed.count)) take(s);
            feed.end();
          },
          (e) => feed.fail(e),
        );
    } else feed.end();
    // the filler (and, on a long wait, one wait line) — the answer plays after it, never over it
    const filler = this.opts.fillers ? this.fillerLines(a, feed) : Promise.resolve();
    await feed.settled;
    if (this.stopped || a !== this.agen) return;
    if (!feed.count && feed.error) {
      // no answer (timeout / offline / server error): back to listening with the AIErrorScreen, the lesson stays
      // stopped at its resume point; retry() sends the same question, dismissError() resumes the lesson
      const e = feed.error;
      this.pondering = 0; // the think pose ends
      await filler;
      if (this.stopped || a !== this.agen) return;
      this.emit({ type: "error", where: "interrupt", message: (e as Error)?.message ?? String(e) });
      this.player = { status: "listening", resumeTo: this.player.resumeTo, depth: this.player.depth };
      this.raise({ reason: classifyError(e), context: "question", question: q, simpler, retry: "again" });
      return;
    }
    if (feed.error) this.emit({ type: "error", where: "interrupt", message: (feed.error as Error)?.message ?? String(feed.error) });
    if (!feed.count) take({ kind: "say", id: "no-answer", text: NO_ANSWER_LINE, emotion: "encouraging" });
    this.fire({ type: "REPLY_READY" });
    this.prefetch(CHECK_LINE, "note", "encouraging", "check");
    try {
      await filler;
      await this.playAnswer(feed, a);
      await this.agate(a);
      this.fire({ type: "REPLY_END" });
      this.set({ activity: "speaking" });
      this.emit({ type: "check", text: CHECK_LINE });
      this.checkW = waiter();
      const { sp } = this.beginLine(CHECK_LINE, "note", "encouraging", "check");
      await sp.ended;
      if (a === this.agen && this.player.status === "checking") this.set({ activity: "waiting" });
    } catch (e) {
      if (!(e instanceof Aborted) && !(e instanceof Stopped)) throw e;
    } finally {
      if (this.pondering === a) this.pondering = 0;
    }
  }

  /** load an answer step's voice ahead, with exactly the text + options its speakWithChalk will use */
  private prefetchAnswerStep(step: Step) {
    if (step.kind === "pause" || step.kind === "converse") return;
    if (step.kind === "ask") return this.prefetch(step.text, "note", "encouraging", step.id);
    if (step.text) this.prefetch(step.text, "note", step.kind === "say" ? step.emotion : undefined, step.id);
  }

  /**
   * The think pose for the whole wait: "ponder" (hand at the chin) again and again until the answer's first line
   * plays (or the question is replaced / the lesson stops). A pose that returns at once (a stage without gestures,
   * tests) is not repeated.
   */
  private async ponder(a: number) {
    this.pondering = a;
    const live = () => a === this.pondering && a === this.agen && !this.stopped && !(this.answerVoicing === a && this.s.voice === "playing");
    for (let k = 0; k < 40 && live(); k++) {
      const t0 = Date.now();
      await this.stage.tutor.gesture("ponder").catch(() => {});
      if (Date.now() - t0 < 1000) return;
    }
  }

  /**
   * The filler: if no answer step came within FILLER_GRACE_MS (a cached / pinned answer plays at once without one),
   * the tutor says a short pre-voiced line; if there's still no answer after WAIT_LINE_AFTER_MS, one wait line.
   * A line whose voice doesn't start within FILLER_START_MS is dropped. Never throws.
   */
  private async fillerLines(a: number, feed: StepFeed): Promise<void> {
    const t0 = Date.now();
    const tutorId = this.opts.tutorId;
    try {
      await Promise.race([this.sleep(FILLER_GRACE_MS), feed.settled]);
      if (feed.count || feed.done || a !== this.agen || this.stopped) return;
      const line = fillerFor(tutorId, this.fillerK);
      if (!line) return;
      this.fillerK++;
      await this.sayAside(line, a);
      const left = WAIT_LINE_AFTER_MS - (Date.now() - t0);
      if (left > 0) await Promise.race([this.sleep(left), feed.settled]);
      if (feed.count || feed.done || a !== this.agen || this.stopped) return;
      const wait = waitLineFor(tutorId);
      if (wait) await this.sayAside(wait, a);
    } catch (e) {
      console.warn("[runner] filler failed", e);
    }
  }

  /** a filler line: said on the note layer, not part of the history sent to the LLM; the caption clears after it */
  private async sayAside(line: string, a: number) {
    const { sp, started } = this.beginLine(line, "note", FILLER_EMOTION, "filler", 0, false);
    const ok = await Promise.race([started.then((d) => d > 0), this.sleep(FILLER_START_MS).then(() => false)]);
    if (!ok) sp.stop();
    await sp.ended;
    if (a === this.agen && this.speech === sp) {
      this.speech = null;
      this.set({ caption: null, voice: "idle" });
    }
  }

  private async playAnswer(feed: StepFeed, a: number) {
    const gate = (x: number) => this.agate(x);
    let first = true;
    for (;;) {
      await this.agate(a);
      const step = await feed.next();
      if (!step) return;
      await this.agate(a);
      if (first) {
        first = false;
        // the think pose ends when this line's voice starts (a nod crossfades it away, with the voice)
        this.answerVoicing = a;
        this.gesture("nod");
      }
      if (step.kind === "pause") {
        await this.sleep(step.ms);
        continue;
      }
      if (step.kind === "converse") continue; // never part of a live answer
      if (step.kind === "ask") {
        // a question inside an answer is just said (the answer UI belongs to the main lesson)
        await this.speakWithChalk(step.text, [], "note", a, -1, "encouraging", step.id, gate);
        continue;
      }
      const raw = step.kind === "say" ? (step.chalk ?? []) : step.chalk;
      if (!raw.length) {
        void this.toFront();
        this.stage.tutor.lookAt("learner");
      }
      // the answer's later steps that have already arrived: the first one keeps room for them under it
      const chalk = await this.placeAnswer(raw, feed.ahead().map((x) => (x.kind === "say" ? (x.chalk ?? []) : x.kind === "write" ? x.chalk : [])));
      await this.agate(a);
      await this.speakWithChalk(step.text, chalk, "note", a, -1, step.kind === "say" ? step.emotion : undefined, step.id, gate);
    }
  }

  /**
   * An answer step's chalk goes on the MAIN board at its own size (never the old "Savolingiz" corner slate): beside
   * the lesson's work when there is room, else the lesson's work is wiped (and kept for "Davom et"), else the whole
   * board. A board without getState/setState (tests' minimal stages) writes the chalk as it came.
   */
  private async placeAnswer(chalk: readonly BoardCommand[], following: readonly (readonly BoardCommand[])[] = []): Promise<BoardCommand[]> {
    const b = this.stage.board;
    if (!b.getState || !b.setState || !chalk.some(isDraw)) return [...chalk];
    // the lesson's chalk that was in flight when the question came finishes first: it is part of what is kept aside
    await this.inflight;
    let st = b.getState();
    if (!st.notesOnBoard) b.setState((st = { ...st, notesOnBoard: true, side: undefined }));
    const r = placeAnswerChalk(chalk, st, following);
    if (r.wipe !== "none") {
      if (!this.answerStash) this.answerStash = st.els.filter((e) => e.layer === "main");
      b.setState({ ...st, els: r.wipe === "main" ? st.els.filter((e) => e.layer === "note") : [] });
      this.emit({ type: "answerWipe", wipe: r.wipe });
      await this.sleep(ANSWER_WIPE_MS);
    }
    return r.cmds;
  }

  /**
   * The answer leaves the board ("Davom et", the error screen's "back to the lesson"): it wipes out, and if the
   * lesson's work had to make room for it, that work comes back exactly as it was once the wipe is over. The lesson
   * itself waits for it (inMain), so its next chalk never lands on a board that is still being put back.
   */
  private clearAnswer() {
    const b = this.stage.board;
    const back = this.answerStash;
    this.answerStash = null;
    if (!b.getState || !b.setState) return;
    b.setState({ ...clearNotes(b.getState()), notesOnBoard: false });
    if (!back) return;
    this.boardComingBack = true;
    void this.sleep(ANSWER_WIPE_MS).then(() => {
      this.boardComingBack = false;
      if (!this.stopped && b.getState && b.setState) {
        const now = b.getState();
        b.setState({ ...now, els: [...back, ...now.els.filter((e) => !back.some((x) => x.key === e.key))] });
        this.emit({ type: "boardRestored" });
      }
      this.poke();
    });
  }

  private raise(error: RunnerError) {
    this.set({ error, status: this.player.status, depth: this.player.depth, activity: "idle" });
    this.emit({ type: "aiError", error });
  }

  reportError(reason: RunnerErrorReason) {
    if (this.stopped) return;
    const st = this.player.status;
    if (st === "paused" || st === "listening") this.raise({ reason, context: "question", retry: "speak" });
    else if ((st === "awaiting" || st === "speaking") && this.s.ask) {
      // an answer mic (listenAnswer) keeps the line frozen: "Darsga qaytish" lets the tutor go on from there
      if (!this.micHold) this.speech?.stop();
      this.raise({ reason, context: "answer", retry: "speak" });
    }
  }

  async retry() {
    const e = this.s.error;
    if (!e || this.stopped) return;
    this.set({ error: null, activity: e.context === "answer" ? (this.micHold ? "listening" : "waiting") : "listening" });
    // the question never got an answer: send it again (listening → thinking → answering)
    if (e.question) await this.answerQuestion(e.question, !!e.simpler);
  }

  dismissError(opts: { resume?: boolean } = {}) {
    const e = this.s.error;
    if (!e || this.stopped) return;
    this.set({ error: null });
    if (opts.resume === false) return; // typing instead: the lesson stays frozen until the typed text (or cancel)
    if (e.context === "answer") {
      if (this.micHold) return this.endListen();
      return this.set({ activity: "waiting" });
    }
    if (!e.question) return this.cancel(); // nothing was sent: resume exactly where it froze
    // the question was sent and the main step stopped at its resume point: go back to the lesson (like "Davom et")
    this.clearAnswer();
    this.player = { status: this.player.resumeTo ?? "speaking", resumeTo: null, depth: 0 };
    this.set({ status: this.player.status, depth: 0, activity: "speaking", caption: null });
    this.poke();
  }

  continue() {
    if (this.player.status !== "checking" && this.player.status !== "answering") return;
    this.agen++;
    this.hush();
    this.checkW?.resolve("continue");
    this.checkW = null;
    this.clearAnswer();
    this.emit({ type: "noteCleared" });
    this.fire({ type: "CONTINUE" });
    this.set({ activity: "speaking", caption: null });
    this.poke(); // the loop re-enters the interrupted step at its chalk cursor
  }

  /** "boshidan" / "doskani o'chir": the lesson starts over (never a note answer) */
  private async restart() {
    this.agen++;
    this.answerStash = null; // the board starts over: nothing of the old lesson comes back
    this.hush();
    this.idx = 0;
    this.chalkEpoch++;
    this.chalkDone.clear();
    this.misses.clear();
    this.abortMain();
    await this.inflight;
    this.resumeAt = null;
    await this.stage.board.clear();
    this.player = { status: "speaking", resumeTo: null, depth: 0 };
    this.set({ status: "speaking", depth: 0, ask: null, caption: null, combo: 0, activity: "speaking" });
    this.emit({ type: "restart" });
    this.poke();
  }

  pause() {
    if (this.s.held || this.stopped) return;
    this.freeze();
    this.set({ held: true });
  }
  resume() {
    if (!this.s.held || this.stopped) return;
    this.set({ held: false });
    // (an answer mic still open keeps the line frozen: endListen() / answer() decide)
    if (this.player.status !== "paused" && this.player.status !== "listening" && !this.micHold) this.thaw();
    this.poke();
  }

  skip() {
    if (this.stopped || !this.inMain() || this.idx >= this.script.steps.length) return;
    const i = this.idx;
    const step = this.script.steps[i];
    if (step.kind === "ask" || step.kind === "converse") {
      // skipping a question reveals the answer (no XP), never a silent pass; a pronunciation ask / a conversation is
      // left politely ("Mayli, buni keyinroq birga aytamiz.")
      const input: AnswerInput = step.kind === "converse" || step.pronounce ? { kind: "skip" } : { kind: "show" };
      if (this.answerW) this.answerW.resolve(input);
      else this.pendingAnswer = input;
      return;
    }
    this.hush();
    this.resumeAt = null;
    const b = this.stage.board;
    const rest = chalkOf(step).slice(this.chalkDone.get(i) ?? 0);
    this.idx = i + 1;
    this.chalkEpoch++;
    this.chalkDone.delete(i);
    this.abortMain();
    const finish = async () => {
      await this.inflight;
      if (b.getState && b.setState) b.setState(rest.reduce((s, c) => applyCommand(s, c, "main"), b.getState()));
      else for (const c of rest) if (c.op !== "pause") await b.run(c, { ms: 0 });
    };
    this.inflight = finish().catch(() => {});
  }

  replay() {
    if (this.stopped || !this.inMain() || this.idx >= this.script.steps.length) return;
    const i = this.idx;
    this.hush();
    this.resumeAt = null;
    this.chalkEpoch++;
    this.chalkDone.delete(i);
    this.abortMain();
    const b = this.stage.board;
    const restore = async () => {
      await this.inflight;
      if (b.setState) b.setState(stateBeforeStep(this.script, i));
    };
    this.inflight = restore().catch(() => {});
  }

  setCalm(calm: boolean) {
    this.stage.tutor.setCalm(calm);
    this.set({ calm });
  }

  stop() {
    if (this.stopped) return;
    this.stopped = true;
    try {
      this.io.clearPrefetch?.();
    } catch {
      /* never let cleanup break stop() */
    }
    this.agen++;
    this.hush();
    this.answerW?.resolve({ kind: "abort" });
    this.nextW?.resolve();
    this.checkW?.resolve("abort");
    this.poke();
  }
}

/** Play a lesson script on the stage. See the header for the API. */
export function runLesson<P>(script: LessonScript, stage: RunnerStage<P>, io: RunnerIO, opts: RunnerOptions = {}): LessonRun {
  return new Runner(script, stage, io, opts);
}
