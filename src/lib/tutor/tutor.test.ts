import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { DEG, easeInOutCubic, easeOutBack, fadeTo, fadeValue, newFade, newRng, noise1, smootherstep, springStep } from "./math";
import { BLINK_MS, LONG_BLINK_MS, MAX_GAP_MS, MIN_GAP_MS, newBlink, stepBlink } from "./blink";
import { AUDIO_LEAD_MS, ENV_STEP_MS, MIN_HOLD_MS, RELEASE_MS, REST_AFTER_MS, envelopeLevel, levelFor, newMouth, stepMouth } from "./lipsync";
import { mouth as appMouth } from "@/lib/audio/lipsync";
import { BODY_TWIST_MAX, PITCH_MAX, YAW_MAX, lookAngles } from "./lookat";
import { WALK_VMAX, legAmpFor, newTurn, phaseAdvance, stepLength, turnYaw, walkDuration, walkProgress, walkSpeed } from "./walk";
import { solveTwoBone, newIKResult } from "./ik";
import { CLIPS, C, N_CH, sampleClip } from "./gestures";
import { rigFromScene, type TripoId } from "./load";
import { BEND_MAX, GESTURES, bendFor, createTutorController, invEase, writeBandOf } from "./controller";

// ── a synthetic rig with the Tripo node tree (ziyo's measurements, no meshes) ─────────────────
function fakeRig(id: TripoId = "ziyo") {
  const scene = new THREE.Group();
  const node = (name: string, parent: THREE.Object3D, x = 0, y = 0, z = 0) => {
    const o = new THREE.Group();
    o.name = name;
    o.position.set(x, y, z);
    parent.add(o);
    return o;
  };
  const tutor = node("tutor", scene);
  const body = node("body", tutor);
  const head = node("head", body, 0, 514, 0);
  for (const n of ["mouth_rest", "mouth_0", "mouth_1", "mouth_2", "mouth_3", "lid_L", "lid_R"]) node(n, head);
  node("legL", body, -61, 285, 16);
  node("legR", body, 61, 285, 16);
  const shP = node("shP", body, 162, 470, -11);
  node("elP", shP, 0, -81, 0);
  const shW = node("shW", body, -162, 470, -11);
  const elW = node("elW", shW, 0, -81, 0);
  node("chalkW", elW, 0, -123, 0);
  return rigFromScene(id, scene);
}

describe("easing + crossfades", () => {
  it("easings start at 0, end at 1 and are monotonic (except the follow-through overshoot)", () => {
    for (const f of [easeInOutCubic, smootherstep]) {
      expect(f(0)).toBeCloseTo(0);
      expect(f(1)).toBeCloseTo(1);
      let prev = -1;
      for (let x = 0; x <= 1.0001; x += 0.01) {
        expect(f(x)).toBeGreaterThanOrEqual(prev - 1e-9);
        prev = f(x);
      }
    }
    expect(Math.max(...Array.from({ length: 101 }, (_, i) => easeOutBack(i / 100)))).toBeGreaterThan(1); // overshoot
    expect(easeOutBack(1)).toBeCloseTo(1);
  });

  it("a crossfade is eased (slow at both ends), clamps to 150–250 ms and never snaps when retargeted", () => {
    const f = newFade(0);
    fadeTo(f, 1, 0, 50); // clamped up to 150
    expect(f.dur).toBe(150);
    fadeTo(f, 0, 0, 400); // already heading to 1 → retarget from current value 0
    expect(f.dur).toBe(250);
    const g = newFade(0);
    fadeTo(g, 1, 0, 200);
    expect(fadeValue(g, 0)).toBe(0);
    expect(fadeValue(g, 20)).toBeLessThan(0.02); // slow start (linear would be 0.1)
    expect(fadeValue(g, 100)).toBeCloseTo(0.5);
    expect(fadeValue(g, 200)).toBe(1);
    // retarget mid-way: starts from the current value, no jump
    const mid = fadeValue(g, 120);
    fadeTo(g, 0, 120, 200);
    expect(fadeValue(g, 120)).toBeCloseTo(mid);
    expect(fadeValue(g, 121)).toBeCloseTo(mid, 2);
  });

  it("crossfade weights of two layers always sum to 1", () => {
    const a = newFade(1);
    const b = newFade(0);
    fadeTo(a, 0, 0, 220);
    fadeTo(b, 1, 0, 220);
    for (let t = 0; t <= 260; t += 5) expect(fadeValue(a, t) + fadeValue(b, t)).toBeCloseTo(1, 9);
  });

  it("critically damped springs never overshoot a fixed target, at any frame rate", () => {
    for (const dt of [1 / 144, 1 / 60, 1 / 30]) {
      const s = new Float32Array([0]);
      const v = new Float32Array([0]);
      let max = 0;
      for (let t = 0; t < 2; t += dt) {
        springStep(s, v, 0, 1, 9, dt);
        max = Math.max(max, s[0]);
      }
      expect(max).toBeLessThanOrEqual(1 + 1e-6);
      expect(s[0]).toBeGreaterThan(0.99);
    }
  });

  it("the stroke time map is monotonic, 0→0 and 1→1, slower at the ends", () => {
    expect(invEase(0)).toBeCloseTo(0);
    expect(invEase(1)).toBeCloseTo(1);
    let prev = -1;
    for (let a = 0; a <= 1; a += 0.01) {
      expect(invEase(a)).toBeGreaterThan(prev);
      prev = invEase(a);
    }
    // time per unit of arc is larger at the ends than in the middle (hand speeds up, then slows)
    expect(invEase(0.05) - invEase(0)).toBeGreaterThan(invEase(0.525) - invEase(0.475));
  });
});

