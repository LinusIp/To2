// Blink scheduler: every 2.5–5 s (seeded), 110 ms closed, ~15 % quick double blinks, and a slow
// 260 ms blink while thinking. `force` blinks now (e.g. at the start of a turn: people blink when
// they turn their head). Pure state machine over a millisecond clock; no allocation per step.
import { type Rng, rand } from "./math";

export const BLINK_MS = 110;
export const LONG_BLINK_MS = 260;
export const DOUBLE_GAP_MS = 90;
export const DOUBLE_P = 0.15;
export const MIN_GAP_MS = 2500;
export const MAX_GAP_MS = 5000;

export interface BlinkState {
  next: number; // when the next blink starts (ms)
  until: number; // eyes closed until
  second: number; // start of the second blink of a double (0 = none)
  started: boolean;
}

export const newBlink = (): BlinkState => ({ next: 0, until: 0, second: 0, started: false });

export function forceBlink(b: BlinkState, now: number) {
  if (now >= b.until) b.next = now;
}

/** Advance to `now` (ms). Returns true while the eyes are closed. */
export function stepBlink(b: BlinkState, now: number, rng: Rng, thinking = false): boolean {
  if (!b.started) {
    b.started = true;
    b.next = now + 900 + rand(rng) * 2200; // first blink comes a little sooner
  }
  if (b.second && now >= b.second) {
    b.until = b.second + BLINK_MS * 0.8;
    b.second = 0;
  }
  if (now >= b.next) {
    const len = thinking ? LONG_BLINK_MS : BLINK_MS;
    b.until = now + len;
    b.second = !thinking && rand(rng) < DOUBLE_P ? now + len + DOUBLE_GAP_MS : 0;
    b.next = now + MIN_GAP_MS + rand(rng) * (MAX_GAP_MS - MIN_GAP_MS);
  }
  return now < b.until;
}
