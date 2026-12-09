# Buddy v5 "Playful Bento": shared look (report)

Branch `feat/ui-v5-shared` (from `feat/ui-v5` at `ca1cf89`, with `aa7a189` merged in). This work covers tokens, shared
components and the dock: phase 1 made them coherent, then the owner's rule in `docs/design/buddy-v5/README.md` ("match
the mockups exactly") made them **1:1 with the mockups' own CSS**, with pixel proof (next section).
The six screens are not redesigned yet; that is phase 2, split across three sessions. Source of truth:
`docs/design/buddy-v5/Buddy-DESIGN.md` and the six mockups. Mock mode throughout: no VoiceLab, no deploy, no keys.

## Exact match: proof (390 × 844, 2×)

`scripts/ui-v5-match.cjs` shoots each mockup and the app in the same browser and writes `match/<pair>.png` (mockup | app |
diff), plus `match/report.json` (the boxes of every part in both, and the share of differing pixels inside each).
A pixel counts as different when any channel is off by more than 8 of 255.

| Pair | What the app side is | Pixels off | Boxes |
|---|---|---|---|
| `dunyo` | `/dev/ui-v5/match?f=dunyo`: header, hero, section header, 4 subject cards (one locked), dock — shared components only, at the mockup's positions | 0.108 % — only the hero meta line, a listed deviation | 19 / 19 identical (x, y, w, h) |
| `darslar` | `/dev/ui-v5/match?f=darslar`: title + subject pill, progress card + track, filter pills, 6 topic cards, dock | 0.048 % — only the "3/3" and "2/3" counts, a listed deviation | 19 / 19 identical |
| `dock-home` | the **real** dock (TabShell) on `/home` | 0.013 % (a few anti-aliased pixels at the icon edges of the fixed layer) | same box |
| `dock-darslar` | the real dock on `/fan/matematika` | 0.009 % | same box |

Before the two contrast deviations went in, both frames diffed at 0.000 %.

![Dunyo: mockup | app | diff](match/dunyo.png)
![Darslar: mockup | app | diff](match/darslar.png)
![real dock on /home](match/dock-home.png)
![real dock on /fan/matematika](match/dock-darslar.png)

Run it again after any change to the shared layer (any free port; never 5173):

```bash
MOCK_AI=1 pnpm dev --port 5191 --strictPort
```

```bash
E2E_BASE=http://localhost:5191 node scripts/ui-v5-match.cjs
```

(In a cloud container, add `CHROME_BIN=/opt/pw-browsers/chromium`.) The screen sessions can add their own pairs to
`PAIRS` in the script.

### Listed deviations (everything else is pixel-identical)

| What | Mockup | App | Why |
|---|---|---|---|
| Hero meta "Geometriya · 3-dars" on teal | ink 75 % (4.43:1) | ink 82 % (5.10:1) | Hard limit: contrast ≥ 4.5:1. `BentoCard tone="teal"` meta uses 82 %. |
| Topic card count ("3/3") on **cyan** / **mint** | ink 66 % (4.32 / 4.44:1) | ink 72 % (5.06 / 5.22:1) | Same. On sand, teal-soft, sand-soft and mint-soft the mockup's 66 % passes and is kept. |
| Focus ring | teal, 3 px, offset 3 (2.43:1 on paper) | ink ring (`ui-ring`, app-wide) | Non-text contrast ≥ 3:1. Only visible with keyboard focus. |
| Hit areas | 40 px pills, 38 px ↗ circles | the same, plus an invisible 44 px hit area (`::before`) | Tap targets ≥ 44 px. Nothing visible changes. |
| Dock height | `height: 66px` | `min-height: 66px` | Android text zoom can grow it instead of clipping the label. Same pixels at 100 %. |

### Questions for the owner

1. The two contrast fixes above: keep them (my choice, since the brief makes ≥ 4.5:1 a hard limit), or follow the mockup?
2. **Topic stars.** The mockup's stylesheet says unearned stars are ink at 22 %, but `.topic .meta span` (66 %) wins in
   the cascade, so they render at 66 % — nearly as dark as earned ones. The app matches what renders (66 %). Should
   unearned stars be the lighter 22 % the stylesheet intended?

