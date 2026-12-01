"use client";
// <ClassroomStage> (docs/interfaces-v4.md §3): a port of docs/design/buddy-design-v4/prototype/index.html.
//
//   box (fills its parent; className sizes it)
//   ├─ world  — a 941×1672 "image px" layer, moved/zoomed by the camera view (CSS transform only)
//   │   ├─ the voxel classroom painting (blurred 300-byte placeholder underneath, then 941/1882 webp)
//   │   └─ chalk: two flat 1000×625 SVGs (finished ink / the element being written) warped onto the
//   │      painted board with one constant matrix3d (homography of the board's 4 corners)
//   └─ canvas — three.js, the live Tripo tutor; its orthographic camera follows the same view
//
// three.js + the tutor load lazily (only when the stage is near the screen); rendering stops when the
// tab is hidden or the stage is off-screen; calm mode = camera cuts, no camera motion; everything is disposed on unmount.
import { memo, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { BoardInk } from "@/components/board/Board";
import type { BoardCommand } from "@/lib/ai/schema";
import type { BoardState } from "@/lib/board/model";
import { createBoardSurface, type BoardStore } from "./boardSurface";
import {
  BOARD_MATRIX3D,
  BOARD_REGION,
  FLAT,
  FLOOR_Z,
  IMG,
  MAX_PUSH,
  SPOTS_IMG,
  CAMERA_MS,
  cameraEase,
  isProtoFraming,
  protoPushView,
  flatToWorldXYZ,
  lerpView,
  pushView,
  restView,
  tutorRegion,
  worldTransform,
  type View,
} from "./geometry";
import type { Stage3D } from "./scene3d";
import type { ClassroomStageProps, StageHandle } from "./types";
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

const SVG_STYLE = {
  position: "absolute",
  left: 0,
  top: 0,
  width: FLAT.w,
  height: FLAT.h,
  transformOrigin: "0 0",
  transform: BOARD_MATRIX3D,
  overflow: "visible",
  pointerEvents: "none",
} as const;

/** Finished writing: re-renders only when the board changes or an element starts/finishes. */
const InkDone = memo(function InkDone({ board, exclude }: { board: BoardState; exclude: string | null }) {
  return (
    <svg viewBox={`0 0 ${FLAT.w} ${FLAT.h}`} style={SVG_STYLE} aria-hidden>
      <BoardInk state={board} part="done" exclude={exclude} />
    </svg>
  );
});

/** The board's ink layers, subscribed to the BoardSurface store (the rest of the stage never re-renders). */
function BoardLayers({ store }: { store: BoardStore }) {
  const snap = useSyncExternalStore(store.subscribe, store.snapshot, store.snapshot);
  const exclude = snap.active && snap.active.p < 1 ? snap.active.key : null;
  return (
    <>
      <InkDone board={snap.board} exclude={exclude} />
      <svg viewBox={`0 0 ${FLAT.w} ${FLAT.h}`} style={SVG_STYLE} aria-hidden>
        <BoardInk state={snap.board} active={snap.active} part="live" />
      </svg>
    </>
  );
}

type CamTarget = "rest" | "board" | "tutor";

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
    target: "rest" as CamTarget,
    calm,
    s3d: null as Stage3D | null,
    tween: null as null | { raf: number; timer: number; finish: () => void },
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
  const viewFor = (t: CamTarget): View => {
    const L = live.current;
    // phones: the prototype's own push-in (board + the tutor writing beside it); wider boxes: fit the board region
    if (t === "board") return isProtoFraming(L.cw, L.ch) ? protoPushView("write", L.cw, L.ch) : pushView(BOARD_REGION, L.rest, L.cw, L.ch);
    if (t === "tutor") {
      const p = handleRef.current?.tutor.root.position;
      return pushView(tutorRegion(p ? p.x : SPOTS_IMG.front.x, p ? -p.y : SPOTS_IMG.front.y), L.rest, L.cw, L.ch);
    }
    return L.rest;
  };
  const stopTween = () => live.current.tween?.finish();
  const moveTo = (t: CamTarget, ms: number) =>
    new Promise<void>((resolve) => {
      const L = live.current;
      stopTween();
      L.target = t;
      const to = viewFor(t);
      const from = L.view;
      const world = worldRef.current;
      if (ms <= 0 || L.calm || !world) {
        apply(to);
        return resolve();
      }
      // will-change only while moving: the browser re-rasterises the chalk crisply at the final zoom
      world.style.willChange = "transform";
      const t0 = performance.now();
      let done = false;
      const finish = () => {
        if (done) return;
        done = true;
        cancelAnimationFrame(tw.raf);
        clearTimeout(tw.timer);
        apply(to);
        world.style.willChange = "";
        if (L.tween === tw) L.tween = null;
        resolve();
      };
      const step = () => {
        const p = Math.min(1, (performance.now() - t0) / ms);
        if (p >= 1) return finish();
        apply(lerpView(from, to, cameraEase(p), L.cw, L.ch));
        tw.raf = requestAnimationFrame(step);
      };
      // the timer finishes the move even if rAF is throttled (hidden tab)
      const tw = { raf: requestAnimationFrame(step), timer: window.setTimeout(finish, ms + 80), finish };
      L.tween = tw;
    });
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
      stopTween();
      apply(viewFor(L.target));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(box);
    return () => ro.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // calm mode switched on mid-move: finish the move at once (calm = cuts, never animated camera motion)
  useEffect(() => {
    if (calm) stopTween();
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
    const make = (tutor: StageHandle["tutor"], fallback: boolean): StageHandle => {
      const camera: StageHandle["camera"] = {
        // calm mode: the same framings as an instant cut (the prototype's .calm: no transition), never a move
        pushIn: (t, ms = CAMERA_MS) => moveTo(t, live.current.calm ? 0 : ms),
        reset: (ms = CAMERA_MS) => moveTo("rest", live.current.calm ? 0 : ms),
      };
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
        zoom: (mode, ms) => (mode === "rest" ? camera.reset(ms) : camera.pushIn(mode, ms)),
        toFront: async (opts = {}) => {
          await Promise.all([backToFront(h), opts.keepZoom ? Promise.resolve() : camera.reset(opts.ms ?? 700)]);
        },
        tutorFallback: fallback,
        stats: () => s3d?.stats() ?? { fps: 0, ms: 0, calls: 0, triangles: 0, dpr: 0 },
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
          if (handleRef.current?.tutor === proxy) handleRef.current.tutorFallback = false;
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

  // unmount: stop the camera, free the board store
  useEffect(
    () => () => {
      stopTween();
      store.dispose();
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  // the 2× painting only where it will be shown bigger than 941 px (push-in included)
  const sizes = `${Math.round(IMG.w * restK * MAX_PUSH)}px`;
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
        <BoardLayers store={store} />
      </div>
      <canvas ref={canvasRef} aria-hidden style={{ position: "absolute", inset: 0, width: "100%", height: "100%", pointerEvents: "none" }} />
    </div>
  );
}
