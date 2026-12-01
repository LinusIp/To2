// Small, allocation-free math for the tutor runtime: easing, damped following, crossfades,
// seeded randomness and smooth 1D noise. Pure functions, unit-tested in tutor.test.ts.

export const DEG = Math.PI / 180;
/** Max frame step: after a hidden tab or a long GC pause the rig never jumps more than 1/30 s. */
export const MAX_DT = 1 / 30;

export const clamp = (x: number, lo: number, hi: number) => (x < lo ? lo : x > hi ? hi : x);
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
export const clampDt = (dt: number) => (dt > 0 ? (dt < MAX_DT ? dt : MAX_DT) : 0);

// ── easing (all map 0..1 → 0..1, clamped) ──────────────────────────────────────────────────
export const smoothstep = (t: number) => {
  const u = clamp(t, 0, 1);
  return u * u * (3 - 2 * u);
};
/** C2-continuous ease-in-out: zero velocity AND acceleration at both ends (walk speed profile). */
export const smootherstep = (t: number) => {
  const u = clamp(t, 0, 1);
  return u * u * u * (u * (u * 6 - 15) + 10);
};
/** derivative of smootherstep (peak 1.875 at t = 0.5) */
export const smootherstepD = (t: number) => {
  const u = clamp(t, 0, 1);
  return 30 * u * u * (u - 1) * (u - 1);
};
export const easeInOutCubic = (t: number) => {
  const u = clamp(t, 0, 1);
  return u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
};
export const easeOutCubic = (t: number) => 1 - Math.pow(1 - clamp(t, 0, 1), 3);
export const easeInCubic = (t: number) => {
  const u = clamp(t, 0, 1);
  return u * u * u;
};
export const easeInOutSine = (t: number) => -(Math.cos(Math.PI * clamp(t, 0, 1)) - 1) / 2;
/** ends past 1 and settles back: follow-through */
export const easeOutBack = (t: number, s = 1.4) => {
  const u = clamp(t, 0, 1) - 1;
  return 1 + (s + 1) * u * u * u + s * u * u;
};

export type EaseName = "linear" | "inOut" | "out" | "in" | "sine" | "back";
export function ease(name: EaseName, t: number): number {
  switch (name) {
    case "linear":
      return clamp(t, 0, 1);
    case "out":
      return easeOutCubic(t);
    case "in":
      return easeInCubic(t);
    case "sine":
      return easeInOutSine(t);
    case "back":
      return easeOutBack(t);
    default:
      return easeInOutCubic(t);
  }
}

/** Frame-rate independent exponential follow (never overshoots). */
export const follow = (x: number, target: number, k: number, dt: number) => x + (target - x) * (1 - Math.exp(-k * dt));

/**
 * Critically damped spring, exact closed-form step (stable for any dt; keeps velocity so a moving
 * target gives smooth acceleration). State in s[i] / v[i]: no allocation. k = angular freq (1/s).
 */
export function springStep(s: Float32Array | Float64Array, v: Float32Array | Float64Array, i: number, target: number, k: number, dt: number) {
  if (dt <= 0) return;
  const x0 = s[i] - target;
  const v0 = v[i];
  const e = Math.exp(-k * dt);
  const c = v0 + k * x0;
  s[i] = target + (x0 + c * dt) * e;
  v[i] = (v0 - c * k * dt) * e;
}

/** Fast-attack / slow-release envelope follower (time constants in ms). */
export function envelope(env: number, input: number, dtMs: number, attackMs: number, releaseMs: number): number {
  const tau = input > env ? attackMs : releaseMs;
  return env + (input - env) * (1 - Math.exp(-dtMs / Math.max(1, tau)));
}

/** Shortest signed angle from a to b (radians, −π..π). */
export function angleDelta(a: number, b: number): number {
  let d = (b - a) % (2 * Math.PI);
  if (d > Math.PI) d -= 2 * Math.PI;
  if (d < -Math.PI) d += 2 * Math.PI;
  return d;
}

// ── crossfade ──────────────────────────────────────────────────────────────────────────────
/**
 * An eased crossfade between two weights (e.g. 0 → 1 for a layer coming in). Restarting it mid-way
 * starts from the CURRENT value, so a quick back-and-forth never snaps.
 */
export interface Fade {
  from: number;
  to: number;
  t0: number;
  dur: number;
}
export const newFade = (v = 0): Fade => ({ from: v, to: v, t0: 0, dur: 0 });
export function fadeValue(f: Fade, now: number): number {
  if (f.dur <= 0 || now >= f.t0 + f.dur) return f.to;
  if (now <= f.t0) return f.from;
  return lerp(f.from, f.to, easeInOutCubic((now - f.t0) / f.dur));
}
/** Retarget a fade (no-op if it already heads there). Durations clamp to the 150–250 ms band unless `free`. */
export function fadeTo(f: Fade, to: number, now: number, durMs = 200, free = false) {
  if (f.to === to) return;
  f.from = fadeValue(f, now);
  f.to = to;
  f.t0 = now;
  f.dur = free ? durMs : clamp(durMs, 150, 250);
}

// ── seeded randomness ──────────────────────────────────────────────────────────────────────
/** mulberry32: tiny, fast, good enough for animation; state is one uint32. */
export interface Rng {
  s: number;
}
export const newRng = (seed: number): Rng => ({ s: seed >>> 0 || 0x9e3779b9 });
export function rand(r: Rng): number {
  r.s = (r.s + 0x6d2b79f5) | 0;
  let x = Math.imul(r.s ^ (r.s >>> 15), 1 | r.s);
  x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
  return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
}
export const randRange = (r: Rng, lo: number, hi: number) => lo + (hi - lo) * rand(r);

/** Stateless hash of (seed, i) → 0..1, for value noise. */
function hash01(seed: number, i: number): number {
  let x = Math.imul(i ^ 0x27d4eb2d, 0x165667b1) ^ seed;
  x = Math.imul(x ^ (x >>> 15), 0x85ebca6b);
  x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35);
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
}
/**
 * Smooth 1D value noise in −1..1 (smootherstep between seeded lattice values, plus a half-amplitude
 * octave). Never periodic, never repetitive, deterministic for a seed.
 */
export function noise1(seed: number, t: number): number {
  let sum = 0;
  let amp = 1;
  let freq = 1;
  for (let o = 0; o < 2; o++) {
    const x = t * freq;
    const i = Math.floor(x);
    const f = x - i;
    const a = hash01(seed + o * 1013, i) * 2 - 1;
    const b = hash01(seed + o * 1013, i + 1) * 2 - 1;
    sum += amp * lerp(a, b, smootherstep(f));
    amp *= 0.5;
    freq *= 2.03;
  }
  return sum / 1.5;
}
