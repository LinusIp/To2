# Full screen + board only — `feat/lesson-fullscreen`

Branch `feat/lesson-fullscreen` off `main` (`4c552cc` = production `ff1444a` + docs). `MOCK_AI=1`, TTS stubbed with `204`
(captions-only): 0 VoiceLab calls. No deploy, no migration, no new dependency, nothing in `mobile/`. Cloud container:
Linux, 4 cores, headless Chromium, software WebGL (SwiftShader).

## Summary

Two new round buttons in the lesson's top-right corner, between the progress bar and "⋯":

| | **To‘liq ekran** (full screen) | **Faqat doska** (board only) |
|---|---|---|
| Button | expand / shrink icon; name + tooltip "To‘liq ekran" → "To‘liq ekrandan chiqish" when on | chalkboard icon; "Faqat doska", a toggle (`aria-pressed`) |
| What it does | hides the app chrome (the sidebar on tablet / desktop / phones held sideways; phones in portrait have none on lessons) and asks the browser for full screen; a portrait phone is turned to landscape inside it | no 3D tutor: no canvas, no WebGL context, no rAF loop (three.js isn't even loaded when the lesson opens in this mode); the board fills the stage; his portrait sits in a corner with a ring that pulses while he speaks |
| Stays | captions, mic ("Bosib gapir"), keyboard / answer input, choices, progress bar, ✕, ⋯, report, replay | voice, captions + karaoke, chalk timed to the voice, questions, hints, barge-in (mic / typed question → orange answer → Davom et), the answer flow |
| Off | the same button, Esc / the back gesture (the browser leaving full screen ends the mode), or leaving the lesson | the same button: the tutor comes back beside the board (no walk) and the lesson goes on |

Both can be on together; both are remembered per device (`localStorage["to2-lesson-view"]`); both are keyboard operable
(Tab + Enter / Space). Measured on this container (software WebGL), mid-writing:

| Size | normal (tutor on) | full screen (tutor on) | board only | both |
|---|---|---|---|---|
| 390×844 | 31.4 fps · 102 % busy | 30.8 fps · 102 % | **60.3 fps · 18 %** | **60.4 fps · 17 %** |
| 844×390 | 42.6 fps · 100 % | 30.6 fps · 101 % | **60.1 fps · 20 %** | **58.8 fps · 19 %** |
| 1024×768 | 30.1 fps · 102 % | 18.3 fps · 103 % | **60.2 fps · 15 %** | **60.4 fps · 16 %** |
| 1440×900 | 13.7 fps · 102 % | 11.2 fps · 101 % | **59.0 fps · 16 %** | **58.6 fps · 15 %** |

Page frame rate (rAF) over 3 s of chalk writing, and main-thread busy time (CDP `TaskDuration` / wall time; > 100 % =
the GPU-less renderer's work spills over). `docs/plan/lesson-fullscreen/after/fps.json` has the 3D stage's own stats too
(11 draw calls, 30 k triangles, DPR 1.75). Software WebGL (SwiftShader) makes the tutor-on numbers far worse than a real
GPU: **compare the columns, not the absolute values.** Board only takes the page from GPU-bound to idle-ish: 60 fps at every
size, the main thread ~5× less busy. Full screen with the tutor on is *slower* here at 844×390 / 1024×768 / 1440×900 only
because the sidebar is gone and the 3D canvas has more pixels to fill in software; at 390×844 (no sidebar either way) it
is unchanged. Before (production, `before/fps.json`): 31.3 / 47.7 / 32.0 / 12.9 fps — the same as "normal" after, within
noise (the 844×390 normal shot now shows the whole classroom instead of a strip, so more pixels again).

## 1. What changed

**New**
- `src/lib/lesson/viewPrefs.ts` — the two switches, remembered per device (zustand store + `loadView` / `saveView`, every
  storage call in try/catch: blocked storage = defaults, the choice lasts for the visit). Same pattern as
  `src/lib/a11y/settings.ts`; a file of its own because these are lesson display choices, not inclusive-mode settings.
- `src/lib/client/fullscreen.ts` — the Fullscreen API with the `webkit` prefix fallback, `fullscreenchange` /
  `webkitfullscreenchange`, `screen.orientation.lock("landscape")` / `unlock()`. Never throws: where there is no API
  (iPhone Safari, the Capacitor Android WebView) it reports "not supported" and the lesson only hides its own chrome.
- `src/lib/lesson/boardOnly.ts` — `noTutor()` (every call a no-op, every promise resolved), `boardOnlyWrite()` (the
  board draws the commands by itself: each waits for its line's voice — `chalkGate` — and for a held lesson, `ms`
  shared by natural length like `stage.write`) and `boardOnlyStage()` (the runner's stage without its tutor; used by the
  runner tests).
- `src/components/stage/switchTutor.ts` — the ONE tutor object the stage hands the lesson: it forwards to the 3D tutor,
  or to nobody. Switching away ends the waits already running on the old tutor (a walk, a gesture), so a lesson never
  hangs on a tutor whose frames stopped.

**Changed**
- `ClassroomStage.tsx` — new prop `boardOnly`. The handle (`StageHandle`) is now created once per tutor id and stays
  the same object when board only goes on or off (the lesson run is not restarted; `onReady` is not called again). In
  board only: the three.js effect doesn't run (or its scene is disposed: renderer, GPU memory, rAF loop), the `<canvas>`
  is unmounted, `write` uses `boardOnlyWrite`, `toFront` / `moveFloor` resolve at once. Coming back, the tutor model
  loads again (the GLB template is cached in memory) and is placed at the reading spot beside the chalk, facing the
  learner. Unchanged with the switch off: the stand-in tutor after 6 s, the no-WebGL fallback, the front-safe gestures,
  writing with the hand.
- `geometry.ts` — `boardView(cw, ch)`: the painted board (+ 4 % margin) as large as the box allows, centred; one fixed
  framing per box, like `restView`. And `restView` now treats a phone-width box that is wider than tall (a phone held
  sideways) like a tablet box: the whole classroom (the phone frame cut the tutor at the waist).
- `write.ts` — `writeOnBoard` stops waiting for the hand when the stage's tutor was switched away mid-command (board only
  turned on while he writes): the board finishes the command by itself. Before this, the command waited for a hand that
  no longer moved, up to its pen budget (seconds per command).
- `scene3d.ts` — `dispose()` ends a floor move in progress (and its timeout fallback no longer needs a tutor): a lesson
  awaiting it never hangs.
- `StageLesson.tsx` — the two buttons, the full-screen logic (below), the corner portrait, `data-fs` /
  `data-board-only` on the lesson root, `<ClassroomStage>` mounted only after the device's choice is read (so board only
  never starts loading three.js).
