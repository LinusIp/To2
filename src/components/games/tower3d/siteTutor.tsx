"use client";
// The tutor on the building site — ONE adapter, two ways to show it:
//   "scene"   (final): the tutor is mounted INTO the tower's three.js scene with #4's createTutor (one canvas, one
//             renderer, the scene's lights and its one shadow-casting light).
//   "overlay" (temporary, until createTutor lands): #4's TutorCanvas in its own transparent canvas, standing
//             on the scene's tutor spot (re-placed whenever the camera moves).
// Either way the moves come from the scene's counters (TowerScene.moves: cheer / point / wave).
import { useCallback, useEffect, useState } from "react";
import TutorCanvas, { type TutorView } from "@/components/characters/TutorCanvas";
import type { AnimInput } from "@/components/characters/anim/animator";
import type { TowerScene } from "./scene";

export type SiteTutorMode = "loading" | "scene" | "overlay";

/** Show the learner's tutor on the site. Returns the cleanup. */
export function mountSiteTutor(scene: TowerScene, characterId: string, setMode: (m: SiteTutorMode) => void): () => void {
  void scene;
  void characterId;
  // TEMPORARY: createTutor (feat/tutor-embed) is not merged yet → the TutorCanvas overlay.
  setMode("overlay");
  return () => {};
}

/** one standing tutor, 3:4, feet on the stage floor (860) — the same frame as #4's TutorHero */
const VIEW: TutorView = { x0: 280 - 315, y0: 60, w: 630, h: 840, s: 1, frontX: 280 };

export function SiteTutorOverlay({ scene, characterId }: { scene: TowerScene; characterId: string }) {
  const [feet, setFeet] = useState(() => scene.personOnScreen());
  useEffect(() => {
    const place = () => setFeet(scene.personOnScreen());
    scene.onView = place;
    place();
    return () => {
      if (scene.onView === place) scene.onView = null;
    };
  }, [scene]);

  const driver = useCallback(
    (inp: AnimInput) => {
      inp.talking = false;
      inp.amp = 0;
      inp.listening = false;
      inp.thinking = false;
      inp.emotion = "happy";
      inp.tipActive = false;
      inp.praiseCount = scene.moves.praise;
      inp.focusCount = scene.moves.focus;
      inp.focusX = 900; // point toward the tower (to the tutor's right)
      inp.focusY = 200;
      inp.waveCount = scene.moves.wave;
      inp.restX = VIEW.frontX;
    },
    [scene],
  );

  // off-screen (the camera has risen above the ground): nothing to draw
  if (feet.fy - feet.fh > 1.05 || feet.fy < 0) return null;
  return (
    <div
      className="pointer-events-none absolute"
      style={{ left: `${feet.fx * 100}%`, top: `${feet.fy * 100}%`, height: `${(feet.fh * 100) / 0.82}%`, aspectRatio: `${VIEW.w} / ${VIEW.h}`, transform: "translate(-50%, -95%)" }}
      aria-hidden
      data-testid="tower-tutor"
    >
      <TutorCanvas key={characterId} characterId={characterId} view={VIEW} driver={driver} />
    </div>
  );
}
