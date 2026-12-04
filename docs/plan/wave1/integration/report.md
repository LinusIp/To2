# Integration check — `integration/v5-ui` @ `e3f6938`

Check only. No code was changed, nothing was merged or deployed, and no migration was applied. `MOCK_AI=1` was set throughout, and a local
`.dev.vars` (git-ignored) held only `MOCK_AI=1` with no VoiceLab key, so the app ran in mock mode. The e2e specs stub `/api/tts`, so
there were 0 VoiceLab calls. Run in a cloud container (Linux, headless Chromium 1243 with software WebGL), 2026-12-04.

## Summary

| Step | Result |
|---|---|
| `pnpm install --frozen-lockfile` | ✅ ok |
| `pnpm cf-typegen` (needed first: it writes the worker types tsc reads, `.cloudflare/types`) | ✅ ok |
| `pnpm exec tsc --noEmit` | ✅ 0 errors |
| `pnpm exec vitest run` | ✅ 82 files · **1109 passed / 1 skipped** / 0 failed |
| `pnpm build` | ✅ ok (`/version` → `e3f6938`, `dirty: false`) |
| e2e, all 12 specs, built app (`pnpm start` = vite preview, Pixel 7 375×812) | ❌ **76 passed / 7 failed** of 83. All 7 failed again on a re-run, so none is flaky. |
| └ the 7 failures re-run on the dev server (`pnpm dev`) | 5 pass → **environment only**; **2 still fail** → **real regression (W6)** |

**Net result: one real problem.** The lesson now takes about 2.4× as long to reach its first question (W6 `fix/chalk-relayout`), so both
`a11y.spec.ts › lesson-question` tests time out. The other 5 failures happen only because the specs call dev-only `/dev/*` routes,
and a production build returns 404 for those by design.

### e2e per spec (built app, first run)

| Spec | Pass | Fail |
|---|---|---|
| a11y.spec.ts (axe) | 14 | 2 |
| answers.spec.ts | 5 | 0 |
| flow.spec.ts | 5 | 0 |
| inclusive2.spec.ts | 11 | 0 |
| learn-screens.spec.ts | 5 | 0 |
| practice.spec.ts | 5 | 1 |
| progress-screens.spec.ts | 5 | 0 |
| report.spec.ts | 0 | 3 |
| stage-lesson.spec.ts | 8 | 1 |
| stream.spec.ts | 5 | 0 |
| tabbar.spec.ts | 4 | 0 |
| tower.spec.ts | 9 | 0 |
| **Total** | **76** | **7** |

The repo's `playwright.config.ts` was used through a small wrapper config that was not committed. The wrapper sets `E2E_BASE=http://localhost:4173`, removes
`webServer`, points `executablePath` at the container's Chromium (the pinned Playwright 1.56.1 has no bundled browser here), and
takes a screenshot on failure. Everything else (Pixel 7 at 375×812, timeouts, 1 worker, 0 retries) is the repo config. The first
run used `--trace off`, and the re-run used `--trace on`.

## Failures

### 1–2. `a11y.spec.ts › axe — inclusive mode off › lesson-question` and `… inclusive mode on › lesson-question`: **REAL, W6 `fix/chalk-relayout`**

- Error: `Test timeout of 120000ms exceeded`. `[data-testid="stage-lesson"][data-panel="ask"|"type"]` never appears. When the
  timeout hits, the lesson is still writing (tutor mode "doskaga yozmoqda", progress bar ≈ 40 %).
- It fails on the built app (twice) and on the dev server.
- Bisect, using the same spec on the dev server:

  | Commit | What it contains | `lesson-question` (off) | ready → first question (`/lesson/frac-add-unlike?speed=4`, Pixel 7) |
  |---|---|---|---|
  | `1e7e99d` | base (`chore/focus-core-tutor`) | ✅ 1.7 min | **34.5 s** |
  | `68e79ba` | + W1 `fix/lesson-stage` | ✅ 1.6 min | — |
  | `5346965` | + W1 + W6 `fix/chalk-relayout` | ❌ 2.0 min (timeout) | **82.9 s** |
  | `e3f6938` | integration, built app | ❌ | **80.6 s** |

- Likely cause: W6 raised the chalk size from FONT_PX m 57 to 70 and re-laid out the 19 lessons, which makes the strokes longer. The board waits for
  the tutor's hand before each stroke (see the comment in `stage-lesson.spec.ts`), so the writing now takes longer than the voice
  at `speed=4`. As a result, the first ask panel comes 2.4× later. Even before W6, this test used 1.7 of its 2.0 minutes.
  `stage-lesson.spec.ts` passes because it has a 300 s timeout.
