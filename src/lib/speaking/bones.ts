// Bone driver for the skinned speaking tutor: semantic pose channels (src/lib/tutor/gestures.ts C, the
// same ones the board tutors and the speaking animator use) + finger poses + IK → bone rotations.
//
// Convention (matches tools/blender/speaking_buddy_poses.py): every bone gets a rotation W expressed
// about MODEL axes in the REST frame, applied in its parent's posed frame. So the posed model-space
// rotation is D(bone) = D(parent) · W(bone) (times its rest rotation), and the three.js local rotation is
//   L = R(parent)⁻¹ · W · R(parent) · restLocal        (R = rest rotation in the model frame).
// Model frame: y up, he faces +Z, his left = +X (P arm), his right = −X (W arm, holds the chalk).
//
// Per frame (no allocation):
//   1. FK from the channels: hips lift, spine (lean / twist / roll in thirds), neck + head, shoulders,
//      arms (the T-pose arm is first brought down 76°, then the channel rotations act like the hinged
//      tutors' shoulder / elbow hinges), legs (walk swing, side steps, knee dip), fingers.
//   2. Head look-at toward a model-space point (limited: yaw ±25°, pitch ±12°).
//   3. IK: the chalk arm reaches a model-space chalk-tip target (two bones + a hand aim that keeps the
//      chalk pointing into the board), or one arm aims at a point (present / point at the board).
//      Blended over FK by a weight (slerp per bone), so it fades in and out without a snap.
//   4. Palm roll: the hand rolls about the forearm so the palm faces a goal (wave → the learner).
//   5. Locals written to the bones; the face frames and lids shown.
//   6. v3 helper bones (only if the model has them, skeleton.ts SPEAK_HELPER_BONES), from the final pose: the upper
//      sleeve takes 40 % of the arm's twist, the forearm 50 % and the cuff 85 % of the hand's roll (the palm no longer
//      turns inside a still sleeve), elbow / knee caps take half the bend, the shoulder cap 35 % of the arm's swing,
//      the cuff 30 % of the wrist bend. Drawstrings hang (gravity) and sway, the hood and the jacket hem trail the body.
// With `dt` > 0 (set by the owner every frame; 0 in a still pose) the driver also adds time-based softness:
//   - overlap: the chest follows the lower spine and the head follows the neck a few frames later;
//   - wrist drag: the hand trails a fast forearm and settles with a small overshoot (not the chalk hand while it
//     writes, nor a pointing hand);
//   - follow-through on the drawstrings, hood and hem.
// The clavicle also lifts (and comes forward) when the arm goes high or reaches forward; the arm's own direction is
// kept, so a raised arm reads as a shoulder, not a hinge.
import * as THREE from "three";
import { C } from "@/lib/tutor/gestures";
import { H, HAND_N } from "./hands";
import { B, type SpeakSkeleton } from "./skeleton";
import { smoothstep, springStep } from "@/lib/tutor/math";

/** 0..1 smooth ramp of x between a and b */
const ramp = (a: number, b: number, x: number) => smoothstep((x - a) / (b - a));

const DEG = Math.PI / 180;
/** the T-pose arm is brought down this far (report: 75–78°; 90° would push the sleeve into the jacket) */
export const ARM_DOWN = 76 * DEG;
const HEAD_YAW_MAX = 25 * DEG;
const HEAD_PITCH_MAX = 12 * DEG;
/** hand roll limit (report: ±90° is clean) */
const ROLL_MAX = 95 * DEG;

/** overlap channels: the spine levels (lean, twist, roll) and the head (pitch, yaw, roll) */
const OVERLAP_CH = [C.lean, C.twist, C.roll] as const;
const HEAD_CH = [C.headPitch, C.headYaw, C.headRoll] as const;
/** head follow: frequency (1/s) and damping (< 1 = a small settle after a quick turn) */
const HEAD_K = 24;
const HEAD_ZETA = 0.75;

const X = new THREE.Vector3(1, 0, 0);
const Y = new THREE.Vector3(0, 1, 0);
const Z = new THREE.Vector3(0, 0, 1);

export interface ArmIK {
  /** 0..1 */
  w: number;
  /** model-space target: the chalk tip (write) or the point to aim at (aim) */
  target: THREE.Vector3;
}

export interface AimIK extends ArmIK {
  /** which arm: +1 = left (P), −1 = right (W) */
  side: 1 | -1;
  /** "present": open hand, arm ~80 % out; "point": straighter arm */
  kind: "present" | "point";
  /**
   * How far out the hand goes, 0..1 of the clip's reach (default 1). Less = the arm bends and the hand stays near
   * the body, still pointing the same way (the lesson's front spot: he presents the board without reaching over it).
   */
  reach?: number;
}

export interface WalkLegs {
  /** forward swing (rad) of each leg, knee bend (rad), side step (rad, + = away from the body), hip bob (px) */
  swingL: number;
  swingR: number;
  kneeL: number;
  kneeR: number;
  outL: number;
  outR: number;
  bob: number;
}

const q = () => new THREE.Quaternion();
const v = () => new THREE.Vector3();

export class BoneDriver {
  readonly sk: SpeakSkeleton;
  /** INPUTS (set every frame by the owner) */
  readonly pose: Float32Array;
  readonly handL = new Float32Array(HAND_N);
  readonly handR = new Float32Array(HAND_N);
  /** palm goals: [out, up, fwd, weight] per hand (out mirrored per side) */
  readonly palmL = new Float32Array(4);
  readonly palmR = new Float32Array(4);
  readonly write: ArmIK = { w: 0, target: v() };
  readonly aim: AimIK = { w: 0, target: v(), side: 1, kind: "present" };
  readonly look = { w: 0, target: v() };
  readonly legs: WalkLegs = { swingL: 0, swingR: 0, kneeL: 0, kneeR: 0, outL: 0, outR: 0, bob: 0 };
  mouth = -1;
  lids = false;
  /**
   * wrist bend per hand (rad): [flex (+ = palm side, like a wave's "flap"), deviation (+ = toward the thumb)].
   * Applied in the forearm's frame after the arm FK; the palm-roll pass then turns the bent hand.
   */
  readonly wristL = new Float32Array(2);
  readonly wristR = new Float32Array(2);
  /** seconds since the last update (the owner sets it every frame); 0 = a still pose: no lag, no follow-through */
  dt = 0;
  /** the root's acceleration in the model frame (px/s², the owner's estimate): the strings, hood and hem trail it */
  readonly inertia = v();

