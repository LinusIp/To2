# Wave 1 · W2 — Darslar unit as one voxel island (v5)

Branch `feat/darslar-island` from `origin/chore/focus-core-tutor` (`1e7e99d`). Target: `docs/design/buddy-design-v5/darslar-island.html`
(checked into this branch together with `docs/design/inbox/`). The owner's decisions of 2026-12-04 are built as given.

## What changed

| File | Change |
|---|---|
| `src/components/tower/island.ts` (new, + `island.test.ts`) | Pure geometry. The island (`island.webp`, 580 px at left −95, top 66). The mockup's `POS` (6 road stops) and `BOSS` (temple steps). Units with ≤ 6 lessons sit on the road; fewer than 6 take evenly picked road points. **Longer units keep their last 6 lessons on the island, and the earlier ones continue below on today's stacked meadow** (same two lanes, 72 px steps), so the page scrolls (decision 3). Stepping stones follow the road between stops (3 per hop, 2 up to the temple, as in the mockup). The declared `height` covers the island, the lowest stop and the **last meadow isle** (B's P0-1). Also `calloutBeside()`. |
| `src/components/tower/PathScreen.tsx` | Rebuilt on that geometry. Sky + clouds, one island, the stops, the trail, chests every `CHEST_EVERY` = 4 (decision 6), and the **trophy tile on the temple steps** (locked: slate + lock badge, toast; open: green + ring, links to the final test) (decision 5). The header has back · the blue bar (title on up to 2 lines, **50 px** gold bar, "3/6") · **streak chip** `HudStat kind="streak"` → `/profile` (decision 4). A **callout** sits beside the current stop: tutor face `tutorArt(id,"idle_face")`, eyebrow `sx.path.now`, "+40 XP", the full title on ≤ 2 lines. It goes on the side away from the screen edge, and replaces the full-body tutor + the 118 px one-line bubble (B's P1-6). When everything is done, the callout sits beside the open unit test ("Qal'a — sinov · Yakuniy sinov · butun mavzu"). Locked stops show the **two-line toast** (decision 2). The wrapper is `overflow: clip` and fills the viewport. It extends its sky under the phone's tab-bar padding, so there is no white strip and no white void on tablet. Long units open with the current stop at ~60 % of the viewport. Units that fit on one screen don't scroll. The voice bus (keyingi/oldingi/ochish) now includes the unit-test tile. |
| `src/components/ui/v4/Voxel.tsx` | `PathNode` looks (decision 1): done = gold + white star (dark-gold outline) + green ✓ badge · now = 76 px green ★ + grass + **pulsing white ring** · next (open) = dirt ★ + grass · **locked = orange 🔒** (the next locked one) · new **`later`** = brown stone ★ (no grass) · boss = slate 🏆 + lock badge, `open` = green 🏆 + grass + ring. `VoxelBlock` takes `children` (badge / ring). `pathNodeSize(state, open?)`. |
| `src/lib/learning/tower.ts` | `TowerStop.lockTier: "next" \| "later" \| null`. The first locked lesson along the road is `next`, and the others are `later`. `StopState` is unchanged. `PathScreen.stateOf` maps `lockTier` to `locked` / `later`. |
| `src/lib/learning/access.ts` | Additive `lockText({order,title})`, the words that `lockReason()` already used. `lockReason()` now calls it, and its API and output are unchanged. The unit path passes the **stop number in this unit** ("Avval 4-darsni tugating"), not the global roadmap order. A blocker from another unit gets "Avval «…» darsini tugating" with that unit's name underneath. |
| `src/components/ui/Toast.tsx` | Additive 4th argument `{ sub, icon }`: a second, smaller line (`text-edge`, 13 px) and a leading icon. Existing callers are unchanged. |
| `src/app/globals.css` | Path-only selectors: `.v4-island-ring` (+ keyframes, off under `prefers-reduced-motion` and `html[data-calm]`), `.v4-node-badge`, `.v4-island-callout`, `.v4-island-streak`. |
| `e2e/tower.spec.ts` | Updated for the island. New tests: next-locked vs later, the two-line toast, the locked/open unit test with its callout, reduced motion stopping the ring, and tablet 820×1180 (document height = wrapper height, sidebar on screen after scrolling to the end). |

No new dependencies. No new art: only `island.webp`, `meadow-island.webp` and the tutor face/cheer images. No i18n keys were needed: every string already existed.

### Choices made where the brief left room
- **Chest on the island**: the mockup has no chest, and the midpoint of the road between two stops falls in the middle column, exactly where the callout of either neighbour goes. So an island chest stands **beside the road at the hop between its two lessons, on the outer side of the left-lane stop** (12 px clear of the current stop's ring). On the meadow, a chest keeps its own slot as today.
- **"Next locked"** = the first locked lesson in road order. Open-but-not-current lessons keep the dirt ★ + grass look (unchanged), so they look close to "later". They differ by the grass lip and the aria-label "keyingi" vs "yopiq".
- At grade 6, Natural sonlar is review, so its lessons are open ("keyingi"), not locked. The orange/brown split shows for a grade-5 learner, as in the mockup. This is data, not a bug.

## Checks (this cloud session, MOCK_AI=1, `/api/tts` + `/api/stt` stubbed → 204, no VoiceLab calls)

| Check | Result |
|---|---|
| `pnpm install --frozen-lockfile`, `pnpm cf-typegen` | ok |
| `pnpm typecheck` | ok |
| `pnpm vitest run` | 80 files, all passed (incl. new `island.test.ts` 7, `tower.test.ts` +1, `access.test.ts` +1) |
| `pnpm build` | ok |
| e2e `tower.spec.ts` (`--workers=1`) | 9/9 passed |
| e2e `tabbar.spec.ts` + `a11y.spec.ts` (`--workers=1`, they visit `/tower`) | 20/20 passed |

### C's runner (`docs/plan/mockup-diff/run.mjs`, 390×844 DPR 1): px % / 13 px block %

| Shot | Before | After |
|---|---|---|
| v5 island · first | 72.7 / 80.6 | **2.8 / 3.8** |
| v5 island · progress | 74.9 / 82.3 | **2.8 / 4.1** |
| v5 island · complete | 66.2 / 75.6 | **3.1 / 3.6** |
| v5 island · locked | 71.5 / 79.4 | **3.9 / 5.0** |
| v4 `Path` (`/tower/kasrlar`) | 68.2 / 79.5 | 75.0 / 84.0 |

The v4 `Path` number went up on purpose: C marked that mockup "superseded by v5", and the screen now follows v5. What's left vs v5: the streak number (real data: 0–1 vs the sample 7), the chest that v5 doesn't draw, the tutor face, and anti-aliasing. Diff images: `w2-island/diff/{before,after}-*-diff.png`, numbers in `w2-island/diff/*-results.json`.

### Layout probes (`w2-island/shoot.mjs`, guest grade 5, seeded through `/api/answer` in mock mode)

| Shot | Document / wrapper height before | After | Tablet sidebar on screen |
|---|---|---|---|
| natural-sonlar 390×844 | 1098 / 970 (opened scrolled 254 px) | 875 / 875 (no scroll) | — |
| kasrlar 390×844 | 1598 / 1258 | 1286 / 1286 | — |
| natural-sonlar 820×1180 | 1180 / 970 (grey area under the path) | 1180 / 1180 | yes |
| kasrlar 820×1180 | **1598 / 1258** (white void, sidebar off screen = B's P0-1) | 1194 / 1194 | **yes** (before: no) |

In every after-shot, the callout is inside the viewport and covers no stop, chest or unit test. The title is never cut ("Natural sonlar", "Kasrlar" at 390). The locked tap gives "Avval 4-darsni tugating / 4. Natural sonlarni bo'lish". There are 0 page errors.
PNGs: `w2-island/{before,after}-{nat-first,nat-progress,nat-complete,nat-locked,kasrlar,kasrlar-bottom}-{390,820}.png` (DPR 1, 128-colour palette).

## Left open / for the orchestrator
- `docs/plan/mockup-diff/run.mjs` came from `origin/docs/plan-mockup-diff` and was used here without being committed (it belongs to agent C's branch). Its output was copied into `w2-island/diff/`.
- `/dev/ui` (`DevUi.tsx`, not mine) still shows `PathNode` with the old set. Its "locked" sample is now orange, and it has no `later` or open-boss sample. Add those when someone touches the gallery.
- The toast's `sub` colour (`text-edge`) is tuned for the ink "info" tone (≈ 12:1). It would be ≈ 3.9:1 on the green "success" tone, which no caller uses with `sub` today.
- Units with 7–8 lessons already put lessons 1–2 on the meadow. If the owner wants "~7" on the island, a 7th road point is needed (art check).
- Not checked: a real device, Capacitor WebView, safe-area notch.
