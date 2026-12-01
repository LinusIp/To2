# To2-qa: final re-check (integration `claude/start-3e8a21` @ df2da3c, then 02950d7) — 1 Dec 2026

**Verdict after 02950d7: ready to show and release.** The one blocker (blok3d e2e flake) is fixed.
- tsc: exit 0. vitest: 473/473. Build: green.
- Full e2e: 59 passed + 1 opt-in skip. The single failure, `blok3d` "≤ 2 lines", came from the new fraction word problems in the
  tower round. Fixed in 02950d7: the tower round prefers questions ≤ 56 characters. Afterwards blok3d passed 4/4 in a row, and
  25 sampled tower rounds (250 questions) had 0 questions over 56 characters.
- `flow` "quit mid-quiz": 3/3 alone and green in the full suite (practice fix c19ad17).
- axe (WCAG 2.1 A/AA): 0 violations on 23 screens. No horizontal scroll at 360/390 px with text at 100 % and 150 %. All tap
  targets ≥ 44 px (except the sr-only skip link).
- Tab walk: 0 document loads, 0 white frames (359 frames). ✕ exits and the back button: no reloads. Calm mode: 0 animations.
- Content: 60 fraction choice problems recomputed: all correct, lowest terms, 4 distinct options, exactly one right.
- Baseline (85): about 63 fixed, 11 partly fixed, 8 not fixed, 3 closed by user decision.

Still open (not blockers):
- "Iliq" warm colour (a11y role).
- Qulaylik is still a bit longer than one screen (the green CTA + "Alohida sozlamalar" stay by design).
- Lesson board is empty before start; the lesson title wraps to 2 lines.
- `frac-add-like` mixes in subtraction (existing behaviour).
- A one-off overflow on `/games/memory` at 150 % text that could not be reproduced.

Not checked: real devices, real VoiceLab audio and the AI tutor (mock mode), tablet/desktop layouts, text above 150 %.
