// The speaking section's tutor (a friendly teen who teaches beginners to SPEAK English; no board).
// Working id `speaking-buddy`. Until his fixed, hinged model lands, the dev page shows a board tutor's
// GLB with the same node names (public/models/tripo/README.md) and the same speaking animations.

export interface SpeakingModel {
  id: string;
  /** hinged GLB with the board tutors' node names (chalkW optional) */
  url: string;
  /** per-model pose scale: the boy's arms may need smaller / bigger hinge angles (1 = as authored) */
  armScale?: number;
  headScale?: number;
}

export const SPEAKING_MODELS = {
  "speaking-buddy": { id: "speaking-buddy", url: "/models/speaking-buddy.glb" },
  blokbek: { id: "blokbek", url: "/models/tripo/blokbek.glb" },
  lola: { id: "lola", url: "/models/tripo/lola.glb" },
  ziyo: { id: "ziyo", url: "/models/tripo/ziyo.glb" },
} as const satisfies Record<string, SpeakingModel>;
export type SpeakingModelId = keyof typeof SPEAKING_MODELS;

export const SPEAKING_CHARACTER = {
  id: "speaking-buddy",
  /** ONE LINE to switch: the model to try first … */
  model: "speaking-buddy" as SpeakingModelId,
  /** … and the one shown when it is missing or broken (404, missing nodes) */
  fallback: "blokbek" as SpeakingModelId,
} as const;