- `lesson.css` — `html[data-lesson-fs] .app-sidebar { display: none }`; the HUD gap 12 → 8 px (three round buttons on the
  right); the portrait + its ring (`@keyframes lesson-face-pulse`; a steady ring under `prefers-reduced-motion` and calm
  mode); **a landscape layout for phones held sideways** (`orientation: landscape` and height ≤ 560 px): the stage
  left, the panel a 300–380 px column on the right, slightly smaller caption / tiles / talk bar, the tip line hidden.
  Before, the stacked panel covered the whole 390 px tall stage (see the 844×390 "before" shots) — and full screen turns
  phones sideways.
- `TabShell.tsx` — the sidebar gets the class `app-sidebar` (the hook for the rule above).
- `icons.tsx` — `expand`, `shrink`, `board`. `uz-lesson.ts` — `fullscreen`, `fullscreenExit`, `boardOnly`.

**Full screen, in detail** (`StageLesson.tsx`)
- On: our chrome is hidden at once (`html[data-lesson-fs]`). Then `document.documentElement.requestFullscreen()` (or
  `webkitRequestFullscreen`) inside the tap. A phone held upright (coarse pointer, portrait, short side < 600 px) then
  tries `screen.orientation.lock("landscape")`; failures are ignored.
- The browser leaves full screen by itself (Esc, back gesture, F11): the mode ends too (and the orientation unlocks).
- Off (the button): `exitFullscreen()` + unlock. Leaving the lesson (✕ → Chiqish, the done screen, any navigation:
  unmount) always exits the browser's full screen, unlocks and shows the chrome again; the *choice* stays remembered, so
  the next lesson opens with the chrome hidden, and the browser's full screen comes back with the first tap in it (a
  browser allows full screen only inside a tap).
- **Deviation from the brief: full screen is requested on `<html>`, not on the lesson root.** The lesson's sheets (exit,
  settings, report) are portalled to `<body>`; with the lesson root in full screen they would be outside the full-screen
  element and invisible (the ✕ → "Darsni to‘xtatasanmi?" sheet could never open). `<html>` keeps every overlay; what is
  on screen is the same.
- Not `position: fixed`: TabShell's `.page-in` wrapper keeps a transform after its slide-in, which traps a fixed box
  (it measured 0 px tall). The lesson is already 100dvh tall; with the sidebar gone it is the whole width.

## 2. Checks

All run in this container against `pnpm dev` (`MOCK_AI=1`, TTS stubbed with `204`: 0 VoiceLab calls).

| Check | Result |
|---|---|
| `node scripts/tsc-ci.mjs` | ✔ no new type errors (only the known worker-type ones) |
| `pnpm vitest run` | ✔ 89 files, 1 182 passed, 1 skipped (as on main) |
| `pnpm build` | ✔ |
| e2e, 1 worker: `lesson-view` (new, 2 tests), `stage-lesson` (9), `stream` (5) | ✔ 16 / 16 (11.3 min) |
| e2e, 1 worker: `a11y`, `answers`, `app-feel`, `flow`, `inclusive2`, `report` (the other specs that open a lesson) | ✔ 47 / 47 (8.4 min) |

**New unit tests**
- `src/lib/lesson/viewPrefs.test.ts` — defaults, save + load (together or one switch at a time), junk / wrong types /
  extra keys never turn a switch on, storage that throws on read or write (defaults, no throw), the store's `hydrate` +
  `set` (saves).