describe("look-at", () => {
  it("clamps yaw to ±35° (plus ≤ 12° of body twist) and pitch to ±10°", () => {
    const o = { headYaw: 0, headPitch: 0, bodyTwist: 0 };
    lookAngles(o, 0, 500, 0, 1000, 500, 10); // far to the side
    expect(o.headYaw).toBeCloseTo(YAW_MAX);
    expect(o.bodyTwist).toBeCloseTo(BODY_TWIST_MAX);
    lookAngles(o, 0, 500, 0, -1000, 2500, 100); // up and to the other side
    expect(o.headYaw).toBeCloseTo(-YAW_MAX);
    expect(o.headPitch).toBeCloseTo(PITCH_MAX);
    lookAngles(o, 0, 500, 0, 0, -2000, 300); // down
    expect(o.headPitch).toBeCloseTo(-PITCH_MAX);
    lookAngles(o, 0, 500, 0, 0, 500, 1000); // straight ahead
    expect(o.headYaw).toBeCloseTo(0);
    expect(o.headPitch).toBeCloseTo(0);
    lookAngles(o, 0, 500, 0, 100, 520, 1000); // small angles pass through, split head / body
    expect(o.headYaw + o.bodyTwist).toBeCloseTo(Math.atan2(100, 1000));
    expect(Math.abs(o.bodyTwist)).toBeLessThan(Math.abs(o.headYaw));
  });

  it("the controller keeps the head inside the limits for any target (Lola: ±10° pitch and roll)", () => {
    for (const id of ["ziyo", "lola"] as const) {
      const rig = fakeRig(id);
      const ctl = createTutorController(rig, { calm: false, seed: 3 });
      const targets = [new THREE.Vector3(5000, 9000, 10), new THREE.Vector3(-5000, -9000, 10), new THREE.Vector3(0, 0, -3000)];
      for (const tg of targets) {
        ctl.lookAt(tg);
        void ctl.gesture("nod");
        for (let i = 0; i < 120; i++) {
          ctl.update(1 / 60);
          expect(Math.abs(rig.head.rotation.y)).toBeLessThanOrEqual(40 * DEG + 1e-6);
          if (id === "lola") {
            expect(Math.abs(rig.head.rotation.x)).toBeLessThanOrEqual(10 * DEG + 1e-6);
            expect(Math.abs(rig.head.rotation.z)).toBeLessThanOrEqual(10 * DEG + 1e-6);
          } else expect(Math.abs(rig.head.rotation.x)).toBeLessThanOrEqual(16 * DEG + 1e-6);
        }
      }
      ctl.dispose();
    }
  });
});

describe("blink scheduler", () => {
  it.each([1, 7, 42])("every 2.5–5 s, 110 ms, ~15 %% doubles (seed %i)", (seed) => {
    const rng = newRng(seed);
    const b = newBlink();
    let starts = 0;
    let doubles = 0;
    let closed = 0;
    let prev = false;
    let lastFirst = -1;
    const gaps: number[] = [];
    for (let t = 0; t < 600_000; t += 10) {
      const c = stepBlink(b, t, rng);
      if (c) closed += 10;
      if (c && !prev) {
        starts++;
        if (lastFirst >= 0 && t - lastFirst < 400) doubles++;
        else {
          if (lastFirst >= 0) gaps.push(t - lastFirst);
          lastFirst = t;
        }
      }
      prev = c;
    }
    expect(Math.min(...gaps)).toBeGreaterThanOrEqual(MIN_GAP_MS - 10);
    expect(Math.max(...gaps)).toBeLessThanOrEqual(MAX_GAP_MS + 10);
    const singles = starts - doubles;
    expect(doubles / singles).toBeGreaterThan(0.08);
    expect(doubles / singles).toBeLessThan(0.24);
    expect(closed / starts).toBeGreaterThan(BLINK_MS * 0.8);
    expect(closed / starts).toBeLessThan(BLINK_MS * 1.2);
  });

  it("blinks longer while thinking", () => {
    const rng = newRng(5);
    const b = newBlink();
    let run = 0;
    let longest = 0;
    for (let t = 0; t < 20_000; t += 10) {
      if (stepBlink(b, t, rng, true)) run += 10;
      else {
        longest = Math.max(longest, run);
        run = 0;
      }
    }
    expect(longest).toBeGreaterThanOrEqual(LONG_BLINK_MS - 10);
  });
});