  /** OUTPUTS (v3 helpers, when the model has them): rotation W (as for the main bones) and model-space D, by name */
  readonly HW: Record<string, THREE.Quaternion> = {};
  readonly HD: Record<string, THREE.Quaternion> = {};
  readonly HP: Record<string, THREE.Vector3> = {};
  /** OUTPUTS: posed model-space rotations / positions per bone, chalk tip, IK error (px) */
  readonly W: THREE.Quaternion[];
  readonly D: THREE.Quaternion[];
  readonly P: THREE.Vector3[];
  readonly tip = v();
  ikErr = 0;

  private n: number;
  private restDir: THREE.Vector3[]; // rest direction of each limb bone (toward its child joint)
  private len = { arm: 0, fore: 0 };
  private downQ = { L: q(), R: q(), Linv: q(), Rinv: q() };
  // temps
  private e = new THREE.Euler();
  private t1 = q();
  private t2 = q();
  private t3 = q();
  private a = v();
  private b = v();
  private c = v();
  private d = v();
  private ikA = q();
  private ikF = q();
  private ikH = q();

  // bone indices
  private i = {
    hips: B("Hips"), spine: B("Spine"), spine1: B("Spine1"), spine2: B("Spine2"), neck: B("Neck"), head: B("Head"),
    shL: B("LeftShoulder"), armL: B("LeftArm"), foreL: B("LeftForeArm"), handL: B("LeftHand"),
    shR: B("RightShoulder"), armR: B("RightArm"), foreR: B("RightForeArm"), handR: B("RightHand"),
    upL: B("LeftUpLeg"), legL: B("LeftLeg"), footL: B("LeftFoot"),
    upR: B("RightUpLeg"), legR: B("RightLeg"), footR: B("RightFoot"),
  };
  private fingers: { L: number[][]; R: number[][] };

  constructor(sk: SpeakSkeleton, pose: Float32Array) {
    this.sk = sk;
    this.pose = pose;
    this.n = sk.bones.length;
    this.W = sk.bones.map(() => q());
    this.D = sk.bones.map(() => q());
    this.P = sk.bones.map((b) => b.restP.clone());
    const child = (i: number) => sk.bones.findIndex((b) => b.parent === i);
    this.restDir = sk.bones.map((b, i) => {
      const ci = child(i);
      return ci >= 0 ? new THREE.Vector3().subVectors(sk.bones[ci].restP, b.restP).normalize() : new THREE.Vector3(0, 1, 0);
    });
    const I = this.i;
    this.len.arm = sk.bones[I.foreR].restP.distanceTo(sk.bones[I.armR].restP);
    this.len.fore = sk.bones[I.handR].restP.distanceTo(sk.bones[I.foreR].restP);
    this.downQ.L.setFromAxisAngle(Z, -ARM_DOWN);
    this.downQ.R.setFromAxisAngle(Z, ARM_DOWN);
    this.downQ.Linv.copy(this.downQ.L).invert();
    this.downQ.Rinv.copy(this.downQ.R).invert();
    const fing = (s: string) => ["Thumb", "Index", "Middle", "Ring", "Pinky"].map((f) => [1, 2, 3].map((j) => B(`${s}Hand${f}${j}`)));
    this.fingers = { L: fing("Left"), R: fing("Right") };
    this.handL.fill(0);
    this.handR.fill(0);
    for (const [name, h] of Object.entries(sk.helpers)) {
      if (!h) continue;
      this.HW[name] = q();
      this.HD[name] = q();
      this.HP[name] = h.restP.clone();
    }
    this.hasHelpers = Object.keys(this.HW).length > 0;
  }
  readonly hasHelpers: boolean;

  get upperArmLen() {
    return this.len.arm;
  }
  get foreArmLen() {
    return this.len.fore;
  }
  /** model-space position of a bone (after the last update) */
  pos(name: string) {
    return this.P[B(name)];
  }

  /** Compute the pose and write it to the bones. */
  update() {
    this.fk();
    this.forward();
    if (this.look.w > 0) {
      this.lookAt();
      this.forward();
    }
    const wW = this.write.w;
    const aW = this.aim.w;
    if (aW > 0) {
      this.solveAim();
      this.forward();
    }
    // palm roll: not on a hand that is holding the chalk to the board or aiming
    this.palmRoll(1, this.palmL[3] * (this.aim.side === 1 ? 1 - aW * (this.aim.kind === "point" ? 1 : 0) : 1));
    this.palmRoll(-1, this.palmR[3] * (1 - wW) * (this.aim.side === -1 ? 1 - aW * (this.aim.kind === "point" ? 1 : 0) : 1));
    this.forward();
    if (this.dt > 0) {
      const pointing = this.aim.kind === "point" ? aW : 0;
      this.wristDrag(1, this.aim.side === 1 ? 1 - pointing : 1);
      this.wristDrag(-1, (1 - wW) * (this.aim.side === -1 ? 1 - pointing : 1));
      this.forward();
    }
    if (wW > 0) {
      this.solveWrite();
      this.forward();
    }
    this.tipNow(this.tip);
    this.ikErr = wW > 0.99 ? this.tip.distanceTo(this.write.target) : 0;
    if (this.hasHelpers) this.helpers();
    this.writeLocals();
    this.first = false;
  }
  private first = true;

