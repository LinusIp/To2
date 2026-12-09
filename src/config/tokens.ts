// Buddy UI v5 "Playful Bento" design tokens (docs/design/buddy-v5/Buddy-DESIGN.md, owner 9 Dec 2026) — the typed mirror of
// the `@theme static` block in src/app/globals.css. The CSS is what the browser uses; this file is for TS code (inline
// styles, canvas/three.js colours, the /dev/ui pages). src/config/tokens.test.ts parses globals.css and fails if a value
// here and there differ, or one side has a token the other lacks. To change a token: edit BOTH places.
//
// v5 in one line: warm paper screens, pastel bento cards in four colours (cyan · mint · sand · teal-soft, never the same
// colour side by side), every action black (ink pills, ink ↗ circles, the floating ink dock), teal = active / progress,
// Outfit display + Nunito text, flat (no edges, no glows; press = scale 0.97), text on colour is always ink, white only
// on black. No navy or blue anywhere in the interface.
//
// The v4 semantic names (ground, cta, brand, …) are kept and now carry v5 values, so screens that aren't rebuilt yet
// follow the new look: cta / brand = ink (black buttons), brand-soft / brand-line = teal tints (selection), press
// depths = 0 (flat). New screens use the v5 names (paper, cyan, teal, mint, sand, *-soft, teal-ink, flame, gold).
//
// Use in components, in this order of preference:
//   1. Tailwind utilities generated from the theme:  bg-cyan  text-ink  border-line  rounded-card  text-card-title
//   2. CSS variables in inline styles / CSS:          style={{ background: tokenVar.color.mint }}  →  var(--color-mint)
//   3. Raw values (canvas, three.js, SVG exports):     color.teal  →  "#00b3b8"
// Never hard-code a hex in a screen: if a colour is missing, add a token here + in globals.css.
//
// Contrast (WCAG AA, checked in tokens.test.ts): ink on every brand colour ≥ 6.8:1 · white on ink 17.6:1 · ink-2 on paper
// 6.7:1 · mut on paper 5.3:1 / on white 5.6:1 · teal-ink on white 5.35:1 (links) · streak-ink / xp-ink are the
// text-safe flame / gold (the icons themselves are 2.6 / 2.0:1, icons only).

