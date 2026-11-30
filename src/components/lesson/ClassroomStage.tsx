"use client";
// The lesson stage (ported from docs/prototypes/board-handwriting.html):
// warm classroom SVG (1600×900) + the chalk board (1000×625 at translate(420,100) scale(1.104))
// + the live 3D voxel tutor on a transparent canvas above it (TutorCanvas).
import { memo, useEffect, useMemo, useState } from "react";
import { BoardInk } from "@/components/board/Board";
import type { BoardState } from "@/lib/board/model";
import TutorCanvas from "@/components/characters/TutorCanvas";

/** The classroom painting's own palette (flat SVG art: docs/interfaces.md §1 exception, ONE ART const per art file). */
const ART = {
  vignette: "rgba(20, 10, 0, 0.35)",
  board: "#253a30",
  chalk: "#efebe0",
  chalkYellow: "#f2c94c",
  eraser: "#3a3f4a",
  eraserFelt: "#c9b79a",
  fillLight: "#8fb6ff",
  floor: "#8a5a35",
  floorSeam: "#74492a",
  frameTop: "#86603d",
  gold: "#c9973f",
  grass: "#7ab24f",
  keyLight: "#ffc97a",
  leaf: "#4f8f36",
  ledge: "#5d3d24",
  ledgeTop: "#7a5233",
  plaster: "#f3e8d3",
  plasterShade: "#b9a582",
  pot: "#b5653a",
  pot2: "#2fa3b0",
  pot2Rim: "#47bcc8",
  potRim: "#c97a4c",
  shadow: "#000",
  sill: "#6a4326",
  sillTop: "#8c6038",
  skirting: "#5e3b20",
  sky: "#a8d8f2",
  skyLow: "#cbe9f8",
  spotWarm: "#ffe7b4",
  sun: "#ffe2b0",
  sunBeam: "#fff3d6",
  tileBlue: "#1e5fa8",
  tileCream: "#f1e8d6",
  tileTeal: "#2fb6c4",
  treeLeaf: "#5f9a3f",
  trunk: "#6b4421",
  wainscot: "#1d4a73",
  wainscotLine: "#173d61",
  wall: "#e6dac3",
  white: "#fff",
  woodFrame: "#7a4f2c",
} as const;

export const STAGE_W = 1600;
export const STAGE_H = 900;
export const BOARD_X = 420;
export const BOARD_Y = 100;
export const BOARD_S = 1.104;

/** Visible part of the 1600×900 stage + tutor scale. Phones crop to the board so the chalk stays readable. */
export interface StageView {
  x0: number;
  y0: number;
  w: number;
  h: number;
  /** tutor scale */
  s: number;
  /** where the tutor stands when facing the learner */
  frontX: number;
}
export const FULL_VIEW: StageView = { x0: 0, y0: 0, w: 1600, h: 900, s: 1, frontX: 280 };
/** Phones (mockup v2 5-dars.png): the whole room, so the window and bookshelf show on the left, the board at the top
 *  right and the tutor standing full-body on the floor in front of it (baseline 5: no more "board fills the scene"). */
export const COMPACT_VIEW: StageView = { x0: 40, y0: 0, w: 1520, h: 900, s: 0.85, frontX: 470 };

function useStageView(): StageView {
  const [v, setV] = useState<StageView>(FULL_VIEW);
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 767px)");
    const set = () => setV(mq.matches ? COMPACT_VIEW : FULL_VIEW);
    set();
    mq.addEventListener("change", set);
    return () => mq.removeEventListener("change", set);
  }, []);
  return v;
}

function Frieze() {
  const c = [ART.tileBlue, ART.tileTeal, ART.tileBlue, ART.tileCream];
  const tiles = useMemo(() => Array.from({ length: Math.ceil(1600 / 22) }, (_, i) => i), []);
  return (
    <g>
      {tiles.map((i) => (
        <rect key={i} x={i * 22 + 5} y={586} width={12} height={12} fill={c[i % 4]} transform={`rotate(45 ${i * 22 + 11} 592)`} />
      ))}
    </g>
  );
}

