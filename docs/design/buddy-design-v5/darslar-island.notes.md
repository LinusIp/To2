# Darslar · unit island — notes

Inbox image: `docs/design/inbox/darslar-island.png` · Mockup: `darslar-island.html` (390×844) · PNGs (390×844 @2x = 780×1688):
`darslar-island-first.png`, `-progress.png`, `-complete.png`, `-locked.png`.

Open the HTML from the repo checkout: art and fonts are loaded by relative path from `public/`. The dev toolbar sits to the
right of the 390 px frame. `#state=first|progress|complete|locked` picks a state, `&shot` hides the toolbar.
To render the PNGs again: `node docs/design/buddy-design-v5/render.cjs darslar-island` (headless Chromium, DPR 2, reduced motion).

## States

| State | What it shows | Data |
|---|---|---|
| `first`: first visit | 0/6. Lesson 1 is the current stop (big green star, white pulse ring) with the callout. Lesson 2 is locked (orange + lock). Lessons 3–6 are later stops (brown stone + star). The temple test is locked (grey trophy + lock badge). | the learner has mastered nothing |
| `progress`: in progress | 3/6. Lessons 1–3 are done (gold + star + green ✓ badge). Lesson 4 is current and pulsing. Lesson 5 is locked (orange). Lesson 6 is a later stop. The temple is locked. | 3 lessons mastered |
| `complete`: unit done | 6/6, gold bar full. All six stops are done. The temple test is open (green trophy tile, pulsing) with the callout "Qal'a — sinov · Yakuniy sinov · butun mavzu". | all 6 mastered |
| `locked`: tap on a locked stop | The same as `progress`. The orange stop 5 is shown pressed, and a toast says **"Avval 4-darsni tugating"**, with "4. Natural sonlarni bo'lish" under it. | `lockReason()` in `src/lib/learning/access.ts`: lesson 5 (`nat-order-ops`) is blocked by `nat-div` (lesson 4) |

## Element → app

| Element in the mockup | App today | File |
|---|---|---|
| Sky `#bfe3ff` + flat voxel clouds (`sky-soft` blocks) | same | `PathScreen.tsx` (sky band), token `sky` / `sky-soft` |
| **One big island** (`public/ui/island.webp`, 580 px wide, left −95, top 66) with the temple at the top | The app shows the island **small** (180 px) at the top as the castle, and stacks `meadow-island.webp` below it | `src/components/tower/PathScreen.tsx`, `src/components/screens/art.ts` (`ISLAND`, `MEADOW`) |
| Back button: 44 px white circle | `RoundButton` | `src/components/ui/RoundButton.tsx` |
| Blue unit bar: title, gold progress, "3/6" (radius 18, `0 5px 0 brand-pressed`) | same; the gold bar is 70 px wide in the app, 50 px here | `PathScreen.tsx` header, `ProgressBar tone="gold"`, `sx.path.progress` |
| **Streak chip** (flame + number) to the right of the bar | **not on this screen** | would reuse `HudStat kind="streak"` (`src/components/ui/v4/Hud.tsx`) |
| Stop: done = gold block + white star + green ✓ badge | gold block + **check** icon, no badge | `PathNode state="done"` in `src/components/ui/v4/Voxel.tsx` |
| Stop: current = 76 px green block, grass lip, white star, white ring that pulses | same block + `v4-node-now-ring` | `PathNode state="now"`, `globals.css .v4-node-now-ring` |
| Stop: **locked, the next one** = orange (`block-orange` / `block-orange-edge`) + white lock | **grey** (`node-lock`) | `PathNode state="locked"` |
| Stop: **later** (also locked, further on) = brown stone (`node-next`) + star | grey lock, the same as the next one | `PathNode state="next"` colours, but the state is `locked` |
| Temple test tile (grey trophy + lock badge when locked, green trophy that pulses when open) | The castle image itself is the link; there is no tile | `PathScreen.tsx` boss block, `t.tower.castle`, `t.tower.castleLocked` |
| Dirt stepping stones, 3 between stops (2 up to the temple) | same | `TrailStone` / `.v4-trail` |
| **Callout beside the current stop**: tutor face, "HOZIRGI DARS", "+40 XP", the full lesson title (up to 2 lines) | a full-body tutor (`point_full`) + a one-line bubble with the title cut to 118 px + bolt 40 | `PathScreen.tsx` (tutor + bubble), `sx.path.now`, `sx.path.lessonXp`, `LESSON_XP` in `src/lib/learning/tower.ts` |
| Toast (ink, 4 px edge) above the tab bar | `toast()` info tone; the text there is `t.tower.lockedBy(title)` = "Avval «…» darsini tugating", one line | `src/components/ui/Toast.tsx`, `PathScreen.tsx` onClick |
| Tab bar: 4 tabs Dunyo · **Darslar** (active) · Ustoz · Profil | same | `src/components/ui/TabShell.tsx`, `t.tabs` |

