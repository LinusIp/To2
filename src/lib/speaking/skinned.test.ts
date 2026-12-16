// The skinned speaking tutor: skeleton binding, bone driver (FK, fingers, palm roll, IK), board flow,
// gesture gating and the whole write → step aside → present loop. The skeleton is the REAL one: the
// node tree of public/models/speaking-buddy.glb read from its JSON chunk (no mesh, no Draco, no WebGL).
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { C, N_CH } from "@/lib/tutor/gestures";
import { BoardFlow, YAW_BOARD } from "./boardFlow";
import { BoneDriver } from "./bones";
import { HAND_POSES, PALM_GOALS } from "./hands";
import { SPEAK_BONES, SPEAK_HELPER_BONES, bindSpeakSkeleton, missingSpeakNodes, type SpeakSkeleton } from "./skeleton";
import { SPEAK_CLIPS } from "./clips";
import { ONE_SHOT_CUES } from "./cues";
import { speakingTutorFrom, type SpeakingTutor } from "./speakingTutor";
import { buildSpeakTemplate } from "./testTemplate";

const buildTemplate = buildSpeakTemplate;

const DT = 1 / 60;
const modelPos = (sk: SpeakSkeleton, o: THREE.Object3D) => {
  sk.root.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(sk.root.matrixWorld).invert();
  return new THREE.Vector3().setFromMatrixPosition(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld));
};
function rig() {
  const sk = bindSpeakSkeleton(buildTemplate());
  const pose = new Float32Array(N_CH);
  const d = new BoneDriver(sk, pose);
  d.handL.set(HAND_POSES.relaxed);
  d.handR.set(HAND_POSES.relaxed);
  return { sk, pose, d };
}
const get = (sk: SpeakSkeleton, n: string) => sk.root.getObjectByName(n)!;

describe("skeleton", () => {
  it("binds the real model: 52 bones, face nodes, chalk", () => {
    const sk = bindSpeakSkeleton(buildTemplate());
    expect(sk.bones).toHaveLength(52);
    expect(sk.mouths).toHaveLength(4);
    expect(sk.lids).toHaveLength(2);
    expect(sk.height).toBeGreaterThan(700);
    expect(sk.height).toBeLessThan(800);
    // T-pose: the chalk tip is out at his right (−X), at shoulder height
    expect(sk.chalkTipRest.x).toBeLessThan(-330);
    expect(Math.abs(sk.chalkTipRest.y - 481)).toBeLessThan(5);
  });
  it("fails with a clear message listing every missing bone", () => {
    const t = buildTemplate(["LeftHandPinky3", "RightForeArm", "chalkTip"]);
    expect(missingSpeakNodes(t)).toEqual(["LeftHandPinky3", "RightForeArm", "chalkTip"]);
    expect(() => bindSpeakSkeleton(t, "speaking-buddy.glb")).toThrow(/missing 3 bone\(s\)\/node\(s\): LeftHandPinky3, RightForeArm, chalkTip/);
  });
});

