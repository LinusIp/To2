# Wave 1 · W1 — lesson stage (`fix/lesson-stage`)

Base: `origin/chore/focus-core-tutor` @ `1e7e99d`. Mock AI only (`.dev.vars` = `MOCK_AI=1`); `/api/tts` + `/api/stt`
stubbed to 204 in every browser run; no deploys, no remote `wrangler`, no migrations, no new dependencies.
Inputs: C's mockup diff (`docs/plan/mockup-diff.md` §c "Lesson stage", fixes #1, #2, #11) and B's UI audit (P2-7).

## What changed

| # | Task | Change | Files |
|---|---|---|---|
| 1 | Tighter **fixed** framing | The phone view now shows image x 55 … 910 (was 0 … 941), top still at y 230. Board 62 % → **67.7 %** of the stage width at 390 px, tutor ≈ 290 px tall in the left foreground (was ≈ 265 px). Still one fixed camera: depends on the width only, no moves. x 55 is the furthest right the frame can start without the reading spot (`frontSpot`, which pushes the tutor left of low chalk) ever cutting him at the left edge — swept over all 250 steps of the 19 bundled lessons (a frame at x 100 cut him on 134–177 of them). | `src/components/stage/geometry.ts` (`PHONE_FRAME`, `restView`) |
| 2 | Chalk size | **Partly done — see "Could not do".** With the camera alone a normal (`m`) digit goes from ≈ 11.2 px to ≈ **12.3 px** (main column) and 12.5 → 13.8 px (side column) at 390 px. `s` 7.1 → 7.8 px, `l` 15.3 → 16.8 px. | camera only |
| 3 | `TutorRow` on one line | No `flex-wrap` at 100 % text; the mode label is `min-w-0 flex-1` and clamps to 2 lines ("doskaga / yozmoqda"), so **Xabar + Qayta stay on row 1**. Under `html[data-text]` (125 / 150 %) the row wraps again and the label is shown in full (QA M1 kept). | `src/components/lesson/stage/panels.tsx`, `lesson.css` |
| 4 | Sheet chrome | **LessonExit:** `closeButton={false}` — the ✕ is gone; "Davom etish" (+ handle on phones, Esc, backdrop) closes it, like the practice exit already does. **Report: not done** — see below. | `src/components/lesson/stage/StageLesson.tsx` |
| 5 | Tablet dead gap | 768–1023 px: `--lesson-stage-h: max(63dvh, 100dvh − 360px)`. At 820×1180 the stage grows 743 → 820 px (bigger board) and the panel is just tall enough for row + caption + tiles + talk bar. The box is still constant, so the fixed camera never moves. | `src/components/lesson/stage/lesson.css` |

Tests added / changed
- `geometry.test.ts`: the phone framing test follows `PHONE_FRAME.x1`; new: board ≥ 2/3 of the width, tutor 280–330 px,
  front spot left of the board, every board column (incl. the right edge) has a write spot on the wall and in frame, and
  the right edge stays within `WRITE_REACH`; new: an `m` digit is ≥ 12 px (main column) / ≥ 13.5 px (side column) on screen.
- `tutorChalk.test.ts`: at every step of every bundled lesson the reading spot keeps the tutor's body (± 100 image px)
  inside the new frame (on top of the existing "never covers chalk" check).
- `e2e/stage-lesson.spec.ts`: the exit sheet has no ✕; new test: tutor row on one line at 390 px / 100 % (Xabar + Qayta
  beside the face, label ≤ 2 lines) and nothing past the panel edge / no sideways scroll at 360 px / 150 %.

## Check results

RESULTS_PLACEHOLDER

## Before / after (C's runner, 390×844, DPR 1)

DIFF_PLACEHOLDER

## Could not do (needs an owner / another session)

1. **Chalk ≥ 15 px.** The size map is `FONT_PX` in `src/lib/board/model.ts` (not in `write.ts` / `boardSurface.ts`), outside
   W1's files. I tried it locally and reverted: the 19 bundled lesson scripts (`src/data/lessons/*.json`) place every line
   by hand for today's sizes, so even **+3 %** (m 57 → 59) breaks `lessons.test.ts` ("nothing overlaps", "the answer is
   circled", slate stays free) for 5+ lessons, and `{ s: 44, m: 70, l: 96 }` (what ≥ 15 px needs with this framing) breaks
   all 19 plus 3 auto-layout tests. The camera can't make up the rest without losing the tutor beside the board
   (`m` = 15 px needs k ≈ 0.55 → the visible image is ≈ 700 px wide, the board 579 px). Proposal for the owner:
   raise `FONT_PX` to ≈ `{ s: 43, m: 68, l: 93 }` **together with** a re-layout of the 19 lessons (To2-learning-content,
   or an auto-pass of `mainLayouter` over the bundled scripts at load) and re-run `lessons.test.ts` / `layout.test.ts`.
2. **Report sheet: one closing affordance + the flag icon.** Both live in the shared `src/components/ui/Sheet.tsx`
   header (the non-hero layout always draws the ✕ and takes the title as a string), which is outside W1's files; my edit
   there was refused, so `ReportSheet.tsx` is unchanged. The patch, ready for whoever owns `Sheet.tsx` (additive,
   default behaviour unchanged):

SHEET_PATCH

   (`"wide"` keeps the ✕ on ≥ 768 px, where the phone handle is hidden, so a centred dialog is never left without a
   visible close.)
3. `docs/interfaces.md:177` still says "the painting fills the width from image x 0" — out of W1's files; it should read
   "image x 55 … 910 (`PHONE_FRAME`)".