  // ── 1. FK ────────────────────────────────────────────────────────────────────────────────
  private fk() {
    const p = this.pose;
    const W = this.W;
    const I = this.i;
    const e = this.e;
    for (let k = 0; k < this.n; k++) W[k].identity();
    // spine: a third each. With dt > 0 the upper spine runs a little behind the lower (overlap): the chest follows
    // the waist ≈ 60 ms later, the upper chest ≈ 120 ms; at rest they agree (critically damped, no overshoot).
    const ov = this.ov;
    const dt = this.first ? 0 : this.dt;
    for (let k = 0; k < 3; k++) {
      const cur = p[OVERLAP_CH[k]];
      if (dt > 0) {
        springStep(ov.s, ov.v, k, cur, 30, dt);
        springStep(ov.s, ov.v, k + 3, ov.s[k], 30, dt);
      } else {
        ov.s[k] = ov.s[k + 3] = cur;
        ov.v[k] = ov.v[k + 3] = 0;
      }
    }
    e.set(p[C.lean] / 3, p[C.twist] / 3, p[C.roll] / 3);
    W[I.spine].setFromEuler(e);
    e.set(ov.s[0] / 3, ov.s[1] / 3, ov.s[2] / 3);
    W[I.spine1].setFromEuler(e);
    e.set(ov.s[3] / 3, ov.s[4] / 3, ov.s[5] / 3);
    W[I.spine2].setFromEuler(e);
    // breathing (squash ≈ ±0.007): the chest lifts a hair and the shoulders rise with it
    const breathe = p[C.squash];
    W[I.spine2].multiply(this.t1.setFromAxisAngle(X, -breathe * 1.2));
    // head: 35 % neck, 65 % head; with dt > 0 the head trails the neck (≈ 70 ms) and settles with a slight overshoot
    for (let k = 0; k < 3; k++) {
      const cur = p[HEAD_CH[k]];
      if (dt > 0) {
        const x = ov.h[k];
        ov.hv[k] += (HEAD_K * HEAD_K * (cur - x) - 2 * HEAD_ZETA * HEAD_K * ov.hv[k]) * dt;
        ov.h[k] += ov.hv[k] * dt;
        if (Math.abs(ov.h[k] - cur) > 0.6) ov.h[k] = cur + Math.sign(ov.h[k] - cur) * 0.6;
      } else {
        ov.h[k] = cur;
        ov.hv[k] = 0;
      }
    }
    e.set(p[C.headPitch] * 0.35, p[C.headYaw] * 0.35, p[C.headRoll] * 0.35);
    W[I.neck].setFromEuler(e);
    e.set(ov.h[0] * 0.65, ov.h[1] * 0.65, ov.h[2] * 0.65);
    W[I.head].setFromEuler(e);
    // shoulders: a small lift with breathing and with a high arm (the clavicle follows the arm up)
    const liftL = breathe * 1.5 + 0.18 * Math.max(0, p[C.pOut] - 0.9);
    const liftR = breathe * 1.5 + 0.18 * Math.max(0, p[C.wOut] - 0.9);
    W[I.shL].setFromAxisAngle(Z, liftL);
    W[I.shR].setFromAxisAngle(Z, -liftR);
    this.armFK(1, p[C.pFwd], p[C.pOut], p[C.pElb], p[C.pElbIn]);
    this.armFK(-1, p[C.wFwd], p[C.wOut], p[C.wElb], p[C.wElbIn]);
    this.clavicle(1);
    this.clavicle(-1);
    // legs: channels + walk + a knee dip for a negative lift (feet stay on the floor)
    const lg = this.legs;
    const y = p[C.rootY] + lg.bob;
    // hip drop ≈ 96·a² for a thigh swing a (+ 2a at the knee); softened near 0 so a bob around 0 never kicks the knees
    const dip = y < 0 ? Math.min(0.6, Math.sqrt((2 * -y) / 192 + 0.0225) - 0.15) : 0;
    this.legFK(1, p[C.legL] + lg.swingL + dip, lg.kneeL + 2 * dip, p[C.legLOut] + lg.outL - p[C.roll] * 0.5);
    this.legFK(-1, p[C.legR] + lg.swingR + dip, lg.kneeR + 2 * dip, p[C.legROut] + lg.outR + p[C.roll] * 0.5);
    this.handFK(1, this.handL);
    this.handFK(-1, this.handR);
    this.wristFK(1, this.wristL);
    this.wristFK(-1, this.wristR);
  }

  /** wrist flex / deviation in the rest frame: the T-pose palm faces down (−Y), the thumb forward (+Z) */
  private wristFK(side: 1 | -1, w: Float32Array) {
    if (w[0] === 0 && w[1] === 0) return;
    const hand = side === 1 ? this.i.handL : this.i.handR;
    // flex: palm-ward = about −Z on the left hand, +Z on the right; deviation toward the thumb = about −Y·side
    this.e.set(0, -side * w[1], -side * w[0]);
    this.W[hand].multiply(this.t1.setFromEuler(this.e));
  }

  private armFK(side: 1 | -1, fwd: number, out: number, elb: number, elbIn: number) {
    const I = this.i;
    const down = side === 1 ? this.downQ.L : this.downQ.R;
    const downInv = side === 1 ? this.downQ.Linv : this.downQ.Rinv;
    const arm = side === 1 ? I.armL : I.armR;
    const fore = side === 1 ? I.foreL : I.foreR;
    // W(Arm) = R_shoulder · down   (the hinged tutors' shoulder hinge, in the body frame)
    this.e.set(-fwd, 0, side * out);
    this.W[arm].setFromEuler(this.e).multiply(down);
    // W(ForeArm) = down⁻¹ · R_elbow · down   →   D(ForeArm) = body · R_sh · R_el · down
    this.e.set(-elb, 0, side * elbIn);
    this.t1.setFromEuler(this.e);
    this.W[fore].copy(downInv).multiply(this.t1).multiply(down);
  }