### The mockup art, extracted (`public/ui/v5/`, bytes unchanged)

| File | Size | Used in the mockups |
|---|---|---|
| `blokbek-wave.webp` | 418 × 413 | Dunyo hero (`.wave`) |
| `blokbek-stand.webp` | 339 × 572 | Welcome stage, Ustoz stage (`.stand`) |
| `face-blokbek.webp` | 212 × 212 | Tutor picker, Ustoz trio, Profil "Ustozing: Blokbek" chip |
| `face-lola.webp` | 212 × 212 | Tutor picker, Ustoz trio |
| `face-ziyo.webp` | 212 × 212 | Tutor picker, Ustoz trio |
| `island-math-big.webp` | 846 × 730 | Welcome (big island), Darslar progress card ("Matematika oroli") |
| `island-math-card.webp` | 519 × 231 | Dunyo Matematika card |
| `island-physics.webp` | 504 × 266 | Dunyo Fizika card, Welcome right island |
| `island-english.webp` | 495 × 297 | Dunyo Ingliz tili card |
| `island-chemistry.webp` | 445 × 227 | Dunyo Kimyo card (locked: 55 %, desaturated), Welcome left island |

The faces were checked by eye (each sits next to its name in the picker and the trio).

## What changed

1. **Tokens** (`src/config/tokens.ts` ⇄ `src/app/globals.css @theme`, parity checked by `src/config/tokens.test.ts`)
   - New v5 names: `paper cyan teal mint sand cyan-soft teal-soft mint-soft sand-soft teal-ink flame gold`. The values
     equal Buddy-DESIGN.md (the test reads the file).
   - The **v4 semantic names keep working with v5 values**, so screens that aren't rebuilt yet already follow the new
     look:
     - `ground` = paper, `ground-2` = sand-soft
     - `ink` #161A19, `ink-2`, `mut`, `line`
     - `cta` and `brand` = ink (black buttons, no blue)
     - `brand-soft` / `brand-line` = teal-soft / teal (selection)
     - `streak` = flame, `xp` = gold
     - answer blocks = cyan / sand / mint / teal with ink text
     - the legacy `blue-*` scale = the teal family
   - **Navy removed** (tokens, `Ground "navy"`, `Card tone="navy"`, `ProgressBar tone="navy"`, `TopHud surface="navy"`,
     `.tabbar.navy`).
   - Fonts: `font-head` / `font-display` = Outfit (Nunito fallback for ʻ ‘), `font-text` = Nunito.
   - Type sizes from the mockup's CSS, with `t-*` utilities:
     - `base 15` / 1.35 (body: Nunito 700)
     - `screen-title 32`, `hero 29`, `big 46`, `stat 30`, `section 21`, `card-title 17`, `meta 13`
   - Radii: `card 28`, `main` / `pill` / `tabbar` = pill.
   - Spacing: `cta 56`, `btn-sm 44`, `btn-end 42`, `go 38`, `pill 40`, `bento 14`, `tabbar 66`, `tab 48`, `dock-x 16`,
     `dock-y 24`, `dock-clear 20`.
   - **Flat:**
     - `--press-*` = 0px, and every v4 edge shadow = `none`.
     - Shadows: `dock` and `scene` / `exit` (white chips over a painted scene) are soft; `track-knob` is the knob's
       shadow.
     - Every pressable gets **press = scale 0.97** (one rule at the end of globals.css; instant under reduced motion /
       calm mode).
   - Lesson stage scene colours (chalkboard, chalk, classroom, sky, world/voxel art) are untouched.
   - `brand.themeColor` and the manifest are now paper.
2. **Shared CSS sweep:**
   - Buttons (`.btn`, `.v2-main`, `.v2-ghost`): Outfit 600, sentence case (no UPPERCASE), pill, black.
   - Cards: 1 px line, r28.
   - Pills / chips: 1 px line, Outfit.
   - Labels / eyebrows: sentence case.
   - Switch on = teal.
   - Progress fill = mint → teal (the only gradient).
   - HUD: paper.
