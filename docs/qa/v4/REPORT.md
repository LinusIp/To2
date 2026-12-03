# To2-qa: v4 review — `integration/v4` @ `c033977`

Independent review before release. Nothing in product code was changed. Mock dev server on **:5218**, no `.dev.vars` (moved
out of the worktree before starting), `/api/tts` stubbed or mock-204 everywhere: **0 VoiceLab credits**. Remote D1 untouched.

**Verdict: NOT ready to release v4.** There are 3 blockers: (B1) the v4 lesson is unreachable from the app, (B2) every v4 lesson load throws a hydration error, and (B3) the LessonExit "Chiqish" button is broken. Build, unit tests and e2e are all green.

## 1. Numbers (real result lines)

| Check | Result |
|---|---|
| `tsc --noEmit` | `tsc exit 0` (0 errors) — `logs/tsc.log` |
| `pnpm vitest run` | `Test Files  70 passed (70)` · `Tests  867 passed \| 1 skipped (868)` — `logs/vitest.log` |
| `pnpm build` | `Build complete.` `exit 0` (only SOURCEMAP_BROKEN / chunk-size warnings). CRLF noise in `public/draco/*`, `src/config/character{Models,Renders}.json` restored with `git checkout`. |
| e2e, all 13 specs incl. a11y (`E2E_BASE=http://localhost:5218 pnpm e2e`) | `75 passed (10.7m)` · `2 skipped` (the two opt-in FPS tests) · **0 failed, no reruns needed** — `logs/e2e-full.log` |
| axe WCAG 2.1 A/AA, 41 routes + 5 lesson states (`scripts/axe-all.mjs`) | 45/46 clean; **`/games/memory` 2 serious color-contrast** — `logs/axe-run.log`, `logs/axe-cards.log` |
| Migration `0002` on a LOCAL D1 (wrangler `--local --persist-to` scratch dir, 0000→0001→0002, then 0002 again) | `🚣 7 commands executed successfully.` both times; 5 tables created; columns = `src/db/progressDdl.ts` bootstrap |
| Lesson content (26 asks in 9 files, answer + 3 choices + each distractor's named mistake) | **26/26 correct**, recomputed by hand — `logs/asks.txt` |
| Race at real speed (`scripts/race-probe.mjs`) | spin-out **789 ms** · requeue **4/8 → 6/8** · chain 0→3 (super) · XP **34 = 10+2×7+5+5**, server `xp:34 record:true` · next start `Rekord 0:36` · 0 TTS |
| fps at 4× CPU, 390×844 @ DPR 2.625, GPU (AMD Radeon, ANGLE D3D11) | `/dev/tutor` 60.0 · lesson talking 59.3 · **writing + push-in 38.1 / 56.7 (two runs), worst frame 467 / 117 ms** · question 60.0 · race 60.0 / 55.4 — `logs/fps-run{1,2}.log` |

## 2. Issues

| # | Issue | Severity | Where | Evidence | Owner |
|---|---|---|---|---|---|
| B1 | **The v4 lesson is unreachable.** `SCRIPTED_DEFAULT = "v2"`, and no link in the app adds `?ui=v4` (Main, Path, practice "next lesson", map, TopicAsk all go to `/lesson/<id>`). A learner never sees the classroom stage. Flipping it also means `flow`/`stream`/`report`/`a11y` e2e (which drive the v2 player) must move to v4. | **blocker** | `src/app/lesson/[skillId]/page.tsx:12` | `grep "ui=v4" src` → only that page | orchestrator (flag) + To2-scene (specs) |
| B2 | **Hydration mismatch on every v4 lesson load** (6/6 loads, both lessons). `needTap` reads `navigator.userActivation` in a `useState` initializer, so the server renders no "Darsni boshlash" button but the client does. In production React throws the SSR tree away and re-renders the whole lesson (a flash, wasted work). In dev the error overlay covers "Darsni boshlash", so a cold deep-link lesson can't start (seen at 4× CPU: `data-ready` stayed 0 for 120 s). | **blocker** (once B1 is flipped) | `src/components/lesson/stage/StageLesson.tsx:130-134, 488` | `logs/hydration.log`, the React diff in `scripts/hydration-diff.mjs` output (`+ <button className="lesson-tapnote" data-testid="start">`), `lesson/start-cold-4x.png`, `logs/start-diag.log` | To2-scene |
| B3 | **LessonExit "Chiqish" is broken.** A bad edit put `.v2-ghost.lesson-leave,` in front of the `.lesson-tapnote` rule, so the leave button gets `position:absolute; top:44%`. It shows as a dark pill over the "Darsni to‘xtatasanmi?" title, and the red text button under "Davom etish" is gone. (e2e passes because the click still lands.) | **blocker** | `src/components/lesson/stage/lesson.css:121` | `lesson/9-LessonExit.png`, `pairs/LessonExit.png`, `lesson/exit-layout.log` (`leave: 0,649 390×52 pos=absolute bg=rgba(27,31,42,.82)`; title at y 665) | To2-scene |
| 4 | **Camera pops outside calm mode.** After "Davom etish", the push-in jumps scale 0.424→0.545 in one frame, holds 3 frames, then snaps to 0.495 (the prototype eases over .7 s). Answer sheets reframe the scene with a one-frame 76 px cut, and the Hint frame puts the tutor's head under the HUD. | major | ClassroomStage `moveTo` / StageLesson panel height | `lesson/camera-frames.log`, `lesson/trace.json`, `pairs/LessonHint.png` | To2-scene |
| 5 | **v4 Loading, Report and AIError are not wired into the lesson.** `LessonLoading`, `ReportSheet` and `AIErrorScreen` are only used by `/dev/screens` (ReportSheet also in practice and AskTutor). The lesson's "Xabar" opens the v2 inline panel ("Bu javobda nima noto'g'ri?", Matematika xato / Mavzudan tashqari / Noo'rin gap), not the v4 sheet. | major | `StageLesson.tsx:34,407` | `lesson/10-report-from-lesson.png`; grep | To2-scene (+ To2-ai-tutor for AIError) |
| 6 | **The Tutors screen's one primary button is hidden behind the tab bar.** "Ziyodan so‘rash" is at y 769–821; the tab bar top is at 768. | major | `/tutors` | `logs/tutors-cta.log`, `pairs/Tutors.png` | To2-ui-ux |
| 7 | **The streak disagrees across screens.** The Main/Subject HUD uses the legacy `user.streak` (🔥1 for a brand-new guest), while Profile/Streak use the v4 progress streak (0). | major | `src/app/home/page.tsx:54` | `pairs/Main.png` vs `pairs/Profile.png`; `/api/user` → `streak:1`, `/api/progress` → `streak.current:0` | To2-ui-ux (wire the HUD to `getProgress()`) |
| 8 | **Fraction practice shows one decorative pizza for every question** (≈8 slices, 2 taken out) instead of the mockup's fraction circles. For 2/7 + 3/7 the picture shows the wrong fraction, which is misleading for a child. | major | practice Q / QSel / QRight / QWrong | `pairs/Q.png` … `pairs/QWrong.png` | To2-ui-ux |
| 9 | **axe serious color-contrast on Juftini top**: `#667085` on `#f6e3c4` = 3.95:1 and on `#eaf1fe` = 4.38:1. | major | `/games/memory` | `logs/axe-cards.log` | To2-games |
| 10 | Calm mode never frames the board while writing (the camera stays at rest). §3 and the prototype say calm mode should make an *instant cut* to the write framing. | minor | ClassroomStage calm path | `lesson-calm/probe.log` (8 changes, all panel reframes; no 0.494 write framing) | To2-scene |
| 11 | Writing + push-in drops to 38–57 fps with 117–467 ms hitches at 4× CPU (dev build; other states hold 60). | minor | lesson writing | `logs/fps-run1.log`, `logs/fps-run2.log` | To2-scene / To2-scene-animation |
| 12 | Karaoke never animates in captions-only mode: `progress()` returns 1 when there is no speech duration, so with mock TTS (204) the whole line is inked at once. The prototype runs karaoke on a word timer. With real TTS it should work, but I couldn't check that (0 credits). | minor | `StageLesson.tsx:226-230` | `lesson/probe.log` ("0 samples with a partly said line of 800") | To2-scene |
| 13 | Status-bar/ground colour per route: the race (`/games/speed`, a navy screen) keeps `theme-color #ffffff` and a white html ground. The games hub tab bar is navy, where the games-v4 mockup's is white (PR #7's open ask). | minor | `shellRoutes.groundFor`, TabShell `spec.navy` | `native/probe.log` route table, `pairs/games-v4-hub.png` | To2-ui-ux |
| 14 | Blok minorasi, Qizil avtobus, Juftini top and GameWin are still v2 chrome (no ✕ + progress header, different layout). Known and listed as "not done" in PR #7. | minor | `/games/tower`, `/bus`, `/memory` | `pairs/Tower.png`, `Bus.png`, `Cards.png` | To2-games |
| 15 | Duplicate React key `9` in the ParentPin keypad: the empty slot uses `key={i}` (i = 9), which collides with button `key="9"`. It showed 19 times in the e2e dev log. | minor | `src/app/parent/page.tsx:127,130` | `logs/hydration.log` (/parent) | To2-ui-ux |
| 16 | `/fan/matematika` at 150 % text scrolls sideways by 9 px (360) / 4 px (390) (`span.line-clamp-2` in the unit tiles). | minor | Subject | `native/probe.log` | To2-ui-ux |
| 17 | The Main HUD pills are 40 px tall (< 44): "Fan: Matematika", "Seriya", "XP". | minor | `/home` TopHud | `native/probe.log` | To2-ui-ux |
| 18 | The mock interrupt answer reads "Savoling: …?. Hozir oflayn…" (double punctuation), in both the lesson barge-in and AskTutor. | minor | mock interrupt text | `lesson/probe.log`, `pairs/AskTutor.png` | To2-ai-tutor |
| 19 | Lesson speech/caption text uses the ASCII `'` (ko'paytirish) while the UI and mockup use `‘` (ko‘paytirish). | minor | `src/data/lessons/*.json` | `pairs/LessonIntro.png` | To2-learning-content |
| 20 | Race questions for grade 5 nat-mul are 2-digit × 2-digit (29·24, 28·24, 25·23) in a timed 3-choice mental-math race. That is probably too hard for "Tezkor hisob". | minor | race question pool | `race/probe.log`, `race/calm-probe.log` | To2-games |
| 21 | The race question card goes blank during the right-answer hold, and the per-question timer bar isn't shown (mockup: "7 × 8" + green bar). | minor | race screen | `pairs/games-v4-race.png` | To2-games |
| 22 | `/api/answer` duplicate replay returns `xp:10` along with `duplicate:true`; a client that trusts `xp` would show +10 twice. | minor | `src/app/api/answer/route.ts` | `logs/progress-api.log` | To2-progress |

## 3. Mockup match (390×844, mockup | built — `pairs/<Screen>.png`)
"Forced" means the screen was reached through a `?demo=` or `/dev/screens` state, because the app has no other direct way in. Intended differences listed in the PRs (brand "Ilmobod", no "Menda hisob bor", hint-first practice, written Report comment, darker tiles, answer chalked after "Davom etish") are not counted.

| Page | Screen: mismatches |
|---|---|
| onboard (5) | Splash 1 (tutor art scale) · Welcome 1 (Ziyo missing from the hero) · OnbTutor 0 · OnbGrade 1 ("Bilmayman" wraps to 2 lines) · OnbPlacement 0 · OnbPlacementQ 1 (unselected "Bilmayman" style / question data) · OnbGoal 0 · OnbReminder 0 · OnbProfile 0 · OnbReady 1 (1 path row vs 3) |
| learn (20) | Main 2 (streak #7, title truncated) · Subject 0 · Locked 3 (subject header hidden, tab bar under the sheet, CTA wraps) · Path 1 (node bubble lacks the topic) · Loading 1 (not wired, #5) · Report 2 (v2 panel in the lesson #5, header icon) · LessonIntro 2 (no karaoke #12, apostrophes #19) · LessonWrite 2 (chalk ~½ the mockup size, tutor at the frame edge) · LessonAsk 1 (small chalk) · LessonHint 2 (reframe #4, caption/sheet text swapped) · LessonRight 1 (no "3 ta ketma-ket" line) · LessonListen 1 ("…" + "Tugatish uchun bos" vs live transcript + "Qo‘yib yuborsang — yuboriladi") · LessonType 0 · LessonExit 2 (#B3) |
| practice (13) | Flow n/a (mockup is a template) · Q 1 · QSel 1 · QRight 2 (pizza, other tiles not dimmed) · QWrong 3 (pizza, not dimmed, extra "Darsni qayta ko‘rish") · Exit 1 (extra ✕) · Done 1 (layout/spacing) · GoalDone 2 (badge card + "Yana bitta dars" absent in the forced state) · Streak 2 (flame art, bell icon) · Review 0 |
| tutor + me (6) | Tutors 1 (#6) · AskTutor 1 (#18) · Profile 1 (avatar size) · Achievements 0 · Settings 1 (row order: parent section pushed down by extra rows) · ParentPin 1 (smaller keys) · ParentDash 1 (white ground vs soft grey) |
| system (5) | Offline 1 · AIError 2 (not wired #5; position) · AllDone 1 · Update 1 (content ~40 px lower than the mockup in all four) |
| games (13) | games-v4 hub 1 (navy tab bar) · race start 0 · race 2 (#21) · result 1 (mistakes chevron/confetti) · Tower 4 · Bus 3 · Cards 2 (#14) · GameWin not captured |
| **Total** | **≈ 62 mismatches on 51 canvas screens + 4 games-v4 screens; 15 screens with 0** |

The PR pairs in `docs/screenshots/v4/ui/` and `docs/screenshots/v4/stage/compare/` are consistent with mine. They don't show #B3, #4, #6 or #8 as defects.

## 4. Lesson end to end (`/lesson/nat-mul?ui=v4`, the mockup's Ziyo 4×5 lesson)
- Intro → Write → Ask → Hint → Right → Listen → Type → Exit all reached (`lesson/1…9-*.png`). Voice answer: listen → STT "yigirma" → right sheet (`lesson/7b`). Tap → right sheet takes 272 ms.
- **Walk / turn / IK:** the tutor turns to the board, writes along the strokes and faces the learner to talk (modes seen: gapirmoqda, doskaga yozmoqda, o‘ylayapti, seni tinglayapti).
- **Chalk warp:** the board layer is one `matrix3d(0.437,-0.122,…,318,466,0,1)`, with tl at the agreed 318,466.
- **Push-in:** scale 0.414 → 0.494 = **1.19×, the same as the prototype's `setZoom('write')`** (computed: s = min(1.6, 378.3/317) = 1.19), eased over ~0.6 s on the first write. But see #4 for the pops.
- **Barge-in resumes at the exact spot:** before = step 5, word 7 of "Endi kattaroq son: yigirma uch karra to'rt."; frozen for 2 s (step/board unchanged); the answer goes on the note layer (`note:nq`); after "Davom et" = step 5, word 7, same line, note cleared; board keys unique afterwards. Same result in calm mode.
- **Calm mode:** no camera moves at all; panel reframes are instant. But the board isn't framed (#10).

## 5. Race (Tezkor hisob)
Every PR #7 rule I could observe holds. See the table in §1, plus calm mode: the clock reads "Sokin", there's no countdown, Blokbek moves only after an answer (9 position changes for 9 answers), and there's no spin-out. Calm XP 31 = 10+2×8+5. **I couldn't exercise the "≤ 15 % ahead" rubber band** with a scripted fast player (max lead 1.8 % / 2.5 %); only the unit tests cover it.

## 6. Native feel
- Tab walk Dunyo → Darslar → O‘yinlar → Ustoz → Profil → Dunyo: **0 document loads, 0 blank frames** (rAF sampler), ~650 ms per tab incl. network idle. Back button: `/home → /fan/matematika → back → /home`, no document load. `e2e/tabbar.spec` also passed.
- Safe areas: with CDP `Emulation.setSafeAreaInsetsOverride` (47/34) the headers move down (first control y = 47–59). The bottom inset wasn't measured precisely (`native/safe-*.png`).
- No sideways scroll on 17 routes at 360/390 × 100 %/150 %, except #16. ("/" briefly reports 16 px after the client redirect to /home, but `scrollTo` can't move it, so it isn't visible.)

## 7. Data (fresh guest, mock server)
Goal → `goalJustDone:true` once (then false), streak 0 → 1, best 1, `attemptId` duplicate → `duplicate:true` with no second XP. A wrong answer queues a review (box 0, +10 min); answering it right → box 1, next due +1 day; AllDone route renders. Parent PIN: set → lock → 5 wrong (`triesLeft` 4…0) → `423 locked` → the right PIN is still refused while locked → `ok` after 1 min → summary with week/skills/streak. PIN change without the current PIN → `need-current`. Achievements progress values update. Logs: `logs/progress-api.log`, `logs/parent-pin-api.log`. `e2e/progress-screens.spec` (5 UI flows) passed.

## 8. What I could NOT check
- **Android emulator / real phone:** no SDK, adb or Java on this machine. Hardware back button, Capacitor StatusBar and real notches were not checked.
- Real VoiceLab TTS/STT (0 credits): karaoke with real audio and lip-sync on real speech.
- The production build in the browser (all browser checks ran on the dev server). Whether B2 causes a visible flash in prod was inferred from React's behaviour, not filmed.
- What happens after an empty STT result in the lesson (my probe got stuck on the open v2 report panel). AIError is unwired according to the code.
- The race rubber band (see §5); the GameWin screen for the other games.

## Re-running
Scripts are in `docs/qa/v4/scripts/` (all take the base URL; 0 credits): `built-shots.mjs`, `mock-shots.mjs`, `games-mock-shots.mjs`, `lesson-probe.mjs [calm]`, `camera-frames.mjs`, `lesson-intro.mjs`, `lesson-listen.mjs`, `lesson-exit.mjs`, `lesson-report-aierror.mjs`, `race-probe.mjs [calm]`, `native-probe.mjs`, `axe-all.mjs`, `axe-cards.mjs`, `fps-probe.mjs`, `hydration-check.mjs`, `hydration-diff.mjs`, `dump-asks.mjs`, `tutors-cta.mjs`, `root-overflow.mjs`, `start-diag.mjs`, `throttle-start*.mjs`, `pair.mjs`, `sheet.mjs`.