  /**
   * The clavicle follows a high or forward arm: up to 15° of lift once the arm is above ≈ 80° from hanging, and up to
   * 9° forward when it reaches forward. The arm's direction is kept (W(arm) gets the inverse), so only the shoulder
   * joint moves: a raised arm grows out of a raised shoulder instead of hinging at a fixed one.
   */
  private clavicle(side: 1 | -1) {
    const I = this.i;
    const arm = side === 1 ? I.armL : I.armR;
    const sh = side === 1 ? I.shL : I.shR;
    const d = this.a.copy(this.restDir[arm]).applyQuaternion(this.W[arm]);
    const elev = Math.acos(THREE.MathUtils.clamp(-d.y, -1, 1));
    const lift = 0.26 * ramp(1.35, 2.5, elev);
    const fwd = 0.16 * Math.max(0, d.z) * ramp(0.5, 1.4, elev);
    if (lift < 1e-4 && fwd < 1e-4) return;
    this.e.set(0, -side * fwd, side * lift);
    this.t1.setFromEuler(this.e);
    // W(sh) · t, then t⁻¹ · W(arm): D(arm) = D(chest) · W(sh) · W(arm) is unchanged, the joint moves
    this.W[sh].multiply(this.t1);
    this.W[arm].premultiply(this.t1.invert());
  }

  /**
   * Wrist drag: the hand trails the forearm's rotation (a lag of ≈ 40 ms of its angular velocity, at most 20°) on an
   * under-damped spring, so it settles with a small overshoot after a fast move. Weight w (0 = off).
   */
  private wristDrag(side: 1 | -1, w: number) {
    const I = this.i;
    const fore = side === 1 ? I.foreL : I.foreR;
    const hand = side === 1 ? I.handL : I.handR;
    const st = side === 1 ? this.drag.L : this.drag.R;
    const dt = Math.min(this.dt, 1 / 20);
    // forearm angular velocity (model frame) from last frame's rotation
    const dq = this.t1.copy(this.D[fore]).multiply(this.t2.copy(st.prev).invert());
    if (dq.w < 0) dq.set(-dq.x, -dq.y, -dq.z, -dq.w);
    const sn = Math.hypot(dq.x, dq.y, dq.z);
    const ang = 2 * Math.atan2(sn, dq.w);
    const om = this.b.set(0, 0, 0);
    if (!st.init) {
      st.init = true;
    } else if (sn > 1e-6) {
      om.set(dq.x / sn, dq.y / sn, dq.z / sn).multiplyScalar(Math.min(ang / dt, 14));
    }
    st.prev.copy(this.D[fore]);
    // target lag = −c·ω (clamped), followed by an under-damped spring
    const tx = -0.04 * om.x;
    const ty = -0.04 * om.y;
    const tz = -0.04 * om.z;
    const k = 17;
    const z = 0.5;
    for (let c = 0; c < 3; c++) {
      const tgt = c === 0 ? tx : c === 1 ? ty : tz;
      st.v[c] += (k * k * (tgt - st.x[c]) - 2 * z * k * st.v[c]) * dt;
      st.x[c] += st.v[c] * dt;
    }
    const len = Math.hypot(st.x[0], st.x[1], st.x[2]);
    if (len > 0.35) for (let c = 0; c < 3; c++) st.x[c] *= 0.35 / len;
    if (w <= 0.001 || len < 1e-5) return;
    const l = Math.min(len, 0.35) * w;
    this.c.set(st.x[0], st.x[1], st.x[2]).normalize();
    // W(hand) = D(fore)⁻¹ · R(lag) · D(hand)
    this.t1.setFromAxisAngle(this.c, l).multiply(this.D[hand]);
    this.W[hand].copy(this.D[fore]).invert().multiply(this.t1);
  }
  private drag = {
    L: { prev: q(), init: false, x: new Float32Array(3), v: new Float32Array(3) },
    R: { prev: q(), init: false, x: new Float32Array(3), v: new Float32Array(3) },
  };
  /** overlap state: spine (lean, twist, roll) at two levels + velocities; head (pitch, yaw, roll) + velocities */
  private ov = { s: new Float32Array(6), v: new Float32Array(6), h: new Float32Array(3), hv: new Float32Array(3) };

  // ── 6. v3 helper bones ─────────────────────────────────────────────────────────────────────
  /** swing-twist: the twist angle of q about the unit axis a (both in the same frame), in (−π, π] */
  static twistAngle(qq: THREE.Quaternion, a: THREE.Vector3) {
    const d = qq.x * a.x + qq.y * a.y + qq.z * a.z;
    let t = 2 * Math.atan2(d, qq.w);
    if (t > Math.PI) t -= 2 * Math.PI;
    else if (t < -Math.PI) t += 2 * Math.PI;
    return t;
  }

