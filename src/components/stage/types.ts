// Public types of the classroom stage (docs/interfaces-v4.md §3). Type-only: importing this file
// does not pull three.js into a bundle.
import type * as THREE from "three";
import type { TutorController } from "@/lib/tutor/controller";
import type { TripoId } from "@/lib/tutor/load";
import type { BoardSurface } from "./boardSurface";

export type { BoardSurface, TutorController, TripoId };

export interface StageCamera {
  /** Push the camera in on the board or the tutor. Calm mode: resolves at once, no move. */
  pushIn(target: "board" | "tutor", ms?: number): Promise<void>;
  /** Back to the rest view (calm mode: instant). */
  reset(ms?: number): Promise<void>;
}

export interface StageHandle {
  tutor: TutorController;
  board: BoardSurface;
  camera: StageCamera;
  /** flat board coords (1000×625) → world point on the board plane (for tutor.write) */
  flatToWorld(x: number, y: number): THREE.Vector3;
  /** board = at the wall under the board (left part); front = facing the learner */
  spots: { board: THREE.Vector3; front: THREE.Vector3 };
  // ── extras beyond §3 (additive) ──
  /** true if the 3D tutor is a stand-in (no WebGL or the model failed to load) */
  tutorFallback: boolean;
  /** render stats since the last call (dev page) */
  stats(): { fps: number; ms: number; calls: number; triangles: number; dpr: number };
}

export interface ClassroomStageProps {
  tutorId: TripoId;
  calm: boolean;
  onReady: (h: StageHandle) => void;
  className?: string;
  /** accessible name of the stage (default "Sinfxona: doska va ustoz") */
  label?: string;
}
