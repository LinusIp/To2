# Wave 2 — app-feel sweep of the shared files (`fix/app-feel-sweep`)

Base: `main` @ `81c3134` (production `1377a3c` + docs). Cloud container (Linux, headless Chromium 1243). `MOCK_AI=1`
throughout (`.dev.vars` = `MOCK_AI=1`, git-ignored), `/api/tts` + `/api/stt` stubbed to 204 in every browser run: **0
VoiceLab calls**. No deploys, no migrations, no new dependencies, no secrets, no `env.KV.put`. Only `fix/app-feel-sweep`
was pushed; no PR.

Screenshots: `docs/plan/wave2/<name>-{before,after}.png`, DPR 1, 128-colour palette. "Before" = a build of `81c3134`
(`pnpm build` + `pnpm start`, port 5190); "after" = a build of this branch (port 5182). DevUi shots come from `pnpm dev`
(the `/dev/*` pages are 404 in a build): base on 5191, branch on 5181. Shot script: a scratch Playwright script (390×844
with touch, 1280×800), guest learner via `POST /api/user`.

## What changed, per item

| # | Item | Change | Files |
|---|---|---|---|
| 1 | Report sheet: one closing affordance + flag title | `BottomSheet` takes `closeButton?: boolean \| "wide"` (default `true`, unchanged). `"wide"` keeps the ✕ only on ≥ 768 px (`max-md:hidden!` — `.v2-exit` is unlayered and sets `display`, so a plain `hidden` would lose), i.e. on the centred dialog where the phone's drag handle is hidden. On phones the sheet closes by the handle area, the backdrop and Esc. `title` is now a `ReactNode`: a string still names the dialog with `aria-label` (unchanged for every other sheet); a node names it with `aria-labelledby` → the `<h2>`. The non-hero layout now honours `closeButton` too (no caller passed `false` without a `hero`, so nothing else changes). `ReportSheet` passes `closeButton="wide"` and a title with the mockup's 40 px `wrong-soft` tile + 22 px `flag` icon (`Report.dc.html`: `#fff3e0` / `#b45f06` = `--color-wrong-soft` / `--color-wrong`). | `src/components/ui/Sheet.tsx`, `src/components/screens/ReportSheet.tsx` |
| 2 | Sheet focus ring | On open the **panel** (`tabIndex=-1`, `outline-none`) takes focus instead of its first button, so a deep-linked / programmatic open (e.g. Locked `?locked=1`) no longer paints the `:focus-visible` ring on "SINOV". Tab → first control, Shift+Tab → last (the existing `trapTab` handles "nothing in the list focused"), Esc closes, focus returns to the opener. The Tab trap now skips controls that aren't rendered (the hidden ✕ of a `"wide"` sheet would otherwise swallow the first Tab). **Re-renders:** `openEdge()` already moved focus only on the false→true edge; the new e2e proves it in the browser: picking a reason re-renders `ReportSheet` (new title node, new footer) and focus stays on the picked tile. | `Sheet.tsx`; test `e2e/app-feel.spec.ts` |
| 3 | One `<h1>`, no nested `<main>` | Probe over 24 routes, before → after: `/home` 0 → 1 (sr-only "Dunyo": the v4 Main mockup has no visible title), `/lesson/*` 0 → 1 (sr-only lesson title, hidden while a full-screen loading / offline / AI-error state with its own h1 covers it), `/onboarding` steps 0 → 1 (`TutorSays heading`: the tutor's question is the h1, same look via `[font:inherit]`; Review's TutorSays is unchanged). Splash (`/` for a new visitor, shown before Welcome, never with it) 0 → 1: the brand word is the h1, same look. Nested `<main>`: `/tutors/ask` and `/parent` 2 → 1. Fix: `src/components/ui/Landmark.tsx` `<Main>` renders `<main>` only when it is not inside one already (a context set by the chrome's `<Main>` in TabShell), otherwise a `<div>` with the same props. Used by TabShell, `StepFrame`, `StateScreen`, the system screens, practice `Finish`, Onboarding Ready, PlacementQuiz, Start, `/tutors/ask`, `/parent`. All 4 tab screens and every other route now have exactly one h1 and one main (`docs` below). | `Landmark.tsx` (new), `TabShell.tsx`, `Frame.tsx`, `System.tsx`, `Finish.tsx`, `Onboarding.tsx`, `PlacementQuiz.tsx`, `Start.tsx`, `home/page.tsx`, `StageLesson.tsx`, `tutors/ask/page.tsx`, `parent/page.tsx` |
| 4 | Strings | The 3 user-facing "o‘yin" strings: welcome text "— o‘yin kabi, o‘zbek tilida" → "— qiziqarli, o‘zbek tilida"; Blokbek's style "Har bir misolni o‘yinga aylantiradi" → "Har bir misolni blokma-blok quradi" (his "block by block" style from CLAUDE.md §6); Qulaylik motor preset "vaqtsiz o‘yinlar" → "vaqtsiz mashqlar". `worldsLabel` deleted (no reader). Also the DevUi sample switch "Vaqtsiz o‘yinlar" → "Vaqtsiz mashqlar". Left on purpose: code comments that record history (`Hud.tsx`, `icons.tsx` BlocksIcon), the safety filter's "o'yin o'yna" (off-topic detector), "o‘yinchi" in maths word problems. | `src/i18n/uz-screens.ts`, `src/i18n/uz-ui.ts`, `DevUi.tsx` |
| 5 | App feel (`globals.css`) | `body { user-select: none }` (+ `-webkit-`), and `input, textarea, [contenteditable]:not([contenteditable="false"])` set back to `user-select: text`. The page slide (`.page-in`, 16 px from the right) sat in TabShell's `<main>` with nothing clipping it, so the document could get wider than the screen for 200 ms. New `.page-clip { overflow-x: clip }` on that `<main>`: `clip` (not `hidden`) makes no scroll container, so the sticky headers / footers inside pages keep sticking to the viewport (checked: Subject, Settings, Roadmap headers; e2e `learn-screens` sticky checks pass). Routes without chrome don't animate. Both rules survive the production CSS fallback (`scripts/css-fallback.mjs`), checked in the built CSS. | `src/app/globals.css`, `TabShell.tsx` |
| 6 | Tab icons / logo | No existing art fit (the `hero` and `user` icons were the same path, and the v4 mockups themselves draw the person for both tabs), so a new `tutor` icon in the v4 style (24 grid, round 2.6 stroke): a person in front of a chalkboard. Ustoz uses it; Profil keeps the person. Sidebar logo link: 200×35 → a 44 px tall tap target (`min-h-tap`, flex-centred, `ui-ring`); the wordmark itself stays 34 px so it fits the 232 px sidebar. | `src/components/ui/icons.tsx`, `TabShell.tsx` |
| 7 | Redirects | `next.config.ts` `redirects()` (vinext supports them): `/towns` → `/fan/matematika`, `/games/:path*` (incl. `/games`) → `/home`, both **307** from the server (temporary, so nothing caches them for ever; never 4xx). Client-side navigations follow them too (checked: the town screen's back link to `/towns` lands on `/fan/matematika`). The two pages that are now unreachable are deleted: `src/app/games/[[...rest]]/page.tsx` (the client `router.replace`) and `src/app/towns/page.tsx`. Next.js passes the query string through (`/games/speed?skill=x` → `/home?skill=x`), which is harmless; the tabbar e2e now allows it. | `next.config.ts`, 2 pages removed, `e2e/tabbar.spec.ts` |
| 8 | DevUi `PathNode` | The island scene shows done · now · chest · next · **locked (orange, next-locked)** · **later**; a new labelled strip shows every v5 state once: done, now, next (open), locked · next-locked, later, boss (locked), **boss open**, chest, chest open. The section note explains `lockTier` next/later. Two sample links `/towns` → `/fan/matematika`. | `src/app/dev/ui/DevUi.tsx` |
| 9 | Docs | `docs/interfaces.md:177` → "image x 55 … 910 (`PHONE_FRAME`)"; `:224` FONT_PX s 44 / m 70 / l 96 (m ≈ 15.1 px on a 390 phone, per W6); `:389` and `docs/interfaces-v4.md:194–195` slate `560,391 432×227` and side calculations `y < 391`. | `docs/interfaces.md`, `docs/interfaces-v4.md` |
| 10 | `cachedExists()` R2 → D1 | Same order as `audioCache.ts` reads: when `env.AUDIO` is bound, an R2 **HEAD** first (no body download); a miss or an R2 error falls through to D1 `kv_store`, then the old KV. No binding (production today): straight to D1, as before. Takes an optional `env` (default `getEnv()`) for the test. 6 unit tests: no binding, R2 hit skips D1, D1-only entry found with R2 bound (the "paid before R2" case), R2 down → D1, D1 down → KV, default env. | `src/lib/server/exists.ts`, `src/lib/server/exists.test.ts` (new) |
| 11 | Release check, `/dev/*` specs | `e2e/devRoutes.ts`: `hasDevRoutes()` probes `GET /dev/ui` once per worker (404 on a production build; `E2E_DEV_ROUTES=1/0` forces it). The 4 tests that need `/dev/*` (`report.spec` ×3, `stage-lesson` "stage's handle") are tagged **`@dev`** and `test.skip` themselves on a build with the reason. `practice.spec` "1st miss …" (also `@dev`) keeps running on a build and only skips its `/dev/reports` read-back, with a test annotation. `docs/HANDOFF.md` §2: the release check runs the full suite on the built app (`@dev` ones show as skipped, so any failure is real), then `pnpm e2e --grep @dev` on the mock dev server. | `e2e/devRoutes.ts` (new), `e2e/report.spec.ts`, `e2e/stage-lesson.spec.ts`, `e2e/practice.spec.ts`, `docs/HANDOFF.md` |
| 12 | Lesson empty area at 390×844 | **Not changed — intended.** There is no v5 lesson mockup (`docs/design/buddy-design-v5/` only has the island). The v4 mockups `LessonWrite.dc.html` / `LessonAsk.dc.html` have the same white panel with the same gap between the caption and "Bosib gapir": it is the slot the answer tiles fill when the tutor asks (5 / 6 / 12), so the panel, the mic and the stage never jump between talking and asking. The only ways to remove it would move the mic up (worse thumb reach, and it would jump down when tiles appear) or make the stage taller (= the camera framing, decided earlier). See `lesson-gap-vs-mockup.png`. | — |
| 13 | Profile "Aniq nishon" 20/20 not looking done | `AchievementRow` gave a finished badge only `opacity: 1` instead of `0.9`. Now a badge that is unlocked **or** at its goal (the server unlocks it on the next activity) gets a green ✓ on the medal (the done-stop badge look), a green "✓ Olingan" chip instead of "20/20" (the unused `sx.ach.unlocked` string) and a full green bar; the row's accessible name adds ", olingan". Same component on Profile and Yutuqlar, so every finished badge looks the same. | `src/components/screens/AchievementList.tsx` |

New e2e: `e2e/app-feel.spec.ts` (7 tests): the report sheet on a phone (flag in the heading, no ✕, focus on the panel
with no ring, Tab reaches the tiles, focus kept across the re-render, Esc closes and returns focus) and on 1280 px (✕
visible and closes it), the Locked deep link (no ring), one h1 + one main on 15 routes, `user-select`, no sideways
scroll during tab transitions, distinct Ustoz / Profil icons + the 44 px logo target, a finished badge. Plus a
server-3xx test for `/towns` / `/games/*` in `tabbar.spec.ts`.

## Before / after

| Item | Before | After |
|---|---|---|
| 1 Report sheet, 390 | `report-390-before.png` (✕ + no flag) | `report-390-after.png` (flag tile, no ✕) |
| 1 Report dialog, 1280 | `report-1280-before.png` | `report-1280-after.png` (flag tile, ✕ kept) |
| 2 Locked sheet via `?locked=1`, 390 | `locked-sheet-390-before.png` (ring on SINOV) | `locked-sheet-390-after.png` (no ring) |
| 2 Practice exit opened by a tap, 390 | `practice-exit-390-before.png` | `practice-exit-390-after.png` (no ring either way after a real tap; the ring showed after programmatic opens) |
| 6 Tab bar 390 / sidebar 1280 | `tabs-tutors-{390,1280}-before.png` (same person icon) | `tabs-tutors-{390,1280}-after.png` (Ustoz = person at a board) |
| 8 DevUi PathNode | `devui-pathnode-before.png` | `devui-pathnode-after.png` |
| 12 Lesson gap | `lesson-390-before.png`, `lesson-ask-390-before.png` | `lesson-390-after.png`, `lesson-ask-390-after.png`, `lesson-gap-vs-mockup.png` (v4 mockup vs app) |
| 13 Profile badges, 390 | `profile-badge-390-before.png` (20/20, gold bar) | `profile-badge-390-after.png` (✓, Olingan, green bar) |
| 13 Yutuqlar | `rewards-390-before.png` | `rewards-390-after.png` |

Items 3, 5, 7, 9, 10, 11 have no visual change (`/home`'s h1 is screen-reader only), so they are covered by the probe
below and the tests.

### Headings / landmarks probe (built app, guest grade 6, 390×844)

| Route | h1 before → after | `<main>` before → after |
|---|---|---|
| `/home` (also `/` for a learner) | 0 → 1 | 1 → 1 |
| `/lesson/frac-add-unlike` | 0 → 1 | 1 → 1 |
| `/onboarding` (tutor step) | 0 → 1 | 1 → 1 |
| `/tutors/ask` | 1 → 1 | **2 (nested)** → 1 |
| `/parent` | 1 → 1 | **2 (nested)** → 1 |
| `/fan/matematika`, `/fan/fizika`, `/tutors`, `/profile`, `/settings`, `/qulaylik`, `/rewards`, `/progress`, `/review`, `/roadmap`, `/map`, `/tower/kasrlar`, `/practice/…`, `/all-done`, `/maxfiylik`, `/teacher`, `/diagnostic`, `/town/matematika` | 1 → 1 | 1 → 1 |

Redirects, built app: `/towns` 200 → **307** `/fan/matematika`; `/games`, `/games/blok-minorasi`, `/games/x/y` 200 → **307** `/home`.

## Checks

All in this cloud container, mock mode, TTS/STT stubbed, Playwright 1.56 with the preinstalled Chromium 1243 through a
scratch config that only adds `launchOptions.executablePath` (not committed, as in wave 1).

| Check | Result |
|---|---|
| `pnpm exec tsc --noEmit` | ✅ 0 errors |
| `pnpm exec vitest run` | ✅ 84 files, 1119 passed / 1 skipped (+6: `exists.test.ts`) |
| `pnpm build` | ✅ (the new rules — `.page-clip`, `user-select`, `max-md:hidden!`, the badge / flag utilities — checked in the built CSS after `css-fallback.mjs`) |
| Full e2e, **built app** (`pnpm start`, 1 worker) | ✅ **87 passed, 4 skipped, 0 failed** (17.1 min, 91 tests). The 4 skipped are the `@dev` ones, each with the reason; `practice` "1st miss" ran and only skipped its `/dev/reports` read-back. Before this branch the same run was 78 / 83 with the 5 `/dev/*` failures (lesson-pace report). New: `app-feel` 7/7, `tabbar` server-3xx test. |
| `@dev` specs on **`pnpm dev`** (`--grep @dev`, 1 worker) | ✅ **5 / 5 passed** (practice 89, report 44 / 78 / 101, stage-lesson 153) |
| Re-run after the last commit (Splash h1), rebuilt app: `a11y`, `app-feel`, `tabbar` | ✅ 28 / 28 |
| Lesson pace (`docs/plan/wave1/lesson-pace/time-first-question.mjs`, `frac-add-unlike` speed 4, built apps, same container) | base `81c3134` **65.6 s**, chalk-to-hand median 5 / p95 39 px · this branch **65.1 s**, median 5 / p95 36 px → no regression (lesson-pace: 64.9–65.3 s). Tutor row / Qayta chip: `stage-lesson` e2e (one-line row at 390 / 100 %, no overflow at 360 / 150 %) passes. |
| VoiceLab | 0 calls (mock; `/api/tts` + `/api/stt` → 204) |

## Skipped / left open

- **Item 12** not changed (intended, see above). If the owner still wants it tighter, it needs a design decision
  (smaller panel = taller stage = camera framing, or the mic moving between states).
- The onboarding steps after the first and Welcome were checked in code only (each step either passes `TutorSays
  heading` or has its own h1: Reminder, Ready, the placement quiz; Welcome has its h1); the probe rendered the first step.
- The Offline / Update overlays (`SystemOverlay`, outside the chrome) still render their own `<main>` next to the
  page's when they show: two sibling mains while an overlay covers the app (not nested). Making them dialogs is an a11y
  role decision.
- `src/lib/ai/prompts/tutor.uz.ts:204` still tells the LLM `y < 430` for side calculations (W6 item 6, To2-ai-tutor's
  file, out of this sweep).
- `TownScreen.tsx` still links back to `/towns`; it now redirects to `/fan/matematika` (fine, but the link could point
  there directly; Learning path's file).
- Not checked on a real device / the Capacitor WebView (the `user-select` and `overflow-x: clip` behaviour was checked
  in headless Chromium only; Android WebView ≥ 90 supports both).
