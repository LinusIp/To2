// Simple per-frame inputs for a tutor that isn't in the lesson (the picker hero, games): the same
// code fills the animator input for TutorHero (via TutorCanvas) and for createTutor().update().
// No three.js import here, so the hero's first bundle stays small.
import { mouth } from "@/lib/audio/lipsync";
import type { Speech } from "@/lib/audio/player";
import type { AnimInput, Emotion } from "./animator";

/** What a host passes every frame. All optional; counters: bump by 1 to trigger once. */
export interface SimpleInput {
  /** +1 → the tutor's praise move (Blokbek thumbs-up, Lola wave, Ziyo double jump) */
  praiseCount?: number;
  /** +1 → wave hello (any tutor) */
  waveCount?: number;
  /** the Speech playing THIS tutor's line (speak() in src/lib/audio/player): lip-sync while it plays */
  speaking?: Speech | null;
  emotion?: Emotion;
  listening?: boolean;
  thinking?: boolean;
}

/**
 * Lip-sync only while ONE given Speech plays: another tutor's line (or the lesson's) doesn't move this
 * mouth, and the mouth stops by itself when the Speech ends even if the host still passes it.
 */
export class SpeechGate {
  private cur: Speech | null = null;
  private done = false;
  set(s: Speech | null | undefined) {
    const next = s ?? null;
    if (next === this.cur) return;
    this.cur = next;
    this.done = false;
    if (next)
      void next.ended.then(
        () => {
          if (this.cur === next) this.done = true;
        },
        () => {
          if (this.cur === next) this.done = true;
        },
      );
  }
  /** this tutor's line is playing right now */
  get talking(): boolean {
    return this.cur !== null && !this.done && mouth.speaking;
  }
}

/** Fill the animator input from simple inputs (no chalk, no board). `restX`: where to stand (stage px). */
export function fillSimpleInput(inp: AnimInput, i: SimpleInput, talking: boolean, restX: number) {
  inp.talking = talking;
  inp.amp = talking ? mouth.amp : 0;
  inp.listening = !!i.listening;
  inp.thinking = !!i.thinking;
  inp.emotion = i.emotion ?? "neutral";
  inp.tipActive = false;
  inp.praiseCount = i.praiseCount ?? inp.praiseCount;
  inp.waveCount = i.waveCount ?? inp.waveCount;
  inp.restX = restX;
}
