// Welcome illustration (Buddy UI v2, docs/mockups/v2/1-xush-kelibsiz.png): flat 2D SVG — tan backdrop circles,
// an open book with a sprout and a pencil — and the tutor standing on the book's left page. No painted art here.
// Colours: art-only fills live in the ONE `ART` const (docs/interfaces.md §1 exception for flat SVG art); fills that
// match a design token come from `color` (raw values, so contrast mode doesn't repaint the picture).
import TutorPortrait from "@/components/characters/TutorPortrait";
import { color } from "@/config/tokens";

const ART = {
  sand: "#f5d9a6", // hero backdrop
  dune: "#efc78a", // the two big circles
  pencil: "#f08a34",
  pencilTip: "#e2533f",
  stem: "#3c9a52",
  leaf: "#5aa05f",
  leafLight: "#73b86a",
  cover: "#8a5a2c",
  page: "#fffaf2",
  pageLine: "#e8d8bd",
} as const;

export default function WelcomeArt({ tutor = "lola" }: { tutor?: string }) {
  return (
    <div className="relative h-full w-full overflow-hidden rounded-b-panel" style={{ background: ART.sand }} aria-hidden>
      <svg viewBox="0 0 390 470" preserveAspectRatio="xMidYMax slice" className="absolute inset-0 h-full w-full">
        <circle cx="360" cy="120" r="140" fill={ART.dune} />
        <circle cx="10" cy="400" r="150" fill={ART.dune} />
        <circle cx="21" cy="262" r="6" fill={color.white} />
        <circle cx="359" cy="352" r="7" fill={color.gold} />
        {/* pencil */}
        <g className="float-img-slow" style={{ transformBox: "fill-box" }}>
          <path d="M282 275 L382 222" stroke={ART.pencil} strokeWidth="22" strokeLinecap="round" />
          <path d="M280 276 L292 270" stroke={ART.pencilTip} strokeWidth="22" strokeLinecap="round" />
        </g>
        {/* sprout (grows out of the book's spine) */}
        <path d="M195 360 C195 300 196 230 205 160" stroke={ART.stem} strokeWidth="9" fill="none" strokeLinecap="round" />
        <path d="M205 162 c-6-30 6-50 22-56 6 24-4 44-22 56z" fill={ART.leaf} />
        <path d="M203 200 c-30-6-52 4-62 12 26 14 48 8 62-12z" fill={ART.leafLight} />
        <path d="M205 196 c22-24 48-28 62-24-12 24-36 34-62 24z" fill={ART.leafLight} />
        <path d="M200 260 c-34-10-60 4-70 12 28 16 54 8 70-12z" fill={ART.leaf} />
        <path d="M201 254 c24-26 54-30 70-26-14 28-42 36-70 26z" fill={ART.leaf} />
        {/* open book — sits higher than before (mockup: the tutor stands on its left page) */}
        <g transform="translate(0 -42)">
          <path d="M30 405 C80 370 150 365 195 393 L195 420 C150 395 85 398 30 420 Z" fill={ART.cover} />
          <path d="M360 405 C310 370 240 365 195 393 L195 420 C240 395 305 398 360 420 Z" fill={ART.cover} />
          <path d="M34 396 C84 360 152 356 195 384 L195 408 C150 384 86 386 34 410 Z" fill={ART.page} />
          <path d="M356 396 C306 360 238 356 195 384 L195 408 C240 384 304 386 356 410 Z" fill={ART.page} />
          <path d="M78 380 c30-14 60-16 92-6 M78 394 c30-12 60-14 92-6 M220 374 c32-10 62-8 92 6" stroke={ART.pageLine} strokeWidth="4" fill="none" strokeLinecap="round" />
        </g>
      </svg>
      {/* the tutor, larger and on the left page (bottom/left/size in % of the hero, so it scales with it) */}
      <div className="float-img absolute bottom-[26.5%] left-[4%] h-[62%] w-[48%]">
        <TutorPortrait id={tutor} pose="wave" frame="full" alt="" className="h-full w-full" style={{ objectFit: "contain", objectPosition: "50% 100%" }} />
      </div>
    </div>
  );
}