3. **Components** (`src/components/ui/`). See the API below.
4. **Tab bar.** `TabShell` is now the floating ink dock on phones and a paper side rail with teal pills on tablet and
   desktop. The 4 tabs and routes are unchanged. Content keeps 20 px clear (`pb-tabbar` = measured dock footprint +
   `--spacing-dock-clear`).
5. **Dev page `/dev/ui-v5`.** It shows every token and component in its states (dev only; it returns 404 in
   production).

## Component API for the screen sessions

```tsx
import { PrimaryButton, SmallButton } from "@/components/ui/Button";
import { BentoCard, ArrowCircle, IconChip, Stars, bentoTone, bentoTones } from "@/components/ui/Bento";
import { ScreenTitle, SectionHeader, LetterAvatar, Highlight } from "@/components/ui/Header5";
import { FilterPill, FilterRow, InfoPill } from "@/components/ui/Chip";
import { ProgressTrack } from "@/components/ui/Progress";
import { RoundButton } from "@/components/ui/RoundButton";
import { Icon5 } from "@/components/ui/icons5";
```

| Component | Props | Notes |
|---|---|---|
| `PrimaryButton` | `end?: "arrow" \| "play" \| "none"`, `size?: "lg" \| "md"`, `block?` (default true), `href?`, any button props | `lg` = `.btn`: 56 px black pill, 42 px teal end circle. `md` = the hero card's pill: 46 px, end 34. Exactly one per view. `href` → next/link. |
| `SmallButton` | `icon?`, `href?`, button props | 44 px black pill. |
| `BentoCard` | `tone?`, `variant?: "subject" \| "topic"`, `icon?`, `title?`, `meta?`, `stars?`, `href?` / `onClick?`, `go?`, `locked?`, `art?`, `titleAs?`, `children`, `className`, `style`, `aria-label` | r28 card with a top row (IconChip left, ↗ right when tappable). The whole card is one link or button. `locked` = white card, lock circle, art at 55 % and desaturated. `tone`: `cyan mint sand teal-soft` (rotation) or `teal cyan-soft mint-soft sand-soft white`. `variant="subject"` = Dunyo's 170 px card with the island (`art`) centred on the bottom edge. `variant="topic"` = Darslar's 152 px card: the title at the bottom, then `stars` + `meta`. |
| `Stars` | `value`, `max?` (3), `label` (required) | 14 px stars in a `role="img"`. |
| `bentoTone(i, cols = 2, start = 0)` / `bentoTones(n, cols, start)` | | cyan → mint → sand → teal-soft. Left/right and up/down neighbours never match, for any column count (tested). |
| `ArrowCircle` | `light?`; for a real button: `href` or `onClick`, plus `label` | 38 px ink ↗. Decorative (aria-hidden) unless it gets `href` / `onClick`; then it has a 44 px hit area. |
| `IconChip` | `children`, `size?: "md" \| "sm"`, `label?`, `style?` | 38 px (`sm` 32) white-78 % circle with a glyph or icon. |
| `FilterPill` | `active?`, `count?`, `onClick?` / `href?`, `icon?` | 40 px (44 px hit area). Active = ink. Buttons use `aria-pressed`, links use `aria-current`. |
| `FilterRow` | `label` (required) | A horizontally scrolling `role="group"`. |
| `InfoPill` | `icon?`, `size?: "md" \| "sm"`, span props | A non-interactive pill ("⚡ 1 031"); `sm` = 30 px. |
| `ProgressTrack` | `value`, `max?`, `label` (required), `valueText?`, `count?`, `surface?: "color" \| "paper"`, `style?` | 12 px track, mint → teal fill, teal-ringed knob. `count` sits 22 px above the track's right end (absolute, as in the mockup). |
| `ScreenTitle` | `children`, `action?` | The 52 px title row (h1 Outfit 700 32). The page adds its top offset (54 px in the mockup). |
| `SectionHeader` | `title`, `link?`, `href?`, `as?` | "Dunyolar" + a teal-ink link or note. |
| `LetterAvatar` | `name`, `img?`, `size?: "md" \| "lg"` | 50 / 68 px cyan circle with a white + line ring. |
| `Highlight` | `children` | The mint highlighter behind a headline word (Welcome). |
| `RoundButton` | `tone="line"` / `tone="ink"` (new) | The 44 px circle action right of a screen title, or a black circle. |
| `Icon5` | `name` (32 glyphs, `ICON5_NAMES`), `size?`, `className?`, `style?` | Every Phosphor path used in the six mockups (MIT), with the same bold / fill weight. The dock uses bold at 23 px and the fill weight at 22 px for the active tab. |