  private helpers() {
    const I = this.i;
    const HW = this.HW;
    const dt = Math.min(this.dt, 1 / 20);
    const id = this.t3.identity();
    for (const side of [1, -1] as const) {
      const S = side === 1 ? "Left" : "Right";
      const arm = side === 1 ? I.armL : I.armR;
      const fore = side === 1 ? I.foreL : I.foreR;
      const hand = side === 1 ? I.handL : I.handR;
      const leg = side === 1 ? I.legL : I.legR;
      const rA = this.restDir[arm];
      const rF = this.restDir[fore];
      // upper arm: swing / twist about its rest direction
      const k = side === 1 ? 0 : 1;
      const tA = this.unwrap(k, BoneDriver.twistAngle(this.W[arm], rA));
      const swingA = this.t1.setFromAxisAngle(rA, -tA).premultiply(this.W[arm]); // W·twist⁻¹ (twist commutes with the axis)
      if (HW[S + "Deltoid"]) HW[S + "Deltoid"].copy(id).slerp(swingA, 0.35);
      if (HW[S + "ArmTwist"]) HW[S + "ArmTwist"].setFromAxisAngle(rA, -0.6 * tA);
      if (HW[S + "Elbow"]) HW[S + "Elbow"].copy(id).slerp(this.W[fore], 0.5);
      // hand: roll (about the forearm) and bend
      const tH = this.unwrap(2 + k, BoneDriver.twistAngle(this.W[hand], rF));
      if (HW[S + "ForeArmTwist"]) HW[S + "ForeArmTwist"].setFromAxisAngle(rF, 0.5 * tH);
      if (HW[S + "Wrist"]) {
        const swingH = this.t2.setFromAxisAngle(rF, -tH).premultiply(this.W[hand]);
        HW[S + "Wrist"].copy(id).slerp(swingH, 0.3).multiply(this.t1.setFromAxisAngle(rF, 0.85 * tH));
      }
      if (HW[S + "Knee"]) HW[S + "Knee"].copy(id).slerp(this.W[leg], 0.5);
      if (HW[S + "Drawstring"]) this.drawstring(S + "Drawstring", side === 1 ? 0 : 1, dt);
    }
    if (HW.Hood) this.hood(dt);
    if (HW.JacketHem) this.hem(dt);
    // model-space D / P of every helper (parent D · W; the pivot rides on the parent)
    for (const name in HW) {
      const h = this.sk.helpers[name]!;
      const par = h.parent;
      this.HD[name].copy(this.D[par]).multiply(HW[name]);
      this.a.subVectors(h.restP, this.sk.bones[par].restP).applyQuaternion(this.D[par]);
      this.HP[name].copy(this.P[par]).add(this.a);
    }
  }

  /** twist angles kept continuous across ±π (a palm rolled past half a turn must not flip the split) */
  private twPrev = new Float32Array(4);
  private unwrap(k: number, t: number) {
    if (!this.first) {
      const p = this.twPrev[k];
      while (t - p > Math.PI) t -= 2 * Math.PI;
      while (t - p < -Math.PI) t += 2 * Math.PI;
      // never wind up past 1.5 turns (keeps the helpers in a sane range if a pose spins)
      if (Math.abs(t) > 3 * Math.PI) t -= Math.sign(t) * 2 * Math.PI;
    }
    this.twPrev[k] = t;
    return t;
  }

  /** a string hangs from the chest: toward gravity, never into the chest (+Z is his front), swinging a little */
  private drawstring(name: string, k: number, dt: number) {
    const I = this.i;
    const st = this.strings[k];
    // gravity in the chest's posed frame (W is about model axes in the rest frame, under D(Spine2))
    const g = this.a.set(0, -1, 0).applyQuaternion(this.t1.copy(this.D[I.spine2]).invert());
    // the body's acceleration swings it the other way (inertia, px/s² → a small tilt)
    const acc = this.b.copy(this.inertia).applyQuaternion(this.t1);
    g.x -= acc.x * 0.0006;
    g.z -= acc.z * 0.0006;
    if (dt > 0 && !this.first) {
      for (let c = 0; c < 2; c++) {
        const tgt = c === 0 ? g.x : g.z;
        st.v[c] += (100 * (tgt - st.x[c]) - 2 * 0.25 * 10 * st.v[c]) * dt;
        st.x[c] += st.v[c] * dt;
      }
    } else {
      st.x[0] = g.x;
      st.x[1] = g.z;
      st.v[0] = st.v[1] = 0;
    }
    const z = Math.max(0, st.x[1]); // never into the chest
    const x = THREE.MathUtils.clamp(st.x[0], -0.5, 0.5);
    const dir = this.c.set(x, -1, Math.min(z, 0.8)).normalize();
    this.HW[name].setFromUnitVectors(this.d.set(0, -1, 0), dir);
  }
  private strings = [
    { x: new Float32Array(2), v: new Float32Array(2) },
    { x: new Float32Array(2), v: new Float32Array(2) },
  ];

  /** angular velocity (model frame) of bone i since last frame, into out (rad/s); prev is updated */
  private angVel(i: number, prev: THREE.Quaternion, out: THREE.Vector3, dt: number) {
    const dq = this.t1.copy(this.D[i]).multiply(this.t2.copy(prev).invert());
    if (dq.w < 0) dq.set(-dq.x, -dq.y, -dq.z, -dq.w);
    const sn = Math.hypot(dq.x, dq.y, dq.z);
    out.set(0, 0, 0);
    if (sn > 1e-6 && dt > 0) out.set(dq.x / sn, dq.y / sn, dq.z / sn).multiplyScalar(Math.min((2 * Math.atan2(sn, dq.w)) / dt, 10));
    prev.copy(this.D[i]);
    return out;
  }

  /** a lagging flap: under-damped spring toward −c·ω − inertia, rotation about model axes (clamped) */
  private flap(st: { prev: THREE.Quaternion; x: Float32Array; v: Float32Array }, bone: number, dt: number, c: number, max: number) {
    const om = this.angVel(bone, st.prev, this.b, dt);
    if (this.first || dt <= 0) {
      st.x.fill(0);
      st.v.fill(0);
      return;
    }
    const k = 14;
    const z = 0.35;
    // inertia: a forward acceleration tips the flap back (about X), a sideways one about Z
    const ix = this.inertia.z * 0.00025;
    const iz = -this.inertia.x * 0.00025;
    for (let a = 0; a < 3; a++) {
      const tgt = -c * (a === 0 ? om.x : a === 1 ? om.y : om.z) + (a === 0 ? ix : a === 2 ? iz : 0);
      st.v[a] += (k * k * (tgt - st.x[a]) - 2 * z * k * st.v[a]) * dt;
      st.x[a] += st.v[a] * dt;
      st.x[a] = THREE.MathUtils.clamp(st.x[a], -max, max);
    }
  }
  private hoodSt = { prev: q(), x: new Float32Array(3), v: new Float32Array(3) };
  private hemSt = { prev: q(), x: new Float32Array(3), v: new Float32Array(3) };