export const Room = memo(function Room() {
  return (
    <>
      <defs>
        <filter id="room-soft" x="-2%" y="-2%" width="104%" height="104%">
          <feGaussianBlur stdDeviation="2.2" />
        </filter>
        <radialGradient id="room-sun" cx=".1" cy=".25" r=".9">
          <stop offset="0" stopColor={ART.sun} stopOpacity=".35" />
          <stop offset=".6" stopColor={ART.sun} stopOpacity="0" />
        </radialGradient>
        <linearGradient id="room-plaster" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor={ART.plaster} stopOpacity="0" />
          <stop offset="1" stopColor={ART.plasterShade} stopOpacity=".35" />
        </linearGradient>
        <radialGradient id="board-smudge" cx=".5" cy=".5" r=".5">
          <stop offset="0" stopColor={ART.white} stopOpacity=".05" />
          <stop offset="1" stopColor={ART.white} stopOpacity="0" />
        </radialGradient>
        <linearGradient id="room-vig" x1="0" y1="0" x2="0" y2="1">
          <stop offset=".6" stopColor={ART.shadow} stopOpacity="0" />
          <stop offset="1" stopColor={ART.shadow} stopOpacity=".22" />
        </linearGradient>
      </defs>
      <g filter="url(#room-soft)">
        <rect width="1600" height="900" fill={ART.wall} />
        <rect width="1600" height="900" fill="url(#room-plaster)" />
        {/* Samarkand-blue wainscot + tile frieze */}
        <rect x="0" y="606" width="1600" height="250" fill={ART.wainscot} />
        <g fill={ART.wainscotLine}>
          <rect x="0" y="606" width="1600" height="6" />
          <rect x="120" y="640" width="4" height="216" />
          <rect x="380" y="640" width="4" height="216" />
          <rect x="1540" y="640" width="4" height="216" />
        </g>
        <rect x="0" y="578" width="1600" height="30" fill={ART.tileCream} />
        <Frieze />
        <rect x="0" y="576" width="1600" height="3" fill={ART.gold} />
        <rect x="0" y="606" width="1600" height="3" fill={ART.gold} />
        {/* floor */}
        <rect x="0" y="856" width="1600" height="44" fill={ART.floor} />
        <rect x="0" y="852" width="1600" height="6" fill={ART.skirting} />
        <g fill={ART.floorSeam}>
          <rect x="0" y="876" width="1600" height="2" />
          <rect x="210" y="858" width="2" height="18" />
          <rect x="620" y="878" width="2" height="22" />
          <rect x="1010" y="858" width="2" height="18" />
          <rect x="1380" y="878" width="2" height="22" />
        </g>
        {/* window */}
        <rect x="40" y="92" width="300" height="338" fill={ART.woodFrame} />
        <rect x="54" y="106" width="272" height="310" fill={ART.sky} />
        <rect x="54" y="300" width="272" height="116" fill={ART.skyLow} />
        <g fill={ART.white}>
          <rect x="86" y="150" width="64" height="14" />
          <rect x="100" y="138" width="34" height="14" />
          <rect x="226" y="196" width="70" height="12" />
        </g>
        <rect x="54" y="352" width="272" height="64" fill={ART.grass} />
        <g fill={ART.treeLeaf}>
          <rect x="150" y="214" width="44" height="44" />
          <rect x="194" y="200" width="44" height="44" />
          <rect x="236" y="222" width="40" height="40" />
          <rect x="170" y="252" width="44" height="40" />
        </g>
        <rect x="204" y="280" width="20" height="74" fill={ART.trunk} />
        <rect x="186" y="106" width="8" height="310" fill={ART.woodFrame} />
        <rect x="54" y="254" width="272" height="8" fill={ART.woodFrame} />
        <rect x="28" y="428" width="324" height="16" fill={ART.sill} />
        <rect x="28" y="428" width="324" height="4" fill={ART.sillTop} />
        <polygon points="54,416 326,416 820,856 330,856" fill={ART.sunBeam} opacity=".22" />
        <rect width="1600" height="900" fill="url(#room-sun)" />
        {/* plants */}
        <rect x="1528" y="786" width="58" height="70" fill={ART.pot} />
        <rect x="1528" y="786" width="58" height="8" fill={ART.potRim} />
        <g fill={ART.leaf}>
          <rect x="1534" y="722" width="16" height="64" />
          <rect x="1552" y="696" width="16" height="90" />
          <rect x="1570" y="734" width="14" height="52" />
        </g>
        <rect x="58" y="790" width="54" height="66" fill={ART.pot2} />
        <rect x="58" y="790" width="54" height="8" fill={ART.pot2Rim} />
        <g fill={ART.leaf}>
          <rect x="64" y="740" width="14" height="50" />
          <rect x="80" y="716" width="14" height="74" />
          <rect x="96" y="746" width="12" height="44" />
        </g>
      </g>
      {/* board drop shadow */}
      <rect x="408" y="94" width="1150" height="740" fill={ART.shadow} opacity=".16" />
    </>
  );
});

