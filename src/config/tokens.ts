// Buddy UI v4 design tokens (docs/design/buddy-design-v4/generator/v3ds.py) — the typed mirror of the `@theme static`
// block in src/app/globals.css. The CSS is what the browser uses; this file is for TS code (inline styles, canvas/three.js
// colours, the /dev/ui page). src/config/tokens.test.ts parses globals.css and fails if a value here and there differ, or
// one side has a token the other lacks. To change a token: edit BOTH places.
//
// v4 in one line: white ground, 2 px #E5E7EB lines, a 4 px tactile bottom edge on everything you can press, Nunito
// 700–900, green = continue / correct, blue = brand / selection, amber = wrong (never red), orange = streak, gold = XP.
//
// Use in components, in this order of preference:
//   1. Tailwind utilities generated from the theme:  bg-cta  text-ink  border-line  rounded-pill  shadow-press-cta  text-h2
//   2. CSS variables in inline styles / CSS:          style={{ background: tokenVar.color.cta }}  →  var(--color-cta)
//   3. Raw values (canvas, three.js, SVG exports):     color.cta  →  "#1d8336"
// Never hard-code a hex in a screen: if a colour is missing, add a token here + in globals.css.
//
// Where v4 differs from v3ds.py on purpose (WCAG AA; see docs/interfaces-v4.md §1b):
//   green #1f8a3a → cta #1d8336 (white 16 px text: 4.42 → 4.83:1) · text on white uses streak-ink / xp-ink (the
//   mockup's #ff7a1a / #d99a00 text is 2.6 / 2.5:1) · inactive tab labels #8a93a3 → tab-ink #6b7385 (3.1 → 4.75:1) ·
//   block-orange keeps #e0721a (white 26 px on #f97316 is 2.7:1, under the 3:1 large-text limit).

/** v4 palette (raw values). v2 names stay as aliases (same value as their v4 twin, see `v2Alias`). */
export const color = {
  // ── surfaces + text ──
  ground: "#ffffff", // screen background (html/body)
  "ground-2": "#f5f6f8", // sunk areas, settings page, avatar wells
  card: "#ffffff",
  white: "#ffffff", // text / icons on a coloured fill
  ink: "#1b1f2a", // 16.4:1 on white
  "ink-2": "#4b5262", // secondary text 7.8:1
  mut: "#667085", // muted text 5.0:1 on white, 4.6:1 on ground-2
  faint: "#9aa1ad", // decorative / disabled only — never for text people must read
  line: "#e5e7eb", // 2 px borders + the 3 px edge under cards
  edge: "#d5d9e0", // the border + 4 px edge of white pressables (v3ds LINE2)
  "line-strong": "#8a93a3", // a UI outline that must reach 3:1 (switch track off)
  scrim: "rgba(15, 19, 32, 0.45)", // dim behind a bottom sheet
  // ── green: continue / correct (the ONE main button per screen) ──
  cta: "#1d8336", // white on it 4.83:1
  "cta-pressed": "#156a2b", // its 4 px bottom edge
  success: "#1d8336", // a right answer: check marks, the progress fill
  "success-soft": "#e7f6ea", // right-answer sheet / tile background
  "success-ink": "#145a26", // text on success-soft 7.4:1
  "success-line": "#7cc98d", // right tile border + edge
  // ── blue: brand / selection / navigation ──
  brand: "#2563eb", // white on it 5.2:1
  "brand-pressed": "#1a49b8",
  "brand-soft": "#eaf1fe", // a selected tile / the active tab (brand text on it 4.6:1)
  "brand-line": "#84aef7", // a selected tile's border + edge
  "brand-ring": "#b9d0fb", // the active tab's border
  // ── amber: wrong (never red) ──
  wrong: "#b45f06", // the "Tushundim" button — white on it 4.6:1
  "wrong-pressed": "#8c4903",
  "wrong-soft": "#fff3e0", // wrong-answer sheet / tile background
  "wrong-ink": "#7a3f02", // text on wrong-soft 8.4:1
  "wrong-line": "#f2c27c", // wrong tile border + edge
  // ── orange: streak · gold: XP ──
  streak: "#ff7a1a", // flame fill / icon (not for text: 2.6:1)
  "streak-ink": "#c2410c", // streak numbers on white 5.2:1
  "streak-soft": "#ffe1c9", // today's ring on the streak week
  xp: "#ffb800", // XP / done fill, gold progress (not for text)
  "xp-pressed": "#c98f00", // edge under gold blocks
  "xp-icon": "#d99a00", // the HUD bolt icon
  "xp-ink": "#9a6a00", // XP numbers on white 4.75:1
  purple: "#7c4ddb", // "YANGI MASHQ" eyebrow 5.3:1
  // ── navy: the games hub ──
  navy: "#12164a", // games screen ground + tab bar
  "navy-2": "#1d2266", // games cards
  "navy-3": "#262d86", // active tab / top border on navy — white 11:1
  "navy-line": "#2b3290", // games card border
  "navy-edge": "#0a0d33", // games card bottom edge
  "navy-ring": "#3a43a8", // active navy tab border
  "navy-ink": "#8e94c8", // tab labels on navy 5.8:1
  "navy-sub": "#a9b0e3", // card subtitles on navy-2 6.8:1
  // ── sky (painted worlds continue in it) ──
  sky: "#bfe3ff",
  "sky-soft": "#e6f4ff", // voxel clouds
  "sky-hill": "#c4e0f6", // tutor-picker hero hill (v2, no v4 twin yet)
  // ── answer blocks (index 0–3) + their bottom edges; white 26 px / 900 text ≥ 3:1 (large text) on all four ──
  "block-blue": "#2563eb",
  "block-blue-edge": "#1a49b8",
  "block-orange": "#e0721a",
  "block-orange-edge": "#a85310",
  "block-green": "#1d8336",
  "block-green-edge": "#156a2b",
  "block-purple": "#7c4ddb",
  "block-purple-edge": "#5b33ad",
  "block-red": "#e5533f", // v2's 4th block (Qizil avtobus art); v4 uses purple as the 4th answer colour
  "block-red-edge": "#b23a28",
  // Qizil avtobus: its bus red is a brand colour, not an error
  "bus-red": "#d63a2f",
  "bus-red-edge": "#9c2a21",

  // ── v2 names, kept until Phase 2 removes their last use (values = their v4 twin in v2Alias) ──
  paper: "#ffffff",
  "paper-2": "#f5f6f8",
  soft: "#f5f6f8",
  soft2: "#e5e7eb",
  gold: "#ffb800",
  "gold-dark": "#c98f00",
  tan: "#84aef7",
  "tan-soft": "#eaf1fe",
  flame: "#c2410c",
  "tab-ink": "#6b7385", // inactive tab labels 4.75:1 (the mockup's #8a93a3 is 3.1:1)
  "side-ink": "#4b5262",
  "streak-edge": "#ffe1c9",
  "hint-tip": "#e7f6ea",
  "hint-tip-ink": "#145a26",
  "hint-soft": "#fff3e0",
  "hint-soft-ink": "#7a3f02",
  "soft-wrong": "#f2c27c",
  "soft-wrong-bg": "#fff3e0",
} as const;

