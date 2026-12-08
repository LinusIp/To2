// The tutor moves WITH his voice: mouth, talk pose, the step's gesture and the chalk start when the sound really starts
// (the shared <audio> element's `playing` event → Speech.started), not when the line's TTS request goes out.
//
// The lesson runner (src/lib/lesson/runner.ts) calls tutor.event("speakStart") + tutor.say(text) right after io.speak,
// gives the voice 1.5 s and then starts the chalk. A cached line takes ~0.5–1.4 s to load and an uncached one several
// seconds: the mouth used to move over silence (a text envelope on its own timer) and the chalk wrote ahead of the
// voice. This sits between the runner and the stage:
//   - say / speakStart wait for the line's voice; then the mouth follows the PLAYING element (or the caption text when
//     the line went captions-only). While waiting the tutor idles with his mouth closed.
//   - gestures and answer reactions given just before a line (≤ GESTURE_WINDOW_MS) start with that line's voice.
//   - chalkGate (StageWriteOpts.chalkGate): the tutor may walk to the board, but the first stroke waits for the voice
//     (+ CHALK_LEAD_MS when it had to wait; the runner's own lead covers a voice that was already there).
//   - a paused line that resumes (app hidden, exit sheet) re-arms the mouth on the element's next `playing`.
// Never hangs: Speech.started resolves when the sound plays OR the line goes captions-only (player.ts: 13 s timeout,
// 204, errors, muted), and Speech.ended resolves when the line is stopped.
import type { GestureName, LessonEvent, TutorController } from "@/lib/tutor/controller";
import type { Speech } from "@/lib/audio/player";

/** a gesture / answer reaction this close before a line starts with that line's voice */
export const GESTURE_WINDOW_MS = 200;
/** chalk that had to wait for the voice starts this long after it (CLAUDE.md §5b rule 6: voice first, chalk 200–400 ms later) */
export const CHALK_LEAD_MS = 250;

/** what the lesson needs from a speech (player.ts Speech) */
export type SyncSpeech = Pick<Speech, "started" | "ended" | "pause" | "resume" | "stop" | "position" | "setRate"> & { readonly audio?: HTMLAudioElement | null };

interface Line {
  sp: SyncSpeech;
  /** true = the voice started (sound, or captions-only); false = the line ended first */
  start: Promise<boolean>;
  started: boolean;
  ended: boolean;
  /** the text the runner gave tutor.say for this line (re-armed on resume) */
  text: string | null;
}

type Reaction = { kind: "gesture"; name: GestureName } | { kind: "event"; name: LessonEvent } | { kind: "cue"; name: string; fallback?: GestureName };
interface Unbound {
  r: Reaction;
  done: () => void;
  timer: ReturnType<typeof setTimeout>;
}

export interface VoiceSync {
  /** the tutor for the runner (everything else passes straight through) */
  tutor: TutorController;
  /** register a new line (io.speak); returns the speech for the runner (resume re-arms the mouth) */
  line<S extends SyncSpeech>(sp: S): S;
  /** StageWriteOpts.chalkGate: resolves once the current line's voice has started (at once when none is pending) */
  chalkGate(): Promise<void>;
  /** the current line is waiting for its sound (dev / tests) */
  waiting(): boolean;
  dispose(): void;
}

/** reactions that belong to the next line's voice (a "think" while waiting for the AI never does) */
const DEFERRABLE_EVENTS = new Set<LessonEvent>(["answerRight", "answerWrong"]);

