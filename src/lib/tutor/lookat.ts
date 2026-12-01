// Look-at maths: target (in the tutor's local frame) → head yaw/pitch + a little body twist,
// with hard limits, plus "eye darts": the gaze settles on small, seeded offsets that change every
// 0.35–1.2 s, so a held look is never a dead stare. Pure functions over plain numbers.
import { DEG, type Rng, clamp, rand, randRange } from "./math";

export const YAW_MAX = 35 * DEG;
export const PITCH_MAX = 10 * DEG;
/** Lola's long hair is part of her head: keep her pitch AND roll within ±10° (README). */
export const LOLA_ROLL_MAX = 10 * DEG;
export const BODY_TWIST_MAX = 12 * DEG;
/** share of the yaw the body takes (the rest is the neck) */
export const BODY_SHARE = 0.3;

export interface LookOut {
  headYaw: number;
  headPitch: number; // + = looking up
  bodyTwist: number;
}

/**
 * Angles to look from `(hx,hy,hz)` (head pivot) at `(tx,ty,tz)`, both in the tutor's local frame
 * (+Z forward, +X to the tutor's left / screen-right when facing the learner, +Y up).
 * A target behind the tutor clamps to the nearest side.
 */
export function lookAngles(out: LookOut, hx: number, hy: number, hz: number, tx: number, ty: number, tz: number): LookOut {
  const dx = tx - hx;
  const dy = ty - hy;
  const dz = tz - hz;
  const yaw = Math.atan2(dx, dz); // 0 = straight ahead
  const horiz = Math.hypot(dx, dz);
  const pitch = Math.atan2(dy, Math.max(1e-6, horiz));
  const body = clamp(yaw * BODY_SHARE, -BODY_TWIST_MAX, BODY_TWIST_MAX);
  out.bodyTwist = body;
  out.headYaw = clamp(yaw - body, -YAW_MAX, YAW_MAX);
  out.headPitch = clamp(pitch, -PITCH_MAX, PITCH_MAX);
  return out;
}

export interface Gaze {
  yaw: number;
  pitch: number;
  next: number; // ms
}
export const newGaze = (): Gaze => ({ yaw: 0, pitch: 0, next: 0 });

/** Small saccade-like offsets (±2.5° yaw, ±1.2° pitch) held 350–1200 ms. Returns true when it jumped. */
export function stepGaze(g: Gaze, now: number, rng: Rng, scale = 1): boolean {
  if (now < g.next) return false;
  g.yaw = randRange(rng, -2.5, 2.5) * DEG * scale;
  g.pitch = randRange(rng, -1.2, 1.2) * DEG * scale;
  g.next = now + 350 + rand(rng) * 850;
  return true;
}