/** v5 palette (raw values). */
export const color = {
  // ── v5 brand colours (Buddy-DESIGN.md colors) ──
  paper: "#fbf8f2", // screen background (html/body) = ground
  cyan: "#4dd0e1",
  teal: "#00b3b8", // active tab, progress, highlights (ink text on it, never white)
  mint: "#7ed6b7",
  sand: "#e8d5b7",
  "cyan-soft": "#ddf5f8",
  "teal-soft": "#d4f1f1",
  "mint-soft": "#e1f5ec",
  "sand-soft": "#f5eddf",
  "teal-ink": "#00777b", // teal for text links on white / paper (5.35 / 5.05:1)
  flame: "#ff7a1a", // streak icon only = streak
  gold: "#f5b301", // XP icon only = xp
  // ── surfaces + text ──
  ground: "#fbf8f2", // screen background = paper
  "ground-2": "#f5eddf", // sunk areas, settings page, avatar wells (= sand-soft)
  card: "#ffffff",
  white: "#ffffff", // text / icons on ink only
  ink: "#161a19", // text, black pills, ↗ circles, the dock (no blue in it)
  "ink-2": "#4f5b58", // secondary text 6.7:1 on paper
  mut: "#5f6a67", // muted text 5.3:1 on paper, 4.8:1 on sand-soft
  faint: "#8a9592", // decorative / disabled only — never for text people must read
  line: "#ece5d8", // hairlines and white-pill borders
  edge: "#ddd4c4", // the border of white pressables
  "line-strong": "#7a8582", // a UI outline that must reach 3:1 (switch track off) — 3.8:1 on white
  scrim: "rgba(22, 26, 25, 0.45)", // dim behind a bottom sheet
  // ── the main action: black (v4 name "cta" kept) ──
  cta: "#161a19", // = ink: the one black pill per view, white text 17.6:1
  "cta-pressed": "#000000",
  // ── green: a right answer (lesson feedback only) ──
  success: "#1d8336", // check marks
  "success-soft": "#e7f6ea", // right-answer sheet / tile background
  "success-ink": "#145a26", // text on success-soft 7.4:1
  "success-line": "#7cc98d", // right tile border
  // ── selection / navigation (v4 name "brand" kept; v5: ink + teal tints, no blue) ──
  brand: "#161a19", // = ink: selected text, links in body copy, filled pills
  "brand-pressed": "#000000",
  "brand-soft": "#d4f1f1", // a selected tile (= teal-soft)
  "brand-line": "#00b3b8", // a selected tile's border (= teal)
  "brand-ring": "#00b3b8", // the active side link's border (= teal)
  // ── amber: wrong (never red) ──
  wrong: "#b45f06", // the "Tushundim" button — white on it 4.6:1
  "wrong-pressed": "#8c4903",
  "wrong-soft": "#fff3e0", // wrong-answer sheet / tile background
  "wrong-ink": "#7a3f02", // text on wrong-soft 8.4:1
  "wrong-line": "#f2c27c", // wrong tile border
  // ── streak + XP (icons in flame / gold; numbers in the -ink tones) ──
  streak: "#ff7a1a", // flame icon (= flame; not for text: 2.6:1)
  "streak-ink": "#c2410c", // streak numbers 4.9:1 on paper
  "streak-soft": "#ffe1c9", // today's ring on the streak week
  xp: "#f5b301", // XP icon / done fill (= gold; not for text)
  "xp-pressed": "#c98f00",
  "xp-icon": "#f5b301", // the HUD bolt icon (= gold)
  "xp-ink": "#8a5e00", // XP numbers 5.4:1 on paper
  purple: "#00777b", // v4 eyebrow accent; v5 has no fifth colour, so = teal-ink (name kept for old call sites)
  // ── sky (painted worlds continue in it — scene, not interface) ──
  sky: "#bfe3ff",
  "sky-soft": "#e6f4ff", // voxel clouds
  "sky-hill": "#c4e0f6", // tutor-picker hero hill
  // ── answer blocks (index 0–3, names = slots): the four v5 colours, ink text (≥ 6.8:1); edges are for art only ──
  "block-blue": "#4dd0e1", // slot 0 = cyan
  "block-blue-edge": "#2aa9b9",
  "block-orange": "#e8d5b7", // slot 1 = sand
  "block-orange-edge": "#c7af89",
  "block-green": "#7ed6b7", // slot 2 = mint
  "block-green-edge": "#55b592",
  "block-purple": "#00b3b8", // slot 3 = teal
  "block-purple-edge": "#00878b",
  "block-red": "#e5533f", // v2's 4th block (Qizil avtobus art)
  "block-red-edge": "#b23a28",
  // Qizil avtobus: its bus red is a brand colour, not an error
  "bus-red": "#d63a2f",
  "bus-red-edge": "#9c2a21",

  // ── v2 names, kept until their last use is gone (values = their twin in v2Alias) ──
  "paper-2": "#f5eddf",
  soft: "#f5eddf",
  soft2: "#ece5d8",
  "gold-dark": "#c98f00",
  tan: "#00b3b8",
  "tan-soft": "#d4f1f1",
  "tab-ink": "#5f6a67", // inactive labels on paper (the dock itself uses paper at 62 % on ink)
  "side-ink": "#4f5b58",
  "streak-edge": "#ffe1c9",
  "hint-tip": "#e7f6ea",
  "hint-tip-ink": "#145a26",
  "hint-soft": "#fff3e0",
  "hint-soft-ink": "#7a3f02",
  "soft-wrong": "#f2c27c",
  "soft-wrong-bg": "#fff3e0",
} as const;

/** alias → the token it mirrors (tokens.test.ts checks the values are equal). */
export const v2Alias = {
  paper: "ground",
  flame: "streak",
  gold: "xp",
  "paper-2": "ground-2",
  soft: "ground-2",
  soft2: "line",
  "gold-dark": "xp-pressed",
  tan: "brand-line",
  "tan-soft": "brand-soft",
  "side-ink": "ink-2",
  "streak-edge": "streak-soft",
  "hint-tip": "success-soft",
  "hint-tip-ink": "success-ink",
  "hint-soft": "wrong-soft",
  "hint-soft-ink": "wrong-ink",
  "soft-wrong": "wrong-line",
  "soft-wrong-bg": "wrong-soft",
  "ground-2": "sand-soft",
  cta: "ink",
  brand: "ink",
  "brand-soft": "teal-soft",
  "brand-line": "teal",
  "xp-icon": "gold",
  purple: "teal-ink",
  "block-blue": "cyan",
  "block-orange": "sand",
  "block-green": "mint",
  "block-purple": "teal",
} as const satisfies Record<string, keyof typeof color>;

