"use client";
// Blok minorasi 3D — the React side. Lazy: three.js, the scene and crane.glb load only when the game opens.
// The painted diorama (public/art/game-blok-minorasi.webp) shows until the first 3D frame, and stays if WebGL
// is missing — the game never breaks.
// The tutor (the learner's own) goes through ONE adapter, `mountSiteTutor` (./siteTutor): the scene's move
// counters (cheer / point / wave) drive it, whichever way it is shown.
import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
import type { TowerScene } from "./scene";
import { SiteTutorOverlay, mountSiteTutor, type SiteTutorMode } from "./siteTutor";

export interface Tower3DHandle {
  hang(show: boolean): void;
  land(m: number): Promise<void>;
  fall(): Promise<void>;
  celebrate(): void;
  /** the end: pull the camera back to show the whole tower */
  showAll(): void;
  setBlocks(blocks: readonly number[]): void;
  topOnScreen(): { x: number; y: number } | null;
  cheer(): void;
  point(): void;
  wave(): void;
}

const Tower3D = forwardRef<Tower3DHandle, { characterId: string; calm: boolean; blocks: readonly number[] }>(function Tower3D({ characterId, calm, blocks }, ref) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [scene, setScene] = useState<TowerScene | null>(null);
  const [ready, setReady] = useState(false);
  const [crane, setCrane] = useState<"" | "glb" | "fallback">("");
  const [tutorMode, setTutorMode] = useState<SiteTutorMode>("loading");
  const initial = useRef(blocks);
  const calmRef = useRef(calm);
  calmRef.current = calm;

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
        s.onCrane = (k) => alive && setCrane(k);
        s.setBlocks(initial.current);
        s.hang(true);
        ro = new ResizeObserver(() => s?.resize());
        ro.observe(el);
        setScene(s);
        if (process.env.NODE_ENV !== "production") (window as unknown as { __tower3d?: TowerScene }).__tower3d = s; // dev: debugging / fps checks
        requestAnimationFrame(() => requestAnimationFrame(() => alive && setReady(true)));
      } catch {
        // no WebGL / three failed: the painted diorama stays
      }
    })();
    return () => {
      alive = false;
      ro?.disconnect();
      s?.dispose();
      setScene(null);
    };
  }, []);

  // the learner's own tutor, through the adapter (one canvas when available, else the overlay)
  useEffect(() => {
    if (!scene) return;
    let alive = true;
    const off = mountSiteTutor(scene, characterId, (m) => alive && setTutorMode(m));
    return () => {
      alive = false;
      off();
    };
  }, [scene, characterId]);

  useEffect(() => scene?.setCalm(calm), [scene, calm]);

  const live = useRef<TowerScene | null>(null);
  live.current = scene;
  useImperativeHandle(
    ref,
    () => ({
      hang: (show) => live.current?.hang(show),
      land: (m) => live.current?.land(m) ?? Promise.resolve(),
      fall: () => live.current?.fall() ?? Promise.resolve(),
      celebrate: () => live.current?.celebrate(),
      showAll: () => live.current?.showAll(true),
      setBlocks: (b) => {
        live.current?.setBlocks(b);
        live.current?.hang(true);
      },
      topOnScreen: () => live.current?.topOnScreen() ?? null,
      cheer: () => {
        if (!calmRef.current) live.current?.cheer();
      },
      point: () => live.current?.point(),
      wave: () => {
        if (!calmRef.current) live.current?.wave();
      },
    }),
    [],
  );

  return (
    <div className="absolute inset-0" data-testid="tower-3d" data-ready={ready ? "1" : "0"} data-crane={crane} data-tutor={tutorMode}>
      {/* painted fallback until the first 3D frame (and for good if WebGL is missing) */}
      <img src="/art/game-blok-minorasi.webp" alt="" width={600} height={600} className="absolute inset-x-0 top-[8%] mx-auto h-[84%] w-auto object-contain transition-opacity duration-300" style={{ opacity: ready ? 0 : 1 }} aria-hidden />
      <canvas ref={canvas} className="absolute inset-0 h-full w-full transition-opacity duration-300" style={{ opacity: ready ? 1 : 0 }} aria-hidden />
      {ready && scene && tutorMode === "overlay" && <SiteTutorOverlay scene={scene} characterId={characterId} />}
    </div>
  );
});

export default Tower3D;
