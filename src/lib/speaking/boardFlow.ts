// Board flow for the speaking tutor: where he stands, which way he faces, and where the chalk goes.
// Pure numbers (no three.js objects), deterministic, unit-tested. World = the tutor's parent space,
// y up; the board is the plane z = board.z facing +Z (toward the learner); `scale` = world units per
// rig px (1 when the scene is built in rig px like /dev/speaking).
//
// Steps run one after another from a queue; every public method returns a promise that resolves when
// its last step is done:
//   walkTo(x)       walks (or side-steps while he faces the board) with a ramped speed; the legs swing
//                   with the distance covered (no foot sliding), knees lift, hips bob
//   faceBoard()     turns his back to the learner (anticipation, overshoot, a dip, stepping feet)
//   faceLearner()   turns back
//   stroke(pts, ms) the chalk travels (pen up, just off the board) to the first point, then follows the
//                   stroke at an even speed; he shuffles along the board so the arm stays in reach
//   penUp()         lifts the chalk (the next stroke travels from here)
//   stepAside(box)  side-steps out of the phrase (to its nearer end, a step back from the board),
//                   turns to the learner; the host then plays ta_da / present_board
import { clamp, smoothstep } from "@/lib/tutor/math";
import { legAmpFor, newTurn, phaseAdvance, turnDip, turnDuration, turnYaw, walkBob, walkDuration, walkProgress } from "@/lib/tutor/walk";

export type P3 = readonly [number, number, number];

export interface BoardFlowOptions {
  /** world units per rig px */
  scale?: number;
  /** the board plane: z of its surface (it faces +Z) */
  boardZ: number;
  /** start position (world) */
  x?: number;
  /** stand distance from the board while writing, rig px (default 125) */
  standOff?: number;
  /** hip height, rig px (walk cycle) */
  hipH?: number;
}

type Step =
  | { k: "walk"; x: number; z: number; t: number; dur: number; x0: number; z0: number; dist: number }
  | { k: "turn"; to: number; started: boolean }
  | { k: "stroke"; pts: P3[]; ms: number; t: number; travel: number; cum: number[]; len: number; from: [number, number, number] }
  | { k: "wait"; ms: number; t: number }
  | { k: "call"; fn: () => void };

/** yaw facing the learner / the board */
export const YAW_LEARNER = 0;
export const YAW_BOARD = Math.PI;
/** he stands this far (rig px) to the left of the chalk (his right shoulder is 123 px off his centre) */
const WRITE_SIDE = 150;
/** the pen hovers this far off the board while it travels (rig px) */
const HOVER = 14;
/** how fast the pen travels between strokes (rig px / ms) */
const TRAVEL_SPEED = 0.6;

export class BoardFlow {
  readonly scale: number;
  readonly boardZ: number;
  readonly standOff: number;
  readonly hipH: number;
  // ── outputs ──
  x: number;
  z: number;
  yaw = YAW_LEARNER;
  /** 1 = facing the learner, 0 = side-on or back to the learner */
  frontness = 1;
  /** IK weight of the chalk arm 0..1 (fades in once he faces the board) */
  writeW = 0;
  /** chalk tip target (world) */
  readonly tip: [number, number, number] = [0, 0, 0];
  penDown = false;
  walking = false;
  turning = false;
  /** a stroke / travel is running or queued */
  get busy() {
    return this.queue.length > 0;
  }
  /** legs (rig units, radians): see bones.ts WalkLegs */
  readonly legs = { swingL: 0, swingR: 0, kneeL: 0, kneeR: 0, outL: 0, outR: 0, bob: 0 };

  private queue: Step[] = [];
  private turn = newTurn();
  private phase = 0;
  private amp = 0;
  private fwdFrac = 1;
  private lastX = 0;
  private lastZ = 0;
  private tipValid = false;
  private wantWrite = false;
  private followX: number | null = null;
  private vx = 0;
  private writeLin = 0;

  constructor(o: BoardFlowOptions) {
    this.scale = o.scale ?? 1;
    this.boardZ = o.boardZ;
    this.standOff = o.standOff ?? 125;
    this.hipH = o.hipH ?? 277;
    this.x = o.x ?? 0;
    this.z = this.standZ();
    this.lastX = this.x;
    this.lastZ = this.z;
  }

