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
  /** No-op: the lesson camera is fixed (user decision, 1 Dec). Kept so §3 callers still type-check. */
  pushIn(target: "board" | "tutor", ms?: number): Promise<void>;
  /** No-op (fixed camera). */
  reset(ms?: number): Promise<void>;
}

/** Camera framing: the whole classroom, pushed in on the board, or on the tutor. */
export type ZoomMode = "rest" | "board" | "tutor";

export interface StageWriteOpts {
  /** "note" = interruption answers (side slate). Default "main". */
  layer?: Layer;
  /** walk to each element first (default true) */
  walk?: boolean;
  /** ignored: the camera is fixed (kept so callers that still pass it type-check) */
  zoom?: boolean;
  /** total writing time for ALL the commands (default: hand speed), shared by each one's own length */
  ms?: number;
  /**
   * Awaited after the walk, before each command's first stroke: the lesson holds the chalk here until the line's
   * voice has really started (the sound plays, or it went captions-only), so the chalk never writes ahead of the voice.
   */
  chalkGate?: () => Promise<void>;
  /**
   * Send writeEnd (the tutor leaves the board) after the last command (default true). The lesson runner passes false:
   * it sends writeStart/writeEnd itself around all of a step's chalk, so between two commands he stays at the board.
   */
  ends?: boolean;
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
   * board draws them by hand. Non-drawing commands (erase, highlight, pause…) just run. The camera does not move.
   * The tutor stays at the board: call `toFront()` to step back.
   */
  write(strokes: BoardCommand | readonly BoardCommand[], opts?: StageWriteOpts): Promise<void>;
  /** No-op: the lesson camera is fixed (one framing; user decision, 1 Dec). Kept for API stability. */
  zoom(mode: ZoomMode, ms?: number): Promise<void>;
  /** Tutor walks back to the front spot facing the learner (`keepZoom` is ignored: the camera never moved). */
  toFront(opts?: { keepZoom?: boolean; ms?: number }): Promise<void>;
  // ── extras beyond §3 (additive) ──
  /** true if the 3D tutor is a stand-in (no WebGL or the model failed to load) */
  tutorFallback: boolean;
  /** move the tutor's feet line (image y) over `ms` — towards the board is up the screen (internal: write/toFront) */
  moveFloor(feetY: number, ms: number): Promise<void>;
  /** the tutor's current bounds in image px (null without a 3D tutor) — dev / tests */
  tutorBox(): { x: number; y: number; w: number; h: number } | null;
  /** the tutor's x extent in horizontal bands of image y (dev / tests: the chalk-overlap check) */
  tutorBands(edges: number[]): ({ x0: number; x1: number } | null)[];
  /** render stats since the last call (dev page) */
  stats(): { fps: number; ms: number; calls: number; triangles: number; dpr: number };
}

/**
 * A 3D tutor that is not one of the Tripo board tutors (the speaking section's `speaking-buddy`): it builds its own
 * controller. The stage scales it to the usual tutor height, places it at the front spot and adds it to the scene.
 */
export interface CustomTutor {
  /** a stable key (one stage handle per key), e.g. "speaking-buddy" */
  id: string;
  /** load the model; `height` = its standing height in its own units (the stage scales it to TUTOR_HEIGHT) */
  load(calm: boolean): Promise<{ ctl: TutorController; height: number }>;
}

/**
 * A fixed tutor for a lesson section (speaking: `speaking-buddy`): the learner's own tutor is never used there. Plain
 * data (a server page passes it); the 3D model comes from the section's hook (speaking: speaking/tutor3d.ts).
 */
export interface StageCast {
  /** character id: the voice (/api/tts ?voice=), reports, fillers */
  id: string;
  /** display name ({tutor}, tutor row, exit sheet) */
  name: string;
  /** portraits: `face` (tutor row, corner badge, loading), `think` (AI error), `cheer` (lesson done) */
  art: { face: string; think: string; cheer: string };
}

export interface ClassroomStageProps {
  tutorId: TripoId;
  /**
   * Play this tutor instead of `tutorId` (speaking lessons). `null` = no 3D tutor at all: the stage runs with an
   * invisible stand-in and reports `onTutorFallback(true)` so the lesson shows the tutor's portrait. Unset = `tutorId`.
   */
  customTutor?: CustomTutor | null;
  /** true while no 3D tutor is on screen (no WebGL, model missing / failed, or still loading past the wait) */
  onTutorFallback?: (fallback: boolean) => void;
  calm: boolean;
  onReady: (h: StageHandle) => void;
  className?: string;
  /** accessible name of the stage (default "Sinfxona: doska va ustoz") */
  label?: string;
  /**
   * "Faqat doska": no 3D tutor — three.js is not loaded (or the running scene is disposed: no canvas, no rAF loop), the
   * board fills the stage, and the handle's walks / step-aside / turns resolve at once. The handle stays the same
   * object when this changes during a lesson (onReady is not called again).
   */
  boardOnly?: boolean;
}
