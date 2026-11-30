// Flat 2D topic illustrations (Buddy UI v2, docs/mockups/v2 screens 2–3): simple SVG, no painted art.
// Picked by the skill section; unknown topics get an open book. Neighbouring Matematika sections (src/data/skills.uz.json
// order: Natural sonlar · Bo'linish · Kasrlar · O'nli kasrlar · Foizlar · Manfiy sonlar · Ifodalar · Tenglamalar ·
// Geometriya · Koordinatalar) each get their own picture.
// Colours: art-only fills live in the ONE `ART` const below (docs/interfaces.md §1 exception for flat SVG art);
// colours that match a design token come from `color` (raw token values, so contrast mode doesn't repaint the art).
import { color, font } from "@/config/tokens";
import { topicKind, type Kind } from "./topicKind";

export { topicKind };

const ART = {
  crust: "#e8a54b",
  cheese: "#f8d46b",
  salami: "#d84b3a",
  basil: "#3f9a52",
  leaf: "#5aa05f",
  orange: "#f08a34",
  blue: "#4a7fe0",
  steel: "#8b8f99",
  wood: "#d9a777",
  wire: "#6f6f6f",
  clay: "#cf8f86",
  sage: "#a7c88e",
  sand: "#e0b88f",
  slate: "#9fb0cf",
  moss: "#a8c7a0",
  violet: "#7b6fd6",
  amber: "#f2b84b",
  carBody: "#f8c27a",
  tyre: "#3a3a3a",
  rust: "#c4864a",
  window: "#fde8e4",
  cover: "#8a5a2c",
  page: "#fffaf2",
  pageLine: "#e3d2b4",
  mint: "#6cc2a0",
  pink: "#e98bb6",
  plum: "#a07ad8",
  teal: "#3ea6b8",
  // card backgrounds behind each picture
  bgFraction: "#f6dfb4",
  bgDecimal: "#dff0ea",
  bgPercent: "#e2efd9",
  bgNegative: "#dfe9f7",
  bgDivision: "#f6e3ef",
  bgExpression: "#efe6f8",
  bgEquation: "#e4e8ee",
  bgGeometry: "#f3e6da",
  bgCoordinates: "#e1f0f3",
  bgNumber: "#e6e4f6",
  bgPhysics: "#fde3cf",
  bgEnglish: "#f9dede",
} as const;

/** soft card background behind each kind of illustration */
export const TOPIC_BG: Record<Kind, string> = {
  fraction: ART.bgFraction,
  decimal: ART.bgDecimal,
  percent: ART.bgPercent,
  negative: ART.bgNegative,
  division: ART.bgDivision,
  expression: ART.bgExpression,
  equation: ART.bgEquation,
  geometry: ART.bgGeometry,
  coordinates: ART.bgCoordinates,
  number: ART.bgNumber,
  physics: ART.bgPhysics,
  english: ART.bgEnglish,
  book: color.line,
};

const Leaf = ({ x, y, r = 0 }: { x: number; y: number; r?: number }) => (
  <path d="M0 0c8-14 24-16 30-14-4 12-16 22-30 14z" transform={`translate(${x} ${y}) rotate(${r})`} fill={ART.leaf} />
);

const HEAD = { fontFamily: font.head, fontWeight: 800 } as const;

