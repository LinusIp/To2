"use client";
// The tutor on the building site — the learner's own tutor, mounted INTO the tower's three.js scene with #4's
// createTutor (characters/tutor3d): ONE canvas, one renderer, the scene's lights and its one shadow-casting light.
// The moves come from the scene's counters (TowerScene.moves: cheer / point / wave), driven in its frame loop.
// (To always show Lola instead of the learner's tutor: pass "lola" as the id in Tower3D — a one-line switch.)
import type { TowerScene } from "./scene";
import { TUTOR_SPOT } from "./layout";

export type SiteTutorMode = "loading" | "scene" | "none";

/** Mount the tutor; returns the cleanup (disposes it). If it can't load, the game goes on without a tutor. */
export function mountSiteTutor(scene: TowerScene, characterId: string, calm: boolean, setMode: (m: SiteTutorMode) => void): () => void {
  let alive = true;
  setMode("loading");
  (async () => {
    try {
      const { createTutor } = await import("@/components/characters/tutor3d");
      if (!alive) return;
      const tutor = await createTutor(scene.tutorParent, characterId, { height: TUTOR_SPOT.h, reducedMotion: calm });
      if (!alive) return tutor.dispose();
      scene.setTutor(tutor);
      setMode("scene");
    } catch (e) {
      console.warn("[tower] tutor failed to load", e);
      if (alive) setMode("none");
    }
  })();
  return () => {
    alive = false;
    scene.setTutor(null);
  };
}