describe("v3 helper joints", () => {
  const helperPos = (sk: SpeakSkeleton, n: string) => modelPos(sk, get(sk, n));
  it("the v3 model has every helper joint; the v2 model still binds without them", () => {
    const sk = bindSpeakSkeleton(buildTemplate());
    expect(Object.keys(sk.helpers).sort()).toEqual([...SPEAK_HELPER_BONES].sort());
    expect(sk.bones.length + Object.keys(sk.helpers).length).toBe(68);
    const v2 = bindSpeakSkeleton(buildSpeakTemplate([], "speaking-buddy-v2.glb"));
    expect(v2.bones).toHaveLength(52);
    expect(Object.keys(v2.helpers)).toHaveLength(0);
    const d = new BoneDriver(v2, new Float32Array(N_CH));
    expect(d.hasHelpers).toBe(false);
    d.update(); // no helpers: nothing to drive, no throw
  });

  it("helper forward kinematics match three.js", () => {
    const { sk, pose, d } = rig();
    pose[C.lean] = 0.12;
    pose[C.twist] = 0.2;
    pose[C.pOut] = 1.1;
    pose[C.pElb] = 1.6;
    pose[C.wFwd] = 0.9;
    pose[C.wElb] = 2.1;
    d.palmL.set([...PALM_GOALS.up, 1]);
    d.legs.kneeL = 0.9;
    d.update();
    let worst = 0;
    for (const n of Object.keys(sk.helpers)) worst = Math.max(worst, helperPos(sk, n).distanceTo(d.HP[n]));
    expect(worst).toBeLessThan(0.01);
  });

  it("splits the forearm twist (half at mid-forearm, most at the wrist) and bends the elbow helper half-way", () => {
    const { pose, d } = rig();
    pose[C.pFwd] = 0.4;
    pose[C.pElb] = 1.5;
    d.palmL.set([...PALM_GOALS.up, 1]);
    d.update();
    const I = d as unknown as { restDir: THREE.Vector3[]; W: THREE.Quaternion[] };
    const sk = (d as unknown as { sk: SpeakSkeleton }).sk;
    const fore = sk.bones.findIndex((b) => b.obj.name === "LeftForeArm");
    const hand = sk.bones.findIndex((b) => b.obj.name === "LeftHand");
    const axis = I.restDir[fore];
    const tH = BoneDriver.twistAngle(I.W[hand], axis);
    expect(Math.abs(tH)).toBeGreaterThan(0.3); // the palm really rolls
    expect(BoneDriver.twistAngle(d.HW.LeftForeArmTwist, axis)).toBeCloseTo(0.5 * tH, 3);
    expect(BoneDriver.twistAngle(d.HW.LeftWrist, axis)).toBeCloseTo(0.85 * tH, 2);
    // elbow helper: half the forearm's bend
    const bend = 2 * Math.acos(Math.min(1, Math.abs(I.W[fore].w)));
    const half = 2 * Math.acos(Math.min(1, Math.abs(d.HW.LeftElbow.w)));
    expect(half).toBeCloseTo(bend / 2, 3);
  });

  it("the drawstrings hang and swing but never go into the chest; hood and hem stay small", () => {
    const t = speakingTutorFrom(buildTemplate(), new THREE.Group(), { x: 0, seed: 3, reducedMotion: false });
    let worstZ = 0;
    let worstHood = 0;
    let worstHem = 0;
    const lean = (q: THREE.Quaternion) => 2 * Math.acos(Math.min(1, Math.abs(q.w)));
    const cues = ["laugh", "wave", "celebrate", "cup_ear", "fold_arms"];
    for (let i = 0; i < 60 * 12; i++) {
      if (i % 120 === 30) t.playCue(cues[Math.floor(i / 120) % cues.length]);
      t.update(DT, { talking: i % 200 < 120, amp: 0.6 });
      for (const n of ["LeftDrawstring", "RightDrawstring"]) {
        // the string's tip in the chest's frame: +Z = his front, so the tip never sits behind the pivot
        const d = t.driver;
        const tip = new THREE.Vector3(0, -1, 0).applyQuaternion(d.HW[n]);
        worstZ = Math.min(worstZ, tip.z);
      }
      worstHood = Math.max(worstHood, lean(t.driver.HW.Hood));
      worstHem = Math.max(worstHem, lean(t.driver.HW.JacketHem));
    }
    expect(worstZ).toBeGreaterThan(-1e-6);
    expect(worstHood).toBeLessThan(0.2);
    expect(worstHem).toBeLessThan(0.9);
  });

  it("helpers never snap: under 0.2 rad per frame through a busy run", () => {
    const t = speakingTutorFrom(buildTemplate(), new THREE.Group(), { x: 0, seed: 5, reducedMotion: false });
    const prev: Record<string, THREE.Quaternion> = {};
    let worst = 0;
    let at = "";
    const cues = ["wave", "point_to_you", "thumbs_up", "laugh", "cup_ear", "fold_arms", "celebrate", "clap"];
    for (let i = 0; i < 60 * 16; i++) {
      if (i % 110 === 20) t.playCue(cues[Math.floor(i / 110) % cues.length]);
      t.update(DT, { talking: true, amp: 0.5 + 0.4 * Math.sin(i * 0.3) });
      for (const n in t.driver.HW) {
        const qn = t.driver.HW[n];
        if (prev[n]) {
          const st = prev[n].angleTo(qn);
          if (st > worst) {
            worst = st;
            at = `${n} @${i} ${t.debug.cueVariant}`;
          }
          prev[n].copy(qn);
        } else prev[n] = qn.clone();
      }
    }
    expect(worst, at).toBeLessThan(0.2);
  });
});