describe("walk", () => {
  it("speed eases in and out and peaks at WALK_VMAX", () => {
    const d = 900;
    const T = walkDuration(d);
    expect(walkSpeed(0, T, d)).toBeCloseTo(0);
    expect(walkSpeed(T, T, d)).toBeCloseTo(0);
    expect(walkSpeed(T / 2, T, d)).toBeCloseTo(WALK_VMAX, 6);
    expect(walkProgress(T, T)).toBe(1);
    // speed is the derivative of the progress, and it eases in (no jump at the start)
    const h = 1e-4;
    for (const t of [0.05, 0.2, T / 2, T - 0.2, T - 0.05]) expect(((walkProgress(t + h, T) - walkProgress(t - h, T)) / (2 * h)) * d).toBeCloseTo(walkSpeed(t, T, d), 1);
    expect(walkSpeed(0.02, T, d)).toBeLessThan(WALK_VMAX * 0.02);
    // a short shuffle never reaches cruising speed
    const ts = walkDuration(60);
    expect(walkSpeed(ts / 2, ts, 60)).toBeLessThan(WALK_VMAX);
    expect(walkProgress(ts, ts)).toBe(1);
  });

  it("stride is tied to distance (no foot sliding): the planted foot moves exactly with the hips", () => {
    const hipH = 285;
    // integrate a walk at 60 fps: phase from distance, speed-dependent amplitude
    const d = 1200;
    const T = walkDuration(d);
    let phase = 0;
    let prevP = 0;
    let maxSlip = 0;
    for (let t = 1 / 60; t <= T; t += 1 / 60) {
      const p = walkProgress(t, T);
      const ds = (p - prevP) * d;
      prevP = p;
      const amp = legAmpFor(walkSpeed(t, T, d));
      const dPhase = phaseAdvance(ds, hipH, amp);
      // foot of the stance leg: x = hipH·sin(amp·sin(phase)); its motion relative to the ground =
      // body motion − foot motion under the hip; averaged over a step it must cancel
      const before = hipH * Math.sin(amp * Math.sin(phase));
      phase += dPhase;
      const after = hipH * Math.sin(amp * Math.sin(phase));
      // per half-cycle the body moves stepLength = 2·h·sin(amp) for a phase change of π
      maxSlip = Math.max(maxSlip, Math.abs((dPhase / Math.PI) * stepLength(hipH, amp) - ds));
      void before;
      void after;
    }
    expect(maxSlip).toBeLessThan(1e-6);
    // and the number of steps follows the distance, not the time
    const steps = phase / Math.PI;
    expect(steps).toBeGreaterThan(d / stepLength(hipH, legAmpFor(WALK_VMAX)) - 0.01);
  });

  it("the controller's legs only swing while the body moves, and the walk ends at the spot", () => {
    const rig = fakeRig();
    const ctl = createTutorController(rig, { calm: false, seed: 9 });
    const scene = new THREE.Scene();
    scene.add(ctl.root);
    let done = false;
    void ctl.walkTo(new THREE.Vector3(600, 0, 0)).then(() => (done = true));
    let maxLeg = 0;
    for (let i = 0; i < 60 * 6 && !done; i++) {
      ctl.update(1 / 60);
      maxLeg = Math.max(maxLeg, Math.abs(rig.legL.rotation.x));
    }
    return Promise.resolve().then(() => {
      expect(done).toBe(true);
      expect(ctl.root.position.x).toBeCloseTo(600);
      expect(maxLeg).toBeGreaterThan(0.15);
      ctl.dispose();
    });
  });

  it("turns wind up the other way first, then overshoot a little and settle", () => {
    const tr = newTurn();
    tr.from = 0;
    tr.to = Math.PI;
    tr.dur = 0.8;
    const ys: number[] = [];
    for (tr.t = 0; tr.t <= 0.8 + 1e-9; tr.t += 0.01) ys.push(turnYaw(tr));
    expect(Math.min(...ys)).toBeLessThan(0); // anticipation
    expect(Math.max(...ys)).toBeGreaterThan(Math.PI); // follow-through
    expect(ys[ys.length - 1]).toBeCloseTo(Math.PI, 3);
    tr.calm = true;
    const calm: number[] = [];
    for (tr.t = 0; tr.t <= 0.8 + 1e-9; tr.t += 0.01) calm.push(turnYaw(tr));
    expect(Math.min(...calm)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...calm)).toBeLessThanOrEqual(Math.PI + 1e-9);
  });
});

