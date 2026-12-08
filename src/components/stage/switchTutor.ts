// The tutor the classroom stage hands out: one stable object (the lesson runner keeps it for the whole lesson) that
// forwards to the 3D tutor — or to nobody, when "Faqat doska" (board only) is on or the 3D tutor isn't there yet.
// With nobody, every call is a no-op and every promise resolves at once. Switching away from a tutor also ends the
// waits already running on it (a walk, a gesture), so a lesson never hangs on a tutor whose frames stopped.
// No three.js at runtime: importing this does not pull the 3D chunk into a bundle.
import type { TutorController } from "@/lib/tutor/controller";

export interface SwitchTutor extends TutorController {
  /** where the calls go from now on (null = nobody) */
  use(t: TutorController | null): void;
  readonly current: TutorController | null;
}

/**
 * `offRoot` is what `root` reads while nobody is there: a plain stand-in with a position (gesture filters and the
 * stage's writing read `root.position`), never added to a scene.
 */
export function switchTutor(offRoot: TutorController["root"]): SwitchTutor {
  let cur: TutorController | null = null;
  let calm = false;
  let cut!: () => void;
  let cutP = new Promise<void>((r) => (cut = r));
  /** a wait on the current tutor, ended early when the tutor is switched */
  const bounded = (p: Promise<void>) => Promise.race([p.catch(() => {}), cutP]);
  const done = () => Promise.resolve();
  return {
    get root() {
      return cur ? cur.root : offRoot;
    },
    get current() {
      return cur;
    },
    use(t) {
      if (t === cur) return;
      cur = t;
      cut();
      cutP = new Promise<void>((r) => (cut = r));
      t?.setCalm(calm);
    },
    update: (dt) => cur?.update(dt),
    say: (text, audio, sync) => (cur ? bounded(cur.say(text, audio, sync)) : done()),
    lookAt: (target) => cur?.lookAt(target),
    gesture: (g) => (cur ? bounded(cur.gesture(g)) : done()),
    cue: (name, fallback) => (cur ? bounded(cur.cue ? cur.cue(name, fallback) : fallback ? cur.gesture(fallback) : done()) : done()),
    walkTo: (spot) => (cur ? bounded(cur.walkTo(spot)) : done()),
    write: (path, ms) => (cur ? bounded(cur.write(path, ms)) : done()),
    penUp: () => cur?.penUp(),
    event: (e) => cur?.event(e),
    setCalm: (c) => {
      calm = c;
      cur?.setCalm(c);
    },
    // the 3D stage owns and disposes its tutors
    dispose: () => {},
  };
}