- `src/lib/lesson/runner.test.ts` › *board only (no tutor)* — the demo lesson run with `boardOnlyStage()` produces the
  **same lines and chalk in the same order** as with the tutor, with no tutor walks / turns; a tutor whose walks,
  gestures and step-aside never end can't hold the lesson; barge-in still
  pauses → answers on the note layer → resumes the same step. › *boardOnlyWrite* — every command drawn in order, each
  after its voice gate (`chalkGate`) and while the board is running (held during a pause), `ms` shared by natural length.
- `src/components/stage/switchTutor.test.ts` — nobody there: every call a no-op, every promise resolved at once, `root` is
  the stand-in; forwarding (with the calm setting); switching to nobody ends a pending walk.
- `src/lib/client/fullscreen.test.ts` — standard + `webkit` paths, no API (returns false, never throws), a rejected
  request, `orientation.lock` missing / rejecting.
- `src/components/stage/geometry.test.ts` — `boardView` fits the board (+ margin) and centres it for phone / landscape /
  tablet / desktop boxes; `restView` frames a sideways phone like a tablet.

**New e2e** (`e2e/lesson-view.spec.ts`, 1024×768)
1. Mid-lesson: both buttons ≥ 44 px, named, tooltip = name. While the tutor writes, board only via the keyboard (focus +
   Enter) → no `<canvas>`, the portrait's ring follows the voice, no 3D tutor, remembered. Full screen too → sidebar
   hidden, lesson 1024 px wide, captions / progress stay. A typed barge-in question → answer → *Davom et* → same step.
   Keypad answer. Board only off → the canvas and the tutor come back mid-lesson. The browser leaves full screen by
   itself → our mode ends, sidebar back; on again. Last answer → *Dars tugadi!* → *Xaritaga*: chrome back, the browser's
   full screen left, the choice still remembered.
2. A lesson opened with board only remembered never requests the three.js chunk or the tutor model, and the board
   fills > 75 % of the stage width.

## 3. Screenshots

`docs/plan/lesson-fullscreen/` — one comparison sheet per size (columns: before = production · normal · full screen ·
board only · both; rows: mid-writing / at the first question):
`sheet-390x844.jpg`, `sheet-844x390.jpg`, `sheet-1024x768.jpg`, `sheet-1440x900.jpg`.
Full-size shots (DPR 2): `before/<size>-normal-{writing,question}.jpg` (production `ff1444a`, normal only — the modes
didn't exist) and `after/<size>-<normal|fs|board|both>-{writing,question}.jpg`. Made with
`node scripts/lesson-view-shots.mjs <base> <outDir>` (also writes `fps.json`).

What they show:
- **390×844** — the phone in portrait has no app chrome on a lesson, so "full screen" looks the same as normal in a
  screenshot (on a real phone the browser bars go and the phone turns sideways). Board only: the board fills the stage,
  the portrait sits bottom-left.
- **844×390 (phone held sideways)** — before: the stacked panel covered the stage (a strip of classroom). After: stage
  left, panel right; full screen drops the sidebar; board only gives a readable board.
- **1024×768 / 1440×900** — full screen = no sidebar, the lesson uses the whole width; board only = the board large and
  centred, the portrait in the corner.

## 4. Not done / notes

- **Not verified on real devices.** Headless Chromium can't show the browser's own full-screen UI, and it has no
  orientation lock. The Fullscreen API path (incl. leaving with Esc) is tested in the e2e; the `webkit` path and
  `orientation.lock` failures only in unit tests. Needs a check on: Android Chrome (full screen + turning to landscape),
  iPhone Safari (no API: only our chrome hides — and phones in portrait have none on a lesson, so the button changes
  little there), iPad Safari (`webkitRequestFullscreen`), the Capacitor Android app (WebView: no API, nothing should
  throw).
- **Deviation:** the browser's full screen is requested on `<html>`, not the lesson root (portalled sheets — see §1).
- **"Leaving the lesson always exits"** = the browser's full screen and the hidden chrome end on leaving; the *choice*
  stays remembered per device (the brief asked for both). The next lesson opens with the chrome hidden and re-enters the
  browser's full screen on the first tap (browsers allow it only inside a tap); the full-screen button's own tap is
  excluded so it never flashes on then off.
- Turning board only **off** mid-lesson reloads the 3D tutor (the GLB is cached in memory; ~1 s with software WebGL);
  meanwhile the lesson goes on with the board alone. He appears at his reading spot, facing the learner (no walk in).
- The fps numbers are software WebGL in a 4-core container; a real phone GPU will be much better with the tutor on.
  The gain that carries over: board only skips three.js entirely (no chunk, no model, no GPU context, no rAF loop).
- `MOCK_AI=1` throughout, TTS stubbed: 0 VoiceLab credits, no deploy, no migration, no new dependency, `mobile/`
  untouched. Not merged, not deployed: branch `feat/lesson-fullscreen` only.