describe("lip-sync smoothing", () => {
  it("hysteresis between frames", () => {
    expect(levelFor(0.11, 0)).toBe(1);
    expect(levelFor(0.08, 1)).toBe(1); // between 0.07 and 0.10: stays
    expect(levelFor(0.06, 1)).toBe(0);
    expect(levelFor(0.6, 0)).toBe(3);
    expect(levelFor(0.45, 3)).toBe(3);
    expect(levelFor(0.4, 3)).toBe(2);
  });

  it("fast attack, slower release, ≥ 60 ms per frame, rest face 120 ms after the sentence", () => {
    const m = newMouth();
    let t = 0;
    let firstOpen = -1;
    let changes = 0;
    let lastChange = -1e9;
    let minHold = 1e9;
    let prev = -1;
    let seed = 3;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (; t < 3000; t += 1000 / 60) {
      const f = stepMouth(m, t, 1000 / 60, true, rnd() < 0.2 ? 0 : rnd());
      if (f >= 1 && firstOpen < 0) firstOpen = t;
      if (f !== prev) {
        if (changes > 0) minHold = Math.min(minHold, t - lastChange);
        changes++;
        lastChange = t;
        prev = f;
      }
    }
    expect(firstOpen).toBeLessThan(120); // opens within a few frames
    expect(changes).toBeGreaterThan(10); // it does move
    expect(minHold).toBeGreaterThanOrEqual(MIN_HOLD_MS - 1e-6);
    const stop = t;
    let restAt = -1;
    for (; t < stop + 600; t += 1000 / 60) if (stepMouth(m, t, 1000 / 60, false, 0) === -1 && restAt < 0) restAt = t;
    expect(restAt - stop).toBeGreaterThanOrEqual(REST_AFTER_MS);
    expect(restAt - stop).toBeLessThan(REST_AFTER_MS + MIN_HOLD_MS + 20);
  });

  it("flags beats on stressed syllables, at least 380 ms apart", () => {
    const m = newMouth();
    const beats: number[] = [];
    for (let t = 0; t < 4000; t += 1000 / 60) {
      const amp = t % 500 < 120 ? 0.9 : 0.15; // a stressed syllable every 500 ms
      stepMouth(m, t, 1000 / 60, true, amp);
      if (m.beat) beats.push(t);
    }
    expect(beats.length).toBeGreaterThanOrEqual(5);
    for (let i = 1; i < beats.length; i++) expect(beats[i] - beats[i - 1]).toBeGreaterThanOrEqual(380);
  });
});