  /** the hood trails the chest's turns and bends a little (never more than ≈ 8°) */
  private hood(dt: number) {
    const st = this.hoodSt;
    this.flap(st, this.i.spine2, dt, 0.06, 0.14);
    // only away from his back (a backward tip, −X about the pivot) and sideways
    this.e.set(Math.min(0, st.x[0]), 0, st.x[2]);
    this.HW.Hood.setFromEuler(this.e);
  }

  /** the jacket hem rides over a thigh that swings forward and trails the hips */
  private hem(dt: number) {
    const I = this.i;
    const st = this.hemSt;
    this.flap(st, I.hips, dt, 0.05, 0.12);
    // thigh forward: the leg's direction in the body frame (forward = +Z)
    const dl = this.a.set(0, -1, 0).applyQuaternion(this.W[I.upL]).z;
    const dr = this.b.set(0, -1, 0).applyQuaternion(this.W[I.upR]).z;
    const lift = 0.45 * Math.max(0, Math.asin(THREE.MathUtils.clamp(Math.max(dl, dr), -1, 1)));
    this.e.set(-lift + st.x[0], st.x[1] * 0.5, st.x[2]);
    this.HW.JacketHem.setFromEuler(this.e);
  }

  private legFK(side: 1 | -1, swing: number, knee: number, out: number) {
    const I = this.i;
    const up = side === 1 ? I.upL : I.upR;
    const leg = side === 1 ? I.legL : I.legR;
    const foot = side === 1 ? I.footL : I.footR;
    this.e.set(-swing, 0, side * out);
    this.W[up].setFromEuler(this.e);
    this.W[leg].setFromAxisAngle(X, Math.max(0, knee));
    // the foot stays level: undo the thigh + shin pitch (and the side tilt)
    this.e.set(swing - Math.max(0, knee), 0, -side * out);
    this.W[foot].setFromEuler(this.e);
  }

  private handFK(side: 1 | -1, h: Float32Array) {
    const F = side === 1 ? this.fingers.L : this.fingers.R;
    const curlAxis = side === 1 ? -1 : 1; // about −Z on the left hand, +Z on the right (model frame)
    const W = this.W;
    // thumb: Thumb1 = out (about Z) · fold (about Y); Thumb2/3 fold
    const s = side;
    W[F[0][0]].setFromAxisAngle(Z, -s * h[H.thumbOut]).multiply(this.t1.setFromAxisAngle(Y, s * h[H.t1]));
    W[F[0][1]].setFromAxisAngle(Y, s * h[H.t2]);
    W[F[0][2]].setFromAxisAngle(Y, s * h[H.t3]);
    const spreadK = [1, 0.3, -0.3, -1];
    for (let f = 1; f <= 4; f++) {
      const base = (f - 1) * 3; // H.i1 = 0, H.m1 = 3, …
      const sp = -s * h[H.spread] * spreadK[f - 1];
      W[F[f][0]].setFromAxisAngle(Y, sp).multiply(this.t1.setFromAxisAngle(Z, curlAxis * h[base]));
      W[F[f][1]].setFromAxisAngle(Z, curlAxis * h[base + 1]);
      W[F[f][2]].setFromAxisAngle(Z, curlAxis * h[base + 2]);
    }
  }

  // ── forward kinematics: D, P from W ─────────────────────────────────────────────────────
  private forward() {
    const bones = this.sk.bones;
    const y = this.pose[C.rootY] + this.legs.bob;
    const dip = y < 0 ? 0 : y; // a dip is made by the knees (fk), a lift moves the hips
    for (let k = 0; k < this.n; k++) {
      const b = bones[k];
      const par = b.parent;
      if (par < 0) {
        this.D[k].copy(this.W[k]);
        this.P[k].copy(b.restP);
        this.P[k].y += dip;
        if (y < 0) this.P[k].y -= this.kneeDrop(y);
        continue;
      }
      this.D[k].copy(this.D[par]).multiply(this.W[k]);
      this.a.subVectors(b.restP, bones[par].restP).applyQuaternion(this.D[par]);
      this.P[k].copy(this.P[par]).add(this.a);
    }
  }

  /** how far the hips drop for a dip of `y` (< 0) made by bending the knees */
  private kneeDrop(y: number) {
    return Math.min(-y, 0.6 * 0.6 * 96);
  }

  private tipNow(out: THREE.Vector3) {
    const h = this.i.handR;
    return out.subVectors(this.sk.chalkTipRest, this.sk.bones[h].restP).applyQuaternion(this.D[h]).add(this.P[h]);
  }

  // ── 2. look-at ───────────────────────────────────────────────────────────────────────────
  private lookAt() {
    const I = this.i;
    const dir = this.a.subVectors(this.look.target, this.P[I.head]);
    // into the frame of the head's parent pose (the neck), so the angles are relative to the body
    this.t1.copy(this.D[I.neck]).invert();
    dir.applyQuaternion(this.t1);
    const yaw = THREE.MathUtils.clamp(Math.atan2(dir.x, dir.z), -HEAD_YAW_MAX, HEAD_YAW_MAX);
    const pitch = THREE.MathUtils.clamp(-Math.atan2(dir.y - 60, Math.hypot(dir.x, dir.z)), -HEAD_PITCH_MAX, HEAD_PITCH_MAX);
    this.e.set(pitch * this.look.w, yaw * this.look.w, 0, "YXZ");
    this.t2.setFromEuler(this.e);
    this.e.order = "XYZ";
    this.W[I.head].premultiply(this.t2);
  }

