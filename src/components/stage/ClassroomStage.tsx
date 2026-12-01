"use client";
// <ClassroomStage> (docs/interfaces-v4.md §3): a port of docs/design/buddy-design-v4/prototype/index.html.
//
//   box (fills its parent; className sizes it)
//   ├─ world  — a 941×1672 "image px" layer, placed by the ONE camera view (CSS transform only)
//   │   ├─ the voxel classroom painting (blurred 300-byte placeholder underneath, then 941/1882 webp)
//   │   └─ chalk: two flat 1000×625 SVGs (finished ink / the element being written) warped onto the
//   │      painted board with one constant matrix3d (homography of the board's 4 corners)
//   └─ canvas — three.js, the live Tripo tutor; its orthographic camera shows the same view
//
// The camera is FIXED (user decision, 1 Dec): one framing for the whole lesson (geometry.ts restView), no push-in,
// no zoom, no reframing when panels change. camera.pushIn/reset and stage.zoom are kept as no-ops for callers.
// three.js + the tutor load lazily (only when the stage is near the screen); rendering stops when the
// tab is hidden or the stage is off-screen; everything is disposed on unmount.
import { memo, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { BoardInk } from "@/components/board/Board";
import type { BoardCommand } from "@/lib/ai/schema";
import type { BoardState } from "@/lib/board/model";
import { createBoardSurface, type BoardStore } from "./boardSurface";
import { BOARD_MATRIX3D, FLAT, FLOOR_Z, IMG, SPOTS_IMG, flatToImage, frontSpot, flatToWorldXYZ, restView, worldTransform, type View } from "./geometry";
import type { Stage3D } from "./scene3d";
import type { ClassroomStageProps, StageHandle, TutorController } from "./types";
import type { GestureName } from "@/lib/tutor/controller";
import { backToFront, writeAll } from "./write";

/** 24×43 blurred copy of the painting: paints instantly, same composition. */
const PLACEHOLDER =
  "data:image/webp;base64,UklGRuIAAABXRUJQVlA4INYAAADwBgCdASoYACsAPslUoUunpSMhsBqtUPAZCWoAnTMOOD9gAbHeVYVMTUX7EVyfWUyNIcGud4BcLWT4UgwCBXAAAP51kh2DLuX1+IQHPcUHoY6BgVDS10049vluMlrIBPt2cSw8IajgJG6FskjgD7XEnTPB/PwxBl3pXPVjTDZV4KJFSUuuvJ09Kbwt/PfMUvTPdf+e0/9vidw1NDCcdbT6kz+89bW4rTcF+FEaEa/6/+RkGEPsTz3ZrwGGagCfPEduSSGuVjocfKyZ4tyH+0+lIY+SkAAA";
/** The painting's average wall colour (behind the placeholder, and the side bands on wide screens). */
const BACKDROP = "#d9b48f";
const EDGE_FADE = "linear-gradient(to right, transparent 0, #000 6%, #000 94%, transparent 100%)";
const DEFAULT_LABEL = "Sinfxona: doska va ustoz";
/** how long the stage waits for the 3D tutor before it is ready with a stand-in (swapped when the model arrives) */
const TUTOR_WAIT_MS = 6000;

/**
 * The chalk SVGs are warped with a 3D matrix3d, and Chrome rasterizes such a layer at its LAYOUT size × DPR, then
 * runs the chalk filter over that whole texture whenever the ink changes. Laid out at 1000×625 that is ~2600×1640 px
 * on a phone, although the board shows ~270 css px wide — the 100+ ms GPU hitches while writing (QA #11). So the SVG is
 * laid out at `r` × 1000×625 (the shown size × 1.25, for crisp chalk) and the matrix gets a matching scale(1/r): the
 * vector chalk and its user-space filter look the same, the texture is up to ~9× smaller.
 */
const BOARD_IMG_W = 580; // the painted board's width in image px (BOARD_QUAD tl→tr)
export const chalkRasterScale = (viewK: number) => Math.min(1, Math.max(0.3, (BOARD_IMG_W * viewK * 1.25) / FLAT.w));
const svgStyle = (r: number) =>
  ({
    position: "absolute",
    left: 0,
    top: 0,
    width: FLAT.w * r,
    height: FLAT.h * r,
    transformOrigin: "0 0",
    transform: `${BOARD_MATRIX3D} scale(${(1 / r).toFixed(5)})`,
    overflow: "visible",
    pointerEvents: "none",
  }) as const;

/** Finished writing: re-renders only when the board changes or an element starts/finishes. */
const InkDone = memo(function InkDone({ board, exclude, r }: { board: BoardState; exclude: string | null; r: number }) {
  return (
    <svg viewBox={`0 0 ${FLAT.w} ${FLAT.h}`} style={svgStyle(r)} aria-hidden>
      <BoardInk state={board} part="done" exclude={exclude} />
    </svg>
  );
});

/** The board's ink layers, subscribed to the BoardSurface store (the rest of the stage never re-renders). */
function BoardLayers({ store, r }: { store: BoardStore; r: number }) {
  const snap = useSyncExternalStore(store.subscribe, store.snapshot, store.snapshot);
  const exclude = snap.active && snap.active.p < 1 ? snap.active.key : null;
  return (
    <>
      <InkDone board={snap.board} exclude={exclude} r={r} />
      <svg viewBox={`0 0 ${FLAT.w} ${FLAT.h}`} style={svgStyle(r)} aria-hidden>
        <BoardInk state={snap.board} active={snap.active} part="live" />
      </svg>
    </>
  );
}


/** Image-px boxes of the chalk on the board (the strokes the board draws, warped onto the painting). */
function chalkBoxes(store: BoardStore) {
  const out: { x0: number; x1: number; y0: number; y1: number }[] = [];
  for (const el of store.getState().els) {
    let x0 = Infinity;
    let y0 = Infinity;
    let x1 = -Infinity;
    let y1 = -Infinity;
    for (const s of store.strokes(el.cmd, el.layer))
      for (const [px, py] of s.pts) {
        const [ix, iy] = flatToImage(px, py);
        if (ix < x0) x0 = ix;
        if (ix > x1) x1 = ix;
        if (iy < y0) y0 = iy;
        if (iy > y1) y1 = iy;
      }
    if (x0 < Infinity) out.push({ x0, x1, y0, y1 });
  }
  return out;
}

/** big arm swings → calm motions, while the tutor stands at the front (his arms would reach over the board) */
const FRONT_SAFE: Partial<Record<GestureName, GestureName>> = { wave: "nod", point: "nod", cheer: "thumbsUp", celebrate: "thumbsUp" };
/**
 * The tutor the lesson gets: the controller itself, except at the front spot, where the arm-swing gestures (and the
 * answerRight cheer) would reach ~330 px — across the board's first chalk column (QA B4). There they become a nod or
 * a thumbs-up, which stay inside the measured envelope (tutorEnvelope.ts). At the board, everything passes through.
 */
function frontSafeTutor(t: TutorController): TutorController {
  const atFront = () => -t.root.position.y > (SPOTS_IMG.front.y + SPOTS_IMG.board.y) / 2;
  return {
    get root() {
      return t.root;
    },
    update: (dt) => t.update(dt),
    say: (text, audio) => t.say(text, audio),
    lookAt: (target) => t.lookAt(target),
    gesture: (g) => t.gesture(atFront() ? (FRONT_SAFE[g] ?? g) : g),
    walkTo: (spot) => t.walkTo(spot),
    write: (path, ms) => t.write(path, ms),
    penUp: () => t.penUp(),
    event: (e) => {
      if (e === "answerRight" && atFront()) return void t.gesture("thumbsUp");
      t.event(e);
    },
    setCalm: (c) => t.setCalm(c),
    dispose: () => t.dispose(),
  };
}

export default function ClassroomStage({ tutorId, calm, onReady, className, label = DEFAULT_LABEL }: ClassroomStageProps) {
  const boxRef = useRef<HTMLDivElement>(null);
  const worldRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [store] = useState(() => createBoardSurface());
  const [restK, setRestK] = useState(0.45);
  /** wide boxes show the painting with side bands: fade its left/right edges into the blurred backdrop */
  const [bands, setBands] = useState(false);
  const [imgLoaded, setImgLoaded] = useState(false);

  // live values read by the camera + handle (never trigger renders)
  const live = useRef({
    cw: 0,
    ch: 0,
    view: { x: 0, y: 0, k: 0.45 } as View,
    rest: { x: 0, y: 0, k: 0.45 } as View,
    calm,
    s3d: null as Stage3D | null,
    onReady,
  });
  live.current.calm = calm;
  live.current.onReady = onReady;

  // ── camera ────────────────────────────────────────────────────────────────────────────
  const apply = (v: View) => {
    const L = live.current;
    L.view = v;
    if (worldRef.current) worldRef.current.style.transform = worldTransform(v);
    L.s3d?.setView(v, L.cw, L.ch);
  };
  const handleRef = useRef<StageHandle | null>(null);

  // ── layout (before paint, so the first frame is already placed) ─────────────────────
  useLayoutEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    const measure = () => {
      const L = live.current;
      const r = box.getBoundingClientRect();
      if (!r.width || !r.height) return;
      L.cw = r.width;
      L.ch = r.height;
      L.rest = restView(r.width, r.height);
      setRestK(L.rest.k);
      setBands(L.rest.x < 0);
      apply(L.rest);
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(box);
    return () => ro.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    handleRef.current?.tutor.setCalm(calm);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [calm]);

  // ── three.js: lazy, only near the screen; paused when hidden / off-screen ──────────────
  const [near, setNear] = useState(false);
  useEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    let onScreen = false;
    const sync = () => live.current.s3d?.setRunning(onScreen && !document.hidden);
    const io = new IntersectionObserver(
      (es) => {
        const e = es[es.length - 1];
        onScreen = e.isIntersecting;
        if (onScreen) setNear(true);
        sync();
      },
      { rootMargin: "200px" },
    );
    io.observe(box);
    // IntersectionObserver may never report in a hidden/throttled document: check the box ourselves, and load
    // anyway after a moment (the stage is what this screen is for)
    const r = box.getBoundingClientRect();
    if (r.bottom > -200 && r.top < window.innerHeight + 200 && r.width > 0) {
      onScreen = true;
      setNear(true);
    }
    const late = window.setTimeout(() => setNear(true), 1500);
    document.addEventListener("visibilitychange", sync);
    (live.current as { sync?: () => void }).sync = sync;
    return () => {
      io.disconnect();
      clearTimeout(late);
      document.removeEventListener("visibilitychange", sync);
    };
  }, []);

  // create the 3D stage once (when near), dispose on unmount
  const [s3dReady, setS3dReady] = useState(false);
  const stageMod = useRef<typeof import("./scene3d") | null>(null);
  useEffect(() => {
    if (!near) return;
    let alive = true;
    let s3d: Stage3D | null = null;
    import("./scene3d")
      .then((m) => {
        if (!alive || !canvasRef.current) return;
        try {
          s3d = m.createStage3D(canvasRef.current);
        } catch (err) {
          console.warn("[stage] WebGL unavailable, board only", err);
          s3d = null;
        }
        live.current.s3d = s3d;
        if (s3d) {
          apply(live.current.view);
          (live.current as { sync?: () => void }).sync?.();
        }
        stageMod.current = m;
        setS3dReady(true);
      })
      .catch((err) => console.warn("[stage] 3D chunk failed to load", err));
    return () => {
      alive = false;
      live.current.s3d = null;
      s3d?.dispose();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [near]);
  // load the tutor (again when tutorId changes) → onReady(handle)
  useEffect(() => {
    const m = stageMod.current;
    if (!s3dReady || !m) return;
    let alive = true;
    const s3d = live.current.s3d;
    const V = m.THREE.Vector3;
    const make = (rawTutor: StageHandle["tutor"], fallback: boolean): StageHandle => {
      const tutor = frontSafeTutor(rawTutor);
      // the camera is fixed: these stay in the §3 handle for callers (the runner) but never move it
      const still = () => Promise.resolve();
      const camera: StageHandle["camera"] = { pushIn: still, reset: still };
      const h: StageHandle = {
        tutor,
        board: store,
        camera,
        flatToWorld: (x, y) => new V(...flatToWorldXYZ(x, y)),
        spots: {
          board: new V(SPOTS_IMG.board.x, -SPOTS_IMG.board.y, FLOOR_Z),
          front: new V(SPOTS_IMG.front.x, -SPOTS_IMG.front.y, FLOOR_Z),
        },
        write: (strokes, opts) => writeAll(h, Array.isArray(strokes) ? strokes : [strokes as BoardCommand], opts),
        zoom: still,
        // while the learner reads: a step towards the class and aside, covering no chalk (QA B4)
        toFront: () => {
          const L = live.current;
          const spot = frontSpot(chalkBoxes(store), L.view, L.cw, L.ch);
          return backToFront(h, spot.x, spot.y);
        },
        tutorFallback: fallback,
        stats: () => s3d?.stats() ?? { fps: 0, ms: 0, calls: 0, triangles: 0, dpr: 0 },
        tutorBox: () => s3d?.tutorBox() ?? null,
        moveFloor: (feetY, ms) => (s3d ? s3d.moveFloor(feetY, live.current.calm ? 0 : ms) : Promise.resolve()),
        tutorBands: (edges) => s3d?.tutorBands(edges) ?? edges.slice(1).map(() => null),
      };
      return h;
    };
    const ready = (h: StageHandle) => {
      if (!alive) return;
      handleRef.current = h;
      live.current.onReady(h);
    };
    if (!s3d) {
      ready(make(m.nullTutor(), true));
      return () => {
        alive = false;
      };
    }
    // a slow GLB (cold cache, slow phone) must not hold the lesson: after TUTOR_WAIT_MS the stage is ready with a
    // stand-in that the real tutor replaces, at the same spot, when it arrives
    let readied = false;
    const proxy = m.delegatingTutor(m.nullTutor());
    const early = window.setTimeout(() => {
      readied = true;
      ready(make(proxy, true));
    }, TUTOR_WAIT_MS);
    s3d.setTutor(tutorId, live.current.calm).then(
      (ctl) => {
        clearTimeout(early);
        if (readied) {
          proxy.swap(ctl);
          if (handleRef.current) handleRef.current.tutorFallback = false; // the handle wraps the proxy (frontSafeTutor)
        } else ready(make(ctl, false));
      },
      (err: Error) => {
        clearTimeout(early);
        if (err?.message === "superseded" || !alive) return;
        console.warn("[stage] tutor failed to load", err);
        if (!readied) ready(make(m.nullTutor(), true));
      },
    );
    return () => {
      alive = false;
      clearTimeout(early);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s3dReady, tutorId]);

  // unmount: free the board store
  useEffect(
    () => () => {
      store.dispose();
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  // the 2× painting only where it will be shown bigger than 941 px
  const sizes = `${Math.round(IMG.w * restK)}px`;
  return (
    <div
      ref={boxRef}
      role="img"
      aria-label={label}
      className={className}
      style={{
        position: "relative",
        overflow: "hidden",
        isolation: "isolate",
        contain: "layout paint",
        backgroundColor: BACKDROP,
        backgroundImage: `url(${PLACEHOLDER})`,
        backgroundSize: "cover",
        backgroundPosition: "center",
      }}
    >
      <div
        ref={worldRef}
        aria-hidden
        style={{
          position: "absolute",
          left: 0,
          top: 0,
          width: IMG.w,
          height: IMG.h,
          transformOrigin: "0 0",
          backgroundImage: `url(${PLACEHOLDER})`,
          backgroundSize: "100% 100%",
          maskImage: bands ? EDGE_FADE : undefined,
          WebkitMaskImage: bands ? EDGE_FADE : undefined,
        }}
      >
        <img
          src="/stage/classroom-941.webp"
          srcSet="/stage/classroom-941.webp 941w, /stage/classroom-1882.webp 1882w"
          sizes={sizes}
          width={IMG.w}
          height={IMG.h}
          alt=""
          decoding="async"
          fetchPriority="high"
          draggable={false}
          onLoad={() => setImgLoaded(true)}
          ref={(el) => {
            if (el?.complete && el.naturalWidth) setImgLoaded(true);
          }}
          style={{ display: "block", width: IMG.w, height: IMG.h, opacity: imgLoaded ? 1 : 0, transition: "opacity 250ms ease-out", userSelect: "none" }}
        />
        <BoardLayers store={store} r={chalkRasterScale(restK)} />
      </div>
      <canvas ref={canvasRef} aria-hidden style={{ position: "absolute", inset: 0, width: "100%", height: "100%", pointerEvents: "none" }} />
    </div>
  );
}