export default function TopicArt({ kind, className, muted = false }: { kind: Kind; className?: string; muted?: boolean }) {
  return (
    <svg viewBox="0 0 160 110" className={className} aria-hidden style={muted ? { filter: "saturate(.35)", opacity: 0.85 } : undefined}>
      <circle cx="140" cy="16" r="26" fill={color.white} opacity=".25" />
      {kind === "fraction" && (
        <g>
          <circle cx="78" cy="58" r="36" fill={ART.crust} />
          <circle cx="78" cy="58" r="29" fill={ART.cheese} />
          <path d="M78 58 L107 52 A29 29 0 0 0 99 37 Z" fill={ART.crust} />
          <path d="M112 44 l26 -6 -10 20 z" fill={ART.cheese} stroke={ART.crust} strokeWidth="4" strokeLinejoin="round" />
          {[
            [66, 46],
            [84, 74],
            [62, 70],
            [120, 47],
          ].map(([x, y]) => (
            <circle key={`${x}${y}`} cx={x} cy={y} r="4.5" fill={ART.salami} />
          ))}
          <circle cx="88" cy="48" r="3" fill={ART.basil} />
          <Leaf x={22} y={100} r={-30} />
        </g>
      )}
      {kind === "decimal" && (
        <g>
          {/* a ten-cell strip, five filled = 0,5 */}
          <rect x="22" y="58" width="116" height="24" rx="6" fill={color.white} />
          {Array.from({ length: 10 }, (_, i) => (
            <rect key={i} x={25 + i * 11.2} y="61" width="9.2" height="18" rx="2.5" fill={i < 5 ? ART.mint : color.line} />
          ))}
          <rect x="52" y="20" width="56" height="30" rx="10" fill={color.ink} />
          <path d="M74 50 l6 7 6-7z" fill={color.ink} />
          <text x="80" y="42" textAnchor="middle" fontSize="20" fill={color.white} style={HEAD}>
            0,5
          </text>
          <Leaf x={126} y={104} r={-60} />
        </g>
      )}
      {kind === "percent" && (
        <g>
          <circle cx="80" cy="55" r="34" fill={color.white} />
          <path d="M80 21 A34 34 0 0 1 112 66 L94 60 A15 15 0 0 0 80 40 Z" fill={ART.orange} />
          <path d="M112 66 A34 34 0 0 1 58 82 L70 66 A15 15 0 0 0 94 60 Z" fill={ART.blue} />
          <circle cx="80" cy="55" r="15" fill={ART.bgPercent} />
          <Leaf x={128} y={102} r={-60} />
        </g>
      )}
      {kind === "negative" && (
        <g>
          {/* a number line: minus side blue, plus side orange */}
          <path d="M20 70 H140" stroke={ART.steel} strokeWidth="5" strokeLinecap="round" />
          <path d="M26 62 l-8 8 8 8 M134 62 l8 8 -8 8" stroke={ART.steel} strokeWidth="5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
          {[40, 60, 100, 120].map((x) => (
            <path key={x} d={`M${x} 64 V76`} stroke={ART.steel} strokeWidth="4" strokeLinecap="round" />
          ))}
          <path d="M80 58 V82" stroke={color.ink} strokeWidth="5" strokeLinecap="round" />
          <circle cx="40" cy="70" r="8" fill={ART.blue} />
          <circle cx="40" cy="36" r="15" fill={ART.blue} />
          <path d="M33 36 h14" stroke={color.white} strokeWidth="5" strokeLinecap="round" />
          <circle cx="120" cy="36" r="15" fill={ART.orange} />
          <path d="M113 36 h14 M120 29 v14" stroke={color.white} strokeWidth="5" strokeLinecap="round" />
          <text x="80" y="100" textAnchor="middle" fontSize="14" fill={color.ink} style={HEAD}>
            0
          </text>
        </g>
      )}
      {kind === "division" && (
        <g>
          {/* twelve sweets shared into three equal groups */}
          {[24, 66, 108].map((x, g) => (
            <g key={x}>
              <rect x={x} y="44" width="34" height="40" rx="12" fill={color.white} />
              {[
                [9, 11],
                [25, 11],
                [9, 29],
                [25, 29],
              ].map(([dx, dy]) => (
                <circle key={`${dx}${dy}`} cx={x + dx} cy={44 + dy} r="6" fill={[ART.pink, ART.amber, ART.mint][g]} />
              ))}
            </g>
          ))}
          <circle cx="80" cy="22" r="13" fill={color.ink} />
          <path d="M73 22 h14" stroke={color.white} strokeWidth="3.5" strokeLinecap="round" />
          <circle cx="80" cy="16.5" r="2.4" fill={color.white} />
          <circle cx="80" cy="27.5" r="2.4" fill={color.white} />
        </g>
      )}
      {kind === "expression" && (
        <g>
          {/* letter tiles: a + b */}
          <rect x="22" y="40" width="40" height="40" rx="10" fill={ART.plum} />
          <rect x="98" y="40" width="40" height="40" rx="10" fill={ART.amber} />
          <circle cx="80" cy="60" r="12" fill={color.white} />
          <path d="M73 60 h14 M80 53 v14" stroke={color.ink} strokeWidth="4" strokeLinecap="round" />
          <text x="42" y="69" textAnchor="middle" fontSize="26" fontStyle="italic" fill={color.white} style={HEAD}>
            a
          </text>
          <text x="118" y="69" textAnchor="middle" fontSize="26" fontStyle="italic" fill={color.ink} style={HEAD}>
            b
          </text>
          <Leaf x={24} y={104} r={-30} />
        </g>
      )}
      {kind === "equation" && (
        <g>
          <rect x="74" y="34" width="8" height="58" rx="3" fill={ART.steel} />
          <rect x="52" y="92" width="52" height="8" rx="4" fill={ART.steel} />
          <path d="M30 40 L128 32" stroke={ART.wood} strokeWidth="8" strokeLinecap="round" />
          <circle cx="79" cy="36" r="7" fill={ART.cheese} />
          <path d="M34 42 l-8 16 h24 z M120 34 l-8 16 h24 z" fill="none" stroke={ART.wire} strokeWidth="2" />
          <rect x="28" y="56" width="20" height="16" rx="3" fill={ART.clay} />
          <circle cx="122" cy="52" r="8" fill={ART.sage} />
        </g>
      )}
      {kind === "geometry" && (
        <g>
          <path d="M96 22 L128 88 H64 Z" fill={ART.sand} />
          <circle cx="62" cy="54" r="24" fill={ART.slate} />
          <rect x="104" y="50" width="34" height="34" rx="6" fill={ART.moss} transform="rotate(10 121 67)" />
          <path d="M24 98 h44" stroke={ART.steel} strokeWidth="5" strokeLinecap="round" />
        </g>
      )}
      {kind === "coordinates" && (
        <g>
          {/* axes on a small grid with a rising line */}
          <rect x="30" y="18" width="104" height="80" rx="8" fill={color.white} />
          {[52, 74, 96, 118].map((x) => (
            <path key={`v${x}`} d={`M${x} 24 V92`} stroke={color.line} strokeWidth="2" />
          ))}
          {[38, 58, 78].map((y) => (
            <path key={`h${y}`} d={`M36 ${y} H128`} stroke={color.line} strokeWidth="2" />
          ))}
          <path d="M40 92 V24 M40 92 H128" stroke={color.ink} strokeWidth="4" strokeLinecap="round" />
          <path d="M44 84 L74 66 L96 70 L124 32" stroke={ART.teal} strokeWidth="5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
          {[
            [74, 66],
            [96, 70],
            [124, 32],
          ].map(([x, y]) => (
            <circle key={`${x}${y}`} cx={x} cy={y} r="5" fill={ART.orange} />
          ))}
        </g>
      )}
      {kind === "number" && (
        <g style={HEAD}>
          <rect x="30" y="30" width="36" height="36" rx="8" fill={ART.violet} />
          <rect x="72" y="44" width="36" height="36" rx="8" fill={ART.amber} />
          <rect x="114" y="24" width="30" height="30" rx="8" fill={ART.leaf} />
          <text x="48" y="56" textAnchor="middle" fontSize="22" fill={color.white}>
            1
          </text>
          <text x="90" y="70" textAnchor="middle" fontSize="22" fill={color.ink}>
            2
          </text>
          <text x="129" y="46" textAnchor="middle" fontSize="18" fill={color.white}>
            3
          </text>
        </g>
      )}
      {kind === "physics" && (
        <g>
          <rect x="34" y="52" width="74" height="26" rx="10" fill={ART.orange} />
          <path d="M54 52 l10 -16 h28 l10 16 z" fill={ART.carBody} />
          <circle cx="54" cy="80" r="10" fill={ART.tyre} />
          <circle cx="92" cy="80" r="10" fill={ART.tyre} />
          <path d="M118 52 h24 M114 62 h30 M118 72 h22" stroke={ART.rust} strokeWidth="5" strokeLinecap="round" />
        </g>
      )}
      {kind === "english" && (
        <g>
          <rect x="34" y="36" width="92" height="46" rx="10" fill={ART.salami} />
          <rect x="44" y="44" width="18" height="14" rx="2" fill={ART.window} />
          <rect x="68" y="44" width="18" height="14" rx="2" fill={ART.window} />
          <rect x="92" y="44" width="18" height="14" rx="2" fill={ART.window} />
          <circle cx="56" cy="84" r="9" fill={ART.tyre} />
          <circle cx="104" cy="84" r="9" fill={ART.tyre} />
        </g>
      )}
      {kind === "book" && (
        <g>
          <path d="M28 40 c18-8 34-8 52 2 v52 c-18-10-34-10-52-2 z" fill={ART.page} stroke={ART.cover} strokeWidth="4" strokeLinejoin="round" />
          <path d="M132 40 c-18-8-34-8-52 2 v52 c18-10 34-10 52-2 z" fill={ART.page} stroke={ART.cover} strokeWidth="4" strokeLinejoin="round" />
          <path d="M40 56 h28 M40 68 h24 M92 56 h28 M92 68 h24" stroke={ART.pageLine} strokeWidth="4" strokeLinecap="round" />
          <Leaf x={120} y={36} r={-40} />
        </g>
      )}
    </svg>
  );
}