CSS helpers:

- Section header: `.v5-sec`, `.v5-sec-title`, `.v5-sec-link`.
- Type utilities: `t-screen-title`, `t-hero`, `t-big`, `t-section`, `t-card-title`, `t-meta`.
- Colour utilities: `bg-cyan`, `bg-teal-soft`, `text-teal-ink`, `rounded-card`, …

The v4 components (`MainButton`, `GhostButton`, `Card`, `Pill`, `ProgressBar`, `ui/v4/*`) still work and render in the v5
look. New screen code should use the v5 components above.

## Checks

| Check | Result |
|---|---|
| `pnpm vitest run` | 107 files / 1545 tests passed (includes the v5 parity / contrast / no-blue checks and `bentoTone.test.ts`) |
| `node scripts/tsc-ci.mjs` | no new type errors |
| `pnpm build` | green |
| e2e `tabbar.spec.ts` + `app-feel.spec.ts` + `a11y.spec.ts` (axe, inclusive mode off + on), mock dev server | 28 / 28 passed after the exact-match changes. (Phase 1: an axe failure on the active dock label in high-contrast mode was fixed.) |
| `scripts/ui-v5-match.cjs` | see "Exact match: proof" above |

The project pins `@playwright/test` 1.56.1. To run e2e in a cloud container, pass that version the pre-installed
browser through a local config that sets `launchOptions.executablePath` (the config is not committed).

## Screenshots (`shots/`, mock mode, guest "Mehmon", grade 6; taken in phase 1)

These show the existing screens in the v5 tokens before the screen rebuilds. The exact-match work changed only the
shared layer, so the images are close but not exact; `match/` holds the current proof.

- Phone (390 × 844, 2×): `phone-home`, `phone-fan`, `phone-tutors`, `phone-profile`, `phone-lesson`, plus
  `phone-dev-ui-v5` (the full gallery).
- Tablet (768 × 1024): `tablet-*`. Desktop (1440 × 900): `desktop-*`.

![phone](shots/phone-strip.webp)
![tablet](shots/tablet-strip.webp)
![desktop](shots/desktop-strip.webp)

## Left for the screen sessions / known gaps

- **Darslar (`/fan/*`).** The unit tiles still use v4 tile colours (ink / teal-ink / orange / green with white text)
  from `src/components/screens/world.ts UNIT_TONES`. The owner replaced this island path with the topic grid, so the
  Darslar session rebuilds it with `BentoCard` + `bentoTones`.
- **Dunyo, Ustoz, Profil, Welcome, Tutor picker.** These use the new tokens but still have their v4 layouts:
  - Dunyo: the world map, a white "Bugungi dars" panel.
  - Ustoz: the stage on a sky backdrop.
  - Profil: white stat cards.

  Each screen session rebuilds its screen from the mockup.
- **Splash.** It is ink with white text (it was blue). The Welcome mockup's teal stage belongs to the Welcome session.
- **Uppercase.** Tailwind `uppercase` classes inside individual screens (e.g. "HAMMASI" on Profil) are left for the
  screen sessions. The shared CSS no longer uppercases anything.
- **Building screens to the proof.** Use the specimen in `src/app/dev/ui-v5/match/Match.tsx` as the starting point for
  Dunyo and Darslar: it already lays the shared parts out at the mockup's positions. Use the art in `public/ui/v5/`
  as is, and add a pair to `scripts/ui-v5-match.cjs` for every screen you build.
- **v4 voxel depth.** The voxel path nodes (`ui/v4/Voxel.tsx`, own `--press`) keep their 3D depth. They are
  illustrations, and the Darslar rebuild removes the path.