describe("IK", () => {
  it("puts the chalk tip on the target when it is in reach, elbow toward the pole", () => {
    const out = newIKResult();
    const sh = new THREE.Vector3(-162, 470, -11);
    const upper = new THREE.Vector3(0, -81, 0);
    const fore = new THREE.Vector3(0, -123, 0);
    const pole = new THREE.Vector3(-0.35, -1, -0.5);
    for (const tg of [new THREE.Vector3(-200, 560, 120), new THREE.Vector3(-100, 400, 150), new THREE.Vector3(-300, 470, 60)]) {
      solveTwoBone(out, sh, tg, upper, fore, pole);
      const elbow = upper.clone().applyQuaternion(out.sh).add(sh);
      const tip = fore.clone().applyQuaternion(out.el).add(upper).applyQuaternion(out.sh).add(sh);
      expect(tip.distanceTo(tg)).toBeLessThan(0.5);
      expect(elbow.y).toBeLessThan(Math.max(sh.y, tg.y) + 1e-6); // elbow hangs low
    }
    solveTwoBone(out, sh, new THREE.Vector3(-162, 470, 900), upper, fore, pole);
    expect(out.stretched).toBe(true);
  });

  it("the controller's chalk follows a written stroke", async () => {
    const rig = fakeRig();
    const ctl = createTutorController(rig, { calm: true, seed: 1 });
    const scene = new THREE.Scene();
    scene.add(ctl.root);
    ctl.event("writeStart");
    for (let i = 0; i < 90; i++) ctl.update(1 / 60); // turn to the board
    // a short stroke right in front of the writing hand (board behind the tutor, at z = −150)
    const path = [new THREE.Vector3(150, 560, -150), new THREE.Vector3(230, 560, -150)];
    void ctl.write(path, 500); // first stroke: he steps into place
    for (let i = 0; i < 180; i++) ctl.update(1 / 60);
    ctl.penUp();
    for (let i = 0; i < 20; i++) ctl.update(1 / 60);
    let done = false;
    void ctl.write(path, 500).then(() => (done = true));
    let worst = 0;
    const tip = new THREE.Vector3();
    for (let i = 0; i < 60; i++) {
      ctl.update(1 / 60);
      scene.updateMatrixWorld(true);
      rig.chalkW.getWorldPosition(tip);
      if (i > 20 && i < 28) worst = Math.max(worst, Math.abs(tip.y - 560) + Math.abs(tip.z + 150));
    }
    await Promise.resolve();
    expect(done).toBe(true);
    expect(worst).toBeLessThan(6);
    ctl.dispose();
  });

  it("writing a long row: he steps BEFORE the pen goes down, and on the board the chalk is exactly on the stroke", async () => {
    const rig = fakeRig();
    const ctl = createTutorController(rig, { calm: true, seed: 4 });
    const scene = new THREE.Scene();
    scene.add(ctl.root);
    ctl.setAnchors({ learner: new THREE.Vector3(0, 600, 3000), boardNormal: new THREE.Vector3(0, 0, 1) });
    ctl.event("writeStart");
    for (let i = 0; i < 90; i++) ctl.update(1 / 60);
    const tip = new THREE.Vector3();
    const seg = new THREE.Line3();
    const onSeg = new THREE.Vector3();
    let worst = 0;
    let downWhileWalking = 0;
    let downFrames = 0;
    let steps = 0;
    let wasWalking = false;
    // ten short horizontal strokes marching 90 units at a time along the board (far beyond one reach)
    for (let g = 0; g < 10; g++) {
      const a = new THREE.Vector3(-300 + g * 90, 520, -150);
      const b = new THREE.Vector3(-240 + g * 90, 520, -150);
      seg.set(a, b);
      let done = false;
      void ctl.write([a, b], 300).then(() => (done = true));
      for (let i = 0; i < 60 * 4 && !done; i++) {
        ctl.update(1 / 60);
        const d = ctl.debug;
        if (d.walking && !wasWalking) steps++;
        wasWalking = d.walking;
        if (!d.penDown) continue;
        downFrames++;
        if (d.walking) downWhileWalking++;
        scene.updateMatrixWorld(true);
        rig.chalkW.getWorldPosition(tip);
        worst = Math.max(worst, tip.distanceTo(seg.closestPointToPoint(tip, true, onSeg)));
      }
      await Promise.resolve();
      expect(done).toBe(true);
      ctl.penUp();
      for (let i = 0; i < 8; i++) ctl.update(1 / 60);
    }
    expect(downFrames).toBeGreaterThan(100);
    expect(downWhileWalking).toBe(0);
    expect(worst).toBeLessThan(1);
    expect(steps).toBeGreaterThanOrEqual(2); // he moved along the board…
    expect(steps).toBeLessThanOrEqual(7); // …but not for every glyph
    ctl.dispose();
  });

  it("the chalk is always drawable (shader compiled at load): hidden by scale, grows in when writing", () => {
    const rig = fakeRig();
    const ctl = createTutorController(rig, { calm: false, seed: 3 });
    const scene = new THREE.Scene();
    scene.add(ctl.root);
    expect(rig.chalk.visible).toBe(true);
    expect(rig.chalk.frustumCulled).toBe(false);
    expect(rig.chalk.scale.x).toBeLessThan(0.01);
    ctl.event("writeStart");
    for (let i = 0; i < 30; i++) ctl.update(1 / 60);
    expect(rig.chalk.scale.x).toBeCloseTo(1);
    ctl.event("writeEnd");
    for (let i = 0; i < 30; i++) ctl.update(1 / 60);
    expect(rig.chalk.visible).toBe(true);
    expect(rig.chalk.scale.x).toBeLessThan(0.01);
    ctl.dispose();
  });

  it("low rows: a hip bend (planned per stroke) with the feet planted", async () => {
    expect(bendFor(470, 204, 600)).toBe(0);
    expect(bendFor(470, 204, 470 - 0.55 * 204)).toBe(0);
    expect(bendFor(470, 204, 470 - 0.75 * 204)).toBeCloseTo(BEND_MAX / 2);
    expect(bendFor(470, 204, 0)).toBe(BEND_MAX);
    const band = writeBandOf(470, 204);
    expect(band.low).toBeLessThan(band.high);
    expect(bendFor(470, 204, band.low)).toBeCloseTo(BEND_MAX);

    const rig = fakeRig();
    const ctl = createTutorController(rig, { calm: true, seed: 2 });
    const scene = new THREE.Scene();
    scene.add(ctl.root);
    ctl.event("writeStart");
    for (let i = 0; i < 90; i++) ctl.update(1 / 60);
    const foot = () => {
      scene.updateMatrixWorld(true);
      return rig.legL.localToWorld(new THREE.Vector3(0, -285, 0));
    };
    const y = band.low + 10;
    void ctl.write([new THREE.Vector3(150, y, -150), new THREE.Vector3(200, y, -150)], 600);
    for (let i = 0; i < 60 * 3 && ctl.debug.walking === false; i++) ctl.update(1 / 60);
    for (let i = 0; i < 60 * 3 && ctl.debug.walking; i++) ctl.update(1 / 60);
    const before = foot();
    let maxLean = 0;
    for (let i = 0; i < 60; i++) {
      ctl.update(1 / 60);
      maxLean = Math.max(maxLean, rig.body.rotation.x);
    }
    expect(maxLean).toBeGreaterThan(0.3); // bent over for the low row
    expect(foot().distanceTo(before)).toBeLessThan(4); // feet stayed where they were
    expect(ctl.writeBand().low).toBeCloseTo(band.low);
    ctl.root.scale.setScalar(0.002);
    expect(ctl.writeBand().high).toBeCloseTo(band.high * 0.002);
    ctl.dispose();
  });
});