// ── layers ──────────────────────────────────────────────────────────────────────────────
// While the tutor writes, the lesson store changes every frame. Everything that does not depend
// on the writing is memoized, and the stage is split into stacked <svg> layers (same viewBox,
// same board transform), because a browser repaints — and re-filters — a whole <svg> when any
// part of it changes:
//   1. back:  room + board background                       (never changes)
//   2. done:  finished writing, side board, wipes, smudges  (changes when an element finishes)
//   3. live:  the element being written + the chalk piece   (every frame, small filter region)
//   4. front: chalk ledge + room vignette                   (never changes)
//   5–6. cinematic light, blended over everything below (soft-light, screen)
// The stacking order is the same as the old single <svg>, so the picture is the same.

const BOARD_T = `translate(${BOARD_X},${BOARD_Y}) scale(${BOARD_S})`;
const vb = (v: StageView) => `${v.x0} ${v.y0} ${v.w} ${v.h}`;
const LAYER = "pointer-events-none absolute inset-0 h-full w-full";

const StageBack = memo(function StageBack({ view, label }: { view: StageView; label: string }) {
  return (
    <svg viewBox={vb(view)} className="absolute inset-0 h-full w-full" role="img" aria-label={label}>
      <Room />
      <g transform={BOARD_T}>
        <rect x="-18" y="-18" width="1036" height="661" fill={ART.woodFrame} />
        <rect x="-18" y="-18" width="1036" height="6" fill={ART.frameTop} />
        <rect x="0" y="0" width="1000" height="625" fill={ART.board} />
        {/* a faint chalk grid, like a ruled school board */}
        <defs>
          <pattern id="board-grid" width="50" height="50" patternUnits="userSpaceOnUse">
            <path d="M50 0H0V50" fill="none" stroke={ART.white} strokeOpacity=".045" strokeWidth="1.5" />
          </pattern>
        </defs>
        <rect x="0" y="0" width="1000" height="625" fill="url(#board-grid)" />
        <ellipse cx="300" cy="300" rx="380" ry="200" fill="url(#board-smudge)" />
        <ellipse cx="760" cy="470" rx="260" ry="140" fill="url(#board-smudge)" />
      </g>
    </svg>
  );
});

/** Finished writing: re-renders only when the board changes or an element starts/finishes. */
const InkDone = memo(function InkDone({ view, board, exclude }: { view: StageView; board: BoardState; exclude: string | null }) {
  return (
    <svg viewBox={vb(view)} className={LAYER} aria-hidden style={{ willChange: "transform" }}>
      <g transform={BOARD_T}>
        <BoardInk state={board} part="done" exclude={exclude} />
      </g>
    </svg>
  );
});

