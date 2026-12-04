# Wave 1 · W2 — Darslar unit as one voxel island (v5, modular art)

Branch `feat/darslar-island` from `origin/chore/focus-core-tutor` (`1e7e99d`). Target: `docs/design/buddy-design-v5/darslar-island.html`
(checked into this branch together with `docs/design/inbox/`). The owner's decisions of 2026-12-04 are built as given.

**Round 2 (same day): new art.** `origin/art/island-modular` is merged in, up to `a2fd8c6`, with the art files untouched
(`public/ui/island/{top,tile,tile-1,tile-2,tile-3,bottom}.webp` + `parts.json`, `tools/blender/island_modular.py`,
`docs/design/island-modular-preview.png`). A unit is now drawn as **top + tile × n + bottom, n = max(0,
ceil(lessons/2) − 2)**. The i-th tile is **`pieces.tile.variants[(unitIndex + i) % 4]`**, where `unitIndex` is the unit's
place among its course's units (Natural sonlar 0 → `tile`; Kasrlar 2 → `tile-2`, `tile-3`, `tile`). The stacked meadow and the single `island.webp` are gone
from the unit screen. The callout, two-line toast, streak chip, trophy tile (now at `top.test`) and chest rules are kept.

## What changed

| File | Change |
|---|---|
| `src/components/tower/island.ts` (new, + `island.test.ts`) | Pure geometry, read from `public/ui/island/parts.json`. The pieces are 1200 px wide and rendered **600 css px** wide. Every parts.json coordinate is scaled by rendered width / 1200 (= 0.5). The middle tiles take their variant from `(unitIndex + i) % 4` (`tileSrc`); the variants share edges and stops, so the layout does not depend on the unit. At that scale, top 616 / tile 249 / bottom 636 px are whole pixels, so the edge-to-edge stack has no seams. The art is shifted (`ART_LEFT` −111) so the two road lanes sit at x ≈ 86 / 303 in the 390 column, which keeps a 76 px current stop inside 360 px. The island top is at y 66, under the header, as in v5. **Slots** = every piece's 2 stops; lessons fill them **bottom-first**, and slots left over at the top (odd units) stay plain road. The trail of stepping stones follows the road through every slot, used or not, up to the temple: 4 stones per 250 px hop, 2 up to the temple. The **declared height is the whole stack** (B's P0-1). Also `calloutBeside()` and `calloutAbove()`. |
| `src/components/tower/PathScreen.tsx` | Computes `unitIndex` (first-appearance order of sections in the curriculum) and draws the pieces, the stops, the trail and the chests (every `CHEST_EVERY` = 4, decision 6). The **trophy tile sits at `top.test`** on the temple steps (decision 5): locked = slate + lock badge + toast; open = green + ring, linking to the final test. The header has back · the blue bar (title on up to 2 lines, **50 px** gold bar, "3/6") · the **streak chip** `HudStat kind="streak"` → `/profile` (decision 4). A **callout** sits beside the current stop: tutor face `tutorArt(id,"idle_face")`, eyebrow `sx.path.now`, "+40 XP", the full title on ≤ 2 lines. It goes on the side away from the screen edge, and replaces the full-body tutor + the 118 px one-line bubble (B's P1-6). When every lesson is done, the callout sits **above** the open unit test. Locked stops show the **two-line toast** (decision 2). The wrapper is `overflow: clip`, at least the viewport tall, and extends its sky under the phone's tab-bar padding. The page opens with the current stop on screen: left alone if it already is, else scrolled to ~60 % of the viewport. The voice bus includes the unit-test tile. |
| `src/components/ui/v4/Voxel.tsx` | `PathNode` looks (decision 1): done = gold + white star (dark-gold outline) + green ✓ badge · now = 76 px green ★ + grass + **pulsing white ring** · next (open) = dirt ★ + grass · **locked = orange 🔒** (the next locked one) · new **`later`** = brown stone ★ · boss = slate 🏆 + lock badge, `open` = green 🏆 + grass + ring. `VoxelBlock` takes `children`. `pathNodeSize(state, open?)`. |
| `src/lib/learning/tower.ts` | `TowerStop.lockTier: "next" \| "later" \| null`. The first locked lesson along the road is `next`, and the others are `later`. `StopState` is unchanged. |
| `src/lib/learning/access.ts` | Additive `lockText({order,title})`. `lockReason()` uses it and is unchanged. The unit path passes the **stop number in this unit** ("Avval 4-darsni tugating"). A blocker from another unit gets "Avval «…» darsini tugating" with that unit's name underneath. |
| `src/components/ui/Toast.tsx` | Additive 4th argument `{ sub, icon }`: a second, smaller line and a leading icon. Existing callers are unchanged. |
| `src/app/globals.css` | Path-only selectors: `.v4-island-ring` (+ keyframes, off under `prefers-reduced-motion` and `html[data-calm]`), `.v4-node-badge`, `.v4-island-callout` (sides left / right / above), `.v4-island-streak`. |
| `e2e/tower.spec.ts` | Covers: next-locked vs later, the two-line toast, the locked/open unit test with its callout above it, the modular pieces (1 tile for 6 lessons; Kasrlar's exact piece list incl. the variants `tile-2`, `tile-3`, `tile`; no `island.webp` / `meadow-island.webp`), opening on the current stop, reduced motion, and tablet 820×1180 (document = wrapper height, sidebar on screen). |

No new dependencies and no new art beyond the merged `art/island-modular`. No i18n keys were needed.

### Choices made where the brief left room
- **Chests** stand on the road **halfway between their two lessons**. With the new art, both lanes are near the screen edges, so the old spot beside the left lane would leave the screen. With 124.5 px between stops, the midpoint is just at the edge of a neighbour's callout. So when one of the two lessons is the current stop, the chest moves 10 % of the hop away from it. `island.test.ts` checks every current position on a 10-lesson unit: the chest never touches the callout or a stop. Stones under a chest are left out.
- **Unit-test callout above the tile**: beside the tile it would get 110–168 px. Above it, the temple roof is behind it, and there is room for the full 216 px.
- **"Next locked"** = the first locked lesson in road order. Open-but-not-current lessons keep the dirt ★ + grass look. At grade 6, Natural sonlar is review, so its lessons are open. The orange/brown split shows for a grade-5 learner, as in the mockup.

## Checks (this cloud session, MOCK_AI=1, `/api/tts` + `/api/stt` stubbed → 204, no VoiceLab calls)

| Check | Result |
|---|---|
| `pnpm install --frozen-lockfile`, `pnpm cf-typegen` | ok |
| `pnpm typecheck` | ok |
| `pnpm vitest run` | 80 files, 1069 passed / 1 skipped (`island.test.ts` 9, `tower.test.ts` +1, `access.test.ts` +1) |
| `pnpm build` | ok |
| e2e `tower.spec.ts` (`--workers=1`) | 9/9 passed |
| e2e `tabbar.spec.ts` + `a11y.spec.ts` (`--workers=1`, they visit `/tower`) | 20/20 passed |

### C's runner (`docs/plan/mockup-diff/run.mjs`, 390×844 DPR 1): px % / 13 px block %

| Shot | Before (app at `1e7e99d`) | Round 1 (single `island.webp`) | Round 2 (modular art) |
|---|---|---|---|
| v5 island · first | 72.7 / 80.6 | 2.8 / 3.8 | 68.4 / 77.7 |
| v5 island · progress | 74.9 / 82.3 | 2.8 / 4.1 | 73.3 / 80.7 |
| v5 island · complete | 66.2 / 75.6 | 3.1 / 3.6 | 60.8 / 69.4 |
| v5 island · locked | 71.5 / 79.4 | 3.9 / 5.0 | 69.7 / 77.1 |
| v4 `Path` (`/tower/kasrlar`) | 68.2 / 79.5 | 75.0 / 84.0 | 62.2 / 74.1 |

Round 2 numbers are the same with and without the tile variants. Natural sonlar uses variant 0, and the shots barely differ for Kasrlar. **Read these numbers with care.** The v5 mockup was drawn on the old `island.webp`: 6 stops 72 px apart, all on one screen. The new art is a different picture: bigger voxels, a road period of 249 px with 2 stops, 124.5 px apart. A 6-lesson unit is now 1.6k px tall and opens scrolled to the current stop. A pixel diff against v5 therefore measures the art change, not the layout. The composition rules of v5 (stop looks, callout, toast, header, trophy tile) are all kept: compare `w2-island/diff/island-progress-mock.png` with `after-island-progress-app.png`. Diff images: `w2-island/diff/{before,after}-*-diff.png`, numbers in `w2-island/diff/*-results.json`. If the owner wants the numbers to mean something again, the v5 mockup needs a re-draw on the modular art.

### Layout probes (`w2-island/shoot.mjs`, guest grade 5, seeded through `/api/answer` in mock mode)

| Shot | Document / wrapper height before | After (round 2) | Opened at scrollY | Tablet sidebar on screen |
|---|---|---|---|---|
| natural-sonlar 390×844 (first) | 1098 / 970 | 1659 / 1659 | 604 (current = lowest stop) | — |
| kasrlar 390×844 | 1598 / 1258 | 2157 / 2157 | 728 | — |
| natural-sonlar 820×1180 | 1180 / 970 (grey area under the path) | 1567 / 1567 | 0 | yes |
| kasrlar 820×1180 | **1598 / 1258** (white void, sidebar off screen = B's P0-1) | 2065 / 2065 | 526 | **yes** (before: no) |

In every after-shot, the callout is inside the viewport and covers no stop, chest or unit test. The title is never cut. The locked tap gives "Avval 4-darsni tugating / 4. Natural sonlarni bo'lish". There are 0 page errors.
PNGs: `w2-island/{before,after}-{nat-first,nat-progress,nat-complete,nat-locked,kasrlar,kasrlar-bottom}-{390,820}.png` (DPR 1, 128-colour palette). The after-set is round 2.

## Left open / for the orchestrator
- `docs/plan/mockup-diff/run.mjs` came from `origin/docs/plan-mockup-diff` and was used here without being committed (it belongs to agent C's branch).
- The v5 mockup no longer matches the art (see above). Re-render it on the modular pieces if it stays the reference.
- At 600 css px, the island is wider than a phone, so its trees are cut at both edges. This follows the art's ~2× note. A smaller scale would need a tile height that is still a whole number of pixels (e.g. 0.4 → 199.2 px: seams), or a re-render.
- `/dev/ui` (`DevUi.tsx`, not mine) still shows the old `PathNode` sample set (its "locked" is now orange; no `later` / open-boss sample).
- The toast's `sub` colour (`text-edge`) is tuned for the ink "info" tone. It would be ≈ 3.9:1 on the green "success" tone, which no caller uses with `sub` today.
- `public/ui/island.webp` is still used by the subject screen (`SubjectTopics.tsx` via `art.ts` `ISLAND`). `meadow-island.webp` is still exported as `MEADOW` from `art.ts`. Both stay in the repo; the unit screen no longer loads either.
- Not checked: a real device, Capacitor WebView, safe-area notch, and seams at fractional DPR (e.g. 2.625) on a real phone.
