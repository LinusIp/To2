// Buddy UI v2 design tokens (docs/mockups/v2) — the typed mirror of the `@theme static` block in src/app/globals.css.
// The CSS is what the browser uses; this file is for TS code (inline styles, canvas/three.js colours, the /dev/ui page).
// src/config/tokens.test.ts parses globals.css and fails if a value here and there differ, or one side has a token the
// other lacks. To change a token: edit BOTH places.
//
// Use in components, in this order of preference:
//   1. Tailwind utilities generated from the theme:  bg-cta  text-ink  border-line  rounded-pill  shadow-press-cta  text-h2
//   2. CSS variables in inline styles / CSS:          style={{ background: tokenVar.color.cta }}  →  var(--color-cta)
//   3. Raw values (canvas, three.js, SVG exports):     color.cta  →  "#2c6b35"
// Never hard-code a hex in a screen: if a colour is missing, add a token here + in globals.css.

/** v2 palette (raw values) */
export const color = {
  // surfaces + text
  paper: "#fbf5ec", // page background
  "paper-2": "#f6eee1", // desktop page / sunk areas
  sky: "#d6e8fd", // the sky that continues below the painted map / tower
  "sky-soft": "#eaf3fd",
  "sky-hill": "#c4e0f6", // tutor-picker hero hill
  card: "#ffffff",
  white: "#ffffff", // text / icons on a coloured fill (same as Tailwind's white)
  ink: "#1c1a17", // 16:1 on paper
  mut: "#6b6357", // 5.5:1 on paper, 5.9:1 on white
  faint: "#8a8174", // decorative only (aria-hidden key numbers) — never for text people must read
  line: "#efe5d6", // borders + the 3D edge under white cards
  edge: "#e3d7c3", // the 3D edge under white buttons
  soft: "#f5ede0",
  soft2: "#efe5d6", // = line, kept raw: high-contrast mode re-colours line but not soft2
  scrim: "rgba(28, 26, 23, 0.45)", // backdrop behind a bottom sheet
  // the ONE green main button per screen
  cta: "#2c6b35", // white on it 6.4:1
  "cta-pressed": "#1d4d25", // pressed + its 3D bottom edge — white 9.8:1
  gold: "#ffc42e",
  "gold-dark": "#f0a400",
  tan: "#e7b472", // ink on tan 9.2:1
  "tan-soft": "#f3e9d8", // active tab pill
  flame: "#c2410c", // streak / timer text on white pills (5.2:1)
  // games hub
  navy: "#101548",
  "navy-2": "#1e2563", // games cards / navy tab bar
  "navy-3": "#2a3280", // navy active pill — white 11:1
  "navy-ink": "#b9bee6", // tab labels on navy 7.7:1
  "tab-ink": "#6f675b", // tab labels on white 4.8:1
  "side-ink": "#5d5549", // sidebar links on white
  streak: "#fff4dc", // sidebar streak chip
  "streak-ink": "#8a5300",
  "streak-edge": "#f7dfa8",
  // the 4 answer blocks (index 0–3) and their 3D bottom edges — lighter, as in the mockup: white 26 px / 900 text ≥ 3:1
  // (large text); the small 1–4 key sits on a white badge in ink. Also used by Blok minorasi (TowerGame BLOCK colours).
  "block-blue": "#3b82f6",
  "block-blue-edge": "#1f5fc9",
  "block-orange": "#e0721a",
  "block-orange-edge": "#a85310",
  "block-green": "#2e9a4c",
  "block-green-edge": "#1f7036",
  "block-red": "#e5533f",
  "block-red-edge": "#b23a28",
  // hints: tip = encouragement (green), soft = after a miss (warm) — never red
  "hint-tip": "#e7f0e3",
  "hint-tip-ink": "#24502b",
  "hint-soft": "#fbf1e2",
  "hint-soft-ink": "#6b4a12",
  // answer feedback: right = green, wrong = soft tan (no red error states anywhere)
  success: "#2c6b35",
  "success-soft": "#eaf4eb",
  "soft-wrong": "#e7b472",
  "soft-wrong-bg": "#fbf1e2",
  // Qizil avtobus (mockup 9) uses its bus red for its main button — a brand colour, not an error
  "bus-red": "#d63a2f",
  "bus-red-edge": "#9c2a21",
} as const;