Tokens: every colour is a v3ds / `tokens.ts` / `globals.css` token (listed at the top of the HTML's `:root`). There are no
gradients and no blur shadows, only solid 3/4/6 px edges. The font is Nunito 700–900 (self-hosted `public/fonts/nunito`).

## Different from the inbox image, and why

1. **4 tabs, not 5.** O'yinlar is gone because the games were removed on 4 Dec 2026.
2. **The real island art is used**, not the AI image. The image has many small blocks and the island seen whole. `island.webp`
   has bigger blocks, so at phone width it looks closer and the temple sits right of centre. The image's side islands,
   river and wooden fences are not in the art; a small meadow island on the side was tried and dropped because it looked cut off.
3. **The stop count follows the data**: 6 lesson stops plus the temple test. The image has 7 stones for "0/6".
4. **Stop states follow the app's rules.** In the image, stops 1–2 are brown and stop 3 is the orange lock. That cannot be
   true for a linear unit: with 0/6, only lesson 1 is open. So here lesson 1 is the current stop (green), and the
   *next* locked stop is orange, as `docs/design/inbox/README.md` asks. Later locked stops keep the image's brown
   stone + star look.
5. **No unit glyph in the bar.** The image's "2/3"-style badge did not fit: with the streak chip, it would cut "Natural
   sonlar" to "Natural…" at 390 px. The title wins.
6. **Done stops are gold with a star + a green ✓ badge**, as the brief asks ("done stops with stars"). The ✓ makes the
   state readable without colour, and white on gold alone is only 1.8:1.
7. **Callout beside the current stop**, not a full-body tutor above it. On this zig-zag, the stop two rows up is on
   the same side, so anything placed above the current stop covers it.
8. Cut-off clouds and floating far islands are left out: flat `sky-soft` blocks only, as the app has.

## Accessibility check

- Tap targets: the stops are 56–76 px, back 44, streak 44, tabs 52, toolbar buttons 44.
- Contrast: white on brand 5.2:1 · `xp-ink` "+40 XP" on white 4.75:1 · `success-ink` eyebrow on white 7.4:1 ·
  `tab-ink` 4.75:1 · active tab brand on brand-soft 4.6:1 · white lock on `block-orange` ≥ 3:1 (graphic) · toast white on ink 16:1.
- Every stop has an `aria-label` such as "5-dars, yopiq: Amallar tartibi. Avval 4-darsni tugating". The current stop has
  `aria-current="step"`. State is shown by colour + icon + badge, never by colour alone. The ring stops pulsing with `prefers-reduced-motion`.

## Sample values (not facts)

- **Streak "7"** is copied from the inbox image. In the app, it is the learner's `streak` (user data).
- **Tutor = Ziyo** (`ziyo_idle_face.webp`, `ziyo_cheer_half.webp`). `v4Tutor()` falls back to Ziyo, and the real
  screen uses the learner's tutor.
- Real data, not placeholders: the unit "Natural sonlar" and its 6 lessons (`src/data/skills.uz.json`, in prerequisite
  order), `LESSON_XP = 40`, and the copy from `src/i18n/*` ("Hozirgi dars", "Qal'a — sinov", "Yakuniy sinov · butun mavzu",
  "Avval 4-darsni tugating"). No `[PLACEHOLDER]` was needed.

## Open questions for the owner

1. **Later locked stops**: should they stay brown + star (as in the image, calm) or get a lock like the next one?
   Today they are `locked` in the app (grey lock).
2. **Lock message wording**: `access.ts` says "Avval 4-darsni tugating", but PathScreen's toast says "Avval «Natural
   sonlarni bo'lish» darsini tugating". The mockup shows both, number on top and title under it. Should the app
   use this two-line form?
3. **Big single island vs the stacked meadow**: units with more than ~7 lessons (Kasrlar has 10) do not fit on one
   screen. Should the island scroll, or should a second island art be made for long units?
4. **Streak chip on the unit screen**: should it be added (as in the image) or left to the Dunyo HUD?
5. **Temple test tile**: is a trophy tile at the temple steps OK, or should the temple itself be the button (today)?
