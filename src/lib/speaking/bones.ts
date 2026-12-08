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
import * as THREE from "three";
import { C } from "@/lib/tutor/gestures";
import { H, HAND_N } from "./hands";
import { B, type SpeakSkeleton } from "./skeleton";

const DEG = Math.PI / 180;
/** the T-pose arm is brought down this far (report: 75–78°; 90° would push the sleeve into the jacket) */
export const ARM_DOWN = 76 * DEG;
const HEAD_YAW_MAX = 25 * DEG;
const HEAD_PITCH_MAX = 12 * DEG;
/** hand roll limit (report: ±90° is clean) */
const ROLL_MAX = 95 * DEG;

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
  }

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
    if (wW > 0) {
      this.solveWrite();
      this.forward();
    }
    this.tipNow(this.tip);
    this.ikErr = wW > 0.99 ? this.tip.distanceTo(this.write.target) : 0;
    this.writeLocals();
  }

  // ── 1. FK ────────────────────────────────────────────────────────────────────────────────
  private fk() {
    const p = this.pose;
    const W = this.W;
    const I = this.i;
    const e = this.e;
    for (let k = 0; k < this.n; k++) W[k].identity();
    // spine: a third each
    e.set(p[C.lean] / 3, p[C.twist] / 3, p[C.roll] / 3);
    W[I.spine].setFromEuler(e);
    W[I.spine1].copy(W[I.spine]);
    W[I.spine2].copy(W[I.spine]);
    // breathing (squash ≈ ±0.007): the chest lifts a hair and the shoulders rise with it
    const breathe = p[C.squash];
    W[I.spine2].multiply(this.t1.setFromAxisAngle(X, -breathe * 1.2));
    // head: 35 % neck, 65 % head
    e.set(p[C.headPitch] * 0.35, p[C.headYaw] * 0.35, p[C.headRoll] * 0.35);
    W[I.neck].setFromEuler(e);
    e.set(p[C.headPitch] * 0.65, p[C.headYaw] * 0.65, p[C.headRoll] * 0.65);
    W[I.head].setFromEuler(e);
    // shoulders: a small lift with breathing and with a high arm (the clavicle follows the arm up)
    const liftL = breathe * 1.5 + 0.18 * Math.max(0, p[C.pOut] - 0.9);
    const liftR = breathe * 1.5 + 0.18 * Math.max(0, p[C.wOut] - 0.9);
    W[I.shL].setFromAxisAngle(Z, liftL);
    W[I.shR].setFromAxisAngle(Z, -liftR);
    this.armFK(1, p[C.pFwd], p[C.pOut], p[C.pElb], p[C.pElbIn]);
    this.armFK(-1, p[C.wFwd], p[C.wOut], p[C.wElb], p[C.wElbIn]);
    // legs: channels + walk + a knee dip for a negative lift (feet stay on the floor)
    const lg = this.legs;
    const y = p[C.rootY] + lg.bob;
    // hip drop ≈ 96·a² for a thigh swing a (+ 2a at the knee); softened near 0 so a bob around 0 never kicks the knees
    const dip = y < 0 ? Math.min(0.6, Math.sqrt((2 * -y) / 192 + 0.0225) - 0.15) : 0;
    this.legFK(1, p[C.legL] + lg.swingL + dip, lg.kneeL + 2 * dip, p[C.legLOut] + lg.outL - p[C.roll] * 0.5);
    this.legFK(-1, p[C.legR] + lg.swingR + dip, lg.kneeR + 2 * dip, p[C.legROut] + lg.outR + p[C.roll] * 0.5);
    this.handFK(1, this.handL);
    this.handFK(-1, this.handR);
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
    const roll = prev + (want - prev) * this.rollK;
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