describe("gestures", () => {
  it("every clip starts and ends at rest and has anticipation (moves the other way first) on its main track", () => {
    const out = new Float32Array(N_CH);
    for (const name of GESTURES) {
      const clip = CLIPS[name];
      out.fill(0);
      sampleClip(clip, 0, 1, false, out);
      for (let i = 0; i < N_CH; i++) expect(Math.abs(out[i])).toBeLessThan(1e-9);
      out.fill(0);
      sampleClip(clip, clip.dur, 1, false, out);
      for (let i = 0; i < N_CH; i++) expect(Math.abs(out[i])).toBeLessThan(1e-9);
      const main = clip.tracks[0][1];
      const peak = main.reduce((a, k) => (Math.abs(k[1]) > Math.abs(a) ? k[1] : a), 0);
      expect(main.some((k) => k[1] !== 0 && Math.sign(k[1]) !== Math.sign(peak))).toBe(true);
    }
  });

  it("calm mode: 30 % amplitude and no jump", () => {
    const full = new Float32Array(N_CH);
    const calm = new Float32Array(N_CH);
    let maxY = 0;
    for (let t = 0; t < CLIPS.cheer.dur; t += 10) {
      full.fill(0);
      calm.fill(0);
      sampleClip(CLIPS.cheer, t, 1, false, full);
      sampleClip(CLIPS.cheer, t, 1, true, calm);
      maxY = Math.max(maxY, calm[C.rootY]);
      expect(calm[C.pOut]).toBeCloseTo(full[C.pOut] * 0.3, 6);
      expect(calm[C.squash]).toBe(0);
    }
    expect(maxY).toBeLessThanOrEqual(0);
  });

  it("gesture() resolves after the clip, and a new gesture crossfades the old one out", async () => {
    const rig = fakeRig();
    const ctl = createTutorController(rig, { calm: false, seed: 2 });
    let a = false;
    let b = false;
    void ctl.gesture("wave").then(() => (a = true));
    for (let i = 0; i < 30; i++) ctl.update(1 / 60);
    const before = rig.shP.rotation.z;
    void ctl.gesture("nod").then(() => (b = true));
    ctl.update(1 / 60); // gestures are queued and start on the next frame (or with a pending line's sound)
    await Promise.resolve();
    expect(a).toBe(true); // the interrupted one resolves
    expect(Math.abs(rig.shP.rotation.z - before)).toBeLessThan(0.15); // no snap
    for (let i = 0; i < 70; i++) ctl.update(1 / 60);
    await Promise.resolve();
    expect(b).toBe(true);
    ctl.dispose();
  });
});

describe("seeded determinism", () => {
  const run = (seed: number) => {
    const rig = fakeRig();
    const ctl = createTutorController(rig, { calm: false, seed });
    const scene = new THREE.Scene();
    scene.add(ctl.root);
    const trace: number[] = [];
    void ctl.say("Salom! Bugun kasrlarni qo'shamiz.");
    for (let i = 0; i < 600; i++) {
      if (i === 200) void ctl.gesture("wave");
      if (i === 400) ctl.lookAt("answers");
      ctl.update(1 / 60);
      if (i % 10 === 0) {
        for (const o of [rig.head, rig.body, rig.shP, rig.shW, rig.legL]) trace.push(o.quaternion.x, o.quaternion.y, o.quaternion.z, o.quaternion.w);
        trace.push(rig.body.position.y, rig.lids[0].visible ? 1 : 0, rig.mouths.findIndex((m) => m.visible));
      }
    }
    ctl.dispose();
    return trace;
  };

  it("same seed → identical motion; another seed → different motion", () => {
    const a = run(7);
    const b = run(7);
    const c = run(8);
    expect(a).toEqual(b);
    expect(a).not.toEqual(c);
  });

  it("value noise is smooth, bounded and seed-dependent", () => {
    let maxStep = 0;
    let prev = noise1(1, 0);
    for (let t = 0.001; t < 50; t += 0.001) {
      const v = noise1(1, t);
      expect(Math.abs(v)).toBeLessThanOrEqual(1);
      maxStep = Math.max(maxStep, Math.abs(v - prev));
      prev = v;
    }
    expect(maxStep).toBeLessThan(0.01);
    expect(noise1(1, 3.3)).not.toBeCloseTo(noise1(2, 3.3), 5);
  });

  it("tolerates a missing update(): a huge dt is clamped (no jump)", () => {
    const rig = fakeRig();
    const ctl = createTutorController(rig, { calm: false, seed: 4 });
    for (let i = 0; i < 60; i++) ctl.update(1 / 60);
    const before = rig.head.quaternion.clone();
    ctl.update(30); // 30 s hidden
    expect(rig.head.quaternion.angleTo(before)).toBeLessThan(0.05);
    ctl.dispose();
  });
});

// ── voice ↔ mouth sync (say() on the audio clock) ─────────────────────────────────────────────
/** A stand-in for the shared <audio> element: the host plays it, the test moves its clock. */
class FakeAudio extends EventTarget {
  currentTime = 0;
  duration = Number.NaN;
  paused = true;
  ended = false;
  playbackRate = 1;
  /** the host starts THIS clip */
  play(durationSec: number) {
    this.duration = durationSec;
    this.currentTime = 0;
    this.paused = false;
    this.ended = false;
    this.dispatchEvent(new Event("playing"));
  }
  pause() {
    this.paused = true;
    this.dispatchEvent(new Event("pause"));
  }
  resume() {
    this.paused = false;
    this.dispatchEvent(new Event("playing"));
  }
  end() {
    this.paused = true;
    this.ended = true;
    this.dispatchEvent(new Event("ended"));
  }
  get el() {
    return this as unknown as HTMLAudioElement;
  }
}

