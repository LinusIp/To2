// The speaking tutor on the classroom stage (stageAdapter.ts): the gesture / event → cue mapping, and the controller
// on his REAL skeleton driven the way the stage drives a tutor (scene3d.ts setTutor + write.ts): the stage owns the
// feet line (root.position.y every frame), world points come in, the chalk ("chalkW") must land on them.
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { BOARD_Z, FLOOR_Z, SPOTS_IMG, TUTOR_HEIGHT, WRITE_OFFSET, flatToWorldXYZ } from "@/components/stage/geometry";
import { SPEAKING_CUES, cueFallback } from "@/config/courses/english/speaking/cues";
import { GESTURES, LESSON_EVENTS } from "@/lib/tutor/controller";
import { FRONT_ENVELOPE } from "@/components/stage/tutorEnvelope";
import { ONE_SHOT_CUES, resolveCue } from "./cues";
import { FRONT_CUE, GENTLE_CUE, PRAISE_CUES, STAGE_STAND_OFF, eventCue, gestureCue, isBoardSpot, speakingStageController, speakingWriteBand } from "./stageAdapter";
import { SPEAK_BONES } from "./skeleton";
import { speakingTutorFrom } from "./speakingTutor";
import { buildSpeakTemplate } from "./testTemplate";

const DT = 1 / 60;

describe("mapping", () => {
  it("every stage gesture becomes one of his cues; a point goes to the board only when he looks at it", () => {
    for (const g of GESTURES) {
      expect(resolveCue(gestureCue(g, false).cue), g).toBeTruthy();
      expect(resolveCue(gestureCue(g, true).cue), g).toBeTruthy();
    }
    expect(gestureCue("point", true).cue).toBe("point_board");
    expect(gestureCue("point", false).cue).toBe("point_to_you");
    expect(gestureCue("thumbsUp", false).cue).toBe("thumbs_up");
    expect(gestureCue("shake", false).cue).toBe("head_shake");
    expect(gestureCue("celebrate", false).cue).toBe("celebrate");
    expect(gestureCue("ponder", false)).toEqual({ cue: "think", hold: true });
    expect(gestureCue("encourage", false).cue).toBe("nod");
  });

  it("lesson events: point_to_you for a question, praise in turn, a gentle (never mocking) reaction to a miss", () => {
    expect(eventCue("askQuestion")?.cue).toBe("point_to_you");
    expect([0, 1, 2, 3].map((k) => eventCue("answerRight", k)?.cue)).toEqual([...PRAISE_CUES, PRAISE_CUES[0]]);
    expect(eventCue("answerWrong")?.cue).toBe(GENTLE_CUE);
    for (const bad of ["head_shake", "oops", "laugh", "shrug"]) expect(GENTLE_CUE).not.toBe(bad);
    // writeEnd: no clip (he steps aside at once; arms up there would cover the text he just wrote)
    for (const e of LESSON_EVENTS) if (!["askQuestion", "answerRight", "answerWrong"].includes(e)) expect(eventCue(e)).toBeNull();
  });

  it("every script cue reaches playCue (write_board is the stage's write path)", () => {
    for (const c of SPEAKING_CUES) {
      if (c === "write_board") expect(resolveCue(c)).toBeNull();
      else expect(resolveCue(c), c).toBeTruthy();
    }
    expect(cueFallback("write_board")).toBeNull();
  });

  it("board spots vs. the front spot (feet lines)", () => {
    expect(isBoardSpot(-SPOTS_IMG.board.y)).toBe(true);
    expect(isBoardSpot(-SPOTS_IMG.front.y)).toBe(false);
  });
});

/** the stage around him: his parent (offset to test the coordinate change), the feet line, the frame loop */
function onStage(parentX = 0) {
  const scene = new THREE.Scene();
  const parent = new THREE.Group();
  parent.position.x = parentX;
  scene.add(parent);
  const t = speakingTutorFrom(buildSpeakTemplate(), parent, { height: TUTOR_HEIGHT, boardZ: BOARD_Z, x: SPOTS_IMG.front.x - parentX, standOff: STAGE_STAND_OFF, seed: 5, reducedMotion: false, shadows: false });
  const ctl = speakingStageController(t, { calm: false });
  // scene3d.setTutor: scale TUTOR_HEIGHT / height (his height is TUTOR_HEIGHT → 1), the front spot, the feet line
  ctl.root.scale.setScalar(TUTOR_HEIGHT / TUTOR_HEIGHT);
  ctl.root.position.set(SPOTS_IMG.front.x - parentX, -SPOTS_IMG.front.y, FLOOR_Z);
  let feetY: number = SPOTS_IMG.front.y;
  const chalk = ctl.root.getObjectByName("chalkW")!;
  const chalkWorld = () => {
    chalk.updateWorldMatrix(true, false);
    return new THREE.Vector3().setFromMatrixPosition(chalk.matrixWorld);
  };
  const frame = () => {
    ctl.update(DT);
    ctl.root.position.y = -feetY; // after the controller, like the stage
  };
  /** frames until `p` settles (microtasks flushed every frame) */
  const until = async (p: Promise<unknown>, maxFrames = 60 * 15, each?: () => void) => {
    let done = false;
    void p.then(() => (done = true));
    for (let i = 0; i < maxFrames && !done; i++) {
      frame();
      each?.();
      await Promise.resolve();
    }
    return done;
  };
  const frames = async (n: number, each?: () => void) => {
    for (let i = 0; i < n; i++) {
      frame();
      each?.();
      await Promise.resolve();
    }
  };
  const world = (fx: number, fy: number) => new THREE.Vector3(...flatToWorldXYZ(fx, fy));
  return { scene, parent, t, ctl, chalk, chalkWorld, frame, until, frames, world, setFeet: (y: number) => (feetY = y) };
}