- Decide: is a lesson that is 2.4× slower to its first question acceptable for real learners? It probably matters at speed 1 too:
  check on a phone. Or is it only a test-budget issue, in which case raise this test's timeout the way `stage-lesson` does?
  This report does not decide that.
- Screenshots: `failures/a11y-axe---inclusive-mode-off-lesson-question.png`, `failures/a11y-axe---inclusive-mode-on-lesson-question.png`.

### 3. `practice.spec.ts:88 › 1st miss: an amber hint sheet …, then Takrorlash`: **environment (not wave 1)**
- Error: `SyntaxError: Unexpected token 'N', "Not found" is not valid JSON` at `page.request.get("/dev/reports")`.
- `/dev/reports` returns 404 in a production build unless the request carries `DEV_REPORTS_KEY`
  (`src/app/dev/reports/route.ts`). **It passes on `pnpm dev`.**

### 4–6. `report.spec.ts:43`, `:76`, `:98` (`/dev/reports` …): **environment (not wave 1)**
- Error: the specs expect `200`/`401` and get `404`. The cause is the same `/dev/reports` production gate. The `:98` test's own title says "on the
  dev server". **All 3 pass on `pnpm dev`.**

### 7. `stage-lesson.spec.ts:152 › the stage's handle: write / tutor — and the camera never moves`: **environment (not wave 1)**
- Error: `page.waitForFunction(() => window.__stage)` times out after 30 s, because `/dev/stage` calls `notFound()` when
  `NODE_ENV === "production"` (`src/app/dev/stage/page.tsx`). **It passes on `pnpm dev`** (10 s).

None of these routes or specs were touched by wave 1. Item for the orchestrator: when the release check runs e2e against a build, these 5
tests need the dev server (or `DEV_REPORTS_KEY` plus a dev-stage switch). Otherwise they always fail.

## Screenshots (390×844, DPR 1, mobile, built app, mock mode)

`shoot.mjs` (in this folder) makes them. It sets up a grade-6 guest with Blokbek and seeds the e2e demo learner's progress through
`/api/answer` (Natural sonlar + fraction basics done, so Kasrlar is a long unit at 3/9).

| File | Screen |
|---|---|
| `home.png` | `/home`: the islands, the "Kasrlar · 5-dars" card and "Xatolarni takrorlash" |
| `unit-kasrlar.png` | `/tower/kasrlar`: opens on the current stop. Island pieces: `top, tile-2, tile-3, tile, bottom`, so the 3 middle tiles stack (W2) |
| `unit-kasrlar-bottom.png` | the same screen scrolled to the bottom: tiles down to the bottom piece, no seams visible |
| `lesson-mid-board.png` | `/lesson/frac-add-unlike` about 9 s after writing starts: `1/2 + 1/3 = ?` in chalk |
| `lesson-mid-board-later.png` | the same lesson about 34 s in: fraction bars and the self-correction line in chalk |
| `profile.png` | `/profile` |
| `settings.png` | `/settings` |

No page errors were logged while shooting.

### Things seen in the screenshots (not test failures, for the owner to judge)
- **Lesson tutor row at 390 px:** the "‹ Qayta" chip runs into the right edge of the screen and looks clipped (`lesson-mid-board*.png`,
  also the failure shots at 375 px). Likely W1 `fix/lesson-stage` ("one-line tutor row").
- **Lesson:** the back-facing tutor covers the middle of the board while writing, and there is a large empty white area between the caption
  and the "Bosib gapir" button. The mockups would show whether that is intended.
- **Tab bar:** "Ustoz" and "Profil" use the same person icon (`home.png`, `profile.png`).
- **Profile:** the "Aniq nishon" bar shows 20/20 but does not look completed (it may be a progress counter, not the badge state).

## Reproduce
```bash
pnpm install --frozen-lockfile && pnpm cf-typegen
MOCK_AI=1 pnpm exec tsc --noEmit && MOCK_AI=1 pnpm exec vitest run && MOCK_AI=1 pnpm build
printf 'MOCK_AI=1\n' > .dev.vars && pnpm start --port 4173 --strictPort      # built app
E2E_BASE=http://localhost:4173 pnpm e2e --trace off                            # needs a local Chromium for Playwright 1.56.1
BASE=http://localhost:4173 PW_CHROMIUM=/opt/pw-browsers/chromium node docs/plan/wave1/integration/shoot.mjs
```
