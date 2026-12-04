// The flat 2D picture over a practice question (docs/mockups/v2/6-mashq.png): simple SVG shapes in the
// mockup's warm palette — no painted art (that is only for the world map, tower and tutor base).
// Chosen by topic; numbers from the question make it concrete (5 of 6 slices, 30 %, x on a balance…).
// Decorative: the question text says everything, so the picture is aria-hidden.
import type { ReactNode } from "react";
import { color } from "@/config/tokens";
import { fractionScene, pictureKind, type Frac } from "./picture";
export { fractionScene, hasPicture, pictureKind, type FractionScene } from "./picture";

// SVG illustration art: the warm flat palette of the mockup's practice picture. This is the ONE documented exception to
// "no raw hex" (docs/interfaces.md): art-only colours live here; colours that exist as UI tokens come from tokens.ts.
const ART = {
  card: "#f6d9a6",
  blob: "#efc58b",
  leaf: "#5f9f58",
  leaf2: "#7cbf6a",
  crust: "#e9a24a",
  cheese: "#ffd36b",
  sauce: "#e35a3f",
  dot: "#d9442f",
  basil: "#4f9a45",
  ink: "#4a3418",
  white: "#fffaf0",
  blue: "#5b8de8",
  cell: "#f1e3c8", // an empty square of the 100-grid
  gridLine: "#ecdcbf", // graph-paper lines
} as const;
const C = { ...ART, gold: color.gold, shine: color.white } as const;

const num = (s: string) => Number(s.replace(",", "."));



function Pizza({ f }: { f: Frac }) {
  const [k, n] = f;
  const cx = 168, cy = 104, r = 74;
  const wedge = (i: number, rr: number, dx = 0, dy = 0) => {
    const a0 = (i / n) * Math.PI * 2 - Math.PI / 2;
    const a1 = ((i + 1) / n) * Math.PI * 2 - Math.PI / 2;
    const p = (a: number) => `${(cx + dx + rr * Math.cos(a)).toFixed(1)} ${(cy + dy + rr * Math.sin(a)).toFixed(1)}`;
    return `M${cx + dx} ${cy + dy} L${p(a0)} A${rr} ${rr} 0 0 1 ${p(a1)} Z`;
  };
  // the last topped slice is pulled out a little, like the mockup
  const out = k - 1;
  const mid = ((out + 0.5) / n) * Math.PI * 2 - Math.PI / 2;
  const ox = Math.cos(mid) * 22, oy = Math.sin(mid) * 22;
  return (
    <g>
      <circle cx={cx} cy={cy} r={r + 10} fill={C.crust} />
      {Array.from({ length: n }, (_, i) =>
        i === out ? null : <path key={i} d={wedge(i, r)} fill={i < k ? C.sauce : C.cheese} stroke={C.crust} strokeWidth={3} strokeLinejoin="round" />,
      )}
      {Array.from({ length: k - 1 }, (_, i) => {
        const a = ((i + 0.5) / n) * Math.PI * 2 - Math.PI / 2;
        return <circle key={i} cx={cx + Math.cos(a) * r * 0.55} cy={cy + Math.sin(a) * r * 0.55} r={7} fill={C.cheese} />;
      })}
      <path d={wedge(out, r, ox, oy)} fill={C.sauce} stroke={C.crust} strokeWidth={4} strokeLinejoin="round" />
      <circle cx={cx + ox + Math.cos(mid) * r * 0.55} cy={cy + oy + Math.sin(mid) * r * 0.55} r={7} fill={C.cheese} />
      <circle cx={cx - 40} cy={cy + 40} r={5} fill={C.basil} />
    </g>
  );
}

function Grid100({ q }: { q: string }) {
  const pct = q.match(/(\d+(?:[.,]\d+)?)\s*%/);
  const dec = q.match(/\b0[.,](\d{1,2})\b/);
  const v = pct ? num(pct[1]) : dec ? num(`0.${dec[1]}`) * 100 : 30;
  const fill = Math.max(1, Math.min(100, Math.round(v > 100 ? v % 100 || 100 : v)));
  const s = 13, x0 = 104, y0 = 34;
  return (
    <g>
      <rect x={x0 - 8} y={y0 - 8} width={10 * s + 16} height={10 * s + 16} rx={12} fill={C.white} />
      {Array.from({ length: 100 }, (_, i) => (
        <rect key={i} x={x0 + (i % 10) * s} y={y0 + Math.floor(i / 10) * s} width={s - 2} height={s - 2} rx={2} fill={i < fill ? C.sauce : C.cell} />
      ))}
    </g>
  );
}