/** The element being written (every frame while writing) + the chalk piece; reports the tip. */
function InkLive({ view, board, active }: { view: StageView; board: BoardState; active: { key: string; p: number } | null }) {
  return (
    <svg viewBox={vb(view)} className={LAYER} aria-hidden style={{ willChange: "transform" }}>
      <g transform={BOARD_T}>
        <BoardInk state={board} active={active} part="live" reportTip />
      </g>
    </svg>
  );
}

const StageFront = memo(function StageFront({ view }: { view: StageView }) {
  return (
    <>
      <svg viewBox={vb(view)} className={LAYER} aria-hidden>
        <g transform={BOARD_T}>
          <rect x="-30" y="643" width="1060" height="16" fill={ART.ledge} />
          <rect x="-30" y="643" width="1060" height="4" fill={ART.ledgeTop} />
          <g fill={ART.chalk}>
            <rect x="120" y="635" width="40" height="9" />
            <rect x="176" y="637" width="26" height="7" />
          </g>
          <rect x="222" y="636" width="30" height="8" fill={ART.chalkYellow} />
          <rect x="880" y="628" width="70" height="16" fill={ART.eraser} />
          <rect x="880" y="628" width="70" height="6" fill={ART.eraserFelt} />
        </g>
        <rect width="1600" height="900" fill="url(#room-vig)" />
      </svg>
      {/* cinematic light (mockup v2): warm window key from the left, cool fill from the right, a warm
          spot on the board — same directions as the three.js key/fill/rim on the tutor (voxel.ts addLights).
          The blend mode sits on each <svg> element so it blends with ALL the layers below. */}
      <svg viewBox={vb(view)} className={LAYER} aria-hidden style={{ mixBlendMode: "soft-light" }}>
        <defs>
          <radialGradient id="cine-key" gradientUnits="userSpaceOnUse" cx="60" cy="250" r="1000">
            <stop offset="0" stopColor={ART.keyLight} stopOpacity=".42" />
            <stop offset="1" stopColor={ART.keyLight} stopOpacity="0" />
          </radialGradient>
          <radialGradient id="cine-fill" gradientUnits="userSpaceOnUse" cx="1600" cy="520" r="760">
            <stop offset="0" stopColor={ART.fillLight} stopOpacity=".26" />
            <stop offset="1" stopColor={ART.fillLight} stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect width="1600" height="900" fill="url(#cine-key)" />
        <rect width="1600" height="900" fill="url(#cine-fill)" />
      </svg>
      <svg viewBox={vb(view)} className={LAYER} aria-hidden style={{ mixBlendMode: "screen" }}>
        <defs>
          <radialGradient id="cine-spot" gradientUnits="userSpaceOnUse" cx={BOARD_X + 520 * BOARD_S} cy={BOARD_Y + 280 * BOARD_S} r="560">
            <stop offset="0" stopColor={ART.spotWarm} stopOpacity=".24" />
            <stop offset="1" stopColor={ART.spotWarm} stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect width="1600" height="900" fill="url(#cine-spot)" />
      </svg>
    </>
  );
});

export default function ClassroomStage({
  board,
  active,
  characterId,
  label,
}: {
  board: BoardState;
  active: { key: string; p: number } | null;
  characterId: string;
  label: string;
}) {
  const view = useStageView();
  // the live layer draws the element only while it is being written (p < 1); then it moves to "done"
  const exclude = active && active.p < 1 ? active.key : null;
  return (
    <div className="relative w-full overflow-hidden" style={{ aspectRatio: `${view.w} / ${view.h}`, isolation: "isolate" }}>
      <StageBack view={view} label={label} />
      <InkDone view={view} board={board} exclude={exclude} />
      <InkLive view={view} board={board} active={active} />
      <StageFront view={view} />
      <TutorCanvas characterId={characterId} view={view} />
      {/* vignette over everything, tutor included (a camera effect) */}
      <div aria-hidden className="pointer-events-none absolute inset-0" style={{ background: `radial-gradient(120% 90% at 45% 40%, transparent 55%, ${ART.vignette})` }} />
    </div>
  );
}
