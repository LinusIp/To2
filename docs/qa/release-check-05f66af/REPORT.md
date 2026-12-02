## Release check: voice sync + app fixes (cloud)

**Checked by:** To2-qa, in a cloud container (independent reviewer: I didn't build any of this, and I fixed nothing).
**Build:** `qa/sync` = `origin/integration/v4` = **05f66af** (production `3579e54` is an ancestor ✔). Mock mode, no `.dev.vars`, **0 VoiceLab credits used**. Dev server: `pnpm dev --port 5218`. For comparisons, production `3579e54` ran from a worktree on :5219.

### Verdict
**RELEASE: NO.** One blocker for the voicing run: the tutor name in lessons (B1 below). It's a one-line fix. Everything this release changed works: voice sync, prefetch, keep=1, Buddy name, overscroll, scrollbars, `/tutors`, path art, games hub. With B1 fixed, I'd say **YES**.

### 1. Typecheck / unit tests / build (real lines)
| Check | Result |
|---|---|
| `./node_modules/.bin/tsc --noEmit` | exit 0, no output |
| `pnpm vitest run` | `Test Files  84 passed (84)` · `Tests  1126 passed \| 1 skipped (1127)` |
| `pnpm build` | exit 0 · `Build complete.` · `css-fallback: 10 file(s), 319 → 439 KiB`. Warnings are sourcemap/dynamic-import notices only |
| `pnpm install --frozen-lockfile` / `pnpm cf-typegen` | ok (sharp build script ignored, as before) / wrote `.cloudflare/types/index.d.ts` |

### 2. Full e2e (`E2E_BASE=http://localhost:5218 pnpm e2e --trace off`, all 13 specs including a11y)
- `85 passed (22.9m)` · `1 failed` · `2 skipped`. The 2 skips are the CPU-throttle fps tests: `blok3d … (FPS=1)` and `games-v4 … race at 4× CPU throttle`. They're skipped by design.
- The failure was `practice.spec.ts:88` (2nd-miss sheet): `expect(y+52) <= 812`, received `827.8`. I reran it once and it passed (`1 passed`), then ran it 3 more times and it passed every time (`3 passed`). **Flaky test, not a product bug.** The sheet is measured while it's still sliding in. Minor; for To2-ui-ux or the spec owner.
- Browser note: `pnpm exec playwright install chromium` was blocked (download failure). I ran the project's Playwright 1.56 against the preinstalled Chromium (build 1243) through a `PLAYWRIGHT_BROWSERS_PATH` folder whose build-1194 names point at the 1243 binaries.

### 3. Voice sync by hand (390×844, Ziyo)
How I tested: `/api/tts` was answered with a synthetic WAV (180 Hz, 4 syllables/s, 65 ms per character) plus an `x-tts-env` envelope like the real route. The **first request for each line was delayed 1.5 s**. I sampled every animation frame: the rig's mouth meshes (`mouth_rest` / `mouth_0..3`), karaoke `span.said`, the runner's `voice` state and the audio element's `playing` event. I also logged when each `board.run` started.

**`/lesson/nat-place-value`, up to the first question**
| Line | Load (play request → `playing`) | Mouth while loading | `playing` → mouth opens (frame ≥1) | Karaoke vs audio | Chalk vs `playing` |
|---|---|---|---|---|---|
| 0 greeting | 1858 ms (the 1.5 s delay, visible) | rest (-1) the whole time | **106 ms** (talk pose at 34 ms) | never ahead | no chalk |
| 1 "Mana bu son…" | 209 ms (prefetched) | rest | from the previous line's tail; open once sound plays | never ahead | first stroke +981 ms |
| 2 "Har bir raqamning…" | 153 ms (prefetched) | rest | **91 ms** | never ahead | first stroke +1011 ms |
| 3 ask "Besh raqami…" | 120 ms (prefetched) | rest | **113 ms** | never ahead | — |

- ✔ **Mouth closed and no talking while the audio loads.** The mouth stays at `mouth_rest` and the runner's `voice` stays at `loading`. No karaoke word lights up before the sound.
- ✔ **Mouth on with the sound.** The talk pose starts 34–40 ms after `playing`, and the mouth is visibly open after 89–120 ms over all lines in 3 lessons. That's about 100 ms, including the frame-sampling delay.
- ✔ **Karaoke never runs ahead.** Over 136 samples, each lit word lit at least **+28 ms after** the audio reached its middle.
- ✔ **Chalk never runs ahead.** No `board.run` started before its own line's `playing`. The first stroke comes about 1.0 s after the sound (250 ms lead plus the walk).
- ✔ **Prefetch: one request per line**, none duplicated. Every prefetched line absorbed the 1.5 s delay and started 120–209 ms after it was asked for (blob decode only). The answer replies (`right` excited, `wrong` + first hint encouraging) are prefetched once when the question opens.
- ✔ **All lesson TTS requests carry `keep=1`** (8 of 8, 8 of 8 and 6 of 6).
- Note (pacing, not sync): after a line's voice ends, the chalk keeps writing for 4–9 s before the next line starts. That's headless software WebGL, so it may be faster on a real phone.
- Nit: when a new caption appears, it shows the previous line's highlighted words for **one frame (~31 ms)**. The spans are keyed by index, and the highlight resets on the next animation frame. Minor, for To2-scene / To2-ui-ux.

**Physics `/lesson/fiz-masofa-vaqt` and English `/lesson/en-alphabet`**: both reached their first question (choices `200 m / 2000 m / 2 m` and `26 / 29 / 33`) with 0 console errors. The same sync results hold: rest while loading, open 89–120 ms after `playing`, no duplicate requests, all keep=1, chalk after the voice.

### 4. App fixes
| Check | Result |
|---|---|
| First open shows "Buddy", never "Ilmobod" | ✔ The raw HTML `<title>` is `Buddy — SI matematika ustozi` and was the only title ever seen. "Ilmobod" never appeared in the DOM (MutationObserver from the first byte). Splash shows the "buddy" wordmark. The manifest name and short_name are `Buddy`. Static checks: `mobile/capacitor.config.ts` appName, `strings.xml` app_name and `mobile/www` title are all Buddy; the appId `uz.to2.app` is unchanged; there's no "Ilmobod" left in `src`, `mobile` or `public`. |
| `overscroll-behavior` none on html/body | ✔ `none/none` on html and body on /home, /tutors, /games, /tower/kasrlar and the lesson, at both 390 px mobile and 1280 px desktop |
| No visible scrollbar | ✔ The page scrollbar width is 0 and no scroll container has a visible bar, on all 5 screens, mobile and desktop |
| `/tutors`: no sample questions; tutor waves and greets | ✔ None of the 4 old chips or "Istalgan savolni ber" are present. On open, Ziyo greets ("Men Ziyo! Doim so'rayman: nega?…"). Choosing Lola: her arm comes up and back down (wave), her mouth opens and the bubble says "Salom, men Lola. Xato qilsang ham qo'rqma…". Blokbek: "Men Blokbek. Matematikani blokma-blok quramiz!". The audio was **only static files** (`/audio/greetings/{ziyo,lola,blokbek}.wav`), with **no `/api/tts` request**. |
| Path background is painted art | ✔ 5 × `/ui/meadow-island.webp` loaded (780 px wide, complete). Cosmetic: faint straight seams where the stacked islands overlap. |
| `/games` height ≤ viewport | ✔ 390×844: scrollHeight **844** = innerHeight 844 · 360×740: **740** = 740. No sideways scroll. |
| axe (serious/critical) on changed screens | ✔ **0** on splash, /tutors, /games, /tower/kasrlar and /home, with inclusive mode both off and on. The only moderate finding is `page-has-heading-one` on splash and /home. The e2e a11y spec (lesson, lesson-question, quiz…) passed too. |
| 360 px, 150 % text: no sideways scroll | ✔ No screen scrolls sideways (/home, /tutors, /games, path, lesson, settings: scrollWidth = 360). Two old issues, identical on production `3579e54`: the splash content is 376 px wide but can't be scrolled (`scrollX` stays 0); and **in the lesson, the "Xabar berish" (report) and replay buttons on the tutor row are pushed off-screen** (report 312–391 px, replay 399–493 px, viewport 360), so they can't be reached at 150 % text. |

Content spot-check of the new lessons: I recomputed every physics answer from its setup (12 kg → 120 N; 5 km/h × 4 h = 20 km; 50 m / 10 s = 5 m/s; 45 km / 3 h = 15 km/h; 50 + 70 = 120 km and 120 / 2 = 60 km/h; 2 kg + 500 g = 2500 g…). All are correct, and so are the English answers and their wrong options.

### Issues
| Issue | Severity | Where | Evidence | Who fixes |
|---|---|---|---|---|
| **B1. The lesson says the wrong tutor's name**, and it doesn't match the voicing run. `StageLesson` calls `runLesson(script, voiced, io, { calm, from, confirmRight })` **without `tutorId`**, so `{tutor}` is filled from the script's own `tutorId`. Ziyo says **"Salom, men Lola!"** in maths lessons (`nat-place-value.tutorId = "lola"`). In **all 10 new physics/English lessons** (no `tutorId`, so the `getCharacter` fallback is used) every tutor says **"Salom, men Blokbek!"**. `scripts/warm-lessons.mjs` voices `lessonWarmLines(script, v)` with each tutor's own name ("Salom, men Ziyo!"), but the app asks for "…Lola!" / "…Blokbek!" in Ziyo's (or Lola's) voice. So the warmed line is never played, and the line that is played isn't warmed: it would be generated live and kept forever (keep=1) with the wrong name. 13 lessons have a `{tutor}` line. **This is in production too** (3579e54 gives the same request, `voice=ziyo` "Salom, men Lola!"), even though the 3579e54 release note says it was fixed. The e2e only checks for "Salom!". **Fix before the voicing run:** pass `tutorId` (the learner's tutor) to `runLesson` at `StageLesson.tsx:292`, and add an e2e check that the greeting says the chosen tutor's name. | **blocker** (for the voicing run) | `src/components/lesson/stage/StageLesson.tsx:292`; `src/lib/lesson/runner.ts:467` | Network log: `voice=ziyo&text=Salom, men Lola!…&keep=1` (maths); `voice=ziyo … Salom, men Blokbek! Bugun fizikada…` and `… ingliz a…`; production :5219 gives the same | To2-ai-tutor (runner/StageLesson wiring) |
| M1. Report and replay buttons are off-screen in the lesson at 360 px / 150 % text | major (a11y; old) | lesson tutor row, `panels.tsx` TutorRow | `shots/lesson150-cand.png` and `shots/lesson150-prod.png` (identical) | To2-ui-ux |
| m1. Flaky `practice.spec.ts:88` (measures a sheet that's still animating) | minor | `e2e/practice.spec.ts:126` | Failed 1 of 5 runs | To2-ui-ux |
| m2. A new caption shows the previous line's highlighted words for one frame (~31 ms) | minor | `panels.tsx` Caption (spans keyed by index) | `data/voice-sync-analysis.txt` (stale highlight list) | To2-scene |
| m3. Prefetched clips that are never played (unused right/wrong/hint replies) stay in the `inflight` map for the whole page session; `speak()`'s fetch no longer gets the AbortController signal | minor | `src/lib/audio/player.ts` `takeClip` / `fetchClip` | Code read | To2-ai-tutor |
| m4. Path meadow: visible straight seams where the island images overlap | minor (cosmetic) | `/tower/kasrlar` | `shots/path-390.png` | To2-scene |
| m5. Splash is 376 px wide at 360 px / 150 % text (not scrollable) | minor (old) | `/` | `scrollWidth 376`, `scrollX` 0 on both commits | To2-ui-ux |

### What I could not check
- **Real VoiceLab audio and the production R2 cache.** Mock mode with a synthetic WAV; no credits. I didn't confirm that the 3 tutors' `happy` greeting lines are really cached in production, or that keep=1 stores entries without a TTL in real R2. That's covered only by the unit tests `route.keep.test.ts`.
- **Real devices.** Android WebView `OVER_SCROLL_NEVER`, real overscroll bounce, haptics and real-GPU frame timing weren't tested. Headless Chromium renders the 3D tutor in software, so timings are relative.
- **Wave detection** is by eye from screenshots (the hero's arm up, then down); there's no numeric probe. Calm mode (no wave by design) wasn't re-tested.
- **No mockup-by-mockup screenshot comparison.** I checked behaviour, not pixel spacing.

### Evidence
On branch `qa/sync` → `docs/qa/release-check-05f66af/`:
- `data/` (e2e log, reruns, per-frame voice-sync logs, `voice-sync-analysis.txt`, `appfix.json`, production comparison)
- `shots/` (first question for maths/physics/English, splash, /tutors, Lola greeting, path, games 390/360, lesson at 150 % text on both commits)
- `scripts/` (the probes, so anyone can rerun them)

---
_Generated by [Claude Code](https://claude.ai/code)_
