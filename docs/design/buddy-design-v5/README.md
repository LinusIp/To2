# Buddy design v5: mockups from the owner's inbox (Gate 2, agent D)

One self-contained HTML mockup (390×844) for each image in `docs/design/inbox/`, plus PNG renders of every state
(390×844 @2x = 780×1688, headless Chromium, toolbar hidden) and a notes file. The style is v4
(`docs/design/buddy-design-v4`) and the tokens are v3ds (`generator/v3ds.py` ≡ `src/config/tokens.ts` / `globals.css`). Only the repo's own art is used.

| Inbox image | Mockup | PNGs (one per state) | Notes |
|---|---|---|---|
| [`darslar-island.png`](../inbox/darslar-island.png) | [`darslar-island.html`](darslar-island.html) | [`first`](darslar-island-first.png) · [`progress`](darslar-island-progress.png) · [`complete`](darslar-island-complete.png) · [`locked`](darslar-island-locked.png) | [`darslar-island.notes.md`](darslar-island.notes.md) |

Open a mockup from the repo checkout (it loads `../../../public/ui/*.webp` and `public/fonts`). Pick a state with the
toolbar on the right, or with `#state=<name>`; add `&shot` to hide the toolbar. Render again with
`node docs/design/buddy-design-v5/render.cjs darslar-island`.

## Summary

1. The Darslar unit path is now **one big voxel island**: `public/ui/island.webp` at 580 px, with its temple at the top as the unit test.
2. **Six lesson stops** zig-zag up the island's paved road. They are the real unit "Natural sonlar" from `skills.uz.json`.
3. Stop looks: done = gold + star + green ✓, current = big green star that pulses, **next locked = orange + lock**, later = brown stone + star, temple test = grey (locked) or green (open) trophy.
4. Header: back · blue unit bar (title, gold bar, `d/6`) · **streak chip**.
5. A callout beside the current stop shows the tutor's face, "HOZIRGI DARS", "+40 XP" and the full lesson title.
6. Tapping a locked stop shows the toast "Avval 4-darsni tugating" (from `access.ts`), with the blocking lesson's title under it.
7. The tab bar has 4 tabs: Dunyo · **Darslar** · Ustoz · Profil. O'yinlar is gone.
8. 4 states: first visit 0/6 · in progress 3/6 · unit complete 6/6 · locked stop tapped.
9. Real data only (lessons, `LESSON_XP = 40`, i18n copy). The streak "7" and the tutor (Ziyo) are sample values. No `[PLACEHOLDER]` was needed.
10. Tap targets are ≥ 44 px and text contrast is ≥ 4.5:1. The pulse stops with `prefers-reduced-motion`. The notes list 5 open questions for the owner.

## Top 5 app changes needed to match (for Gate 3)

1. **`PathScreen.tsx` ground**: show `ISLAND` full-width (≈580 px, cropped at the sides) as the screen's ground, instead of the small castle on top of the stacked `MEADOW`. Then place the stops on the island's road (coordinates are in the mockup's `POS` / `BOSS`). Long units need a decision first (notes, question 3).
2. **Stop states in `Voxel.tsx` `PathNode`**: the first locked stop after the current one is orange (`block-orange`) with a lock, and later locked stops are brown (`node-next`) with a star. Done stops get a star + green ✓ badge instead of a check. This needs a "next-locked" vs "later" split in `PathScreen` (`stateOf`).
3. **Callout instead of the full-body tutor + one-line bubble**: tutor face (`tutorArt(id, "idle_face")`), eyebrow `sx.path.now`, `+40 XP`, and the title on up to 2 lines with no truncation. Put it beside the current stop, on the side away from the screen edge.
4. **Header**: add the streak chip (`HudStat kind="streak"`) right of the unit bar, and shrink the gold bar to ~50 px so "Natural sonlar" is not cut. Add a temple test tile (trophy, locked/open) at the temple steps.
5. **Locked toast**: use `lockReason()` from `access.ts` ("Avval N-darsni tugating") with the blocking lesson title as a second line. Today it is the one-line `t.tower.lockedBy(title)`.
