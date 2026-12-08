// ★ THE 3D HOOK for the speaking tutor (speaking-buddy). Kept tiny (types only) because the lesson screen imports it.
//
// Set to his skinned 3D tutor (src/lib/speaking/stageAdapter.ts, loaded on demand). `null` = no 3D tutor: speaking
// lessons then show his portrait in the corner (never another tutor).
//
// `load` resolves `{ ctl, height }`: a TutorController (src/lib/tutor/controller.ts — say / lookAt / gesture / walkTo /
// write / penUp / event / setCalm / update / dispose; `root` = his THREE object) and his standing height in model
// units. The stage (src/components/stage/scene3d.ts setTutor) scales him to the usual tutor height, puts him at the
// front spot and adds him to the scene. If `load` rejects (e.g. the GLB is missing), his portrait stands in.
import type { CustomTutor } from "@/components/stage/types";

/** = SPEAKING_CHARACTER_ID in ./character.ts (a test keeps them equal; this file must stay import-light) */
export const SPEAKING_TUTOR_ID = "speaking-buddy" as const;

/** his 3D model on the lesson stage: the skinned speaking tutor behind the stage's TutorController (dynamic import) */
export const SPEAKING_TUTOR_3D: CustomTutor | null = {
  id: SPEAKING_TUTOR_ID,
  load: (calm) => import("@/lib/speaking/stageAdapter").then((m) => m.loadForStage(calm)),
};
