## Re-check — `integration/v4` @ `6e97e71` (merged into qa/v4)

**Verdict: not ready yet.** One blocker (B4, new with the fixed camera) and one new major (barge-in freeze). All 3 earlier blockers and all 6 earlier majors are fixed.

Heat rules followed: one heavy job at a time, vitest with `--maxWorkers=2`, e2e `--workers=1`, no fps runs, no `pnpm build` (the orchestrator's green build is used). The dev server on :5218 is stopped. 0 VoiceLab credits.

| Check | Result |
|---|---|
| tsc | `tsc exit 0` |
| vitest | `Test Files 76 passed (76)` · `Tests 890 passed \| 1 skipped (891)` |
| e2e, all specs incl. a11y, 1 worker | `82 passed (13.5m)` · `2 skipped` (opt-in FPS) · 0 failed |
| axe, 41 routes + 5 lesson states | **46/46: 0 serious/critical** (`/games/memory` fixed) |
| Hydration, 14 fresh loads incl. 6 v4 lessons | 0 hydration errors, 0 console errors (also no duplicate-key error on /parent) |
| Lesson asks after the `‘` change | answers and choices unchanged, 26/26 still correct |
| Race at real speed | spin 793 ms · requeue 4/8 → 6/8 · chain to 3 · XP 34 = formula = server · record on the next start · 0 TTS · questions now 2·30, 6·70… |

### Earlier issues
| # | Status | Evidence |
|---|---|---|
| B1 v4 lesson unreachable | **fixed**: Main "Darsni boshlash" → `/lesson/nat-place-value`, v4 stage, 0 document loads; `/lesson/nat-mul` and the non-scripted `/lesson/frac-add-like` open the stage and play; `?ui=v2` = classic | `recheck/logs/b1.log` |
| B2 hydration | **fixed** | `recheck/logs/hydration.log` |
| B3 LessonExit Chiqish | **fixed**: static red text button under "Davom etish" (`20,772 350×44`) | `recheck/lesson/exit-layout.log`, `recheck/pairs/LessonExit.png` |
| #4 / #10 camera | **obsolete** (fixed camera). Verified: **one world transform** `matrix(0.43771,…,-21.89,-105.05)` across talk, ask, hint, right, check and type; stage box 390×532 constant. On the type panel the stage box shifts up 89 px under the keypad (same transform). | `recheck/lesson/probe.log` |
| #5 Loading / Report / AIError | **fixed**: LessonLoading while loading; Xabar → v4 "Nima noto‘g‘ri?" sheet; empty STT → "Ziyo seni eshitmadi" | `recheck/lesson/0b-before-start.png`, `11-stt-heard-nothing.png`, `report-aierror.log` |
| #6 Tutors CTA | **fixed** (y 708–760, tab bar at 768) | `recheck/logs/tutors-cta.log` |
| #7 streak | **fixed** (Main HUD 0 = Profile) | `recheck/pairs/Main.png` |
| #8 pizza | **fixed** (fraction circles) | `recheck/pairs/Q*.png` |
| #9 contrast | **fixed** (axe clean) | `recheck/logs/axe-all.log` |
| #12 karaoke | **fixed** (word timer, 314 partly-said samples). But see N2. | |
| #13, #16, #17, #18, #20, #21, #22 | **fixed** (navy race / white hub; no HUD pills < 44; "Savoling: …?" with one mark; mental-math race; question stays visible + "Nitro!"; duplicate answer `xp:0`) | `recheck/native/probe.log`, `recheck/race/probe.log`, `recheck/logs/answer-duplicate.log` |
| #14 games chrome | **mostly fixed** (✕ + progress on Tower, Bus, Cards) | `recheck/pairs/Tower.png`, `Bus.png`, `Cards.png` |
| #19 apostrophes | **fixed** in the lesson data | `recheck/logs/asks.txt` |

### New issues
| # | Issue | Severity | Where | Evidence | Owner |
|---|---|---|---|---|---|
| B4 | **In the fixed framing the tutor covers the start of the current board row.** LessonType "14 · 3 = ?" reads "4 · 3 = ?". In LessonRight the cheering tutor hides "5+5+…" and "4·5" (only "=?" is visible). LessonAsk/Intro are just clear. A child can misread the question on the hero screen. Seen on nat-mul (Ziyo); other lessons/tutors not checked. | **blocker** | the tutor's front spot vs `restView` / the rows at x 40–200 | `recheck/lesson/chalk-crop-8-LessonType.png`… `chalk-crop-*.png` | To2-scene (+ To2-learning-content if rows move right) |
| N2 | **The barge-in freeze leaks in captions-only mode** (2/2 runs). With the question box open (status `listening`), the karaoke runs on 2 → 7/7 words in 2 s and **one more board element is drawn** (7 → 8). After "Davom et" the same step resumes, but the line replays from word 0, not mid-line. The new word timer uses `performance.now()` and ignores the held state; the chalk step comes from the runner's timing. Before these fixes the freeze held (els 7 → 7). With real TTS audio this is unverified. | major | `StageLesson.tsx:333-347` (d8fe9db); runner chalk timing | `recheck/lesson/bargein-run1.log`, `bargein-run2.log` | To2-scene (timer) + To2-ai-tutor (chalk freeze) |
| N3 | `/onboarding?s=grade` scrolls sideways at 150 % text (30 px at 360, 15 px at 390). The "Bilmayman — qisqa test qilaman" button no longer wraps. | minor | OnbGrade ghost button | `recheck/logs/grade-overflow.log` | To2-ui-ux |
| N4 | Blok minorasi question "51908 sonida birlar xonasida qaysi raqam" offers 16 and 10 as choices (not digits). | minor | tower question bank | `recheck/pairs/Tower.png` | To2-games |
| N5 | Mock canned steps for non-scripted skills speak digits/symbols ("3/5 + 1/5 =?") with ASCII `'`. Mock only. | minor | runner canned steps | `recheck/logs/b1.log` | To2-ai-tutor |
| — | Locked sheet: the tab bar still shows under it, and the CTA is now cut to "NATURAL SON…". | minor | `/fan/matematika?locked=1` | `recheck/pairs/Locked.png` | To2-ui-ux |

**Chalk at 390×844:** readable. Main rows ≈ 12–14 px tall, side sums ≈ 9–10 px (`recheck/lesson/chalk-crop-*.png`).

**Still not checked:** Android emulator / real phone, real VoiceLab audio (karaoke, lip-sync, freeze with real audio), fps (skipped for heat), production build in a browser, other lessons/tutors under the fixed framing.