/** v2 name → the v4 token it now mirrors (tokens.test.ts checks the values are equal). Phase 2 replaces the v2 names. */
export const v2Alias = {
  paper: "ground",
  "paper-2": "ground-2",
  soft: "ground-2",
  soft2: "line",
  gold: "xp",
  "gold-dark": "xp-pressed",
  tan: "brand-line",
  "tan-soft": "brand-soft",
  flame: "streak-ink",
  "side-ink": "ink-2",
  "streak-edge": "streak-soft",
  "hint-tip": "success-soft",
  "hint-tip-ink": "success-ink",
  "hint-soft": "wrong-soft",
  "hint-soft-ink": "wrong-ink",
  "soft-wrong": "wrong-line",
  "soft-wrong-bg": "wrong-soft",
} as const satisfies Record<string, keyof typeof color>;

/** v1 names kept working (pages not restyled yet). Aliases point at a token; the rest keep their raw value. */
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
  blue: "#2563eb", // = brand
  blue2: "#3b74f6",
  // subject colours (v4 SUBJ: fill · dark edge; the -ink ones are text-safe on white)
  "subj-math": "#2563eb",
  "subj-math-dark": "#1a49b8",
  "subj-physics": "#f97316",
  "subj-physics-dark": "#c2550a",
  "subj-physics-ink": "#b4470a",
  "subj-chemistry": "#7c4ddb",
  "subj-chemistry-dark": "#5b33ad",
  "subj-chemistry-ink": "#6d28d9",
  "subj-biology": "#22c55e",
  "subj-biology-dark": "#15913f",
  "subj-biology-ink": "#15803d",
  "subj-english": "#e5484d",
  "subj-english-dark": "#b4262b",
  "subj-english-ink": "#b91c1c",
  green: "#22b45a",
  "green-btn": "#127a37",
  "green-dark": "#0f6b30",
  orange: "#ff8a1f",
  red: "#ff6b6b",
  chalkboard: "#253a30",
  chalk: "#f3f0e6",
  "chalk-yellow": "#f2c94c",
  note: "#ff9f43",
} as const;

