// Tutor runtime controller (docs/interfaces-v4.md §2). STUB: final signatures, minimal bodies.
// The animation layers land in follow-up commits; hosts (ClassroomStage) can build on this now.
import * as THREE from "three";
import type { TripoRig } from "./load";

export type GestureName = "wave" | "point" | "thumbsUp" | "cheer" | "think" | "nod" | "shake" | "shrug" | "celebrate" | "encourage";
export type LessonEvent = "speakStart" | "speakEnd" | "writeStart" | "writeEnd" | "askQuestion" | "answerRight" | "answerWrong" | "idle";
export type LookTarget = THREE.Vector3 | "learner" | "board" | "chalk" | "answers" | null;

export interface TutorController {
  root: THREE.Object3D;
  update(dt: number): void;
  say(text: string, audio?: HTMLAudioElement | null): Promise<void>;
  lookAt(target: LookTarget): void;
  gesture(name: GestureName): Promise<void>;
  walkTo(spot: THREE.Vector3): Promise<void>;
  write(path: THREE.Vector3[], durationMs: number): Promise<void>;
  penUp(): void;
  event(e: LessonEvent): void;
  setCalm(calm: boolean): void;
  dispose(): void;
}

export function createTutorController(rig: TripoRig, opts: { calm: boolean; seed?: number }): TutorController {
  const root = new THREE.Group();
  root.name = `tutor-${rig.id}`;
  root.add(rig.root);
  let calm = opts.calm;
  const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, calm ? 0 : ms));
  return {
    root,
    update() {},
    say: (text) => wait(Math.min(4000, text.length * 60)),
    lookAt() {},
    gesture: () => wait(800),
    async walkTo(spot) {
      root.parent?.worldToLocal(spot.clone()) ?? spot;
      root.position.set(spot.x, spot.y, spot.z);
    },
    write: (_path, ms) => wait(ms),
    penUp() {},
    event() {},
    setCalm(c) {
      calm = c;
    },
    dispose() {
      rig.dispose();
    },
  };
}