describe("bone driver", () => {
  it("its own forward kinematics match three.js (so IK targets land where it thinks)", () => {
    const { sk, pose, d } = rig();
    pose[C.lean] = 0.1;
    pose[C.twist] = -0.2;
    pose[C.pOut] = 1.2;
    pose[C.pElbIn] = 0.9;
    pose[C.wFwd] = 0.7;
    pose[C.wElb] = 1.1;
    pose[C.headYaw] = 0.3;
    pose[C.rootY] = -12;
    d.handL.set(HAND_POSES.fist);
    d.palmR.set([...PALM_GOALS.up, 1]);
    d.update();
    let worst = 0;
    sk.bones.forEach((b, i) => (worst = Math.max(worst, modelPos(sk, b.obj).distanceTo(d.P[i]))));
    expect(worst).toBeLessThan(0.01);
    expect(modelPos(sk, sk.chalkTip).distanceTo(d.tip)).toBeLessThan(0.01);
  });

  it("brings the T-pose arms down at rest; the hands hang beside the hips", () => {
    const { sk, d } = rig();
    d.update();
    const handL = d.pos("LeftHand");
    const handR = d.pos("RightHand");
    const sh = d.pos("LeftArm");
    expect(handL.y).toBeLessThan(sh.y - 150);
    expect(handR.y).toBeLessThan(sh.y - 150);
    expect(handL.x).toBeGreaterThan(90);
    expect(handR.x).toBeLessThan(-90);
    expect(handL.x).toBeLessThan(200);
    // the feet stay on the floor
    expect(Math.abs(modelPos(sk, get(sk, "LeftToeBase")).y - sk.bones[SPEAK_BONES.indexOf("LeftToeBase")].restP.y)).toBeLessThan(1);
  });

  it("raises the arm for a wave and turns the palm to the learner", () => {
    const { d } = rig();
    d.pose[C.pOut] = 1.35;
    d.pose[C.pElbIn] = 1.25;
    d.pose[C.pFwd] = 0.25;
    d.handL.set(HAND_POSES.wave);
    d.palmL.set([...PALM_GOALS.forward, 1]);
    for (let i = 0; i < 20; i++) d.update(); // the roll follows with a spring
    expect(d.pos("LeftHand").y).toBeGreaterThan(d.pos("LeftArm").y + 40);
    const palm = new THREE.Vector3(0, -1, 0).applyQuaternion(d.D[SPEAK_BONES.indexOf("LeftHand")]);
    expect(palm.z).toBeGreaterThan(0.7);
  });

  it("curls the fingers: a fist pulls every fingertip in, a point keeps the index out", () => {
    const tipDist = (pose: Float32Array, f: string) => {
      const { sk, d } = rig();
      d.handR.set(pose);
      d.update();
      return modelPos(sk, get(sk, `RightHand${f}3`)).distanceTo(d.pos("RightHand"));
    };
    for (const f of ["Index", "Middle", "Ring", "Pinky"]) expect(tipDist(HAND_POSES.fist, f)).toBeLessThan(tipDist(HAND_POSES.open, f) - 8);
    expect(tipDist(HAND_POSES.point, "Index")).toBeGreaterThan(tipDist(HAND_POSES.point, "Middle") + 8);
    // curling moves toward the palm (the T-pose palm faces down): the curled middle tip drops
    const { sk, d } = rig();
    d.pose[C.wOut] = 1.32; // arm out level with the shoulder: palm still down
    d.handR.set(HAND_POSES.fist);
    d.update();
    const knuckle = modelPos(sk, get(sk, "RightHandMiddle1"));
    expect(modelPos(sk, get(sk, "RightHandMiddle3")).y).toBeLessThan(knuckle.y - 3);
  });

  it("writing IK: the chalk tip reaches every point of the writing band", () => {
    const { d } = rig();
    const sh = d.pos("RightArm").clone();
    let worst = 0;
    let n = 0;
    // the band he writes in (the flow keeps the chalk ≈ 150 px to his right, the board ≈ 145 px in front of the shoulder)
    for (let y = 340; y <= 640; y += 30)
      for (let x = -240; x <= 0; x += 40) {
        d.write.w = 1;
        d.write.target.set(x, y, sh.z + 145);
        if (d.write.target.distanceTo(sh) > 215) continue;
        d.update();
        worst = Math.max(worst, d.ikErr);
        n++;
        // the chalk points into the board (+Z), never back at him
        const tip = d.tip;
        const wrist = d.pos("RightHand");
        expect(tip.z - wrist.z).toBeGreaterThan(20);
        // the elbow stays below the shoulder line + a bit and out to his right
        expect(d.pos("RightForeArm").x).toBeLessThan(sh.x + 70);
      }
    expect(n).toBeGreaterThan(50);
    expect(worst).toBeLessThan(2);
  });

  it("aims an arm at a point (present / point at the board)", () => {
    const { d } = rig();
    const target = new THREE.Vector3(700, 500, -200);
    d.aim.w = 1;
    d.aim.side = 1;
    d.aim.kind = "point";
    d.aim.target.copy(target);
    d.update();
    const sh = d.pos("LeftArm");
    const dir = target.clone().sub(sh).normalize();
    const hand = d.pos("LeftHand").clone().sub(sh).normalize();
    expect(hand.dot(dir)).toBeGreaterThan(0.97);
  });

  it("looks at a point within the neck limits", () => {
    const { d } = rig();
    d.look.w = 1;
    d.look.target.set(2000, 600, 300); // far to his left
    d.update();
    const fwd = new THREE.Vector3(0, 0, 1).applyQuaternion(d.D[SPEAK_BONES.indexOf("Head")]);
    const yaw = Math.atan2(fwd.x, fwd.z);
    expect(yaw).toBeGreaterThan(0.3);
    expect(yaw).toBeLessThan(0.45);
  });
});