  // ── 3. IK ────────────────────────────────────────────────────────────────────────────────
  /**
   * Two-bone solve: shoulder S, wrist target T (clamped to reach), elbow toward `pole`.
   * Writes the elbow position into `outE` and the reachable wrist target into `outT`.
   */
  static twoBone(S: THREE.Vector3, T: THREE.Vector3, l1: number, l2: number, pole: THREE.Vector3, outE: THREE.Vector3, outT: THREE.Vector3) {
    const dx = T.x - S.x;
    const dy = T.y - S.y;
    const dz = T.z - S.z;
    let d = Math.hypot(dx, dy, dz);
    const maxD = (l1 + l2) * 0.999;
    const minD = Math.abs(l1 - l2) + 1e-3;
    const ux = d > 1e-6 ? dx / d : 0;
    const uy = d > 1e-6 ? dy / d : -1;
    const uz = d > 1e-6 ? dz / d : 0;
    d = Math.min(maxD, Math.max(minD, d));
    outT.set(S.x + ux * d, S.y + uy * d, S.z + uz * d);
    const along = (l1 * l1 + d * d - l2 * l2) / (2 * d);
    const h = Math.sqrt(Math.max(0, l1 * l1 - along * along));
    // pole component perpendicular to the reach line
    const pd = pole.x * ux + pole.y * uy + pole.z * uz;
    let px = pole.x - ux * pd;
    let py = pole.y - uy * pd;
    let pz = pole.z - uz * pd;
    const pl = Math.hypot(px, py, pz);
    if (pl < 1e-6) {
      px = 0;
      py = -1;
      pz = 0;
    } else {
      px /= pl;
      py /= pl;
      pz /= pl;
    }
    outE.set(S.x + ux * along + px * h, S.y + uy * along + py * h, S.z + uz * along + pz * h);
  }

  /**
   * Rotation (model frame, from rest) that maps a limb bone's rest direction onto `dir` and the rest
   * elbow-hinge axis onto `hinge` (dir ⟂ hinge). The twist then follows the elbow plane like a real arm,
   * never the FK pose (no flips).
   */
  private frameTo(out: THREE.Quaternion, i: number, side: 1 | -1, dir: THREE.Vector3, hinge: THREE.Vector3) {
    const r0 = this.restDir[i];
    // rest hinge: the T-pose elbow flexes toward his front, about +Y on the right arm, −Y on the left
    const h0 = this.c.set(0, -side, 0);
    this.mRest.makeBasis(r0, h0, this.d.crossVectors(r0, h0));
    this.qRest.setFromRotationMatrix(this.mRest).invert();
    const x = this.c.copy(dir).normalize();
    this.mT.makeBasis(x, hinge, this.d.crossVectors(x, hinge));
    return out.setFromRotationMatrix(this.mT).multiply(this.qRest);
  }
  private mRest = new THREE.Matrix4();
  private mT = new THREE.Matrix4();
  private qRest = q();
  private hinge = v();

  /** elbow-plane IK for one arm: D(arm), D(forearm) into ikA / ikF (S shoulder, E elbow, T wrist) */
  private armFrames(side: 1 | -1, S: THREE.Vector3, E: THREE.Vector3, T: THREE.Vector3, pole: THREE.Vector3) {
    const I = this.i;
    const arm = side === 1 ? I.armL : I.armR;
    const fore = side === 1 ? I.foreL : I.foreR;
    // hinge = pole × reach (perpendicular to both bones; see the derivation in the report)
    const u = this.dir1.subVectors(T, S).normalize();
    const h = this.hinge.crossVectors(pole, u);
    if (h.lengthSq() < 1e-8) h.set(0, -side, 0).addScaledVector(u, -u.y * -side);
    h.normalize();
    this.frameTo(this.ikA, arm, side, this.dir1.subVectors(E, S), h);
    this.frameTo(this.ikF, fore, side, this.dir1.subVectors(T, E), h);
  }

  /** set the W of arm / forearm / hand from blended target D's */
  private setArmD(side: 1 | -1, Darm: THREE.Quaternion, Dfore: THREE.Quaternion, Dhand: THREE.Quaternion | null, w: number) {
    const I = this.i;
    const sh = side === 1 ? I.shL : I.shR;
    const arm = side === 1 ? I.armL : I.armR;
    const fore = side === 1 ? I.foreL : I.foreR;
    const hand = side === 1 ? I.handL : I.handR;
    // blended model-space rotations
    const dA = this.t1.copy(this.D[arm]).slerp(Darm, w);
    const dF = this.t2.copy(this.D[fore]).slerp(Dfore, w);
    // W(arm) = D(shoulder)⁻¹ · dA
    this.W[arm].copy(this.D[sh]).invert().multiply(dA);
    if (Dhand) {
      const dH = this.t3.copy(this.D[hand]).slerp(Dhand, w);
      this.W[hand].copy(dF).invert().multiply(dH);
    }
    this.W[fore].copy(dA).invert().multiply(dF);
  }

  private solveWrite() {
    const I = this.i;
    const T = this.write.target;
    // hand orientation: the chalk points into the board (model +Z while he faces it), tilted up and in
    const cRest = this.a.subVectors(this.sk.chalkTipRest, this.sk.bones[I.handR].restP);
    const tipLen = cRest.length();
    cRest.normalize();
    // tilted up for rows at shoulder height and above, down for low rows (the wrist goes over the chalk)
    const low = THREE.MathUtils.clamp((this.P[I.armR].y - T.y) / 150, 0, 1);
    const cWant = this.b.set(0.22, 0.4 - 0.8 * low, 1).normalize();
    this.ikH.setFromUnitVectors(cRest, cWant);
    // wrist target = tip target − the hand's tip offset
    const off = this.c.subVectors(this.sk.chalkTipRest, this.sk.bones[I.handR].restP).applyQuaternion(this.ikH);
    const wristT = this.d.subVectors(T, off);
    const S = this.P[I.armR];
    const E = this.eTmp;
    const Tr = this.tTmp;
    BoneDriver.twoBone(S, wristT, this.len.arm, this.len.fore, this.poleW, E, Tr);
    void tipLen;
    this.armFrames(-1, S, E, Tr, this.poleW);
    this.setArmD(-1, this.ikA, this.ikF, this.ikH, this.write.w);
  }
  private eTmp = v();
  private tTmp = v();
  private dir1 = v();
  /** writing elbow: out to his right, down, a little back */
  private poleW = new THREE.Vector3(-0.75, -0.6, -0.2).normalize();
  private poleAim = v();