/** font families (self-hosted in public/fonts, SIL OFL). v4 is Nunito only; `head` stays as a name. */
export const font = {
  body: "Nunito, system-ui, sans-serif",
  head: "Nunito, system-ui, sans-serif",
  chalk: 'Kalam, "Chalkboard SE", "Segoe Print", "Comic Sans MS", cursive',
} as const;

/** font-size scale → Tailwind `text-<name>`. Every size is multiplied by the inclusive text scale (--ts) at build time
 *  (scripts/postcss/text-scale.mjs), so these grow with "Yozuv o'lchami" automatically. */
export const text = {
  display: "30px", // "Dars tugadi!"
  h1: "26px", // a question / screen title
  h2: "22px", // sheet titles, Profil
  h3: "18px", // section headings, card titles
  body: "16px",
  small: "14px",
  caption: "12px",
  label: "12px", // UPPERCASE eyebrows / section labels (letter-spacing .06em)
  hint: "14px",
  pill: "16px", // HUD stats + chips
  nav: "15px", // sidebar links + name
  btn: "16px", // every button (UPPERCASE 900)
  main: "16px", // the green main button
  tab: "11px", // tab-bar labels (mockup 10 px, +1 for readability)
  "choice-card": "28px", // white answer tiles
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
  display: { size: "display", lineHeight: "36px", weight: "900", head: true },
  h1: { size: "h1", lineHeight: "32px", weight: "900", head: true },
  h2: { size: "h2", lineHeight: "28px", weight: "900", head: true },
  h3: { size: "h3", lineHeight: "24px", weight: "900", head: true },
  body: { size: "body", lineHeight: "24px", weight: "700", head: false },
  small: { size: "small", lineHeight: "20px", weight: "700", head: false },
  caption: { size: "caption", lineHeight: "16px", weight: "800", head: false },
} as const satisfies Record<string, { size: keyof typeof text; lineHeight: string; weight: string; head: boolean }>;

/** named spacing → Tailwind `p-gutter`, `gap-stack`, `min-h-tap`… (the 4-px Tailwind scale still works: p-4 = 16px) */
export const space = {
  gutter: "16px", // page side padding (lists)
  "gutter-lg": "20px", // page side padding (questions, footers, sheets)
  stack: "12px", // gap between stacked cards / choices
  section: "24px", // gap between sections
  tap: "44px", // minimum tap target (icon buttons)
  "tap-lg": "56px", // big tap targets (inclusive "big targets" mode)
  cta: "52px", // every button's height
  tile: "64px", // answer tile height
  "tile-lg": "80px", // the big practice answer tiles
  header: "64px", // top HUD / screen header row
  tab: "52px", // one tab in the tab bar
  tabbar: "76px", // the tab bar (without the safe area)
} as const;

/** radii → Tailwind `rounded-<name>` (note: sm/md/lg replace Tailwind's tiny sm/md/lg) */
export const radius = {
  sm: "14px", // icon buttons, tabs, inputs
  md: "18px", // cards, list groups
  lg: "24px", // big cards, sheet tops
  tile: "16px", // answer tiles + blocks
  main: "16px", // buttons
  panel: "28px", // the white panel over a scene / sheet top
  pill: "999px",
  tabbar: "14px", // one tab's highlight (the bar itself is square)
} as const;

/** depth of the tactile bottom edge; pressing moves the element down by the same amount */
export const press = {
  sm: "3px", // cards, chips, keys
  md: "4px", // buttons, tiles — the v4 default
  lg: "6px", // big blocks (subject tiles, path nodes)
} as const;