/** v1 names kept working (pages not restyled yet). Aliases point at a v2 token; the rest keep their raw value. */
export const legacyColor = {
  bg: "var(--color-paper-2)",
  ph: "var(--color-paper)",
  "blue-50": "#eef4ff",
  "blue-100": "#dbe6ff",
  "blue-200": "#bcd2ff",
  "blue-300": "#8db2ff",
  "blue-400": "#5b8cff",
  "blue-500": "#3b74f6",
  "blue-600": "#2563eb",
  "blue-700": "#1d4ed8",
  "blue-800": "#1e40af",
  "blue-900": "#1e3a8a",
  blue: "#2a5ce8",
  blue2: "#3b74f6",
  "subj-math": "#2563eb",
  "subj-math-dark": "#1a46b8",
  "subj-physics": "#f97316",
  "subj-physics-dark": "#c2560c",
  "subj-physics-ink": "#b4470a",
  "subj-chemistry": "#8b5cf6",
  "subj-chemistry-dark": "#6431d6",
  "subj-chemistry-ink": "#6d28d9",
  "subj-biology": "#22c55e",
  "subj-biology-dark": "#15913f",
  "subj-biology-ink": "#15803d",
  "subj-english": "#ef4444",
  "subj-english-dark": "#b91c1c",
  "subj-english-ink": "#b91c1c",
  green: "#22b45a",
  "green-btn": "#127a37",
  "green-dark": "#0f6b30",
  orange: "#ff8a1f",
  purple: "#8a5cf6",
  red: "#ff6b6b",
  chalkboard: "#253a30",
  chalk: "#f3f0e6",
  "chalk-yellow": "#f2c94c",
  note: "#ff9f43",
} as const;

/** font families (self-hosted in public/fonts, SIL OFL) */
export const font = {
  body: "Nunito, system-ui, sans-serif",
  head: "Outfit, Nunito, system-ui, sans-serif",
  chalk: 'Kalam, "Chalkboard SE", "Segoe Print", "Comic Sans MS", cursive',
} as const;

/** font-size scale → Tailwind `text-<name>`. Every size is multiplied by the inclusive text scale (--ts) at build time
 *  (scripts/postcss/text-scale.mjs), so these grow with "Yozuv o'lchami" automatically. */
export const text = {
  display: "40px",
  h1: "28px",
  h2: "22px",
  h3: "18px",
  body: "16px",
  small: "14px",
  caption: "12px",
  label: "13px", // UPPERCASE section labels
  hint: "14.5px",
  pill: "15px",
  nav: "15px", // sidebar links + name
  btn: "17px", // ghost / secondary buttons
  main: "19px", // the green main button
  "choice-card": "24px", // white answer cards
  choice: "26px", // coloured answer blocks
} as const;

/** weights → Tailwind `font-bold` / `font-extrabold` / `font-black` (Nunito body is 700 by default) */
export const weight = {
  bold: "700",
  extrabold: "800",
  black: "900",
} as const;

/** The t-* type utilities (globals.css `@utility t-*`): size token + line height + weight. Line heights are literal px
 *  in the CSS so the text-scale PostCSS plugin scales them with the text (the test checks they match). */
export const typeScale = {
  display: { size: "display", lineHeight: "48px", weight: "900", head: true },
  h1: { size: "h1", lineHeight: "36px", weight: "900", head: true },
  h2: { size: "h2", lineHeight: "28px", weight: "900", head: true },
  h3: { size: "h3", lineHeight: "24px", weight: "900", head: true },
  body: { size: "body", lineHeight: "24px", weight: "700", head: false },
  small: { size: "small", lineHeight: "20px", weight: "700", head: false },
  caption: { size: "caption", lineHeight: "16px", weight: "800", head: false },
} as const satisfies Record<string, { size: keyof typeof text; lineHeight: string; weight: string; head: boolean }>;