function Blocks({ q }: { q: string }) {
  const m = q.match(/\d+/);
  const n = Math.max(3, Math.min(15, m ? Number(m[0]) % 16 || 15 : 9));
  const s = 26;
  return (
    <g>
      {Array.from({ length: n }, (_, i) => {
        const col = i % 5, row = Math.floor(i / 5);
        const x = 106 + col * (s + 4), y = 140 - row * (s + 2);
        return (
          <g key={i}>
            <rect x={x} y={y} width={s} height={s} rx={4} fill={i % 3 === 0 ? C.blue : i % 3 === 1 ? C.gold : C.sauce} />
            <rect x={x} y={y} width={s} height={6} rx={3} fill={C.shine} opacity={0.35} />
          </g>
        );
      })}
    </g>
  );
}

function NumberLine({ q }: { q: string }) {
  const m = q.match(/[-−]?\d+/);
  const v = Math.max(-10, Math.min(10, m ? Number(m[0].replace("−", "-")) : -4));
  const x = (n: number) => 60 + ((n + 10) / 20) * 240;
  return (
    <g>
      <line x1={50} y1={110} x2={310} y2={110} stroke={C.ink} strokeWidth={4} strokeLinecap="round" />
      {Array.from({ length: 21 }, (_, i) => i - 10).map((n) => (
        <line key={n} x1={x(n)} y1={n % 5 === 0 ? 98 : 104} x2={x(n)} y2={n % 5 === 0 ? 122 : 116} stroke={C.ink} strokeWidth={n === 0 ? 4 : 2} />
      ))}
      {[-10, 0, 10].map((n) => (
        <text key={n} x={x(n)} y={146} textAnchor="middle" fontSize={16} fontWeight={800} fill={C.ink}>
          {n}
        </text>
      ))}
      <circle cx={x(v)} cy={110} r={11} fill={C.sauce} stroke={C.white} strokeWidth={4} />
      <path d={`M${x(v)} 84 l-8 -14 h16 z`} fill={C.sauce} />
    </g>
  );
}

function Balance() {
  return (
    <g>
      <rect x={174} y={60} width={12} height={100} rx={4} fill={C.crust} />
      <rect x={128} y={156} width={104} height={14} rx={7} fill={C.crust} />
      <rect x={70} y={58} width={220} height={10} rx={5} fill={C.ink} />
      {/* left pan: x + a block; right pan: weights */}
      <path d="M78 68 L58 112 h80 L118 68" fill="none" stroke={C.ink} strokeWidth={3} />
      <path d="M242 68 L222 112 h80 L282 68" fill="none" stroke={C.ink} strokeWidth={3} />
      <rect x={70} y={84} width={30} height={28} rx={6} fill={C.blue} />
      <text x={85} y={105} textAnchor="middle" fontSize={20} fontWeight={900} fill={C.shine}>x</text>
      <rect x={104} y={92} width={20} height={20} rx={5} fill={C.gold} />
      <rect x={230} y={92} width={20} height={20} rx={5} fill={C.gold} />
      <rect x={254} y={92} width={20} height={20} rx={5} fill={C.gold} />
      <rect x={242} y={72} width={20} height={20} rx={5} fill={C.gold} />
    </g>
  );
}

function Shape({ skillId }: { skillId: string }) {
  if (skillId.includes("triangle") || skillId.includes("pythagoras"))
    return (
      <g>
        <path d="M110 152 L250 152 L110 52 Z" fill={C.cheese} stroke={C.crust} strokeWidth={5} strokeLinejoin="round" />
        <path d="M110 136 h16 v16" fill="none" stroke={C.ink} strokeWidth={3} />
      </g>
    );
  if (skillId.includes("circle"))
    return (
      <g>
        <circle cx={180} cy={104} r={62} fill={C.cheese} stroke={C.crust} strokeWidth={5} />
        <line x1={180} y1={104} x2={242} y2={104} stroke={C.ink} strokeWidth={3} />
        <circle cx={180} cy={104} r={5} fill={C.ink} />
        <text x={211} y={96} textAnchor="middle" fontSize={18} fontWeight={900} fill={C.ink}>r</text>
      </g>
    );
  return (
    <g>
      <rect x={112} y={48} width={136} height={104} rx={6} fill={C.cheese} stroke={C.crust} strokeWidth={5} />
      {Array.from({ length: 3 }, (_, i) => (
        <line key={i} x1={112 + (i + 1) * 34} y1={48} x2={112 + (i + 1) * 34} y2={152} stroke={C.crust} strokeWidth={2} opacity={0.6} />
      ))}
      {Array.from({ length: 2 }, (_, i) => (
        <line key={i} x1={112} y1={48 + (i + 1) * 34.7} x2={248} y2={48 + (i + 1) * 34.7} stroke={C.crust} strokeWidth={2} opacity={0.6} />
      ))}
    </g>
  );
}