/** shadows → Tailwind `shadow-<name>`. v4 is flat: solid edges only, no blur, no glow (one exception: `float`). */
export const shadow = {
  "1": "0 3px 0 var(--color-line)", // resting card edge
  "2": "0 4px 0 var(--color-edge)", // raised / pressable white
  card: "var(--shadow-1)",
  float: "0 -6px 20px rgba(60, 30, 10, 0.12)", // the white panel over a painted scene
  blue: "0 4px 0 var(--color-brand-pressed)",
  "press-cta": "0 4px 0 var(--color-cta-pressed)",
  "press-brand": "0 4px 0 var(--color-brand-pressed)",
  "press-wrong-btn": "0 4px 0 var(--color-wrong-pressed)",
  "press-line": "0 4px 0 var(--color-line)",
  "press-edge": "0 4px 0 var(--color-edge)",
  "press-sel": "0 4px 0 var(--color-brand-line)", // a selected tile
  "press-success": "0 4px 0 var(--color-success-line)", // a right answer tile / field
  "press-success-sm": "0 3px 0 var(--color-success-line)",
  "press-wrong": "0 4px 0 var(--color-wrong-line)", // a wrong answer tile / field (amber, never red)
  "press-wrong-sm": "0 3px 0 var(--color-wrong-line)",
  "press-focus": "0 4px 0 var(--color-brand-line)", // a focused answer field
  "press-gold": "0 4px 0 var(--color-xp-pressed)",
  "inset-block-blue": "inset 0 -4px 0 var(--color-block-blue-edge)", // small blue number tile
  pill: "0 3px 0 var(--color-line)",
  scene: "0 3px 0 rgba(0, 0, 0, 0.12)", // white round buttons / chips over a painted scene
  knob: "0 1px 2px rgba(15, 19, 32, 0.25)", // the Switch knob
  segment: "0 3px 0 var(--color-brand-line)", // the selected segment of a SegmentedControl
  exit: "0 3px 0 rgba(0, 0, 0, 0.12)",
  tabbar: "0 -2px 0 var(--color-line)", // the tab bar's 2 px top line
  "tabbar-navy": "0 -2px 0 var(--color-navy-3)",
  sidebar: "2px 0 0 var(--color-line)",
  streak: "0 3px 0 var(--color-streak-soft)",
} as const;

/** motion (all of it is switched off by prefers-reduced-motion and calm mode, see globals.css) */
export const motion = {
  "ease-out": "cubic-bezier(0.22, 1, 0.36, 1)",
  "ease-spring": "cubic-bezier(0.34, 1.56, 0.64, 1)",
  "ease-sheet": "cubic-bezier(0.2, 0.9, 0.3, 1.1)", // a sheet slides up
  "ease-pop": "cubic-bezier(0.2, 0.9, 0.3, 1.4)", // a check mark / badge pops in
  "dur-fast": "120ms",
  "dur-page": "200ms",
  "dur-press": "80ms",
  "dur-sheet": "220ms",
  "dur-pop": "350ms",
} as const;

export type ColorToken = keyof typeof color;
export type TextToken = keyof typeof text;
export type SpaceToken = keyof typeof space;
export type RadiusToken = keyof typeof radius;
export type ShadowToken = keyof typeof shadow;

/** the 4 answer-block colours in ChoiceTile / `.v2-block[data-i]` order (v4: blue · orange · green · purple) */
export const answerBlocks = [
  { name: "blue", fill: color["block-blue"], edge: color["block-blue-edge"] },
  { name: "orange", fill: color["block-orange"], edge: color["block-orange-edge"] },
  { name: "green", fill: color["block-green"], edge: color["block-green-edge"] },
  { name: "purple", fill: color["block-purple"], edge: color["block-purple-edge"] },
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

/* ── worlds — path nodes, chests, the meadow (v4 Path / Subject; mirror: the "worlds" block in @theme) ──
   Tailwind: bg-world-grass, bg-node-now…; the voxel components (ui/v4/VoxelBlock, PathNode) use the vars. */
export const worldColor = {
  "world-grass": "#7fd35f",
  "world-dirt": "#d9b07c", // the stepping-stone trail
  "world-dirt-edge": "#b48653",
  "node-now": "#2f8f2a", // the current lesson block (white star 4.1:1)
  "node-now-edge": "#1f6a1c",
  "node-now-grass": "#5bd04a",
  "node-next": "#c9a27a",
  "node-next-edge": "#9c7752",
  "node-next-grass": "#8fdd70",
  "node-next-icon": "#f6e7d4",
  "node-lock": "#b9bfca",
  "node-lock-edge": "#8a93a3",
  "node-lock-icon": "#eef0f3",
  "node-boss": "#8a93a3",
  "node-boss-edge": "#5f6775",
  "node-boss-icon": "#e5e7eb",
  chest: "#b8742f",
  "chest-edge": "#85501d",
  "chest-lid": "#d18a3d",
  "world-tree": "#3f9a3a", // a voxel tree crown on the meadow
  "world-tree-edge": "#2f7a2c",
  "world-trunk": "#8a5a32",
  "world-flower": "#ff6b9a",
  "world-speck": "#71c653", // grass specks
  "teal": "#0e9f8f", // Foizlar unit tile, the 5th avatar colour
  "teal-edge": "#0a7a6e",
  "teal-deep": "#06574f", // the edge under a teal-edge tile
  "orange-deep": "#8a3507", // the edge under a physics-ink tile
  "success-bar-soft": "#9fd8ab", // a lighter day in the parent week chart
} as const;
Object.assign(themeVars, prefixed("--color-", worldColor));
/** `var(--color-…)` for inline styles */
export const worldVar = vars("--color-", worldColor);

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
