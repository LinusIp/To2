// Flat 2D topic illustrations (Buddy UI v2, docs/mockups/v2 screens 2–3): simple SVG, no painted art.
// Picked by the skill section / title; unknown topics get an open book.

type Kind = "fraction" | "percent" | "equation" | "geometry" | "number" | "physics" | "english" | "book";

export function topicKind(text: string): Kind {
  const s = text.toLowerCase();
  if (/kasr|o'nli|o‘nli/.test(s)) return "fraction";
  if (/foiz/.test(s)) return "percent";
  if (/tenglama|ifoda|algebra/.test(s)) return "equation";
  if (/geometr|perimetr|yuz|burchak|shakl|koordinat|grafik/.test(s)) return "geometry";
  if (/son|ekuk|ekub|bo'linish|bo‘linish|manfiy/.test(s)) return "number";
  if (/tezlik|kuch|harakat|fizik|energiya|massa/.test(s)) return "physics";
  if (/ingliz|english|to be|present|past|verb/.test(s)) return "english";
  return "book";
}

/** soft card background behind each kind of illustration */
export const TOPIC_BG: Record<Kind, string> = {
  fraction: "#f6dfb4",
  percent: "#e2efd9",
  equation: "#e4e8ee",
  geometry: "#f3e6da",
  number: "#e6e4f6",
  physics: "#fde3cf",
  english: "#f9dede",
  book: "#efe5d6",
};

const Leaf = ({ x, y, r = 0 }: { x: number; y: number; r?: number }) => (
  <path d="M0 0c8-14 24-16 30-14-4 12-16 22-30 14z" transform={`translate(${x} ${y}) rotate(${r})`} fill="#5aa05f" />
);

export default function TopicArt({ kind, className, muted = false }: { kind: Kind; className?: string; muted?: boolean }) {
  return (
    <svg viewBox="0 0 160 110" className={className} aria-hidden style={muted ? { filter: "saturate(.35)", opacity: 0.85 } : undefined}>
      <circle cx="140" cy="16" r="26" fill="#fff" opacity=".25" />
      {kind === "fraction" && (
        <g>
          <circle cx="78" cy="58" r="36" fill="#e8a54b" />
          <circle cx="78" cy="58" r="29" fill="#f8d46b" />
          <path d="M78 58 L107 52 A29 29 0 0 0 99 37 Z" fill="#e8a54b" />
          <path d="M112 44 l26 -6 -10 20 z" fill="#f8d46b" stroke="#e8a54b" strokeWidth="4" strokeLinejoin="round" />
          {[
            [66, 46],
            [84, 74],
            [62, 70],
            [120, 47],
          ].map(([x, y]) => (
            <circle key={`${x}${y}`} cx={x} cy={y} r="4.5" fill="#d84b3a" />
          ))}
          <circle cx="88" cy="48" r="3" fill="#3f9a52" />
          <Leaf x={22} y={100} r={-30} />
        </g>
      )}
      {kind === "percent" && (
        <g>
          <circle cx="80" cy="55" r="34" fill="#fff" />
          <path d="M80 21 A34 34 0 0 1 112 66 L94 60 A15 15 0 0 0 80 40 Z" fill="#f08a34" />
          <path d="M112 66 A34 34 0 0 1 58 82 L70 66 A15 15 0 0 0 94 60 Z" fill="#4a7fe0" />
          <circle cx="80" cy="55" r="15" fill="#e2efd9" />
          <Leaf x={128} y={102} r={-60} />
        </g>
      )}
      {kind === "equation" && (
        <g>
          <rect x="74" y="34" width="8" height="58" rx="3" fill="#8b8f99" />
          <rect x="52" y="92" width="52" height="8" rx="4" fill="#8b8f99" />
          <path d="M30 40 L128 32" stroke="#d9a777" strokeWidth="8" strokeLinecap="round" />
          <circle cx="79" cy="36" r="7" fill="#f2d27a" />
          <path d="M34 42 l-8 16 h24 z M120 34 l-8 16 h24 z" fill="none" stroke="#6f6f6f" strokeWidth="2" />
          <rect x="28" y="56" width="20" height="16" rx="3" fill="#cf8f86" />
          <circle cx="122" cy="52" r="8" fill="#a7c88e" />
        </g>
      )}
      {kind === "geometry" && (
        <g>
          <path d="M96 22 L128 88 H64 Z" fill="#e0b88f" />
          <circle cx="62" cy="54" r="24" fill="#9fb0cf" />
          <rect x="104" y="50" width="34" height="34" rx="6" fill="#a8c7a0" transform="rotate(10 121 67)" />
          <path d="M24 98 h44" stroke="#8b8f99" strokeWidth="5" strokeLinecap="round" />
        </g>
      )}
      {kind === "number" && (
        <g fontFamily="Outfit, Nunito, sans-serif" fontWeight="800">
          <rect x="30" y="30" width="36" height="36" rx="8" fill="#7b6fd6" />
          <rect x="72" y="44" width="36" height="36" rx="8" fill="#f2b84b" />
          <rect x="114" y="24" width="30" height="30" rx="8" fill="#5aa05f" />
          <text x="48" y="56" textAnchor="middle" fontSize="22" fill="#fff">1</text>
          <text x="90" y="70" textAnchor="middle" fontSize="22" fill="#1c1a17">2</text>
          <text x="129" y="46" textAnchor="middle" fontSize="18" fill="#fff">3</text>
        </g>
      )}
      {kind === "physics" && (
        <g>
          <rect x="34" y="52" width="74" height="26" rx="10" fill="#f08a34" />
          <path d="M54 52 l10 -16 h28 l10 16 z" fill="#f8c27a" />
          <circle cx="54" cy="80" r="10" fill="#3a3a3a" />
          <circle cx="92" cy="80" r="10" fill="#3a3a3a" />
          <path d="M118 52 h24 M114 62 h30 M118 72 h22" stroke="#c4864a" strokeWidth="5" strokeLinecap="round" />
        </g>
      )}
      {kind === "english" && (
        <g>
          <rect x="34" y="36" width="92" height="46" rx="10" fill="#d84b3a" />
          <rect x="44" y="44" width="18" height="14" rx="2" fill="#fde8e4" />
          <rect x="68" y="44" width="18" height="14" rx="2" fill="#fde8e4" />
          <rect x="92" y="44" width="18" height="14" rx="2" fill="#fde8e4" />
          <circle cx="56" cy="84" r="9" fill="#3a3a3a" />
          <circle cx="104" cy="84" r="9" fill="#3a3a3a" />
        </g>
      )}
      {kind === "book" && (
        <g>
          <path d="M28 40 c18-8 34-8 52 2 v52 c-18-10-34-10-52-2 z" fill="#fffaf2" stroke="#8a5a2c" strokeWidth="4" strokeLinejoin="round" />
          <path d="M132 40 c-18-8-34-8-52 2 v52 c18-10 34-10 52-2 z" fill="#fffaf2" stroke="#8a5a2c" strokeWidth="4" strokeLinejoin="round" />
          <path d="M40 56 h28 M40 68 h24 M92 56 h28 M92 68 h24" stroke="#e3d2b4" strokeWidth="4" strokeLinecap="round" />
          <Leaf x={120} y={36} r={-40} />
        </g>
      )}
    </svg>
  );
}
