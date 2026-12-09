# Buddy v5 "Playful Bento": shared look (phase 1 report)

Branch `feat/ui-v5-shared` (from `feat/ui-v5` at `ca1cf89`). This phase covers tokens, shared components and the dock.
The six screens are not redesigned yet; that is phase 2, split across three sessions. Source of truth:
`docs/design/buddy-v5/Buddy-DESIGN.md` and the six mockups. Mock mode throughout: no VoiceLab, no deploy, no keys.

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
   - New type sizes + `t-*` utilities: `screen-title 32`, `hero 32`, `big 40`, `section 21`, `card-title 17`, `meta 13`.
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
import { BentoCard, ArrowCircle, IconChip, bentoTone, bentoTones } from "@/components/ui/Bento";
import { FilterPill, FilterRow, InfoPill } from "@/components/ui/Chip";
import { ProgressTrack } from "@/components/ui/Progress";
import { RoundButton } from "@/components/ui/RoundButton";
import { Icon5 } from "@/components/ui/icons5";
```

| Component | Props | Notes |
|---|---|---|
| `PrimaryButton` | `end?: "arrow" \| "play" \| "none"`, `block?` (default true), `href?`, any button props | 56 px black pill, 42 px teal end circle. Exactly one per view. `href` → next/link. |
| `SmallButton` | `icon?`, `href?`, button props | 44 px black pill. |
| `BentoCard` | `tone?`, `icon?`, `title?`, `meta?`, `href?` / `onClick?`, `go?`, `locked?`, `art?`, `titleAs?`, `children`, `className`, `style`, `aria-label` | r28 card with a top row (IconChip left, ↗ right when tappable). The whole card is one link or button. `locked` = white card, lock circle, art at 55 % and desaturated. `tone`: `cyan mint sand teal-soft` (rotation) or `teal cyan-soft mint-soft sand-soft white`. |
| `bentoTone(i, cols = 2, start = 0)` / `bentoTones(n, cols, start)` | | cyan → mint → sand → teal-soft. Left/right and up/down neighbours never match, for any column count (tested). |
| `ArrowCircle` | `light?`; for a real button: `href` or `onClick`, plus `label` | 38 px ink ↗. Decorative (aria-hidden) unless it gets `href` / `onClick`; then it has a 44 px hit area. |
| `IconChip` | `children`, `solid?`, `label?` | 38 px white-78 % circle with a glyph or icon; `solid` = white + line. |
| `FilterPill` | `active?`, `count?`, `onClick?` / `href?`, `icon?` | 40 px (44 px hit area). Active = ink. Buttons use `aria-pressed`, links use `aria-current`. |
| `FilterRow` | `label` (required) | A horizontally scrolling `role="group"`. |
| `InfoPill` | `icon?`, span props | A non-interactive pill ("⚡ 1 031", subject selector look). |
| `ProgressTrack` | `value`, `max?`, `label` (required), `valueText?`, `count?`, `surface?: "color" \| "paper"` | 12 px track, mint → teal fill, teal-ringed knob, count above the end. |
| `RoundButton` | `tone="line"` / `tone="ink"` (new) | The 44 px circle action right of a screen title, or a black circle. |
| `Icon5` | `name`: `island book board userCircle flame bolt sparkle play go check arrowRight caretRight` | Filled Phosphor glyphs (MIT) taken from the mockups. |

CSS helpers:

- Section header: `.v5-sec`, `.v5-sec-title`, `.v5-sec-link`.
- Type utilities: `t-screen-title`, `t-hero`, `t-big`, `t-section`, `t-card-title`, `t-meta`.
- Colour utilities: `bg-cyan`, `bg-teal-soft`, `text-teal-ink`, `rounded-card`, …

The v4 components (`MainButton`, `GhostButton`, `Card`, `Pill`, `ProgressBar`, `ui/v4/*`) still work and render in the v5
look. New screen code should use the v5 components above.

## Checks

| Check | Result |
|---|---|
| `pnpm vitest run` | 107 files / 1545 tests passed (adds the v5 parity / contrast / no-blue checks and `bentoTone.test.ts`) |
| `node scripts/tsc-ci.mjs` | no new type errors |
| `pnpm build` | green |
| e2e `tabbar.spec.ts` + `app-feel.spec.ts` (mock dev server) | 12 / 12 passed |
| e2e `a11y.spec.ts` (axe, inclusive mode off + on) | First run: 15 / 16. The failure was the active dock label going paper-on-teal (2.4:1) in high-contrast mode. After the fix, both `home` cases (off + on) were re-run and pass; the other 14 passed in the first run. |

The project pins `@playwright/test` 1.56.1. To run e2e in a cloud container, pass that version the pre-installed
browser through a local config that sets `launchOptions.executablePath` (the config is not committed).

## Screenshots (`shots/`, mock mode, guest "Mehmon", grade 6)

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
- **Hero meta contrast.** On `teal`, meta text uses 82 % ink: 72 % (the design value) is 4.3:1 there. On every other
  card colour it is 72 % as designed.
- **v4 voxel depth.** The voxel path nodes (`ui/v4/Voxel.tsx`, own `--press`) keep their 3D depth. They are
  illustrations, and the Darslar rebuild removes the path.
