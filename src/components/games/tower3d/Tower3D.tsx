"use client";
// Blok minorasi 3D — the React side. Lazy: three.js, the scene and crane.glb load only when the game opens.
// The painted diorama (public/art/game-blok-minorasi.webp) shows until the first 3D frame, and stays if WebGL
// is missing — the game never breaks.
// The tutor (the learner's own) is mounted into the same scene (ONE canvas) by `mountSiteTutor` (./siteTutor);
// the scene's move counters (cheer / point / wave) drive it.
import { forwardRef, useEffect, useImperativeHandle, useRef, useState, type ReactNode } from "react";
import type { TowerScene } from "./scene";
import { mountSiteTutor, type SiteTutorMode } from "./siteTutor";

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

/** the tutor's speech bubble: above the tutor's head (it follows the camera); bottom-left when the tutor is out of view */
export function TutorBubbleSpot({ head, children }: { head: { x: number; y: number; visible: boolean } | null; children: ReactNode }) {
  if (!head?.visible) return <div className="absolute bottom-4 left-4 z-[3] w-max max-w-[62%]">{children}</div>;
  return (
    <div className="absolute z-[3] w-max max-w-[210px]" style={{ left: `max(12px, calc(${(head.x * 100).toFixed(2)}% - 28px))`, bottom: `calc(${((1 - head.y) * 100).toFixed(2)}% + 10px)` }} data-testid="tower-bubble-spot">
      {children}
    </div>
  );
}

const Tower3D = forwardRef<Tower3DHandle, { characterId: string; calm: boolean; blocks: readonly number[]; bubble?: ReactNode }>(function Tower3D({ characterId, calm, blocks, bubble }, ref) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [scene, setScene] = useState<TowerScene | null>(null);
  const [ready, setReady] = useState(false);
  const [crane, setCrane] = useState<"" | "glb" | "fallback">("");
  const [tutorMode, setTutorMode] = useState<SiteTutorMode>("loading");
  const [head, setHead] = useState<{ x: number; y: number; visible: boolean } | null>(null);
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
        s.onView = () => alive && s && setHead(s.tutorHead());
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

  // the learner's own tutor, in the same scene (one canvas)
  useEffect(() => {
    if (!scene) return;
    let alive = true;
    const off = mountSiteTutor(scene, characterId, calmRef.current, (m) => alive && setTutorMode(m));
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
      {bubble && <TutorBubbleSpot head={ready && tutorMode === "scene" ? head : null}>{bubble}</TutorBubbleSpot>}
    </div>
  );
});

export default Tower3D;