function Graph() {
  return (
    <g>
      <rect x={96} y={28} width={168} height={148} rx={12} fill={C.white} />
      {Array.from({ length: 7 }, (_, i) => (
        <g key={i} stroke={C.gridLine} strokeWidth={1.5}>
          <line x1={108 + i * 24} y1={36} x2={108 + i * 24} y2={168} />
          <line x1={104} y1={44 + i * 20} x2={256} y2={44 + i * 20} />
        </g>
      ))}
      <line x1={104} y1={104} x2={256} y2={104} stroke={C.ink} strokeWidth={3} />
      <line x1={180} y1={36} x2={180} y2={168} stroke={C.ink} strokeWidth={3} />
      <line x1={120} y1={160} x2={244} y2={48} stroke={C.sauce} strokeWidth={5} strokeLinecap="round" />
      <circle cx={204} cy={82} r={6} fill={C.blue} />
    </g>
  );
}

/** which picture fits this skill */

/** a fraction circle: the k/n sector filled from 12 o'clock, a thin ink rim (v4 Q mockup) */
function Pie({ cx, cy, r, f }: { cx: number; cy: number; r: number; f: Frac }) {
  const [k, n] = f;
  const a1 = (k / n) * Math.PI * 2 - Math.PI / 2;
  const x = (cx + r * Math.cos(a1)).toFixed(1);
  const y = (cy + r * Math.sin(a1)).toFixed(1);
  const sector = k >= n ? <circle cx={cx} cy={cy} r={r} fill={color.brand} /> : k > 0 ? <path d={`M${cx} ${cy} L${cx} ${cy - r} A${r} ${r} 0 ${k / n > 0.5 ? 1 : 0} 1 ${x} ${y} Z`} fill={color.brand} /> : null;
  return (
    <g>
      <circle cx={cx} cy={cy} r={r} fill={color.white} />
      {sector}
      <circle cx={cx} cy={cy} r={r} fill="none" stroke={color.ink} strokeWidth={4} />
    </g>
  );
}

/** "2/7 + 3/7 = ?": two circles, the sign, "=", and a dashed "?" circle, on the white question card (≈ 10 % taller than
 *  the first cut — 106 / 123 px — so the pies match the v4 Q mockup's ≈ 68 px) */
function FractionSum({ a, op, b, compact }: { a: Frac; op: string; b: Frac; compact: boolean }) {
  const t = { fontFamily: "var(--font-body)", fontWeight: 900, fill: color.mut, textAnchor: "middle" as const, dominantBaseline: "central" as const };
  return (
    <svg viewBox="0 0 330 110" className={`block w-full ${compact ? "h-[106px]" : "h-[123px]"}`} aria-hidden="true" data-picture="fractions">
      <Pie cx={55} cy={55} r={34} f={a} />
      <text x={112} y={57} fontSize={30} {...t}>{op}</text>
      <Pie cx={169} cy={55} r={34} f={b} />
      <text x={224} y={57} fontSize={30} {...t}>=</text>
      <circle cx={278} cy={55} r={34} fill="none" stroke={color.edge} strokeWidth={3} strokeDasharray="6 6" />
      <text x={278} y={57} fontSize={30} {...t}>?</text>
    </svg>
  );
}


/** `compact` = a shorter strip (keypad questions need the room): the same art, cropped top and bottom */
export default function PracticePicture({ skillId, section, q, compact = false, className = "" }: { skillId: string; section: string; q: string; compact?: boolean; className?: string }) {
  const kind = pictureKind(skillId, section);
  const scene = kind === "pizza" ? fractionScene(q) : null;
  if (kind === "pizza" && !scene) return null;
  if (scene?.kind === "sum") return <FractionSum a={scene.a} op={scene.op} b={scene.b} compact={compact} />;
  const art: Record<typeof kind, ReactNode> = {
    pizza: scene?.kind === "one" ? <Pizza f={scene.f} /> : null,
    grid: <Grid100 q={q} />,
    blocks: <Blocks q={q} />,
    line: <NumberLine q={q} />,
    balance: <Balance />,
    shape: <Shape skillId={skillId} />,
    graph: <Graph />,
  };
  return (
    <svg
      viewBox="0 0 360 200"
      preserveAspectRatio={compact ? "xMidYMid slice" : undefined}
      className={`block w-full rounded-lg ${compact ? "h-36" : ""} ${className}`}
      aria-hidden="true"
      data-picture={kind}
    >
      <rect width={360} height={200} rx={28} fill={C.card} />
      <circle cx={318} cy={18} r={70} fill={C.blob} />
      <path d="M20 200 C 18 160, 40 132, 66 124 C 60 156, 50 182, 46 200 Z" fill={C.leaf} />
      <path d="M58 200 C 70 178, 96 170, 120 172 C 104 186, 86 196, 80 200 Z" fill={C.leaf2} />
      {art[kind]}
    </svg>
  );
}
