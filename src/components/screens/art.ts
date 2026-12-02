// Real v4 art (public/ui, docs/interfaces-v4.md): the three Tripo tutors have every pose, the others a face only.
// Screens ask for a pose; a tutor without that pose falls back to Ziyo's (same composition, so layouts hold).
import type { CharacterId } from "@/config/characters";
import type { AvatarColor } from "@/lib/progress/client";

export type ArtPose = "idle_face" | "idle_half" | "wave_half" | "cheer_half" | "thumbs_half" | "point_full" | "think1" | "think2" | "board";
export const TRIPO = ["ziyo", "lola", "blokbek"] as const;
export type TripoTutor = (typeof TRIPO)[number];
export const isTripo = (id: string | null | undefined): id is TripoTutor => (TRIPO as readonly string[]).includes(id ?? "");

/** /ui/<id>_<pose>.webp, or Ziyo's pose for tutors that have no art for it (faces fall back to their sig face) */
export function tutorArt(id: string | null | undefined, pose: ArtPose): string {
  if (isTripo(id)) return `/ui/${id}_${pose}.webp`;
  if (pose === "idle_face" && id) return `/ui/${id as CharacterId}_sig_face.webp`;
  return `/ui/ziyo_${pose}.webp`;
}

/** the v4 tutor for a stored characterId (old ids map to the nearest v4 tutor) */
export const v4Tutor = (id: string | null | undefined): TripoTutor => (isTripo(id) ? id : "ziyo");

export const WORLD_MAP = "/ui/world-map.webp";
export const ISLAND = "/ui/island.webp";
/** the island's plateau without the temple: the painted voxel ground of a unit path (stacked) */
export const MEADOW = "/ui/meadow-island.webp";

/** the learner's avatar colour (OnbProfile "Rasm rangi") → a token var with white text ≥ 4.5:1 */
export const AVATAR_BG: Record<AvatarColor, string> = {
  brand: "var(--color-brand)",
  success: "var(--color-success)",
  purple: "var(--color-purple)",
  orange: "var(--color-streak-ink)",
  teal: "var(--color-teal-edge)",
};