describe("board flow", () => {
  const box = (y = 560) => [[0, y, -260], [120, y - 10, -260], [240, y, -260]] as const;
  it("walks to the board, turns his back, writes the stroke with the pen down, then steps aside", async () => {
    const f = new BoardFlow({ boardZ: -260, x: 900 });
    let done = false;
    void f.stroke(box(), 700).then(() => (done = true));
    let penFrames = 0;
    let turned = false;
    for (let i = 0; i < 60 * 8 && !done; i++) {
      f.update(DT);
      await Promise.resolve();
      if (f.yaw === YAW_BOARD) turned = true;
      if (f.penDown) {
        penFrames++;
        expect(f.writeW).toBeGreaterThan(0.85);
        expect(f.tip[2]).toBeCloseTo(-260, 3);
      }
    }
    expect(done).toBe(true);
    expect(turned).toBe(true);
    expect(penFrames).toBeGreaterThan(35); // ≈ 700 ms
    expect(f.frontness).toBeLessThan(0.05);
    const { side, done: aside } = f.stepAside(0, 240);
    let back = false;
    void aside.then(() => (back = true));
    for (let i = 0; i < 60 * 6 && !back; i++) {
      f.update(DT);
      await Promise.resolve();
    }
    expect(back).toBe(true);
    expect(f.frontness).toBe(1);
    expect(f.x > 240 + 100 || f.x < -100).toBe(true); // out of the phrase
    expect(side).toBe(f.x > 120 ? -1 : 1);
    for (let i = 0; i < 30; i++) f.update(DT);
    expect(f.writeW).toBeLessThan(0.01);
  });
});

