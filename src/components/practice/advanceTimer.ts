// The "Barakalla!" auto-advance of the practice screen as a small pausable timer. While the ✕ leave sheet is open the
// timer must not fire: the next question would be fetched behind the sheet and could land during navigation
// (To2-qa: the flow "quit mid-quiz" flake). pause() keeps the remaining time, resume() continues it, fire() runs it now
// ("Davom etish"), cancel() drops it (unmount / leaving). The callback runs at most once per start().

export interface AdvanceTimer {
  start(ms: number, fn: () => void): void;
  pause(): void;
  resume(): void;
  /** run the pending callback now (no-op when nothing is pending) */
  fire(): void;
  cancel(): void;
  readonly pending: boolean;
  readonly paused: boolean;
}

export function createAdvanceTimer(now: () => number = () => Date.now()): AdvanceTimer {
  let fn: (() => void) | null = null;
  let id: ReturnType<typeof setTimeout> | undefined;
  let due = 0; // when it fires (running)
  let left = 0; // what is left (paused)
  let paused = false;

  const clear = () => {
    clearTimeout(id);
    id = undefined;
  };
  const run = () => {
    const f = fn;
    fn = null;
    paused = false;
    clear();
    f?.();
  };
  const arm = (ms: number) => {
    clear();
    due = now() + ms;
    id = setTimeout(run, ms);
  };

  return {
    start(ms, f) {
      fn = f;
      paused = false;
      arm(ms);
    },
    pause() {
      if (!fn || paused) return;
      left = Math.max(0, due - now());
      paused = true;
      clear();
    },
    resume() {
      if (!fn || !paused) return;
      paused = false;
      arm(left);
    },
    fire: run,
    cancel() {
      fn = null;
      paused = false;
      clear();
    },
    get pending() {
      return fn !== null;
    },
    get paused() {
      return paused;
    },
  };
}
