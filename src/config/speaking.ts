// The speaking section's tutor: a friendly teen who writes an English phrase on the board, turns to the
// learner and shows where to use it. Working id `speaking-buddy`. Unlike the board tutors (hinged parts,
// public/models/tripo/), he is a skinned model with finger bones (docs/plan/speaking/model-report.md),
// driven by src/lib/speaking/speakingTutor.ts.

export interface SpeakingModel {
  id: string;
  /** skinned GLB with the bone / face / chalk names in src/lib/speaking/skeleton.ts */
  url: string;
  /** still portrait shown while the GLB loads or if it fails (never another tutor) */
  portrait: string;
}

export const SPEAKING_MODELS = {
  "speaking-buddy": { id: "speaking-buddy", url: "/models/speaking-buddy.glb", portrait: "/characters/speaking-buddy_idle_half.webp" },
} as const satisfies Record<string, SpeakingModel>;
export type SpeakingModelId = keyof typeof SPEAKING_MODELS;

export const SPEAKING_CHARACTER = {
  id: "speaking-buddy",
  /** ONE LINE to switch the model (any GLB with the same skeleton names) */
  model: "speaking-buddy" as SpeakingModelId,
} as const;
// The English teacher (Speaking + every English lesson since 11 Dec 2026): he is NOT in the normal tutor picker
// (src/config/characters.ts) and has no fallback model.
