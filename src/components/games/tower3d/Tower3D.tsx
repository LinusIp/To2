"use client";
// Blok minorasi 3D — the React side. Lazy: three.js, the scene and crane.glb load only when the game opens.
// The painted diorama (public/art/game-blok-minorasi.webp) shows until the first 3D frame, and stays if WebGL
// is missing — the game never breaks. The tutor is #4's TutorCanvas (same renderer, lights, GLB + animator),
// reused in its own transparent canvas and standing on the ground beside the tower; a custom driver makes it
// cheer (praise), point (hint) and wave (goal).
import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from "react";
import TutorCanvas, { type TutorView } from "@/components/characters/TutorCanvas";
import type { AnimInput } from "@/components/characters/anim/animator";
import type { TowerScene } from "./scene";

export interface Tower3DHandle {
  hang(show: boolean): void;
  land(m: number): Promise<void>;
  fall(): Promise<void>;
  celebrate(): void;
  setBlocks(blocks: readonly number[]): void;
  topOnScreen(): { x: number; y: number } | null;
  cheer(): void;
  point(): void;
  wave(): void;
}

/** one standing tutor, 3:4, feet on the stage floor (860) — the same frame as #4's TutorHero */
const VIEW: TutorView = { x0: 280 - 315, y0: 60, w: 630, h: 840, s: 1, frontX: 280 };

const Tower3D = forwardRef<Tower3DHandle, { characterId: string; calm: boolean; blocks: readonly number[] }>(function Tower3D({ characterId, calm, blocks }, ref) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const scene = useRef<TowerScene | null>(null);
  const [ready, setReady] = useState(false);
  const [feet, setFeet] = useState<{ fx: number; fy: number; fh: number } | null>(null);
  const initial = useRef(blocks);
  const calmRef = useRef(calm);
  calmRef.current = calm;

  // the tutor's moves: bump counters the animator watches
  const moves = useRef({ praise: 0, focus: 0, wave: 0 });
  const driver = useCallback((inp: AnimInput) => {
    inp.talking = false;
    inp.amp = 0;
    inp.listening = false;
    inp.thinking = false;
    inp.emotion = "happy";
    inp.tipActive = false;
    inp.praiseCount = moves.current.praise;
    inp.focusCount = moves.current.focus;
    inp.focusX = 900; // point toward the tower (to the tutor's right)
    inp.focusY = 200;
    inp.waveCount = moves.current.wave;
    inp.restX = VIEW.frontX;
  }, []);

  useEffect(() => {
    const el = canvas.current;
    if (!el) return;
    let alive = true;
    let s: TowerScene | null = null;
    let ro: ResizeObserver | null = null;
    (async () => {
      try {
        const { TowerScene } = await import("./scene");
        if (!alive) return;
        s = new TowerScene(el, { calm: calmRef.current });
        s.setBlocks(initial.current);
        s.hang(true);
        scene.current = s;
        const place = () => {
          s?.resize();
          // the tutor stands on the front-left tile, as tall as ~4.5 floors (a teen beside a block tower)
          if (s) setFeet(s.personOnScreen(-0.95, 0.85, 1.35));
        };
        place();
        s.onView = () => s && setFeet(s.personOnScreen(-0.95, 0.85, 1.35));
        ro = new ResizeObserver(place);
        ro.observe(el);
        requestAnimationFrame(() => requestAnimationFrame(() => alive && setReady(true)));
      } catch {
        // no WebGL / three failed: the painted diorama stays
      }
    })();
    return () => {
      alive = false;
      ro?.disconnect();
      s?.dispose();
      scene.current = null;
    };
  }, []);

  useEffect(() => scene.current?.setCalm(calm), [calm]);

  useImperativeHandle(
    ref,
    () => ({
      hang: (show) => scene.current?.hang(show),
      land: (m) => scene.current?.land(m) ?? Promise.resolve(),
      fall: () => scene.current?.fall() ?? Promise.resolve(),
      celebrate: () => scene.current?.celebrate(),
      setBlocks: (b) => {
        scene.current?.setBlocks(b);
        scene.current?.hang(true);
      },
      topOnScreen: () => scene.current?.topOnScreen() ?? null,
      cheer: () => {
        if (!calmRef.current) moves.current.praise++;
      },
      point: () => {
        moves.current.focus++;
      },
      wave: () => {
        if (!calmRef.current) moves.current.wave++;
      },
    }),
    [],
  );

  return (
    <div className="absolute inset-0" data-testid="tower-3d" data-ready={ready ? "1" : "0"}>
      {/* painted fallback until the first 3D frame (and for good if WebGL is missing) */}
      <img src="/art/game-blok-minorasi.webp" alt="" width={600} height={600} className="absolute inset-x-0 top-[8%] mx-auto h-[84%] w-auto object-contain transition-opacity duration-300" style={{ opacity: ready ? 0 : 1 }} aria-hidden />
      <canvas ref={canvas} className="absolute inset-0 h-full w-full transition-opacity duration-300" style={{ opacity: ready ? 1 : 0 }} aria-hidden />
      {/* the tutor, standing on the ground (feet at the tile's screen point) */}
      {ready && feet && (
        <div className="pointer-events-none absolute" style={{ left: `${feet.fx * 100}%`, top: `${feet.fy * 100}%`, height: `${(feet.fh * 100) / 0.82}%`, aspectRatio: `${VIEW.w} / ${VIEW.h}`, transform: "translate(-50%, -95%)" }} aria-hidden data-testid="tower-tutor">
          <TutorCanvas key={characterId} characterId={characterId} view={VIEW} driver={driver} />
        </div>
      )}
    </div>
  );
});

export default Tower3D;
