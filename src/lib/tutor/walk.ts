// Locomotion maths: walk speed profile, stride ↔ speed tie (no foot sliding) and turns with
// anticipation. Pure functions; the controller holds the state.
import { clamp, easeInOutCubic, easeOutBack, lerp, smoothstep } from "./math";

/** Cruising speed in rig units/s (a rig is ≈ 750 units tall: ≈ 0.7 body heights per second). */
export const WALK_VMAX = 520;
/** time to reach cruising speed (and to stop): about two steps */
export const WALK_RAMP_S = 0.45;
export const LEG_AMP = 0.42; // max hip swing (rad, ≈ 24°)
export const ARM_AMP = 0.3; // arm counter-swing at full speed
export const MIN_WALK_S = 0.5;

/**
 * Speed profile: ease in over WALK_RAMP_S (smoothstep velocity: zero speed and zero acceleration at
 * the start), cruise at `vmax`, ease out the same way. Short walks never reach cruising speed.
 * Duration of a walk over `dist`:
 */
export function walkDuration(dist: number, vmax = WALK_VMAX): number {
  if (dist >= vmax * WALK_RAMP_S) return dist / vmax + WALK_RAMP_S;
  return Math.max(MIN_WALK_S, 2 * Math.sqrt((dist * WALK_RAMP_S) / vmax));
}
const rampOf = (dur: number) => Math.min(WALK_RAMP_S, dur / 2);
/** ∫ smoothstep from 0 to u */
const rampArea = (u: number) => u * u * u - (u * u * u * u) / 2;
/** fraction of the distance covered at time t (seconds) */
export function walkProgress(t: number, dur: number): number {
  if (t <= 0) return 0;
  if (t >= dur) return 1;
  const ta = rampOf(dur);
  const v = 1 / (dur - ta); // in "distance fractions" per time unit
  if (t < ta) return v * ta * rampArea(t / ta);
  if (t <= dur - ta) return v * ta * 0.5 + v * (t - ta);
  return 1 - v * ta * rampArea((dur - t) / ta);
}
/** speed (dist units per second) at time t (seconds) */
export function walkSpeed(t: number, dur: number, dist: number): number {
  if (t <= 0 || t >= dur) return 0;
  const ta = rampOf(dur);
  const v = dist / (dur - ta);
  if (t < ta) return v * smoothstep(t / ta);
  if (t <= dur - ta) return v;
  return v * smoothstep((dur - t) / ta);
}

/** Hip swing for a speed: short steps when slow, full steps at cruising speed. */
export const legAmpFor = (speed: number, vmax = WALK_VMAX) => LEG_AMP * clamp(0.35 + (0.65 * speed) / (vmax * 0.8), 0.35, 1);

/**
 * Body distance per half cycle (one step): the planted foot travels from +A to −A under the hip,
 * so the hip moves 2·h·sin(A). Phase advances π per step.
 */
export const stepLength = (hipH: number, amp: number) => 2 * hipH * Math.sin(Math.max(1e-3, amp));
/** Phase advance for a body move of `ds` units: tied to distance, never to time → feet don't slide. */
export const phaseAdvance = (ds: number, hipH: number, amp: number) => (Math.PI * ds) / stepLength(hipH, amp);

/** Vertical body bob during the walk: up when the legs cross (mid-stance), down at full stride. */
export const walkBob = (phase: number, amp: number, hipH: number) => hipH * (1 - Math.cos(amp)) * (Math.abs(Math.cos(phase)) - 0.5);

// ── turning ────────────────────────────────────────────────────────────────────────────────
export interface Turn {
  from: number;
  to: number;
  t: number; // s since start
  dur: number; // s
  calm: boolean;
}
export const newTurn = (): Turn => ({ from: 0, to: 0, t: 0, dur: 0, calm: false });
export const turnDuration = (delta: number) => 0.28 + 0.17 * Math.abs(delta);
/** share of the turn spent winding up the other way */
export const ANTICIPATION = 0.2;
/** how far it winds up, as a share of the turn (max ≈ 6°) */
export const WIND_UP = 0.06;

/** Yaw at the turn's current time: a small counter-turn first, then the turn with a soft overshoot. */
export function turnYaw(tr: Turn): number {
  if (tr.dur <= 0) return tr.to;
  const u = clamp(tr.t / tr.dur, 0, 1);
  const d = tr.to - tr.from;
  if (tr.calm) return tr.from + d * easeInOutCubic(u);
  const wind = clamp(Math.abs(d) * WIND_UP, 0, 0.1) * Math.sign(d);
  if (u < ANTICIPATION) return tr.from - wind * easeInOutCubic(u / ANTICIPATION);
  const v = (u - ANTICIPATION) / (1 - ANTICIPATION);
  return lerp(tr.from - wind, tr.to, easeOutBack(v, 0.9));
}
/** Body dip during a turn (weight drops as it pivots): 0..1. */
export const turnDip = (tr: Turn) => (tr.dur > 0 && !tr.calm ? Math.sin(Math.PI * clamp(tr.t / tr.dur, 0, 1)) : 0);