export function voiceSync(t: TutorController, opts: { windowMs?: number } = {}): VoiceSync {
  const windowMs = opts.windowMs ?? GESTURE_WINDOW_MS;
  let cur: Line | null = null;
  let unbound: Unbound[] = [];
  let disposed = false;
  const pending = () => (cur && !cur.started && !cur.ended ? cur : null);
  const live = (L: Line) => !disposed && cur === L && !L.ended;

  const play = (r: Reaction): Promise<void> => {
    if (r.kind === "gesture") return t.gesture(r.name).catch(() => {});
    if (r.kind === "cue") return (t.cue ? t.cue(r.name, r.fallback) : r.fallback ? t.gesture(r.fallback) : Promise.resolve()).catch(() => {});
    t.event(r.name);
    return Promise.resolve();
  };
  /** play `r` when line L's voice starts (dropped if the line ends first) */
  const withVoice = (L: Line, r: Reaction) => L.start.then((ok) => (ok && !disposed && !L.ended ? play(r) : undefined));
  /** a reaction: with the pending line's voice, or with the next line if one starts within the window, else now-ish */
  const react = (r: Reaction): Promise<void> => {
    const L = pending();
    if (L) return withVoice(L, r);
    return new Promise<void>((done) => {
      const u: Unbound = {
        r,
        done,
        timer: setTimeout(() => {
          unbound = unbound.filter((x) => x !== u);
          void play(r).then(done);
        }, windowMs),
      };
      unbound.push(u);
    });
  };

  /** mouth on: the playing element when this line has sound, else the caption text (captions-only) */
  const mouthOn = (L: Line) => {
    if (L.text == null || !live(L)) return Promise.resolve();
    return t.say(L.text, L.sp.audio ?? null).catch(() => {});
  };

  const tutor: TutorController = {
    get root() {
      return t.root;
    },
    update: (dt) => t.update(dt),
    say(text, audio) {
      const L = cur;
      if (!L || L.ended) return t.say(text, audio);
      L.text = text;
      return L.start.then((ok) => (ok ? mouthOn(L) : undefined));
    },
    lookAt: (target) => t.lookAt(target),
    // the think poses cover the wait for the AI / a voice: at once, never deferred to the next line
    gesture: (name) => (name === "think" || name === "ponder" ? t.gesture(name) : react({ kind: "gesture", name })),
    // a line's animation cue starts with its voice, like a gesture
    cue: (name, fallback) => react({ kind: "cue", name, fallback }),
    walkTo: (spot) => t.walkTo(spot),
    write: (path, ms) => t.write(path, ms),
    penUp: () => t.penUp(),
    event(e) {
      if (e === "speakStart") {
        const L = pending();
        // tutor.say (called right after) turns the talk pose on with the mouth; only a line without one needs this
        if (L) return void L.start.then((ok) => ok && live(L) && L.text == null && t.event("speakStart"));
      } else if (DEFERRABLE_EVENTS.has(e)) return void react({ kind: "event", name: e });
      t.event(e);
    },
    setCalm: (c) => t.setCalm(c),
    dispose: () => t.dispose(),
  };

  return {
    tutor,
    line(sp) {
      const L: Line = { sp, start: Promise.race([sp.started.then(() => true), sp.ended.then(() => false)]), started: false, ended: false, text: null };
      cur = L;
      void L.start.then((ok) => {
        if (ok) L.started = true;
        else L.ended = true;
      });
      void sp.ended.then(() => void (L.ended = true));
      // the reactions given just before this line start with its voice
      const mine = unbound;
      unbound = [];
      for (const u of mine) {
        clearTimeout(u.timer);
        void withVoice(L, u.r).then(u.done);
      }
      // resume (app back, exit sheet closed): the controller ended the mouth on `pause`; start it again with the sound
      const resume = sp.resume.bind(sp);
      return Object.assign(Object.create(sp) as typeof sp, {
        resume() {
          resume();
          if (!L.started || !live(L) || L.text == null) return;
          const a = sp.audio ?? null;
          if (!a) return void mouthOn(L); // captions-only: the text mouth goes on now
          if (!a.paused) return void mouthOn(L);
          a.addEventListener("playing", () => void mouthOn(L), { once: true });
        },
      });
    },
    chalkGate() {
      const L = pending();
      return L ? L.start.then((ok) => (ok ? new Promise<void>((r) => setTimeout(r, CHALK_LEAD_MS)) : undefined)) : Promise.resolve();
    },
    waiting: () => !!pending(),
    dispose() {
      disposed = true;
      for (const u of unbound) {
        clearTimeout(u.timer);
        u.done();
      }
      unbound = [];
    },
  };
}