/** named spacing → Tailwind `p-gutter`, `gap-stack`, `min-h-tap`… (the 4-px Tailwind scale still works: p-4 = 16px) */
export const space = {
  gutter: "16px", // page side padding on phones
  stack: "12px", // gap between stacked cards / choices
  section: "24px", // gap between sections
  tap: "44px", // minimum tap target
  "tap-lg": "56px", // big tap targets (inclusive "big targets" mode)
  cta: "56px", // main button height
  tile: "64px", // answer block height
  header: "64px", // inner-page header row (ScreenTop)
} as const;

/** radii → Tailwind `rounded-<name>` (sm/md/lg are the v2 20/24/30; note: these replace Tailwind's tiny sm/md/lg) */
export const radius = {
  sm: "20px",
  md: "24px",
  lg: "30px",
  tile: "18px", // answer blocks
  main: "22px", // the green main button
  panel: "34px", // the bottom corners of a game scene panel
  pill: "999px",
  tabbar: "26px", // the floating tab bar
} as const;

/** depth of the chunky 3D bottom edge; pressing moves the element down by the same amount */
export const press = {
  sm: "3px",
  md: "4px",
  lg: "5px",
} as const;

/** shadows → Tailwind `shadow-<name>` */
export const shadow = {
  "1": "0 2px 0 rgba(70, 52, 25, 0.06), 0 6px 18px rgba(70, 52, 25, 0.08)", // resting card
  "2": "0 4px 0 rgba(70, 52, 25, 0.07), 0 16px 36px rgba(70, 52, 25, 0.14)", // raised / hovered / hero
  card: "var(--shadow-1)",
  float: "var(--shadow-2)",
  blue: "0 5px 0 var(--color-blue-800), 0 10px 22px rgba(37, 99, 235, 0.3)",
  // chunky "press" edges (4–5 px solid, no blur)
  "press-cta": "0 5px 0 var(--color-cta-pressed)",
  "press-line": "0 5px 0 var(--color-line)",
  "press-edge": "0 4px 0 var(--color-edge)",
  "press-success": "0 5px 0 var(--color-success)", // a right answer field / key
  "press-success-sm": "0 4px 0 var(--color-success)",
  "press-wrong": "0 5px 0 var(--color-soft-wrong)", // a wrong answer field / key (soft, never red)
  "press-wrong-sm": "0 4px 0 var(--color-soft-wrong)",
  "press-focus": "0 4px 0 var(--color-cta)", // a focused answer field
  "press-gold": "0 5px 0 var(--color-gold-dark)", // the listening mic
  "inset-block-blue": "inset 0 -4px 0 var(--color-block-blue-edge)", // small blue number tile
  pill: "0 3px 0 rgba(0, 0, 0, 0.06)",
  knob: "0 2px 0 rgba(0, 0, 0, 0.12), 0 2px 6px rgba(0, 0, 0, 0.15)", // the Switch knob
  segment: "0 3px 0 var(--color-edge)", // the selected segment of a SegmentedControl
  exit: "0 3px 0 rgba(0, 0, 0, 0.08)",
  tabbar: "0 2px 0 rgba(70, 52, 25, 0.05), 0 10px 28px rgba(70, 52, 25, 0.14)",
  "tabbar-navy": "0 10px 28px rgba(0, 0, 0, 0.35)",
  sidebar: "6px 0 24px rgba(31, 54, 120, 0.05)",
  streak: "0 3px 0 var(--color-streak-edge)",
} as const;

/** motion (all of it is switched off by prefers-reduced-motion and calm mode, see globals.css) */
export const motion = {
  "ease-out": "cubic-bezier(0.22, 1, 0.36, 1)",
  "ease-spring": "cubic-bezier(0.34, 1.56, 0.64, 1)",
  "dur-fast": "120ms",
  "dur-page": "200ms",
  "dur-press": "80ms",
} as const;