describe("on the stage", () => {
  it("builds the stage's hand marker on his chalk tip, and reports his reach", () => {
    const s = onStage();
    expect(s.chalk).toBeTruthy();
    expect(s.ctl.writeBand()).toEqual(speakingWriteBand(s.t.scale));
    expect(s.t.scale).toBeCloseTo(TUTOR_HEIGHT / s.t.skeleton.height, 5);
  });

  it("walks where the stage says (world → his parent's space); the shadow's root follows him", async () => {
    const s = onStage(100);
    const spot = new THREE.Vector3(560, -SPOTS_IMG.board.y, 0);
    s.setFeet(SPOTS_IMG.board.y);
    expect(await s.until(s.ctl.walkTo(spot))).toBe(true);
    expect(s.ctl.root.position.x + 100).toBeCloseTo(560, 0); // world x = parent 100 + local
    expect(s.ctl.root.position.y).toBe(-SPOTS_IMG.board.y); // the feet line stays the stage's
  });

  it("writes stage world points with the chalk on them, with the stage's feet line (and a parent offset)", async () => {
    const s = onStage(100);
    const a = s.world(220, 300);
    const b = s.world(360, 300);
    // write.ts: walk to the wall under the stroke, the feet line up the screen, then the stroke
    s.setFeet(SPOTS_IMG.board.y);
    await s.until(s.ctl.walkTo(new THREE.Vector3(a.x - WRITE_OFFSET, -SPOTS_IMG.board.y, 0)));
    s.ctl.event("writeStart");
    await s.until(s.ctl.write([a, a], 140));
    const pts = Array.from({ length: 13 }, (_, i) => a.clone().lerp(b, i / 12));
    let worst = 0;
    let samples = 0;
    const ok = await s.until(s.ctl.write(pts, 1400), 60 * 10, () => {
      if (!s.ctl.debug.penDown) return;
      samples++;
      worst = Math.max(worst, s.ctl.debug.ikErr);
      // the stage's hand check: the chalk is on the line between a and b (world x/y)
      const c = s.chalkWorld();
      expect(Math.abs(c.y - a.y)).toBeLessThan(8);
      expect(c.x).toBeGreaterThan(a.x - 8);
      expect(c.x).toBeLessThan(b.x + 8);
    });
    expect(ok).toBe(true);
    expect(samples).toBeGreaterThan(30);
    expect(worst).toBeLessThan(4);
    // the stroke's end: within the stage's HAND_ON (8 px)
    expect(s.chalkWorld().distanceTo(new THREE.Vector3(b.x, b.y, s.chalkWorld().z))).toBeLessThan(8);
  });

  it.each([
    ["the bottom row, by bending (knees + lean)", 600],
    ["the top row", 30],
  ])("reaches %s, inside his write band", async (_name, row) => {
    const s = onStage();
    const a = s.world(120, row);
    const b = s.world(260, row);
    s.setFeet(SPOTS_IMG.board.y);
    const h = SPOTS_IMG.board.y - -a.y; // the row's height above his feet
    expect(h).toBeGreaterThanOrEqual(s.ctl.writeBand().low);
    expect(h).toBeLessThanOrEqual(s.ctl.writeBand().high);
    await s.until(s.ctl.walkTo(new THREE.Vector3(a.x - WRITE_OFFSET, -SPOTS_IMG.board.y, 0)));
    s.ctl.event("writeStart");
    await s.until(s.ctl.write([a, a], 140));
    let worst = 0;
    await s.until(s.ctl.write([a, b], 1000), 60 * 10, () => {
      if (s.ctl.debug.penDown) worst = Math.max(worst, s.ctl.debug.ikErr);
    });
    expect(worst).toBeLessThan(5);
  });

  it("maps gestures, cues and events onto his animator", async () => {
    const s = onStage();
    await s.frames(30);
    s.ctl.lookAt("board");
    void s.ctl.gesture("point");
    s.frame();
    expect(s.t.anim.cue).toBe("point_board");
    await s.frames(150);
    s.ctl.lookAt("learner");
    void s.ctl.gesture("point");
    s.frame();
    expect(s.t.anim.cue).toBe("point_to_you");
    await s.frames(150);
    void s.ctl.cue("present_board");
    s.frame();
    expect(s.t.anim.cue).toBe("present_board");
    await s.frames(200);
    // a script-only cue (write_board) falls back to its gesture, or nothing
    await s.ctl.cue("write_board");
    void s.ctl.cue("write_board", "nod");
    s.frame();
    expect(s.t.anim.cue).toBe("nod");
    await s.frames(120);
    // a question: palm to the learner, then he listens until the answer
    s.ctl.event("askQuestion");
    s.frame();
    expect(s.t.anim.cue).toBe("point_to_you");
    await s.frames(150);
    expect(s.t.anim.state).toBe("listening");
    s.ctl.event("answerRight");
    s.frame();
    expect(s.t.anim.cue).toBe(PRAISE_CUES[0]);
    await s.frames(5);
    expect(s.t.anim.state).not.toBe("listening");
    await s.frames(150);
    s.ctl.event("answerWrong");
    s.frame();
    expect(s.t.anim.cue).toBe(GENTLE_CUE);
  });

  it("ponder holds the think pose until he speaks again", async () => {
    const s = onStage();
    await s.frames(20);
    void s.ctl.gesture("ponder");
    await s.frames(240);
    expect(s.t.anim.cue).toBe("think"); // still held after 4 s
    s.ctl.event("speakStart");
    await s.frames(150);
    expect(s.t.anim.cue).not.toBe("think");
  });

  it("talks while a line plays (captions only: the text envelope) and resolves at its end", async () => {
    const s = onStage();
    await s.frames(10);
    let open = 0;
    const done = await s.until(s.ctl.say("Salom! Bugun salomlashishni o'rganamiz."), 60 * 8, () => {
      if (s.ctl.debug.talking && s.t.anim.mouth >= 1) open++;
    });
    expect(done).toBe(true);
    expect(open).toBeGreaterThan(10);
    expect(s.t.anim.state).toBe("speaking"); // stays on briefly after the voice (pauses between phrases)
  });

  it("after writing: turns to the learner and aims at the phrase, no arms-up beat over it", async () => {
    const s = onStage();
    const a = s.world(220, 200);
    const b = s.world(380, 200);
    s.setFeet(SPOTS_IMG.board.y);
    await s.until(s.ctl.walkTo(new THREE.Vector3(a.x - WRITE_OFFSET, -SPOTS_IMG.board.y, 0)));
    s.ctl.event("writeStart");
    await s.until(s.ctl.write([a, b], 900));
    s.ctl.event("writeEnd");
    let played = false;
    await s.frames(60 * 4, () => {
      if (s.t.anim.cue === "ta_da") played = true;
    });
    expect(played).toBe(false);
    expect(s.t.flow.yaw).toBe(0); // facing the learner
    // back to the front: no backwards walk (he faces the learner first), the feet line comes down with the stage
    s.setFeet(SPOTS_IMG.front.y);
    expect(await s.until(s.ctl.walkTo(new THREE.Vector3(SPOTS_IMG.front.x, -SPOTS_IMG.front.y, 0)))).toBe(true);
    expect(s.ctl.root.position.x).toBeCloseTo(SPOTS_IMG.front.x, 0);
  });

  it("front spot: no clip reaches past the stage's front envelope at board height (the board stays readable)", async () => {
    // the stage puts him where tutorEnvelope.ts's envelope covers no chalk (clearFrontX); his clips must stay inside it.
    // Bones + a hand's thickness (18 px past the hand bones), every frame of each clip, in the envelope's 40 px bands.
    const boardBottom = 820; // BOARD_QUAD's lowest image y
    const HAND = 18;
    const v = new THREE.Vector3();
    for (const name of [...ONE_SHOT_CUES, "hi", "cheer", "bye"]) {
      const s = onStage();
      const bones = SPEAK_BONES.map((n) => s.ctl.root.getObjectByName(n)!);
      await s.frames(20);
      void s.ctl.cue(name);
      const reach = new Map<number, number>();
      await s.frames(150, () => {
        s.ctl.root.updateMatrixWorld(true);
        for (const b of bones) {
          v.setFromMatrixPosition(b.matrixWorld);
          const band = Math.floor((-v.y - 20) / 40) * 40 + 20; // the envelope's bands: 460–500, 500–540, …
          reach.set(band, Math.max(reach.get(band) ?? -Infinity, v.x - SPOTS_IMG.front.x + (b.name.includes("Hand") ? HAND : 0)));
        }
      });
      for (const [y0, , right] of FRONT_ENVELOPE.filter((e) => e[0] < boardBottom))
        expect(reach.get(y0) ?? -Infinity, `${name} (plays ${s.t.anim.cue ?? "-"}) at image y ${y0}`).toBeLessThanOrEqual(right);
    }
  }, 60_000);

  it("the wide clips are swapped only at the front: at the board they play as written", async () => {
    const s = onStage();
    await s.frames(10);
    void s.ctl.cue("hi");
    s.frame();
    expect(s.t.anim.cue).toBe(FRONT_CUE.wave);
    await s.frames(150);
    s.setFeet(SPOTS_IMG.board.y);
    s.frame();
    void s.ctl.cue("wave");
    s.frame();
    expect(s.t.anim.cue).toBe("wave");
  });
});