describe("speaking tutor (composition)", () => {
  function tutor(): SpeakingTutor {
    const parent = new THREE.Group();
    return speakingTutorFrom(buildTemplate(), parent, { x: 900, seed: 3, reducedMotion: false });
  }
  const quiet = { talking: false, amp: 0 };

  it("queues a gesture while he writes and plays it when he faces the learner; board cues aim at the phrase", async () => {
    const t = tutor();
    let wrote = false;
    void t.write([[100, 560, -260], [300, 560, -260]], 600).then(() => (wrote = true));
    for (let i = 0; i < 60 * 6 && !t.penDown; i++) {
      t.update(DT, quiet);
      await Promise.resolve();
    }
    expect(t.penDown).toBe(true);
    expect(t.flow.frontness).toBeLessThan(0.1);
    expect(t.playCue("wave")).toBe(true);
    expect(t.anim.queuedCue).toBe("wave");
    expect(t.anim.cue).toBeNull();
    for (let i = 0; i < 300 && !wrote; i++) {
      t.update(DT, quiet);
      await Promise.resolve();
    }
    let finished = false;
    void t.finishPhrase({ min: new THREE.Vector3(100, 520, -260), max: new THREE.Vector3(300, 600, -260) }).then(() => (finished = true));
    for (let i = 0; i < 60 * 6 && !finished; i++) {
      t.update(DT, quiet);
      await Promise.resolve();
    }
    expect(finished).toBe(true);
    // he faces the learner: the queued wave has played (or the ta-da took its place in the slot)
    expect(t.anim.queuedCue).toBeNull();
    expect(["wave", "ta_da"]).toContain(t.anim.cue);
    // present: the arm on the phrase's side reaches toward it
    for (let i = 0; i < 120; i++) t.update(DT, quiet);
    expect(t.presentBoard()).toBe(true);
    let maxAim = 0;
    for (let i = 0; i < 60; i++) {
      t.update(DT, quiet);
      maxAim = Math.max(maxAim, t.driver.aim.w);
    }
    expect(maxAim).toBeGreaterThan(0.9);
    expect(t.anim.cue).toBe("present_board");
    // the phrase is on his right (he stepped out past its right end) → the right arm presents
    expect(t.anim.aimSide).toBe(t.flow.x > 200 ? -1 : 1);
  });

  it("a whole write → step aside → ta-da → present → talk loop: no snaps, no NaN, chalk on target", async () => {
    const t = tutor();
    const sk = t.skeleton;
    const prev = sk.bones.map((b) => b.obj.quaternion.clone());
    let worstStep = 0;
    let worstAt = "";
    let worstIk = 0;
    let nan = false;
    let frames = 0;
    let busy = true;
    const strokes: [number, number, number][][] = [
      [[100, 600, -260], [130, 560, -260], [160, 600, -260]],
      [[200, 600, -260], [200, 560, -260]],
      [[260, 600, -260], [300, 580, -260], [260, 560, -260]],
      [[420, 520, -260], [470, 510, -260], [520, 520, -260]],
    ];
    (async () => {
      for (const s of strokes) {
        await t.write(s, 500);
        t.penUp();
      }
      await t.finishPhrase({ min: new THREE.Vector3(100, 500, -260), max: new THREE.Vector3(520, 610, -260) });
      await t.flow.wait(1600);
      t.presentBoard();
      await t.flow.wait(2400);
      t.playCue("talk_casual");
      await t.flow.wait(1500);
      t.releaseCue();
      busy = false;
    })();
    for (let i = 0; i < 60 * 30 && busy; i++) {
      const talking = i % 200 < 120;
      t.update(DT, { talking, amp: talking ? 0.5 + 0.4 * Math.sin(i / 3) : 0 });
      await Promise.resolve();
      frames++;
      sk.bones.forEach((b, k) => {
        const qn = b.obj.quaternion;
        if (!Number.isFinite(qn.x + qn.y + qn.z + qn.w)) nan = true;
        // fingers move fast on purpose (a fist pump); judge the body and arms
        if (!/Hand(Thumb|Index|Middle|Ring|Pinky)/.test(b.obj.name)) {
          const st = prev[k].angleTo(qn);
          if (st > worstStep) {
            worstStep = st;
            worstAt = `${b.obj.name} @${i} ${t.debug.mode} f${t.flow.frontness.toFixed(2)} w${t.flow.writeW.toFixed(2)} aim${t.driver.aim.w.toFixed(2)} ${t.debug.cueVariant}`;
          }
        }
        prev[k].copy(qn);
      });
      if (t.penDown) worstIk = Math.max(worstIk, t.driver.ikErr);
    }
    expect(busy).toBe(false);
    expect(nan).toBe(false);
    expect(frames).toBeGreaterThan(300);
    expect(worstIk).toBeLessThan(4);
    expect(worstStep, worstAt).toBeLessThan(0.2); // rad per frame at 60 fps
  });
});

