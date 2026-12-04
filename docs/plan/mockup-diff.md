# Gate 3 · Agent C — mockup fidelity diff (chore/focus-core-tutor @ 1e7e99d)

**Summary (10 lines)**
1. I diffed **44 of the 45 non-game v4 mockups (Flow skipped) + the 4 states of the v5 Darslar island** against the app at 390×844 DPR 1, guest "Aziz", grade 6, tutor Ziyo (the mockups draw Ziyo). `MOCK_AI=1` (`/api/health` → `mock:true`), `/api/tts` + `/api/stt` stubbed to 204: 37 TTS + 2 STT requests were stubbed and none reached VoiceLab.
2. **No missing screens.** Every mockup has a route or state (6 system/sheet states are only reachable on demand, so I shot them via `/dev/screens` and practice `?demo=`). `Flow` (an interactive prototype of states that are diffed one by one) and the 6 games screens were skipped.
3. Verdicts (48 shots): **13 match · 20 close · 15 off · 0 missing**. 12 of the 15 "off" are in two places: the **lesson stage** (7 states) and the **unit path** (v4 `Path` + the 4 v5 island states). The other 3 are Subject, Done and Tutors.
4. The forms (onboarding, practice Q/QSel/QRight/QWrong, review, parent, settings, system screens) are close to the mockup: 2–14 % of pixels and 5–22 % of 13 px blocks differ. Most of that is data, copy and art pose, not layout.
5. **Lesson (biggest gap):** the camera shows the classroom wider than the mockup, so the board is smaller. Chalk on the board is **≈ 10 px tall vs ≈ 15–18 px** in the mockup, so it is hard to read on a phone. The tutor stands in the middle, not in the left foreground.
6. **Lesson panel:** at 390 px and 100 % text, `TutorRow` wraps "Xabar · Qayta" onto a second line. That pushes the caption ≈ 24 px down on every lesson state. The mockup keeps them on one line.
7. **Unit path:** the app's ground (stacked `meadow-island.webp`, small castle on top) matches neither the v4 `Path` mockup nor v5. v5 needs the big `island.webp` ground, a callout instead of the full-body tutor, orange "next-locked" stops, a streak chip and a temple tile. **Four of the five fixes depend on the owner's 5 open questions** (costs per option in §d).
8. Smaller composition gaps: **Tutors** has no "Istalgan savolni ber" question chips and its stage is 372 px tall. **Done** has no island base, and its tutor is 290 px, which pushes the stats ≈ 80 px down. The **Locked** sheet's green CTA wraps to 2 lines. The **Subject** hero is teal with a white bar, not blue with gold (plus B's P1-1 title cut).
9. **Intentional deviations, do not "fix":** 4 tabs (no O'yinlar) · darker text tokens for WCAG (`cta`, `xp-ink`, `streak-ink`, `tab-ink`) · copy without games · no "Menda hisob bor" (guest-only) · an extra "Maxfiylik" link.
10. Top 5 in §e. In short: answer the v5 questions, then rebuild the path ground (this also removes B's P0-1); re-frame the lesson board; keep the lesson tutor row on one line; fix the Tutors and finish-screen composition; tidy the Subject hero and Locked CTA.

Files: `docs/plan/mockup-diff/<screen>-mock.png`, `-app.png`, `-diff.png`. In the diff images, red = pixel differs by more than 40/255 on some channel; orange grid = a 13×13 block whose mean colour moved by more than 24. Also there: `results.json` (all numbers and lesson-run log), `run-meta.json`, and the runner `run.mjs` (re-run after fixes: header of the file). `AIError-lesson-app.png` is the real in-lesson "didn't hear" screen after a stubbed STT, for reference.

---

## (b) Mockup → route/state → diff → verdict

**px %** = share of pixels that differ (tolerance 40/255). **blk %** = share of 13×13 blocks whose mean colour moved by more than 24/255 (less sensitive to anti-aliasing; closer to "layout moved").
Verdict (human read, not the %): **match** = only data, copy or art noise · **close** = same layout, small spacing, size or art drift · **off** = composition or layout differs in a way the learner sees · **missing** = no route.

| Mockup | App route / state | px % | blk % | Verdict |
|---|---|---|---|---|
| Splash | `/?splash=hold` (new visitor) | 13.7 | 17.9 | close (half-body Ziyo, bigger) |
| Welcome | `/` (new visitor, Welcome phase) | 39.8 | 51.9 | close (hero art: big half-body Ziyo vs small full-body; no "Menda hisob bor") |
| OnbTutor | `/onboarding?s=tutor` (new) | 11.6 | 10.9 | close |
| OnbGrade | `/onboarding?s=grade` (new) | 11.3 | 10.5 | close |
| OnbPlacement | `/onboarding?s=placement` | 4.2 | 8.1 | match |
| OnbPlacementQ | `/onboarding?s=test` | 17.6 | 21.5 | close (Q1 is typed + keypad; the mockup shows Q3, choices + picture) |
| OnbGoal | `/onboarding?s=goal` | 9.9 | 14.9 | close |
| OnbReminder | `/onboarding?s=reminder` | 7.5 | 13.6 | close |
| OnbProfile | `/onboarding?s=profile` | 8.8 | 16.9 | close |
| OnbReady | `/onboarding?s=ready` | 16.7 | 24.2 | close (data: no "strong" row without the test) |
| Main | `/home` | 8.8 | 15.3 | match (data: 0 streak/XP) |
| Subject | `/fan/matematika` | 40.3 | 46.9 | off (hero tone + bar, title cut, 9-unit grid) |
| Locked | `/fan/matematika?locked=1` | 28.3 | 32.8 | close (CTA wraps, extra ✕) |
| Path | `/tower/kasrlar` | 68.2 | 79.5 | off (ground art; superseded by v5) |
| Loading | `/dev/screens?s=Loading` (= the lesson's loader) | 76.0 | 79.3 | match (the % is the blurred photo behind: room vs `class_ziyo`) |
| LessonIntro | `/lesson/nat-mul?speed=4`, step 1 | 52.0 | 64.6 | off (stage framing) |
| LessonWrite | same, `tutor-mode` = "doskaga yozmoqda" | 47.0 | 60.7 | off (stage framing, chalk size) |
| LessonAsk | same, step 3 tiles 15 / 20 / 25 | 46.1 | 57.6 | off (stage) · panel close |
| LessonListen | same, step 8, mic held (fake device) | 46.3 | 55.8 | off (stage) · panel match |
| LessonType | same, step 3, keyboard button | 54.3 | 61.8 | off (stage) · panel close |
| LessonHint | same, step 3, picked "15" | 50.4 | 64.6 | off (stage) · sheet match |
| LessonRight | same, step 3, typed "20" | 38.4 | 53.8 | off (stage) · sheet match |
| LessonExit | same, ✕ while writing | 34.0 | 50.2 | close (sheet; extra ✕) |
| Report | same, "Xabar" while writing | 35.0 | 45.7 | close (sheet; no flag icon, ✕ added) |
| Q | `/practice/frac-add-like?demo=q` | 6.6 | 6.8 | match |
| QSel | `?demo=sel` | 6.7 | 7.4 | match |
| QRight | `?demo=right` | 4.4 | 6.5 | match |
| QWrong | `?demo=wrong` | 6.9 | 9.9 | match (+ "Darsni qayta ko'rish" link) |
| Exit | `?demo=exit` | 11.2 | 18.2 | close (focus ring on the primary button, sheet handle) |
| Done | `?demo=done` | 28.8 | 40.3 | off (no island base, tutor 290 px, stats ≈ 80 px lower) |
| GoalDone | `?demo=goal` | 12.6 | 21.3 | close (badge card sits at the footer) |
| Streak | `?demo=streak` | 10.2 | 17.7 | close (week card higher, + "Rekord") |
| Review | `/review` (3 seeded misses) | 2.1 | 4.9 | match |
| Achievements | `/rewards` | 9.0 | 16.1 | close (4 badges: the game badges are gone, on purpose) |
| Profile | `/profile` | 12.6 | 22.6 | close (filled avatar, content ≈ 35 px lower) |
| Settings | `/settings` | 8.1 | 15.0 | close (rows shorter, + Boshqa qulayliklar / SINF) |
| ParentPin | `/parent` (no PIN yet → "Yangi … PIN") | 6.6 | 7.4 | close (keypad 276 px wide vs ≈ 340) |
| ParentDash | `/parent?demo=1` | 7.6 | 14.7 | match |
| Tutors | `/tutors` | 35.4 | 48.2 | off (no question chips, 372 px stage) |
| AskTutor | `/tutors/ask?q=6/8 ni qanday qisqartiraman?` | 7.5 | 11.9 | match (mock-mode reply text) |
| AllDone | `/all-done` | 9.1 | 15.2 | match (buttons now Review / Darslar, on purpose) |
| Offline | `/dev/screens?s=Offline` (= SystemOverlay) | 3.2 | 5.9 | match |
| AIError | `/dev/screens?s=AIError` (= in-lesson, see `AIError-lesson-app.png`) | 8.3 | 13.9 | match |
| Update | `/dev/screens?s=Update` (= SystemOverlay) | 11.3 | 15.0 | close (half-body art) |
| v5 island · first | `/tower/natural-sonlar` (grade 5, nothing mastered) | 72.7 | 80.6 | off (not built yet) |
| v5 island · progress | same, 3 lessons mastered (seeded) | 74.9 | 82.3 | off |
| v5 island · complete | same, 6 mastered | 66.2 | 75.6 | off |
| v5 island · locked | same, 3 mastered, tap on "5-dars" | 71.5 | 79.4 | off |
| Flow | — (interactive prototype of Q → QRight/QWrong → Done → Streak) | — | — | not diffed: its `{{templates}}` need the claude.ai runtime, and every state it shows is diffed above |
| Bus, Cards, GameWin, Games, Race, Tower | — | — | — | skipped: games screens (Tower is "Blok minorasi" on the games page, not the unit path) |

---

## (c) Per-screen findings

Reference B's audit (`origin/docs/plan-ui-audit:docs/plan/ui-audit.md`) by id; not repeated here.

### Lesson stage — LessonIntro · Write · Ask · Listen · Type · Hint · Right · Exit · Report
- **Framing.** The mockup's board fills ≈ 2/3 of the stage width from y ≈ 120 to 380, and the tutor stands in the left foreground, about 300 px tall. The app's fixed view (`restView`) shows more room: the board is a smaller rectangle in the upper middle, and the tutor stands mid-stage. Chalk glyphs are ≈ 10 px tall vs ≈ 15–18 px in the mockup (`4 · 5 = ?`, the cube rows). The 3×3 blocks on the right of the board are barely legible. → `src/components/stage/geometry.ts` (`restView`), `src/components/stage/ClassroomStage.tsx`, the chalk size map in `src/components/stage/write.ts` / `boardSurface.ts`. The owner decided on a **fixed** camera (1 Dec, `ClassroomStage.tsx:11`). That decision is about not moving; a tighter fixed framing is still possible, but confirm with the owner.
- **Panel header wraps.** `TutorRow` (`src/components/lesson/stage/panels.tsx:17`, `flex-wrap`) drops "Xabar" + "Qayta" onto a second line at 390 px / 100 % text, so the caption starts ≈ 24 px lower than in the mockup. The wrap was added on purpose for 360 px at 150 % text (QA M1). The mockup fits it on one line because the mode text breaks into 2 lines ("doskaga / yozmoqda").
- **Caption.** The karaoke fade (faint, unspoken words) shows in the mockup. In the app it was mostly all-ink, because TTS is stubbed (captions-only clock at `speed=4`): not a finding, just a limit of the run.
- **Type.** The app shows the caption *and* the input with the prompt as placeholder (`4 · 5 =`). The mockup shows the question line, the input and a green YUBORISH. The app's YUBORISH is grey until there is a value, which is correct.
- **Right.** "+5 XP · 1 ta ketma-ket" vs "+10 XP · 3 ta" is data (the answer came after a hint). The sheet matches.
- **Exit / Report sheets.** Both add a ✕ that the mockup does not have. Report has no flag icon before "Nima noto'g'ri?". The rest matches (tiles, ovozli izoh, button tones).

### Unit path — Path (v4) and the v5 island (first · progress · complete · locked)
- The v4 `Path` mockup is flat voxel meadow + small castle island. The app is stacked, enlarged `meadow-island.webp` + small castle, opened scrolled to the current stop. v5 replaces both, so I compare against v5.
- vs v5: **ground** (one `island.webp` ≈ 580 px wide with the temple) · **callout** beside the current stop (face + "HOZIRGI DARS" + "+40 XP" + 2-line title) instead of the full-body tutor + one-line bubble cut at 118 px (B P1-6) · **stop looks**: the app shows the next stop as grey lock and later ones in a mix of grey lock / brown star, while v5 shows next = orange lock, later = brown star, done = gold star + green ✓ badge (the app has gold + check) · **streak chip** missing in the header · **temple tile** missing · gold bar 70 px vs 50 px.
- **Not in v5 and not among its open questions:** the app puts a **reward chest** after every 4 lessons (`CHEST_EVERY`, `PathScreen.tsx:32`). On `natural-sonlar` it sits between stops 4 and 5. v5 has no chest. That needs an owner call too (keep it on the island road / drop it).
- Locked toast: the app says "Avval «Natural sonlarni bo'lish» darsini tugating" (one line). v5 says "Avval 4-darsni tugating" with the title under it (open question 2).
- → `src/components/tower/PathScreen.tsx`, `src/components/ui/v4/Voxel.tsx` (`PathNode`), `src/lib/learning/tower.ts` (`buildTower` states), `src/components/ui/Toast.tsx`, `src/lib/learning/access.ts` (`lockReason`).

### Subject / Locked (`src/app/fan/[subjectId]/SubjectTopics.tsx`)
- Hero card: the mockup is brand blue with a gold progress bar and 2 gold stars. The app is teal (`unitTone`) with a white bar, and the title is cut ("Bo'linish va EKU…", B P1-1).
- Grid: the mockup shows 3 tiles (Foizlar open, 2 grey locked). The app shows all 9 units in 5 colours, with only Ifodalar locked for this learner. This is data, but with 9 bright tiles the hero no longer stands out.
- Locked sheet: the green CTA "▶ MANFIY SONLAR" wraps to 2 lines (the mockup's "▶ FOIZLAR" is short), and there is a ✕ the mockup lacks.

### Tutors (`src/app/tutors/page.tsx`)
- The mockup has a 240 px hero, then **"Istalgan savolni ber" with 4 question chips**, then 3 small tutor cards, then the CTA. The app has a 372 px stage with a speech bubble and **no chips**, so the tutor cards sit just above the CTA. This is the place for B's P2-8 suggestions, which the mockup puts on Tutors, not on `/tutors/ask`. It also relieves B's P2-5 (the CTA covering the cards).

### Finish screens (`src/components/practice/Finish.tsx`)
- **Done:** the mockup has Ziyo cheering, 220 px, on a 250 px island base (`MEADOW`), with title, text and stats above the fold. The app has `cheer_half` at 290 px (l.46) and no base, so everything sits ≈ 80 px lower. The gold title uses `xp-ink` (on purpose, contrast).
- **GoalDone:** the mockup's badge card sits right under the title. The app's card drops to just above the buttons, leaving a gap in the middle.
- **Streak:** the app puts the week card higher and adds "Rekord: 9 kun". The number is `streak-ink` (on purpose). Fine.

### Onboarding (`src/components/screens/Onboarding.tsx`, `Frame.tsx`, `src/components/ui/v4` `OptionRow`)
- Consistent small drift: the content starts ≈ 10–13 px higher than the mockup, and the option rows are ≈ 4–6 px shorter (OnbGoal, OnbGrade). Colours, radii and edges match.
- OnbProfile adds a "Maxfiylik" link (fine). OnbPlacementQ starts on a typed question, so you see the keypad, not choices; the choice layout was not reached in this run.
- OnbReady: the path rows come from the roadmap. Without the test there is no "Kuchli tomoning" row, and "Natural sonlar" (a grade-5 unit) is listed as "3-haftada" after a grade-6 unit. That reads oddly, but it is a content/order question for To2-plans, not a layout issue.

### Profile / Settings / Parent
- Profile (`src/app/profile/page.tsx:63`): the avatar is a filled brand circle (88 px). The mockup draws it outlined in `brand-soft` with a brand letter. Content sits ≈ 35 px lower than the mockup.
- Settings: rows are ≈ 8–10 px shorter. "Vaqtsiz o'yinlar" is gone (on purpose); "Boshqa qulayliklar" and SINF are added. See B's P2-6 for grouping.
- ParentPin (`src/app/parent/page.tsx:124`): the keypad is `max-w-[276px]`, with keys ≈ 80 px wide. The mockup uses the full width (≈ 340 px, keys ≈ 100 px) and sits ≈ 70 px higher. The app shot is the *set-PIN* state ("Yangi 4 xonali PIN o'ylab toping"), because the guest has no PIN yet.
- ParentDash: matches. The data differs (Harakat vs Tezlik/Ingliz tili rows).

### Practice Q-family, Review, System screens
- Q · QSel · QRight · QWrong: match. Small things: the pie picture is ≈ 10 % smaller, and the progress bar is empty on question 1 (the demo state; the mockup is mid-quiz). The praise copy rotates ("To'ppa-to'g'ri!" vs "Barakalla!").
- Exit: the "DAVOM ETISH" button shows the 3 px focus ring because the sheet focuses it on open. After a real tap, `:focus-visible` would not normally show it, so check this on a device before changing anything. The app also has a sheet handle.
- Review, AllDone, Offline, AIError: match. Offline's globe disc is 124 px vs ≈ 150 px. AllDone and Offline copy no longer mentions games (on purpose).
- Splash, Welcome, Update: the mockup draws the **full-body** wave pose (small). The app uses `wave_half`, bigger. This is an art-direction choice, not a bug. The full-body renders exist in `public/characters/*_wave_full.webp`.

### Shared chrome
- Tab bar: 4 tabs vs the mockup's 5 (on purpose). The mockup also draws the same person glyph for Ustoz and Profil, so B's P1-2 fix (a distinct Ustoz glyph) is a deliberate deviation from the mockup. Keep it.
- Tokens: the colour drift is within tolerance. The deliberate WCAG swaps (`cta` #1d8336, `xp-ink`, `streak-ink`, `tab-ink`; see the `src/config/tokens.ts` header) explain the darker gold, orange and green text vs the mockup.

---

## (d) Ranked fixes

No new P0. B's **P0-1** (`/tower` height on tablet) still stands, and fix 3 below replaces that code path.

### P1

| # | Fix | File(s) | Change | Effort | Screens improved |
|---|---|---|---|---|---|
| 1 | **Lesson board framing + chalk scale** | `src/components/stage/geometry.ts` (`restView`), `ClassroomStage.tsx`, `write.ts` / `boardSurface.ts` (size map) | Keep one fixed view, but frame it like the mockup: board ≈ 2/3 of the stage width, tutor in the left foreground. Raise the `m` chalk size so glyphs are ≥ 15 px at 390 px. Re-check that the IK hand still reaches the right column. **Confirm with the owner first** (the fixed-camera decision of 1 Dec). | M–L | LessonIntro, Write, Ask, Listen, Type, Hint, Right, Exit, Report (9) |
| 2 | **TutorRow on one line** | `src/components/lesson/stage/panels.tsx:17` | Give the mode label `min-w-0 flex-1` + `line-clamp-2` so "Xabar · Qayta" stay on row 1. Wrap only when the text scale is > 100 % (keep the QA M1 fix: e.g. `flex-wrap` behind the a11y text-size class). | S | the same 9 lesson states |
| 3 | **Darslar unit = one island (v5)** | `src/components/tower/PathScreen.tsx`, `src/components/ui/v4/Voxel.tsx`, `src/lib/learning/tower.ts`, `globals.css` | Ground = `ISLAND` ≈ 580 px. Stops on the island road (the v5 `POS`/`BOSS` coordinates). Callout (face + "Hozirgi dars" + "+40 XP" + 2-line title) instead of `point_full` + truncated bubble. Done = star + ✓ badge. A "next-locked" vs "later" split in `stateOf`. **Depends on the open questions below.** Also removes B's P0-1 and P1-6. | L | v5 first/progress/complete/locked, Path |
| 4 | **Tutors: question chips** | `src/app/tutors/page.tsx`, `src/i18n/uz-screens.ts` | Add "Istalgan savolni ber" + 3–4 chips (each → `/tutors/ask?q=…`). Shrink the stage to ≈ 240–280 px so the chips and cards sit above the CTA. | S–M | Tutors (+ B P2-5, P2-8) |
| 5 | **Done composition** | `src/components/practice/Finish.tsx:41-58` | `cheer_half` at ≈ 220 px standing on `MEADOW` (250 px), as in the mockup, so the title + stats sit ≈ 80 px higher. | S | Done |
| 6 | **Subject hero + Locked CTA** | `src/app/fan/[subjectId]/SubjectTopics.tsx` | Hero card in `brand` with a gold bar + stars (not `unitTone`). B's P1-1 space for the art. Locked sheet: a one-line CTA (`truncate` or a shorter label such as "▶ Boshlash" with the unit name under it); decide on the ✕. | S | Subject, Locked |

### P2

| # | Fix | File(s) | Change | Effort | Screens |
|---|---|---|---|---|---|
| 7 | Onboarding rhythm | `src/components/screens/Frame.tsx` (`.v4s-body` padding), `OptionRow` (`src/components/ui/v4`) | +10 px top padding, +4–6 px option row height (match the mockup 54 px rows) | S | OnbTutor, OnbGrade, OnbPlacement, OnbGoal, OnbProfile |
| 8 | GoalDone / Streak layout | `src/components/practice/Finish.tsx` (`GoalDoneScreen`, `StreakScreen`) | Badge card right under the title (not pushed to the footer). The streak week card position as in the mockup. | S | GoalDone, Streak |
| 9 | Parent PIN keypad | `src/app/parent/page.tsx:124` | `max-w-[340px]`, keys full width; lift the keypad ≈ 70 px | S | ParentPin |
| 10 | Profile header | `src/app/profile/page.tsx:63` | Outlined avatar (`brand-soft` fill, brand letter) as in the mockup, or keep the colour-filled avatar (it shows the OnbProfile colour: the owner's call). Tighten the header gap ≈ 35 px. | S | Profile |
| 11 | Sheet chrome | `src/components/lesson/stage/StageLesson.tsx` (exit sheet), `src/components/screens/ReportSheet.tsx`, practice exit | One closing affordance per sheet (✕ or handle), and the flag icon before "Nima noto'g'ri?". Check the Exit focus ring on a device. | S | LessonExit, Report, Exit |
| 12 | Settings row height | `src/app/settings/page.tsx` | Rows ≈ 54 px as in the mockup (with B's P2-6 regrouping) | S | Settings |
| 13 | Full-body pose on Splash / Welcome / Update / Tutors hero | `src/components/screens/Start.tsx`, `System.tsx` (`UpdateScreen`), `src/app/tutors/page.tsx` | Use `public/characters/<id>_wave_full.webp` at the mockup size. Art direction: the owner's call. | S | Splash, Welcome, Update |
| 14 | Small sizes | `src/components/screens/System.tsx` (Offline disc 124 → 150), `src/components/practice/PracticePicture.tsx` (pie ≈ +10 %) | as stated | S | Offline, Q family |

### Fixes that depend on the owner's open v5 questions (cost per option; not decided here)

| Question (v5 notes) | Fix it blocks | Option A | Option B |
|---|---|---|---|
| 1. Later locked stops: brown + star or lock? | #3 stop looks | brown + star (v5): a new `later` state in `stateOf` + `PathNode` colours, **S** | lock on all locked stops: only recolour "next" to orange, **S (smaller)** |
| 2. Two-line lock toast? | #3 locked toast | two lines (`lockReason()` + title): `Toast` needs a subtitle slot, **S–M** | keep one line (`t.tower.lockedBy`): **0** |
| 3. Long units on one island? | #3 ground | the island scrolls, with the meadow stacked under it for > 7 stops: **M** (re-uses today's stack code) | a second island art for long units: **L** (art + new coordinates) · or split long units across two islands: **M** |
| 4. Streak chip on the unit screen? | #3 header | add `HudStat kind="streak"` + shrink the bar to 50 px: **S** | leave it to the Dunyo HUD: **0** |
| 5. Temple test tile? | #3 boss | a trophy tile at the temple steps (locked/open): **S–M** | the temple itself stays the button (today): **0** |
| (new) Reward chest every 4 lessons: v5 has none | #3 | keep the chest on the island road: **S** (one more coordinate set) | drop it from paths: **S** (remove `CHEST_EVERY` items) |

---

## (e) Top 5 actions

1. **Answer the 5 (+1 chest) v5 questions, then do fix #3** (`PathScreen.tsx` on one island). It is the largest visual gap (66–75 % px on every state), and it also replaces the code behind B's P0-1 and P1-6.
2. **Re-frame the lesson board** (fix #1, `geometry.ts restView` + chalk size) after a quick owner check against the fixed-camera decision. Chalk at ≈ 10 px is the main thing that makes the hero screen feel unlike the mockup, and it hurts readability.
3. **One-line `TutorRow`** (fix #2, S): one small change lifts the caption on all 9 lesson states.
4. **Ustoz and finish-screen composition** (fixes #4, #5, #8): question chips on Tutors (which also covers B's P2-5/P2-8), the tutor on an island base on Done, the badge under the title on GoalDone.
5. **SubjectTopics pass** (fix #6, together with B's P1-1 and P2-2/P2-3): a blue hero with a gold bar, a one-line Locked CTA, one closing affordance.

---

## (f) Limits of the method

- **Art substitution.** The mockups' `/_blob/<id>` images were mapped to repo art using the names in `generator/v3ds.py` (e.g. `ziyo` → `ziyo_wave_full`, `room` → `classroom.webp`, `island` → `meadow-island.webp`, `TOWN` → `island.webp`). The poses for `lola`, `blok`, `ziyo` (full body) and `room` are my best guess, so art-heavy screens (Splash, Welcome, Loading, Update, Tutors, OnbTutor) carry some % from the mapping itself. Every blob used by a non-game screen was mapped (0 unrouted requests).
- **Data, not design.** The guest is fresh (0 streak/XP, grade 6), while the mockups show sample values (streak 5, 320 XP, Kasrlar 3/8). Practice, Done, GoalDone and Streak used the dev `?demo=` states, and ParentDash used `?demo=1`. Review was seeded with the mockup's 3 mistakes, and the v5 states by posting right answers to local D1 (mock mode).
- **Raw % is noisy.** Pictures (3D stage, painted world) dominate the %. A 5 px shift of a text block flags both copies. Read the verdict column and the diff PNGs, not the number. The 13 px block % is the better layout signal.
- **Animations frozen.** On the mockups, CSS animations were paused at a fixed offset. The app ran with `reducedMotion: "reduce"`. The live 3D tutor's pose depends on timing.
- **Lesson timing.** The lesson ran at `speed=4` with TTS stubbed, so "LessonIntro" was caught at step 1 (the greeting had passed). Captions show without the karaoke fade, and the listen transcript is empty ("…"). Software WebGL (swiftshader) renders the tutor.
- **Not covered.** The v4 screens are phone-only, so there are no tablet/desktop diffs (see B's audit). There was no real device: fonts, notch and the Capacitor WebView were not checked. OnbPlacementQ choice questions and the in-lesson barge-in were not reached.
- **The v5 HTML** was read from `origin/docs/design-v5` (not merged into this branch). The runner reads it from the working tree once it is merged.