  private solveAim() {
    const I = this.i;
    const s = this.aim.side;
    const arm = s === 1 ? I.armL : I.armR;
    const fore = s === 1 ? I.foreL : I.foreR;
    const S = this.P[arm];
    const dir = this.dir1.subVectors(this.aim.target, S);
    if (dir.lengthSq() < 1) return;
    dir.normalize();
    const reach = (this.len.arm + this.len.fore) * (this.aim.kind === "point" ? 0.97 : 0.86) * THREE.MathUtils.clamp(this.aim.reach ?? 1, 0.3, 1);
    const wristT = this.b.copy(S).addScaledVector(dir, reach);
    // elbow: down and out on that side (a relaxed presenting arm)
    this.poleAim.set(s * 0.55, -1, -0.15).normalize();
    BoneDriver.twoBone(S, wristT, this.len.arm, this.len.fore, this.poleAim, this.eTmp, this.tTmp);
    this.armFrames(s, S, this.eTmp, this.tTmp, this.poleAim);
    // the hand continues the forearm (the palm roll pass turns the palm)
    this.ikH.copy(this.ikF);
    this.setArmD(s, this.ikA, this.ikF, this.ikH, this.aim.w);
  }

  // ── 4. palm roll ─────────────────────────────────────────────────────────────────────────
  /** roll applied last frame per hand (left, right) and the follow factor per update (set by the owner's dt) */
  private rollPrev = [0, 0];
  rollK = 0.2;
  private palmRoll(side: 1 | -1, w: number) {
    if (w <= 0.001) {
      this.rollPrev[side === 1 ? 0 : 1] *= 1 - this.rollK;
      if (Math.abs(this.rollPrev[side === 1 ? 0 : 1]) < 1e-3) return;
      w = 0;
    }
    const I = this.i;
    const g = side === 1 ? this.palmL : this.palmR;
    const fore = side === 1 ? I.foreL : I.foreR;
    const hand = side === 1 ? I.handL : I.handR;
    // the forearm axis and the palm normal (the T-pose palm faces down)
    const ax = this.a.copy(this.restDir[fore]).applyQuaternion(this.D[fore]).normalize();
    const n = this.b.set(0, -1, 0).applyQuaternion(this.D[hand]);
    // the goal, in the body frame (spine2), mirrored per side
    const goal = this.c.set(side * g[0], g[1], g[2]).applyQuaternion(this.D[I.spine2]);
    n.addScaledVector(ax, -ax.dot(n));
    goal.addScaledVector(ax, -ax.dot(goal));
    const degenerate = n.lengthSq() < 1e-6 || goal.lengthSq() < 1e-6 || w === 0;
    if (!degenerate) {
      n.normalize();
      goal.normalize();
    }
    let ang = degenerate ? 0 : Math.atan2(this.d.crossVectors(n, goal).dot(ax), n.dot(goal));
    // continuous: when the goal is nearly opposite the palm, atan2 flips between +π and −π; keep the
    // branch nearest the roll applied last frame, then follow it with a fast spring (no snap)
    const k = side === 1 ? 0 : 1;
    const prev = this.rollPrev[k];
    if (ang - prev > Math.PI) ang -= 2 * Math.PI;
    else if (prev - ang > Math.PI) ang += 2 * Math.PI;
    const want = THREE.MathUtils.clamp(ang, -ROLL_MAX, ROLL_MAX) * Math.min(1, w);
    let step = (want - prev) * this.rollK;
    // v3: a speed limit (≈ 8 rad/s) so a palm goal swinging across (an arm dropping from overhead) rolls the hand
    // over a few frames, not in one flip; the split twist helpers follow it
    if (this.dt > 0) {
      const lim = 8 * this.dt;
      step = THREE.MathUtils.clamp(step, -lim, lim);
    }
    const roll = prev + step;
    this.rollPrev[k] = roll;
    // W(hand) = D(fore)⁻¹ · Rot(ax, roll) · D(hand)
    this.t1.setFromAxisAngle(ax, roll).multiply(this.D[hand]);
    this.W[hand].copy(this.D[fore]).invert().multiply(this.t1);
  }

  // ── 5. write to the bones + face ─────────────────────────────────────────────────────────
  private writeLocals() {
    const bones = this.sk.bones;
    for (let k = 0; k < this.n; k++) {
      const b = bones[k];
      // L = R(parent)⁻¹ · W · R(parent) · restLocal
      b.obj.quaternion.copy(b.parentRestQInv).multiply(this.W[k]).multiply(b.parentRestQ).multiply(b.restLocalQ);
    }
    for (const name in this.HW) {
      const h = this.sk.helpers[name]!;
      h.obj.quaternion.copy(h.parentRestQInv).multiply(this.HW[name]).multiply(h.parentRestQ).multiply(h.restLocalQ);
    }
    const hips = bones[this.i.hips];
    hips.obj.position.copy(hips.restLocalP);
    // the hips' local frame is the model frame (no rotation above them in this model)
    hips.obj.position.y += this.P[this.i.hips].y - hips.restP.y;
    const sk = this.sk;
    const m = Math.min(3, Math.round(this.mouth));
    sk.mouthRest.visible = m < 0;
    for (let i = 0; i < sk.mouths.length; i++) sk.mouths[i].visible = i === m;
    for (const l of sk.lids) l.visible = this.lids;
  }
}
