# Wave 1 · W3 — learn screens (`fix/learn-screens` from `chore/focus-core-tutor` @ 1e7e99d)

Fixes from agent C's mockup diff (#4, #5, #6, #8, #14 pie) and agent B's UI audit (P1-1, P1-4, P1-7, P1-8, P2-2, P2-3,
P2-4, P2-5, P2-7 practice, P2-8, the roadmap tap targets and the 2 serious axe issues). Mock AI only (`MOCK_AI=1`,
`/api/health` → `mock:true`); `/api/tts` + `/api/stt` stubbed to 204 in every run (C's runner: 0 TTS / 0 STT requests).
No new dependencies, no deploys, no remote `wrangler`, no migrations.

## What changed

| Screen | Change | Source |
|---|---|---|
| **Ustoz** `src/app/tutors/page.tsx` | "Istalgan savolni ber" + 4 chips (→ `/tutors/ask?q=…`, the chat asks at once). Stage 372 → `clamp(216px, 100dvh − 584px, 260px)`; chips + tutor cards end above the sticky CTA at 360×800 too. Sticky band = ground colour + top fade; transparent on tablet. | C #4 · B P2-5, P2-8 |
| **Done** `Finish.tsx` | Cheering tutor 220 px standing on the `MEADOW` base (250 px) in one 320 px block, as in the mockup. | C #5 |
| **GoalDone** | Badge card right under the title (`clamp(24px, 10dvh, 96px)`), not at the footer. | C #8 |
| **Streak** | Flame and week card at the mockup's heights (clamped for short phones). | C #8 |
| **Subject** `SubjectTopics.tsx` | Hero in brand blue + gold bar/stars. Title keeps 128 px clear of the art (it is ≈ 141 px wide with its transparent edge), wraps to 2 lines, long words at 21 px. Tile names: no `overflow-wrap:anywhere`; long words 13 px + `hyphens:auto` + `lang="uz"`. One inline glyph per unit (9 maths + 4 physics kinds). Sticky header; no ← on the tab root `/fan/matematika` (other subjects keep it). | C #6 · B P1-1, P2-2, P2-3 |
| **Locked** sheet | One-line "▶ BOSHLASH" (`aria-label` "<unit>: boshlash"); no ✕ (handle + backdrop + Esc remain). | C #6 |
| **Review** `src/app/review/page.tsx` | Empty / offline state → primary "Darslarga o'tish" (`/fan/matematika`). Inner `<main>` → `<div>` (no nested main). | B P1-4 (+ axe moderate) |
| **Roadmap** `page.tsx`, `RoadmapList.tsx`, `IslandMap.tsx`, `globals.css` `.island-node` | "Keyingi" + its number in `xp-ink` #9a6a00 (4.75:1). `role="img"` on the goal span. Filter chips + view toggle `min-h-tap`; `.island-node` 44×44. Sticky header + sticky "Darsni davom ettirish" above the tab bar. Island title `line-clamp-2`; the island section has its own label. | B P1-7, P1-8, axe ×2, tap targets |
| **Home** `src/app/home/page.tsx` | Next-lesson title `line-clamp-2`. | B P2-4 |
| **Practice** `page.tsx`, `PracticePicture.tsx` | Visible "1/N" pill next to the eyebrow (was sr-only; same `data-testid`). Card centred vertically on `md:`. Fraction strip 96 → 106 / 112 → 123 px (pies ≈ 68 px as in the mockup). | B P2-7 · C #14 |
| i18n `uz-screens.ts` | Added only: `tutors.askAny`, `tutors.chips`, `subject.start`, `subject.startUnit`, `review.toLessons`. | — |
| e2e `e2e/learn-screens.spec.ts` | New: chips + layout, Subject hero/glyphs/header/Locked CTA, Review action, Roadmap axe serious = 0 + 44 px + sticky bars, practice counter. | — |

## Checks

- `pnpm install --frozen-lockfile` ✔ · `pnpm cf-typegen` ✔ · `pnpm typecheck` ✔ · `pnpm vitest run` ✔ (79 files, 1058 passed, 1 skipped) · `pnpm build` ✔
- e2e (`--workers=1`): `practice`, `progress-screens`, `tabbar`, `flow` → 20/20 ✔; new `learn-screens` → 5/5 ✔.
  The repo pins Playwright 1.56 and this container has a different Chromium build, so I ran them with a local config (not committed) that only adds `launchOptions.executablePath: /opt/pw-browsers/chromium`.

### C's runner (390×844, DPR 1) — px % / 13 px-block %

| Screen | before | after | |
|---|---|---|---|
| Tutors | 35.4 / 48.2 | **29.0 / 38.6** | chips + 260 px stage |
| Done | 28.8 / 40.3 | **24.1 / 37.7** | island base |
| GoalDone | 12.6 / 21.2 | **10.1 / 18.6** | badge under title |
| Streak | 10.2 / 17.7 | **6.0 / 11.4** | |
| Locked | 28.3 / 32.8 | **26.4 / 32.6** | one-line CTA, no ✕ |
| Subject | 40.3 / 46.9 | 42.1 / 49.2 | blue hero ✔; the % rises because the 2-line title makes the hero 20 px taller and ← is gone on the tab root (both on purpose). The 9-unit grid is data. |
| Q / QSel | 6.6 / 6.8 · 6.7 / 7.4 | 6.0 / 6.5 · 6.2 / 7.2 | bigger pies |
| QRight / QWrong | 4.4 / 6.5 · 6.9 / 9.9 | 4.6 / 7.1 · 7.0 / 10.5 | the 1/N pill is not in the mockup (B asked for it) |
| Review (3 seeded misses) | 2.1 / 4.9 | 2.1 / 4.9 | unchanged (the fix is the empty state) |

### B's runner (home, fan-matematika, roadmap, practice, review, tutors × 4 viewports)

- **axe serious on `/roadmap`: 2 → 0** at all 4 viewports. 0 serious anywhere on these screens.
- Tap targets < 44 px: roadmap 11 → 0 (phones), 12 → 1 (tablet: the sidebar logo, `TabShell.tsx`, not mine).
- Truncated text: home 1 → 0, roadmap 1 → 0, fan-matematika (360) 1 → 0. Occluded: fan-matematika (title under the art) 1 → 0.
- axe moderate: review `landmark-*` ×3 → 0, roadmap `landmark-unique` → 0. `/home` still has `page-has-heading-one` (not in this task).
- New "occluded" hits on `/roadmap` (2–3 per viewport): list content scrolling under the new sticky "Davom etish" bar. That is expected; the last row still scrolls above it.

Images (DPR 1, 128-colour PNG): `w3-learn/<Screen>-mock-before-after.png` (C's 11 screens: mockup · before · after) and
`w3-learn/<screen>-<vp>-before-after.png` (B's shots: Tutors 360/820, Subject 360 top/bottom, Roadmap 360 top/bottom,
Review empty 360, Home 360, Practice 820).

## Open issues / notes for the orchestrator

1. **Done direction.** C wrote "title + stats ≈ 80 px lower than the mockup". In C's own PNGs they are ≈ 100 px *higher*. I matched the mockup, so the title is now ≈ 60 px lower than before and ≈ 40 px above the mockup's. The stats are still above the fold at 360×800.
2. **Locked sheet focus ring.** Without the ✕, `BottomSheet` focuses the first button ("SINOV") on open, so headless shots show the `:focus-visible` ring. This is the same case as C #11 (practice Exit): check on a device. The fix would go in `Sheet.tsx`, which I don't own.
3. **Locked CTA wording.** It reads "▶ BOSHLASH". The unit's name is in the play tile right above it and in the `aria-label`. I did not add another caption under the button, because the name would then show 3 times.
4. **Chips are maths-only** ("Kasrni qanday qisqartiraman?", "EKUK nima?", "Foiz nima?", "Uy vazifamni tekshir"). The mockup has physics/English chips. The copy is in `sx.tutors.chips`.
5. `/fan/<other>` keeps its ← (opened from Dunyo). Only the tab root `/fan/matematika` drops it.
6. Not touched (outside ownership): the tablet sidebar logo 200×35 (`TabShell.tsx`), `/home` `<h1>`, `Stats.tsx` `TopicGlyph` (Home still uses its 4 kinds; the Subject glyphs are inline in `SubjectTopics.tsx`).