/** v1 names kept working (pages not restyled yet). Aliases point at a token; the rest keep their raw value. */
export const legacyColor = {
  bg: "var(--color-paper-2)",
  ph: "var(--color-paper)",
  "blue-50": "#eefafa",
  "blue-100": "#d4f1f1",
  "blue-200": "#a9e4e5",
  "blue-300": "#6fd0d3",
  "blue-400": "#33bfc3",
  "blue-500": "#00b3b8",
  "blue-600": "#00777b",
  "blue-700": "#005f62",
  "blue-800": "#00484a",
  "blue-900": "#003133",
  blue: "#161a19", // = brand (ink); v1 "blue-*" are now the teal family — no blue in v5
  blue2: "#4f5b58",
  // subject colours (v4 SUBJ: fill · dark edge; the -ink ones are text-safe on white)
  "subj-math": "#00777b",
  "subj-math-dark": "#005457",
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

/** font families (self-hosted in public/fonts, SIL OFL). v5: Outfit for display (headings, big numbers, buttons, tabs),
 *  Nunito for text. Outfit is latin only, so Uzbek ʻ / ‘ fall back to Nunito per glyph. `head` = display (old name). */
export const font = {
  body: "Nunito, system-ui, sans-serif",
  head: "Outfit, Nunito, system-ui, sans-serif",
  display: "Outfit, Nunito, system-ui, sans-serif",
  text: "Nunito, system-ui, sans-serif",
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
  btn: "16px", // secondary buttons
  main: "17px", // the black primary pill (Outfit 600)
  tab: "15px", // the active dock tab's label (Outfit 600)
  "choice-card": "28px", // white answer tiles
  choice: "26px", // coloured answer blocks
  // ── v5 scale, 1:1 from the mockups' stylesheet (the class each size comes from) ──
  base: "15px", // .screen: Nunito 700 body text
  "screen-title": "32px", // .title h1 — Outfit 700
  hero: "29px", // .s-home .hero h3 — Outfit 700
  big: "46px", // .s-lessons .prog .big — Outfit 700 numbers
  stat: "30px", // .stat .num .big — Outfit 700 numbers
  section: "21px", // .sec h2 — Outfit 600
  "card-title": "17px", // .bento .nm — Outfit 600
  meta: "13px", // .bento .sub — Nunito 800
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
  display: { size: "display", lineHeight: "36px", weight: "700", head: true },
  h1: { size: "h1", lineHeight: "32px", weight: "700", head: true },
  h2: { size: "h2", lineHeight: "28px", weight: "700", head: true },
  h3: { size: "h3", lineHeight: "24px", weight: "600", head: true },
  body: { size: "body", lineHeight: "24px", weight: "700", head: false },
  small: { size: "small", lineHeight: "20px", weight: "700", head: false },
  caption: { size: "caption", lineHeight: "16px", weight: "800", head: false },
  // v5 — unitless line heights as in the mockups (1.35 is the .screen default they inherit)
  base: { size: "base", lineHeight: "1.35", weight: "700", head: false },
  "screen-title": { size: "screen-title", lineHeight: "1.35", weight: "700", head: true },
  hero: { size: "hero", lineHeight: "1.02", weight: "700", head: true },
  big: { size: "big", lineHeight: "1", weight: "700", head: true },
  stat: { size: "stat", lineHeight: "1", weight: "700", head: true },
  section: { size: "section", lineHeight: "1.35", weight: "600", head: true },
  "card-title": { size: "card-title", lineHeight: "1.15", weight: "600", head: true },
  meta: { size: "meta", lineHeight: "1.35", weight: "800", head: false },
} as const satisfies Record<string, { size: keyof typeof text; lineHeight: string; weight: string; head: boolean }>;

/** named spacing → Tailwind `p-gutter`, `gap-stack`, `min-h-tap`… (the 4-px Tailwind scale still works: p-4 = 16px) */
export const space = {
  gutter: "16px", // page side padding (lists)
  "gutter-lg": "20px", // page side padding (questions, footers, sheets)
  stack: "12px", // gap between stacked cards / choices
  section: "24px", // gap between sections
  tap: "44px", // minimum tap target (icon buttons)
  "tap-lg": "56px", // big tap targets (inclusive "big targets" mode)
  cta: "56px", // the primary pill's height
  tile: "64px", // answer tile height
  "tile-lg": "80px", // the big practice answer tiles
  header: "64px", // top HUD / screen header row
  tab: "48px", // one dock item (icon circle)
  tabbar: "66px", // the floating dock (without its 24 px bottom inset / safe area)
  // ── v5 ──
  "dock-x": "16px", // the dock's side inset
  "dock-y": "24px", // the dock's bottom inset (+ safe area)
  "dock-clear": "20px", // content keeps this much clear above the dock
  "btn-sm": "44px", // the small black pill
  "btn-end": "42px", // the teal circle at the end of the primary pill
  go: "38px", // the ↗ arrow circle + the icon chip
  pill: "40px", // a filter / info pill (its hit area is 44)
  bento: "14px", // bento card padding
} as const;

/** radii → Tailwind `rounded-<name>` (note: sm/md/lg replace Tailwind's tiny sm/md/lg) */
export const radius = {
  sm: "14px", // icon buttons, tabs, inputs
  md: "20px", // list groups, small cards
  lg: "28px", // big cards, sheet tops (= card)
  tile: "18px", // answer tiles + blocks
  main: "999px", // buttons are pills
  panel: "28px", // the white panel over a scene / sheet top
  pill: "999px", // buttons, chips, filters, tab bar, avatars, arrow circles
  tabbar: "999px", // the dock + its active pill
  card: "28px", // every bento card and hero
} as const;

/** v4's tactile bottom edge. v5 is flat (press = scale 0.97), so every depth is 0: rules written as
 *  `0 var(--press-md) 0 <colour>` draw nothing and `translateY(var(--press-md))` doesn't move. Voxel art keeps its own
 *  `--press` (ui/v4/Voxel.tsx). */
export const press = {
  sm: "0px",
  md: "0px",
  lg: "0px",
} as const;

/** shadows → Tailwind `shadow-<name>`. v5 is flat: colour carries depth, white cards get a 1 px line (a border), no
 *  edges, no glows. Two soft shadows: the floating dock and white chips over a painted scene. The v4 edge names stay
 *  (as "none") so old class names keep compiling. */
export const shadow = {
  "1": "none",
  "2": "none",
  card: "none",
  float: "0 -6px 20px rgba(22, 26, 25, 0.10)", // the white panel over a painted scene
  "press-cta": "none",
  "press-brand": "none",
  "press-wrong-btn": "none",
  "press-line": "none",
  "press-edge": "none",
  "press-sel": "none",
  "press-success": "none",
  "press-success-sm": "none",
  "press-wrong": "none",
  "press-wrong-sm": "none",
  "press-focus": "none",
  "press-gold": "none",
  pill: "none",
  scene: "0 6px 16px rgba(22, 26, 25, 0.14)", // white round buttons / chips over a painted scene
  knob: "0 1px 2px rgba(22, 26, 25, 0.25)", // the Switch knob
  segment: "none",
  exit: "0 6px 16px rgba(22, 26, 25, 0.14)",
  tabbar: "0 14px 30px rgba(22, 26, 25, 0.28)", // = dock
  dock: "0 14px 30px rgba(22, 26, 25, 0.28)", // the floating tab bar only
  "track-knob": "0 2px 6px rgba(22, 26, 25, 0.25)", // the progress track's knob
  sidebar: "1px 0 0 var(--color-line)",
  streak: "none",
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

/** the 4 answer-block colours in ChoiceTile / `.v2-block[data-i]` order (v5: cyan · sand · mint · teal, ink text) */
export const answerBlocks = [
  { name: "cyan", fill: color["block-blue"], edge: color["block-blue-edge"] },
  { name: "sand", fill: color["block-orange"], edge: color["block-orange-edge"] },
  { name: "mint", fill: color["block-green"], edge: color["block-green-edge"] },
  { name: "teal", fill: color["block-purple"], edge: color["block-purple-edge"] },
] as const;

/** v5 bento colours in rotation order (Buddy-DESIGN.md: cyan → mint → sand → teal-soft; neighbours never repeat).
 *  Use `bentoTone(i)` / `bentoTones(n, cols)` from src/components/ui/Bento.tsx rather than indexing this directly. */
export const bentoRotation = ["cyan", "mint", "sand", "teal-soft"] as const;
export type BentoColor = (typeof bentoRotation)[number] | "teal" | "cyan-soft" | "mint-soft" | "sand-soft" | "white";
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
  "teal-edge": "#0a7a6e", // Foizlar unit tile (the v4 "teal" #0e9f8f is now the v5 brand teal)
  "teal-deep": "#06574f", // the edge under a teal-edge tile
  "orange-deep": "#8a3507", // the edge under a physics-ink tile
  "success-bar-soft": "#9fd8ab", // a lighter day in the parent week chart
} as const;
Object.assign(themeVars, prefixed("--color-", worldColor));
/** `var(--color-…)` for inline styles */
export const worldVar = vars("--color-", worldColor);