  /** where he stands to write (z), world */
  standZ() {
    return this.boardZ + this.standOff * this.scale;
  }
  /** his root x for a chalk tip at x (while facing the board) */
  writeX(tipX: number) {
    return tipX - WRITE_SIDE * this.scale;
  }

  // ── public steps ──
  walkTo(x: number, z = this.z): Promise<void> {
    return this.push({ k: "walk", x, z, t: 0, dur: 0, x0: 0, z0: 0, dist: 0 });
  }
  faceBoard(): Promise<void> {
    return this.push({ k: "turn", to: YAW_BOARD, started: false });
  }
  faceLearner(): Promise<void> {
    return this.push({ k: "turn", to: YAW_LEARNER, started: false });
  }
  wait(ms: number): Promise<void> {
    return this.push({ k: "wait", ms, t: 0 });
  }

  /**
   * Write one stroke: world points in order, in `ms`. If he isn't at the board yet he walks there and
   * turns first. Resolves when the stroke is drawn.
   */
  stroke(pts: readonly P3[], ms: number): Promise<void> {
    if (!pts.length) return Promise.resolve();
    const startX = this.writeX(pts[0][0]);
    const last = this.lastQueued();
    const atBoard = last.yaw === YAW_BOARD && Math.abs(last.z - this.standZ()) < 2 * this.scale;
    if (!atBoard) {
      if (Math.abs(last.x - startX) > 45 * this.scale || Math.abs(last.z - this.standZ()) > 2 * this.scale) void this.walkTo(startX, this.standZ());
      void this.faceBoard();
    }
    const cum = [0];
    for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1], pts[i][2] - pts[i - 1][2]));
    return this.push({ k: "stroke", pts: pts.slice(), ms: Math.max(16, ms), t: 0, travel: 0, cum, len: cum[cum.length - 1], from: [0, 0, 0] });
  }

  /** lift the chalk now (between strokes / words) */
  penUp() {
    this.penDown = false;
    this.tip[2] = this.boardZ + HOVER * this.scale;
  }

  /**
   * Done with a phrase spanning [minX, maxX]: step out of it to the nearer end, a step back from the
   * board, and turn to the learner. Resolves facing the learner. Returns the side the phrase is on
   * from HIS point of view once he faces the learner: −1 = his right, +1 = his left.
   */
  stepAside(minX: number, maxX: number): { side: 1 | -1; done: Promise<void> } {
    const last = this.lastQueued();
    const right = last.x >= (minX + maxX) / 2; // nearer to the right end (world +X)
    const gap = 280 * this.scale; // his presenting hand must not cover the phrase
    const x = right ? maxX + gap : minX - gap;
    const z = this.standZ() + 70 * this.scale;
    this.penUp();
    void this.walkTo(x, z);
    const done = this.faceLearner();
    // facing the learner (+Z), his left is world +X: a phrase at smaller x is on his right
    return { side: right ? -1 : 1, done };
  }

  /**
   * Drop the strokes still queued or running (their promises resolve), keep walks and turns: a host that paces the
   * strokes itself (the lesson stage) replaces the stroke in progress, so the hand never falls behind the chalk.
   */
  dropStrokes() {
    const keep: Step[] = [];
    for (let i = 0; i < this.queue.length; i++) {
      const s = this.queue[i];
      const next = this.queue[i + 1];
      if (s.k === "stroke") {
        if (next?.k === "call") {
          next.fn();
          i++;
        }
        continue;
      }
      keep.push(s);
    }
    this.queue = keep;
    this.penDown = false;
  }

  /** drop every queued step (and resolve their promises) */
  cancel() {
    for (const s of this.queue) if (s.k === "call") s.fn();
    this.queue.length = 0;
    this.penUp();
  }

  // ── per frame ──
  update(dtSec: number) {
    const dt = Math.min(dtSec, 1 / 30);
    this.walking = false;
    this.turning = false;
    this.wantWrite = false;
    let guard = 0;
    while (this.queue.length && guard++ < 8) {
      const s = this.queue[0];
      if (!this.run(s, dt)) break;
      this.queue.shift();
    }
    // while writing he shuffles along to keep the chalk in reach
    if (this.followX !== null && !this.walking) {
      const k = 7;
      const a = k * k * (this.followX - this.x) - 2 * k * this.vx;
      this.vx += a * dt;
      this.x += this.vx * dt;
    } else this.vx = 0;

    // chalk IK weight: only with his back to the learner
    // (only once he really faces it: an IK target at his side mid-turn would twist the arm)
    const facingBoard = 1 - smoothstep((Math.cos(this.yaw) + 0.95) / 0.25);
    // the chalk arm stays up at the board between strokes while he faces it
    // (and it rises once the turn has settled: a target sweeping round him mid-turn would whip the arm)
    const target = (this.wantWrite || this.tipValid) && !this.turning ? facingBoard : 0;
    // eased ramp: 320 ms in, 220 ms out (an exponential would start at full speed and whip the arm)
    const step = dt / (target > this.writeLin ? 0.32 : 0.22);
    this.writeLin += clamp(target - this.writeLin, -step, step);
    this.writeW = smoothstep(this.writeLin);
    this.frontness = smoothstep((Math.cos(this.yaw) - 0.2) / 0.7);
    this.legsUpdate(dt);
  }

  // ── internals ──
  private run(s: Step, dt: number): boolean {
    switch (s.k) {
      case "call":
        s.fn();
        return true;
      case "wait":
        s.t += dt * 1000;
        return s.t >= s.ms;
      case "walk": {
        if (s.dur === 0) {
          s.x0 = this.x;
          s.z0 = this.z;
          s.dist = Math.hypot(s.x - s.x0, s.z - s.z0) / this.scale;
          if (s.dist < 1) return true;
          s.dur = walkDuration(s.dist);
        }
        this.followX = null;
        // walking releases the chalk arm (the next stroke travels from in front of its first point)
        this.tipValid = false;
        this.penDown = false;
        s.t += dt;
        const u = walkProgress(s.t, s.dur);
        this.x = s.x0 + (s.x - s.x0) * u;
        this.z = s.z0 + (s.z - s.z0) * u;
        this.walking = s.t < s.dur;
        if (s.t >= s.dur) {
          this.x = s.x;
          this.z = s.z;
          return true;
        }
        return false;
      }
      case "turn": {
        if (!s.started) {
          s.started = true;
          if (Math.abs(s.to - this.yaw) < 1e-3) return true;
          this.turn.from = this.yaw;
          this.turn.to = s.to;
          this.turn.t = 0;
          this.turn.dur = turnDuration(s.to - this.yaw);
          this.turn.calm = false;
          if (s.to === YAW_LEARNER) {
            this.penUp();
            this.tipValid = false;
            this.followX = null;
          }
        }
        // to the learner: the chalk arm comes down first, then he turns
        if (s.to === YAW_LEARNER && this.writeW > 0.1) return false;
        this.turn.t += dt;
        this.yaw = turnYaw(this.turn);
        this.turning = true;
        if (this.turn.t >= this.turn.dur) {
          this.yaw = s.to;
          this.turn.dur = 0;
          return true;
        }
        return false;
      }
      case "stroke": {
        this.wantWrite = true;
        const sc = this.scale;
        const p0 = s.pts[0];
        if (s.t === 0 && s.travel === 0) {
          // travel from where the chalk is (or from just in front of the first point)
          if (this.tipValid) s.from = [this.tip[0], this.tip[1], this.boardZ + HOVER * sc];
          else s.from = [p0[0], p0[1] - 40 * sc, this.boardZ + 60 * sc];
          const d = Math.hypot(p0[0] - s.from[0], p0[1] - s.from[1]) / sc;
          // already there (the next stroke starts where the hand is): no travel at all
          s.travel = d < 3 ? 0 : clamp(d / TRAVEL_SPEED, 120, 600);
          this.tipValid = true;
        }
        s.t += dt * 1000;
        // wait for the IK to be in (he has just turned)
        if (this.writeW < 0.85) {
          s.t = Math.min(s.t, 1);
          this.setTip(s.from[0], s.from[1], s.from[2]);
          this.followX = this.writeX(s.from[0]);
          return false;
        }
        if (s.t < s.travel) {
          const u = smoothstep(s.t / s.travel);
          const zLift = Math.sin(Math.PI * u) * 10 * sc;
          this.setTip(
            s.from[0] + (p0[0] - s.from[0]) * u,
            s.from[1] + (p0[1] - s.from[1]) * u,
            s.from[2] + (p0[2] - s.from[2]) * u + zLift,
          );
          this.penDown = false;
          this.followX = this.writeX(this.tip[0] + 40 * sc);
          return false;
        }
        const e = s.t - s.travel;
        const u = clamp(e / s.ms, 0, 1);
        const l = u * s.len;
        let i = 1;
        while (i < s.cum.length - 1 && s.cum[i] < l) i++;
        const a = s.pts[i - 1];
        const b = s.pts[Math.min(i, s.pts.length - 1)];
        const seg = s.cum[i] - s.cum[i - 1];
        const f = seg > 1e-6 ? (l - s.cum[i - 1]) / seg : 1;
        this.setTip(a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f);
        this.penDown = true;
        this.followX = this.writeX(this.tip[0] + 40 * sc);
        if (u >= 1) {
          this.penDown = false;
          return true;
        }
        return false;
      }
    }
  }

  private setTip(x: number, y: number, z: number) {
    this.tip[0] = x;
    this.tip[1] = y;
    this.tip[2] = z;
  }

  private push(s: Step): Promise<void> {
    return new Promise((resolve) => {
      this.queue.push(s, { k: "call", fn: resolve });
    });
  }

  /** where he will be after the queued steps */
  private lastQueued() {
    let x = this.x;
    let z = this.z;
    let yaw = this.yaw;
    for (const s of this.queue) {
      if (s.k === "walk") {
        x = s.x;
        z = s.z;
      } else if (s.k === "turn") yaw = s.to;
      else if (s.k === "stroke") x = this.writeX(s.pts[s.pts.length - 1][0]);
    }
    return { x, z, yaw };
  }

  private legsUpdate(dt: number) {
    const sc = this.scale;
    const dx = (this.x - this.lastX) / sc;
    const dz = (this.z - this.lastZ) / sc;
    this.lastX = this.x;
    this.lastZ = this.z;
    const ds = Math.hypot(dx, dz);
    const speed = ds / Math.max(dt, 1e-4);
    // forward vs sideways, relative to where he faces (facing = (sin yaw, cos yaw))
    if (ds > 1e-3) {
      const fwd = Math.abs(dx * Math.sin(this.yaw) + dz * Math.cos(this.yaw)) / ds;
      this.fwdFrac += (fwd - this.fwdFrac) * Math.min(1, dt * 10);
    }
    let ampT = ds > 0.05 ? legAmpFor(speed) : 0;
    let adv = ds;
    // stepping in place while turning
    if (this.turning && this.turn.dur > 0) {
      ampT = Math.max(ampT, 0.16);
      adv += (Math.PI * 2 * 90 * dt) / Math.max(0.3, this.turn.dur) / Math.PI;
    }
    this.amp += (ampT - this.amp) * Math.min(1, dt * 9);
    if (this.amp < 1e-3) this.amp = 0;
    const amp = this.amp;
    this.phase += amp > 0 ? phaseAdvance(adv, this.hipH, Math.max(amp, 0.1)) : 0;
    // settle the phase to a standing pose when stopped
    if (amp === 0) this.phase = Math.round(this.phase / Math.PI) * Math.PI;
    const sn = Math.sin(this.phase);
    const side = 1 - this.fwdFrac;
    const L = this.legs;
    L.swingL = amp * this.fwdFrac * sn;
    L.swingR = -amp * this.fwdFrac * sn;
    L.kneeL = amp * 1.3 * Math.max(0, sn);
    L.kneeR = amp * 1.3 * Math.max(0, -sn);
    L.outL = amp * side * 0.55 * Math.max(0, sn);
    L.outR = amp * side * 0.55 * Math.max(0, -sn);
    L.bob = (amp > 0 ? walkBob(this.phase, amp, this.hipH) : 0) - (this.turn.dur > 0 ? 8 * turnDip(this.turn) : 0);
  }
}