describe("gestures on the boy's own proportions", () => {
  // Rough boxes of his chest and head (model frame, rig px). A hand knuckle or wrist inside one = the hand
  // goes through the body. The poses were tuned on this skeleton, not on the board tutors.
  const inside = (p: THREE.Vector3) => ({
    chest: p.y > 300 && p.y < 520 ? Math.min(85 - Math.abs(p.x), 45 - p.z) : 0,
    head: p.y > 550 && p.y < 690 ? Math.min(70 - Math.abs(p.x), 50 - p.z) : 0,
  });
  it.each([-320, 320])("no hand passes through his chest or head in any cue variant (phrase at x %i)", (aimX) => {
    const bad: string[] = [];
    let played = 0;
    for (const cue of ONE_SHOT_CUES) {
      for (const clip of SPEAK_CLIPS[cue]) {
        for (let seed = 1; seed <= 12; seed++) {
          const t = speakingTutorFrom(buildTemplate(), new THREE.Group(), { x: 0, seed, reducedMotion: false });
          for (let i = 0; i < 30; i++) t.update(DT, { talking: false, amp: 0 });
          t.setAimTarget(new THREE.Vector3(aimX, 560, -260));
          let ok = false;
          for (let k = 0; k < 12 && !ok; k++) {
            t.playCue(cue);
            t.update(DT, { talking: false, amp: 0 });
            ok = t.anim.cueVariant === clip.name;
          }
          if (!ok) continue;
          played++;
          for (let f = 0; f < (clip.dur / 1000) * 60 + 20; f++) {
            t.update(DT, { talking: false, amp: 0 });
            for (const n of ["LeftHandMiddle1", "RightHandMiddle1", "LeftHand", "RightHand"]) {
              const { chest, head } = inside(t.driver.pos(n));
              if (chest > 0 || head > 4) bad.push(`${clip.name} f${f} ${n} chest ${chest.toFixed(0)} head ${head.toFixed(0)}`);
            }
          }
          break;
        }
      }
    }
    expect(played).toBeGreaterThan(30);
    expect(bad.slice(0, 5)).toEqual([]);
  });
});

describe("clap on the v2 hands (38 px palms)", () => {
  it("every clap brings the palms to contact and stops there (no overlap), on every seed", () => {
    const seen: string[] = [];
    for (const want of ["clap.three", "clap.high"]) {
      for (let seed = 1; seed <= 40 && seen.filter((x) => x.startsWith(want)).length < 4; seed++) {
        const t = speakingTutorFrom(buildTemplate(), new THREE.Group(), { x: 0, seed, reducedMotion: false });
        for (let i = 0; i < 30; i++) t.update(DT, { talking: false, amp: 0 });
        let ok = false;
        for (let k = 0; k < 12 && !ok; k++) {
          t.playCue("clap");
          t.update(DT, { talking: false, amp: 0 });
          ok = t.anim.cueVariant === want;
        }
        if (!ok) continue;
        const mins: number[] = [];
        let prev = Infinity;
        let falling = false;
        for (let f = 0; f < 90; f++) {
          t.update(DT, { talking: false, amp: 0 });
          const d = t.driver.pos("LeftHandMiddle1").distanceTo(t.driver.pos("RightHandMiddle1"));
          if (d > prev && falling) mins.push(prev);
          falling = d < prev;
          prev = d;
        }
        seen.push(`${want}#${seed}: ${mins.map((m) => m.toFixed(0)).join("/")}`);
        expect(mins.length, seen.at(-1)).toBe(3);
        // knuckles ~38 px apart = palms touching; closer = the hands overlap; > 54 = they never met
        for (const m of mins) expect(m, seen.at(-1)).toBeGreaterThanOrEqual(34);
        for (const m of mins) expect(m, seen.at(-1)).toBeLessThanOrEqual(54);
      }
    }
    expect(seen.length).toBeGreaterThanOrEqual(4);
  });
});
