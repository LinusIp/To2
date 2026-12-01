// Public types of the classroom stage (docs/interfaces-v4.md §3). Type-only: importing this file
// does not pull three.js into a bundle.
import type * as THREE from "three";
import type { TutorController } from "@/lib/tutor/controller";
import type { TripoId } from "@/lib/tutor/load";
import type { BoardCommand } from "@/lib/ai/schema";
import type { Layer } from "@/lib/board/model";
import type { BoardSurface } from "./boardSurface";

export type { BoardSurface, TutorController, TripoId };

export interface StageCamera {
  /** Push the camera in on the board or the tutor (700 ms, the prototype's bezier). Calm mode: an instant cut. */
  pushIn(target: "board" | "tutor", ms?: number): Promise<void>;
  /** Back to the rest view (calm mode: an instant cut). */
  reset(ms?: number): Promise<void>;
}

/** Camera framing: the whole classroom, pushed in on the board, or on the tutor. */
export type ZoomMode = "rest" | "board" | "tutor";

export interface StageWriteOpts {
  /** "note" = interruption answers (side slate). Default "main". */
  layer?: Layer;
  /** walk to each element first (default true) */
  walk?: boolean;
  /** push the camera in on the board while writing (default true; calm mode never moves it) */
  zoom?: boolean;
  /** total writing time for ALL the commands (default: hand speed), shared by each one's own length */
  ms?: number;
}

export interface StageHandle {
  tutor: TutorController;
  board: BoardSurface;
  camera: StageCamera;
  /** flat board coords (1000×625) → world point on the board plane (for tutor.write) */
  flatToWorld(x: number, y: number): THREE.Vector3;
  /** board = at the wall under the board (left part); front = facing the learner */
  spots: { board: THREE.Vector3; front: THREE.Vector3 };
  // ── the user's short API (on top of §3) ──
  /**
   * The tutor writes on the board: walks to each element, the chalk hand follows the strokes (IK) while the
   * board draws them by hand. Non-drawing commands (erase, highlight, pause…) just run. Pushes the camera in on
   * the board unless `zoom: false`. The tutor stays at the board: call `toFront()` to step back.
   */
  write(strokes: BoardCommand | readonly BoardCommand[], opts?: StageWriteOpts): Promise<void>;
  /** Frame the camera: "rest" = whole classroom, "board" / "tutor" = push-in. Calm mode: an instant cut. */
  zoom(mode: ZoomMode, ms?: number): Promise<void>;
  /** Tutor walks back to the front spot facing the learner; the camera returns to rest (unless `keepZoom`). */
  toFront(opts?: { keepZoom?: boolean; ms?: number }): Promise<void>;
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