export type ColorToken = keyof typeof color;
export type TextToken = keyof typeof text;
export type SpaceToken = keyof typeof space;
export type RadiusToken = keyof typeof radius;
export type ShadowToken = keyof typeof shadow;

/** the 4 answer-block colours in ChoiceTile / `.v2-block[data-i]` order */
export const answerBlocks = [
  { name: "blue", fill: color["block-blue"], edge: color["block-blue-edge"] },
  { name: "orange", fill: color["block-orange"], edge: color["block-orange-edge"] },
  { name: "green", fill: color["block-green"], edge: color["block-green-edge"] },
  { name: "red", fill: color["block-red"], edge: color["block-red-edge"] },
] as const;
export type AnswerIndex = 0 | 1 | 2 | 3;

const prefixed = <T extends Record<string, string>>(prefix: string, o: T) =>
  Object.fromEntries(Object.entries(o).map(([k, v]) => [`${prefix}${k}`, v])) as Record<string, string>;
const vars = <T extends Record<string, string>>(prefix: string, o: T) =>
  Object.fromEntries(Object.keys(o).map((k) => [k, `var(${prefix}${k})`])) as { [K in keyof T]: string };

/** every CSS custom property in the @theme block, name → value (what the parity test compares) */
export const themeVars: Record<string, string> = {
  ...prefixed("--color-", color),
  ...prefixed("--color-", legacyColor),
  ...prefixed("--font-", font),
  ...prefixed("--text-", text),
  ...prefixed("--font-weight-", weight),
  ...prefixed("--spacing-", space),
  ...prefixed("--radius-", radius),
  ...prefixed("--press-", press),
  ...prefixed("--shadow-", shadow),
  ...prefixed("--", motion),
};

/** `var(--…)` references for inline styles: tokenVar.color.cta → "var(--color-cta)" */
export const tokenVar = {
  color: vars("--color-", { ...color, ...legacyColor }),
  font: vars("--font-", font),
  text: vars("--text-", text),
  space: vars("--spacing-", space),
  radius: vars("--radius-", radius),
  press: vars("--press-", press),
  shadow: vars("--shadow-", shadow),
  motion: vars("--", motion),
};

/* ── games scenes — To2-ui-ux/games (mirror: the "games scenes" block at the end of @theme in globals.css) ──
   Tailwind: bg-game-scene-bus, text-game-eyebrow…; SVG drawings use the raw values (gameColor["game-wood"]). */
export const gameColor = {
  "game-scene-bus": "#fde4e1", // Qizil avtobus panel (mockup 9)
  "game-scene-bus-sel": "#fdecea", // the selected bus answer card
  "game-scene-memory": "#f6e3c4", // Juftini top panel (9a)
  "game-scene-speed": "#dcefd5", // Tezkor hisob panel (9b)
  "game-scene-mission": "#fbe2b4", // Kasb sinovi panel (10)
  "game-hub-bus": "#7a2a3a", // hub: the Qizil avtobus big card (7)
  "game-eyebrow": "#96491f", // scene labels — 5.1:1 on the memory panel
  "game-road": "#5b5f78", // race lanes
  "game-skin": "#f2c9a0", // passenger drawing
  "game-hair": "#6e4520",
  "game-chalk-blue": "#9cc9ff", // Kasb sinovi chalk scenes
  "game-chalk-pink": "#ffb3c7",
  "game-chalk-green": "#7ee0a0",
  "game-wood": "#8a5a2c", // chalkboard frame
} as const;
Object.assign(themeVars, prefixed("--color-", gameColor));
/** `var(--color-game-…)` for inline styles */
export const gameVar = vars("--color-", gameColor);
/** a see-through version of a raw #rrggbb token for SVG fills: tint(gameColor["game-chalk-blue"], 0.45) → "rgba(…, 0.45)" */
export const tint = (hex: string, alpha: number) => {
  const n = parseInt(hex.slice(1, 7), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
};