const FRAME = 1 / 60;
/** Advance the tutor and (when playing) the audio clock by one frame. */
function frame(ctl: ReturnType<typeof createTutorController>, audio?: FakeAudio) {
  if (audio && !audio.paused) audio.currentTime += FRAME * audio.playbackRate;
  ctl.update(FRAME);
}
/** Envelope (x-tts-env layout, 20 ms per byte) that is silent except a 255 burst over [fromMs, toMs). */
function burstEnvelope(totalMs: number, fromMs: number, toMs: number) {
  const env = new Uint8Array(Math.ceil(totalMs / ENV_STEP_MS));
  for (let i = Math.floor(fromMs / ENV_STEP_MS); i < Math.ceil(toMs / ENV_STEP_MS); i++) env[i] = 255;
  return env;
}

describe("voice ↔ mouth sync", () => {
  it("envelopeLevel indexes the x-tts-env bytes by audio time + lead", () => {
    const env = new Uint8Array(100).map((_, i) => i);
    expect(envelopeLevel(env, 0.1, 0)).toBeCloseTo(5 / 255, 6); // 100 ms / 20 ms = byte 5
    expect(envelopeLevel(env, 0.1)).toBeCloseTo(7 / 255, 6); // default lead 45 ms → 145 ms → byte 7
    expect(envelopeLevel(env, 0.1, 0, 40)).toBeCloseTo(2 / 255, 6); // other step size
    expect(envelopeLevel(env, 0.019, 0)).toBe(0); // byte 0
    expect(envelopeLevel(env, -1, 0)).toBe(0); // before the clip
    expect(envelopeLevel(env, 2, 0)).toBe(0); // after the clip
    expect(AUDIO_LEAD_MS).toBe(45);
  });

  it("the mouth stays at rest until THIS clip plays, then opens with the voice; rest after 'ended'", async () => {
    const rig = fakeRig();
    const ctl = createTutorController(rig, { calm: false, seed: 3 });
    const audio = new FakeAudio();
    let done = false;
    ctl.event("speakStart"); // the runner sends this before say()
    void ctl.say("Salom! Bugun kasrlarni qo'shamiz.", audio.el, { envelope: burstEnvelope(2000, 300, 1600) }).then(() => (done = true));
    // TTS still loading: 1.5 s with the mouth shut, no talk posture
    for (let i = 0; i < 90; i++) {
      frame(ctl, audio);
      expect(ctl.debug.mouth).toBe(-1);
      expect(ctl.debug.talking).toBe(false);
    }
    audio.play(2);
    let opened = false;
    for (let i = 0; i < 100; i++) {
      frame(ctl, audio);
      if (ctl.debug.mouth >= 1) opened = true;
    }
    expect(opened).toBe(true);
    expect(ctl.debug.talking).toBe(true);
    audio.end();
    await Promise.resolve();
    expect(done).toBe(true);
    for (let i = 0; i < 15; i++) frame(ctl, audio);
    expect(ctl.debug.mouth).toBe(-1);
    expect(ctl.debug.talking).toBe(false);
    ctl.dispose();
  });

  for (const rate of [1, 1.5]) {
    it(`an envelope burst opens the mouth at the sound, never after it (playbackRate ${rate})`, () => {
      const rig = fakeRig();
      const ctl = createTutorController(rig, { calm: false, seed: 4 });
      const audio = new FakeAudio();
      audio.playbackRate = rate;
      const BURST = [1000, 1400]; // ms of audio
      void ctl.say("Bir ikkiga.", audio.el, { envelope: burstEnvelope(2500, BURST[0], BURST[1]) });
      audio.play(2.5);
      let openAt = -1;
      let closeAt = -1;
      let maxBefore = -1;
      for (let i = 0; i < 200; i++) {
        frame(ctl, audio);
        const ms = audio.currentTime * 1000;
        if (openAt < 0 && ms < BURST[0] - 200) maxBefore = Math.max(maxBefore, ctl.debug.mouth);
        if (openAt < 0 && ctl.debug.mouth >= 1) openAt = ms;
        if (openAt >= 0 && closeAt < 0 && ms > BURST[1] && ctl.debug.mouth <= 0) closeAt = ms;
      }
      const frameMs = FRAME * 1000 * rate; // audio ms per frame
      const leadAudioMs = AUDIO_LEAD_MS * rate; // the lead is wall time; in audio time it scales with the rate
      expect(maxBefore).toBeLessThanOrEqual(0); // silence before the burst: closed
      expect(openAt).toBeGreaterThanOrEqual(BURST[0] - leadAudioMs - frameMs); // not earlier than the lead
      expect(openAt).toBeLessThanOrEqual(BURST[0]); // never after the voice
      // closes once the release (90 ms) has decayed below the close threshold (0.07), minus the lead
      expect(closeAt).toBeGreaterThan(0);
      expect(closeAt).toBeLessThanOrEqual(BURST[1] + (RELEASE_MS * Math.log(1 / 0.07) - AUDIO_LEAD_MS) * rate + 2 * frameMs);
      ctl.dispose();
    });
  }

  it("pause (barge-in) → mouth rest, the line is not over; resume → talks again", async () => {
    const rig = fakeRig();
    const ctl = createTutorController(rig, { calm: false, seed: 5 });
    const audio = new FakeAudio();
    let done = false;
    void ctl.say("Nega maxrajlarni ko'paytirdik?", audio.el, { envelope: burstEnvelope(3000, 0, 3000) }).then(() => (done = true));
    audio.play(3);
    for (let i = 0; i < 20; i++) frame(ctl, audio);
    expect(ctl.debug.mouth).toBeGreaterThanOrEqual(1);
    audio.pause();
    for (let i = 0; i < 30; i++) frame(ctl, audio);
    expect(ctl.debug.mouth).toBe(-1);
    await Promise.resolve();
    expect(done).toBe(false);
    audio.resume();
    for (let i = 0; i < 5; i++) frame(ctl, audio);
    expect(ctl.debug.mouth).toBeGreaterThanOrEqual(1);
    ctl.dispose();
  });

  it("an 'ended' left over from the previous clip does not end a line that hasn't played yet", async () => {
    const rig = fakeRig();
    const ctl = createTutorController(rig, { calm: false, seed: 6 });
    const audio = new FakeAudio();
    audio.paused = false;
    audio.currentTime = 1.2; // the previous line is finishing
    let done = false;
    void ctl.say("Davom etamiz.", audio.el).then(() => (done = true));
    audio.end();
    await Promise.resolve();
    expect(done).toBe(false);
    for (let i = 0; i < 10; i++) frame(ctl, audio);
    expect(ctl.debug.talking).toBe(false);
    ctl.dispose();
  });

  it("a line's gesture (asked just before say) starts with the voice, not with the TTS request", () => {
    const rig = fakeRig();
    const ctl = createTutorController(rig, { calm: false, seed: 7 });
    const audio = new FakeAudio();
    void ctl.gesture("wave"); // runner: gesture, then a few microtasks later say()
    void ctl.say("Salom!", audio.el);
    for (let i = 0; i < 60; i++) frame(ctl, audio);
    expect(ctl.debug.gesture).toBe(null);
    audio.play(1.5);
    frame(ctl, audio);
    expect(ctl.debug.gesture).toBe("wave");
    ctl.dispose();
  });

  it("a gesture with no line pending starts on the next frame; one waiting for a line that never plays still happens", () => {
    const rig = fakeRig();
    const ctl = createTutorController(rig, { calm: false, seed: 8 });
    void ctl.gesture("nod");
    expect(ctl.debug.gesture).toBe(null);
    ctl.update(FRAME);
    expect(ctl.debug.gesture).toBe("nod");
    const audio = new FakeAudio();
    void ctl.say("Salom!", audio.el);
    void ctl.gesture("wave");
    for (let i = 0; i < 10; i++) frame(ctl, audio);
    expect(ctl.debug.gesture).toBe("nod");
    ctl.event("speakEnd"); // the line was stopped before any sound
    ctl.update(FRAME);
    expect(ctl.debug.gesture).toBe("wave");
    ctl.dispose();
  });

  it("captions only: `started` without playback → text mouth over the line's duration, then rest", async () => {
    const rig = fakeRig();
    const ctl = createTutorController(rig, { calm: false, seed: 9 });
    const audio = new FakeAudio(); // never plays (TTS failed / budget)
    let start!: (ms: number) => void;
    const started = new Promise<number>((r) => (start = r));
    let done = false;
    void ctl.say("Maxrajlarni ko'paytiramiz.", audio.el, { started }).then(() => (done = true));
    for (let i = 0; i < 30; i++) frame(ctl, audio);
    expect(ctl.debug.mouth).toBe(-1);
    start(1000);
    await started;
    await Promise.resolve();
    let opened = false;
    for (let i = 0; i < 50; i++) {
      frame(ctl, audio);
      if (ctl.debug.mouth >= 1) opened = true;
    }
    expect(opened).toBe(true);
    for (let i = 0; i < 20; i++) frame(ctl, audio); // past 1000 ms
    await Promise.resolve();
    expect(done).toBe(true);
    for (let i = 0; i < 15; i++) frame(ctl, audio);
    expect(ctl.debug.mouth).toBe(-1);
    ctl.dispose();
  });

  it("without sync: follows the app mouth (src/lib/audio/lipsync.ts), starting only on its rising edge", () => {
    const rig = fakeRig();
    const ctl = createTutorController(rig, { calm: false, seed: 10 });
    const audio = new FakeAudio();
    appMouth.speaking = true; // still on from the previous line
    appMouth.amp = 0.8;
    try {
      void ctl.say("Ikkinchi qadam.", audio.el);
      for (let i = 0; i < 20; i++) frame(ctl, audio);
      expect(ctl.debug.mouth).toBe(-1);
      appMouth.speaking = false; // previous line done
      appMouth.amp = 0;
      frame(ctl, audio);
      audio.paused = false; // the player starts the new clip
      appMouth.speaking = true;
      appMouth.amp = 0.8;
      for (let i = 0; i < 6; i++) frame(ctl, audio);
      expect(ctl.debug.talking).toBe(true);
      expect(ctl.debug.mouth).toBeGreaterThanOrEqual(2);
      appMouth.amp = 0;
      for (let i = 0; i < 15; i++) frame(ctl, audio);
      expect(ctl.debug.mouth).toBeLessThanOrEqual(0);
    } finally {
      appMouth.speaking = false;
      appMouth.amp = 0;
      ctl.dispose();
    }
  });
});
