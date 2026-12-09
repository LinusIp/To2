# Buddy v5 "Playful Bento": Dunyo + Darslar (phase 2, home report)

Branch `feat/ui-v5-home`, from `feat/ui-v5` at `e0b7c4e`. Mock mode throughout (`MOCK_AI=1`): no VoiceLab, no TTS, no deploy, no keys.
App writes are unchanged and still go to the D1 `kv_store`.

Mockups: `docs/design/buddy-v5/Buddy-03-Dunyo.html` (→ `/home`) and `Buddy-04-Darslar.html` (→ `/fan/[subject]`).
Proof images are in `docs/plan/ui-v5/shots/home/`.

## What changed

### Dunyo (`src/app/home/page.tsx`): replaces the island world map
Elements and order follow the mockup:

1. **Greeting row**
   - 50 px cyan avatar with a white ring.
   - "Salom, <name>!" and "🔥 N kunlik seriya". The streak comes from the progress snapshot.
   - White XP pill with a gold bolt. The number goes through `num()` (`Intl.NumberFormat("uz-UZ")`).
2. **Teal hero card "Bugungi dars · N daqiqa"**
   - Contents:
     - the next roadmap lesson as a 29/700 title (24 px when the title is long)
     - "<section> · N-dars"
     - **the view's one black pill**
     - the tutor's wave render breaking out on the right, on a white 22 % glow
   - The pill depends on state:
     - **Davom etish** or **Boshlash** → `/lesson/<id>`
     - plan done → **Xatolarni takrorlash** → `/review`
     - no path yet → **Testni boshlash** → `/diagnostic`
3. **"Dunyolar · N / M ochiq"** with a 2×2 subject bento.
   - Open subjects are colour cards (cyan / sand / mint / teal-soft) with meta "pct% · topic" or "Beta", linking to `/fan/<id>`.
   - Coming-soon subjects are white cards with the lock circle, faded island art and the meta "Tez orada".

### Darslar (`src/app/fan/[subjectId]/SubjectTopics.tsx`): the topic grid replaces the island path
1. **Header**
   - "Darslar" title.
   - A cyan subject pill that opens a bottom sheet of open subjects. `?subjects=1` deep-links to the sheet.
2. **Sand progress card** for the current section:
   - "Joriy bo‘lim" and the section name
   - big % (done ÷ total lessons)
   - a track with a knob and an "x/y dars" label
   - island art
   - The track is a `role="progressbar"` with a label.
3. **Filter pills**: Hammasi · N / Boshlangan · N / Tugagan · N.
4. **2-column topic bento**
   - Tones cycle mint → cyan → sand → teal-soft → sand-soft → mint-soft. A unit test checks that no two neighbours match in 2 or 3 columns.
   - Each card has a glyph chip, the ↗ circle, the name, stars and "x/y" or "Yangi".
   - Locked topics (every lesson locked, decided by `buildTower`) are white cards with a lock.
   - Old `UNIT_TONES` tiles and the dark path header are gone.

### Topic page (`/tower/[slug]`, `src/components/tower/TopicScreen.tsx`): the decision
A topic card has to open *something* that lists its lessons. There is no mockup for that screen. I built a **simple v5 topic page** at the existing `/tower/[slug]` route and **did not keep the island path**:

- **One visual language.** The island path is v4 art (voxel stops, dark sky header). A v5 card opening it would jump between two designs on every tap.
- **Nothing is lost.** The page uses the same `buildTower` data, so these all still work:
  - lesson states: done / now / next / locked, with the lock reason as a toast
  - the unit test ("Bo‘lim testi", unlocked when every lesson is done)
  - the review row → `/review`
  - "Sinov" practice for locked topics
  - the voice-bus commands (next / prev / open / back)
- **It is built only from mockup parts**, so it can be swapped for a real mockup later without new tokens:
  - the Darslar sand progress card
  - one black pill CTA
  - bento rows in mint-soft / cyan / sand-soft / white
- **Same URL.** Old links, the tab-bar match and e2e entry points keep working.

The CTA follows the 3-tap rule:
- current lesson → "Davom etish" / "Boshlash"
- all done → the unit test
- locked topic → the topic it needs

## Shared files touched (all needed; listed for the other phase-2 sessions)
| File | Change | Why |
|---|---|---|
| `src/components/ui/icons5.tsx` | Added `lock` (the mockup's filled lock), `islandLine`, `bookFill`, `boardFill`, `userFill`. Paths copied from the mockups' `nav.dock` SVGs. | The locked bento's lock circle. The dock pairs (see the TabShell row). |
| `src/components/ui/TabShell.tsx` | 1. Dock tabs show the **regular** glyph in inactive circles and the **filled** one in the active pill, as all four tab mockups do. Before, both states used one glyph. 2. `pb-tabbar` → `pb-dock-safe`. | The mockup dock. The padding fix (globals row 2). |
| `src/app/globals.css` | 1. The locked bento's `opacity` / `saturate` effect moved from `.v5-bento-art` to its children. 2. `@utility pb-tabbar` renamed `pb-dock-safe`. 3. Removed the dead `.v4-island-callout*` and `.v4-island-streak` rules (11 lines). | 1. A `filter` on the wrapper made it the containing block of the absolutely placed island, so the Kimyo island floated up. 2. Tailwind also generated `pb-tabbar` from the `--spacing-tabbar` token (66 px), which shadowed the utility. Content ended 24 px **under** the dock on every tab screen; now it clears it by 20 px. 3. Only the island path used them. |
| `src/components/ui/Bento.tsx` | The locked indicator is now the mockup's `.go.light` circle (white 70 %, ink lock). It replaces the solid chip + `LockIcon`. | Matches the mockup. |
| `src/lib/learning/access.ts` | Comment only (PathScreen → TopicScreen). | |

`.v5-btn` padding is untouched; the hero pill sets its own padding under `.h5-hero`. `.v4-island-ring` and `.v4-node-badge` stay, because `ui/v4/Voxel.tsx` (the `/dev/ui` gallery) still uses them.

## New files
- `src/i18n/uz-v5-home.ts`: all strings for the three screens, plus:
  - `num()`: `Intl.NumberFormat("uz-UZ")`, falling back to a hand-made U+00A0 group when the ICU build groups with ",". Chromium's trimmed ICU does that.
  - `uzText()`: o‘ / g‘ with U+2018.
- `src/components/home/home5.css`: layout values copied from the mockups' CSS.
- `src/components/home/glyphs.tsx`: subject and topic glyphs. Paths were extracted from the mockups by script; the extra topic glyphs follow the Phosphor style.
- `src/components/home/units.ts` + `units.test.ts`: topic units, locks via `buildTower`, filters, tones, stars.
- `src/components/tower/TopicScreen.tsx`: the topic page.
- `public/v5/home/*.webp`: renders extracted from the mockups (tutor wave, 4 subject islands, the section island).

## Removed (dead after this change)
- `src/components/tower/PathScreen.tsx`
- `src/components/tower/island.ts` and `island.test.ts`
- `src/components/screens/world.ts`
- `src/components/home/TopicAsk.tsx`: the "Istalgan mavzu" box isn't in the Dunyo mockup. **Flag for the owner:** free-topic asking is no longer on home. The lesson screen's own ask flow is untouched.
- The island-path CSS listed above.

Left in place to avoid merge conflicts with the other sessions (dead now, safe to delete later):
- the `ui.home.*` strings in `uz-ui.ts`
- `ISLAND` in `art.ts`
- the v4 `PathNode` / `ChestNode` (still shown in `/dev/ui`)

## Pixel proof (390×844 at 2×, mockup | app)
The screenshots use the mockup's sample data:
- current lesson: Geometriya "Uchburchak yuzi"
- XP 1 031, a 12-day streak, Ziyo
- mastery set so Matematika is about 72 %

A simulated 47 px status bar matches the mockup's top inset. The static diff copies the mockup into the app shot over areas that hold **live data**, then runs pixelmatch (threshold 0.1). The masked areas are outlined in blue on `*-diff-static.png`.

| Screen | Full diff | Static diff | Masked |
|---|---|---|---|
| Dunyo `/home` | 463 px (0.04 %) | **84 px (0.007 %)** | 4 % (XP number, "N / M", 3 subject metas) |
| Darslar `/fan/matematika` | 25 867 px (1.96 %) | **0 px** | 19.2 % (section title, %, track, filter counts, 6 topic metas, the area below row 3) |

Files:
- `home-side-by-side.png`, `home-diff-static.png`, `home-diff-full.png`
- `darslar-side-by-side.png`, `darslar-diff-static.png`, `darslar-diff-full.png`

What is left on Dunyo's static diff: the hero meta line, which is deliberately darker (see below), and a few anti-aliasing pixels at the XP pill's edge.

Other sizes and states:
- `home-768.png`, `home-1440.png`, `darslar-768.png`, `darslar-1440.png`, `topic-768.png`, `topic-1440.png`
- `topic-390.png`: the topic page, Kasrlar all done, with the unit test as the pill
- `topic-locked-390.png`: a locked topic
- `darslar-subjects-390.png`: the subject sheet

Tablet and desktop use the same column (max 600 px; 760 px with a 3-column topic grid at ≥ 1024 px) next to the side rail.

## Known differences, each with a reason
1. **Contrast raised** (axe, WCAG 4.5:1):
   - Hero meta is 82 % ink, not 75 %: 4.43:1 → 5.0:1 on teal.
   - Topic meta is 70 % ink, not 66 %: 4.31:1 on cyan → ≥ 4.78:1 on all six tones.
2. **Live data instead of sample data**:
   - "3 / 5 ochiq", not "3 / 7". The app has 5 subjects, 3 of them open.
   - Biologiya (also coming soon) is hidden so the bento stays 2×2, which is what the mockup shows.
3. **Number spacing**: the group separator is U+00A0, not the mockup's U+202F narrow space. Chromium's ICU gives ","; the fallback uses NBSP. The XP pill is about 1–2 px wider.
4. **Topic cards show lessons "done/total"**, not the mockup's stars "x/3". The stars are still drawn from progress; the count is what a learner can act on.
5. **The hero tutor**: Ziyo uses the mockup's render. Lola and Blokbek use their own `wave_half` renders. The avatar circle is always cyan; the avatar-colour setting isn't used yet.
6. **The hero pill links straight to `/lesson/<id>`**. The mockup's `data-route` points at the topic page. Going straight to the lesson keeps the "3 taps to the tutor" rule; the topic page is one tap away from the Darslar tab.
7. **The XP pill and the avatar are not links**, as in the mockup (no `data-route`).
8. **The side rail (≥ 768 px)** keeps the regular glyphs for every item. Only the phone dock has the active / inactive glyph pairs in the mockups.

Fixed during the comparison:
- the floating Kimyo island
- "1,031" → "1 031"
- the off-star tone (66 %)
- glyph path typos (re-extracted by script)
- content hidden under the dock
- 0.66 px text baselines: the mockup's inline 13 px spans sit on a 15 px × 1.35 strut, now copied with `.h5-in`
- the topic ↗ at 16 px
- the dock glyph pairs
- the "Tez orada" size

## Checks (last run, after every edit above)
| Check | Result |
|---|---|
| `pnpm vitest run` | 107 files passed (2 skipped); 1542 tests passed (4 skipped). Includes the new `units.test.ts` (6 tests). |
| `node scripts/tsc-ci.mjs` | no new type errors |
| `pnpm build` | passes |
| e2e: `a11y tabbar app-feel tower learn-screens progress-screens inclusive2` (Chromium, dev server, `MOCK_AI=1`) | **57 / 57 passed** |
| axe (serious / critical) | 0 on `/home`, `/fan/matematika`, `/fan/fizika`, `/fan/ingliz` and the topic pages |

e2e changes:
- `tower.spec.ts` was rewritten for the topic page.
- `learn-screens.spec.ts`: the old Subject test became "Darslar (v5)", which checks the sand card, the filters, the tone order, that no old tiles remain, the subject sheet and opening a topic.
- `app-feel.spec.ts`: the locked deep link now opens `/fan/matematika?subjects=1`.

There was no separate home / world / path spec on the base branch. Their checks are covered by the three specs above.

## Merge notes (main session, 9 Dec)

- Merged with `feat/ui-v5-tutor`. Both branches fixed the dock glyphs and the `pb-tabbar` shadowing; kept the tutor
  branch's glyph names (`islandBold`, `userCircleFill`) plus this branch's `lock`, and this branch's `pb-dock-safe`.
- **Owner change:** the mockup's voxel islands are replaced everywhere by the owner's clay islands
  (`public/v5/islands/`). Subject cards show the top 70 px of a 108 px island (`object-fit: cover`, top-aligned) so the
  dome / flag / atom clear the meta line; the progress card island is 140 px. The extracted `public/v5/home/island-*`
  files were removed. So the island areas now differ from the mockups on purpose.
