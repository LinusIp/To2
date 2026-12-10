# Buddy v5: phone feedback fixes (Android app, 10 Dec)

Branch `fix/phone-feedback`, started from `main` at `8eb5961`, the version that is live. Mock mode only: no VoiceLab calls, no deploy, no keys.

The owner tried v5 in the Android app, which is a Capacitor WebView of the live site, and reported four problems:

1. The status bar is blue.
2. Screens don't scroll down to show more lessons.
3. The tutor picker doesn't move and its art is low resolution.
4. The splash wordmark should be white.

| # | Commit | What |
|---|---|---|
| 1 | `68f425d` | Status bar and navigation bar follow each screen's `theme-color`, with dark icons |
| 2 | `6c37ea4` | Touch drags that start on a card scroll the screen again, plus a new e2e test (`e2e/touch-scroll.spec.ts`) |
| 3, 4 | `4ff2a82`, `502bb40` | The picker tutor moves, the art goes through one constant (`TUTOR_RENDERS`), and the splash wordmark is white |

The screenshots are in `shots/phone-feedback/`. Each one shows **before** (`main 8eb5961`) on the left and **after** on the right, at 412 × 915 and 360 × 640. They were taken with Playwright Chromium in touch-phone emulation (`isMobile`, `hasTouch`).

---

## 1. Blue status bar

**Cause.** The app hard-coded the To2 blue `#2563eb` in three places:

- `MainActivity.java`: `setStatusBarColor(#2563eb)`
- `colors.xml`: `colorPrimaryDark`
- `styles.xml`: `android:statusBarColor`

The Capacitor `backgroundColor` and the local `www/index.html` were blue as well. The web side already set `<meta name="theme-color">` per screen in `src/lib/client/ground.ts` (`applyGround`). The Android shell ignored it, and the Capacitor StatusBar plugin that `applyGround` tries to call is not installed.

**Fix.**
- **A small JS bridge.** `MainActivity` adds `window.BuddyAndroid.setBars("#rrggbb")` in an override of `load()`, so it exists before the bridge loads the site and is already there on the first page. It accepts only a `#rrggbb` string.
- **Bar colours and icons.** The bridge paints the status bar and the navigation bar in that colour. It uses dark icons when the colour's luminance is above 0.179, the point where black text starts to read better than white. So paper, sand and teal get dark icons, and ink gets white ones.
  - Dark status icons need Android 6+. On Android 5 a light colour falls back to an ink bar.
  - Dark navigation icons need Android 8+. Below that a light colour falls back to an ink navigation bar.
- **The web side.** `applyGround` calls `BuddyAndroid?.setBars(hex)` right after it sets the meta tag. The colours this gives:
  - teal on the splash and Welcome;
  - paper on every tab screen;
  - sand-soft on Settings.
- **Before the page paints.** The app starts on paper with dark icons, through `applyBars(PAPER)` in `onCreate` and the theme's `windowLightStatusBar` / `windowLightNavigationBar`.
- **Other colours.** `colorPrimary` is now teal. The Capacitor `backgroundColor` and `www/index.html` are now paper.
- **Unchanged.** `production.json`, which is the WebView URL, still points at `https://to2.locallabs-io.workers.dev`.

**Check.** There is no Android SDK here. A `javac` parse of `MainActivity.java` reports no syntax errors, only the expected missing-symbol errors for the Android classes. The real compile runs in `.github/workflows/android.yml` once this reaches `main`, because the workflow only runs on `main` pushes that touch `mobile/**`. I did not dispatch it by hand: a dispatch could also run the signed-release job, and that job publishes a GitHub Release.

**Not changed, to note:**
- The **native launch splash** (`res/drawable*/splash.png`) is still the old blue "To2" image. It shows for a moment before the WebView appears. It needs new art, then `npm run assets` in `mobile/`, whose script also still has `#2563eb` in it.
- The **offline page** (`www/offline.html`) is still blue.
- The **launcher icon** is unchanged.

## 2. "It is not scrolling down to see other lessons"

**Reproduced.** In Playwright touch emulation, a CDP `Input.dispatchTouchEvent` drag that **starts on a card** did not move the page at all. A drag that starts in the gap between cards did. I saw this on every tab screen:

| 360 × 640, drag from 60 % to 20 % | start on a card | start in the gap |
|---|---|---|
| Darslar `/fan/matematika` | 0 px | 313 px |
| Dunyo `/home` | 0 px | 161 px |
| Profil `/profile` | 0 px | 324 px |

On a phone most of each screen is cards, so it felt like the screen does not scroll. The same happens at 412 × 915. `mouse.wheel` and `scrollTo` don't show it, which is why the older tests missed it.

**Cause.** `src/app/globals.css` had `* { overscroll-behavior: none }`. Chrome treats every `overflow: hidden` box as a scroll container. Every v5 bento card (`.v5-bento`), the stage cards and the round avatar wells are `overflow: hidden`. With `overscroll-behavior: none` on those boxes, a vertical drag that starts inside one can't pass on (chain) to the page. Nothing in the Android shell takes vertical touches: `OVER_SCROLL_NEVER` only removes the glow.

I checked and ruled out the other suspects:
- No leftover fixed layer from the splash or intro.
- No `touchmove` `preventDefault`: Welcome's `SwipeStart` uses pointer events and `touch-action: none` on the knob only.
- No `overflow: hidden` on html, body or main.

**Fix.**
- `html, body` keep `overscroll-behavior: none`, so there is still no pull-to-refresh and no bounce at the page's ends.
- The `*` rule now only hides scrollbars.
- The real inner scrollers opt in with `overscroll-behavior: contain` (new `.scroll-contain` class), so they still don't hand their scroll to the page:
  - the lesson error overlay;
  - the system overlay;
  - the Ustoz chat log;
  - the desktop lesson transcript.

**Ustoz.** At max scroll the «Ustozing» cards end 6 px above the sticky ask bar. That holds at 412 × 915, 360 × 640, and with 115–130 % text. The owner's report is the same scroll bug: their finger started on the stage card or a chip, the page didn't move, and the cards stayed under the ask bar. On a taller screen (412 × 915) everything fits without scrolling.

**New e2e test: `e2e/touch-scroll.spec.ts`.** It checks Dunyo, Darslar, Ustoz, Profil and the topic page `/tower/kasrlar` at 412 × 915 and at 360 × 640. For each screen:
1. Touch-drag with CDP touch events, the first drag starting on an `overflow: hidden` card. The page must move.
2. Keep dragging until the page stops.
3. Check that the page reached its end and that the last content item ends fully above the dock and the Ustoz ask bar.

**Result.** 10/10 pass on this branch. On the old CSS, 8 of 10 fail. The two that pass there are Dunyo and Ustoz at 412 × 915, which fit the screen without scrolling.

![Darslar 360](shots/phone-feedback/darslar-dragged-360.webp)

The shots in `*-dragged-*.webp` were taken after three drags that start at 25 % across and 60 % down:
- **Darslar and Dunyo:** before, the page did not move; after, it reaches the last row.
- **Ustoz at 360:** the drag starts on a chip, which is not clipped, so it scrolled before the fix as well. The shot shows the end state: the cards sit clear of the ask bar.

## 3. Tutor picker: moving, sharper art

**What I chose: CSS on the render images, not the live 3D `TutorHero`.**
- The 3D tutor would bring three.js (about 150 KB gzipped) and a GLB model, and need WebGL on the very first screen a new learner sees on a cheap phone.
- The picker shows three tutors at once, but the 3D hero has room for only one.
- Images with `transform` animation cost almost nothing and stay sharp.

**Art.** The owner's high-res renders (`public/v5/tutors/{blokbek,lola,ziyo}.webp`) **are not on `main` yet**.
- Every full-body tutor now goes through one constant in `src/components/v5-tutor/art.ts`: `TUTOR_RENDERS` (currently `false`). It covers the splash Blokbek, the Welcome Blokbek, the Ustoz stage and the picker.
  - `false`: the current 572 px stand renders.
  - `true`: `/v5/tutors/<id>.webp`.
- **When the files land, flip it to `true` in the same commit.** `src/components/v5-tutor/art.test.ts` fails while the constant and the files disagree.
- If the new renders have more empty space around the figure than the stand renders do (those are cut to the figure's outline, 568 px tall on a 572 px canvas), adjust these two values:
  - `.w5p-face .w5p-fig { height: 150px; margin-top: 6px }` in `welcome-v5.css`, the picker crop;
  - `.v5t-stand` and `.w5-splash img` heights.

**Picker.**
- Each card's 80 px well keeps the mockup size. It now shows the **full-body render cropped to head and shoulders**, at 3.8 image pixels per CSS pixel with today's art, against 2.65 for the old 212 px face. The new renders will be sharper still.
- The **chosen** tutor:
  - wiggles when picked (−6° / +5° / −2°, a 3 px lift);
  - while its well pops (scale 0.94 → 1.07 → 1);
  - then breathes with a slight sway and bob, on a 3.6 s loop of ±1.6°, 2 px and 1.5 % scale.
- The other two tutors stand still.
- Only `transform` is animated. `prefers-reduced-motion` and the in-app calm setting (`html[data-calm]`) turn it off.
- The picker no longer matches the mockup pixel for pixel (see `welcome-report.md`), because the mockup's face crops have been replaced by the render.

Ustoz hero card and splash: both use `v5Stand(...)`, so they switch to the new renders together with the picker.

Dunyo hero: left as it is. It uses the waist-up waving art (`tutorArt(..., "wave_half")`), cut off at the bottom of the card. Using a full-body render there needs a crop tuned on the real files. TODO once they land.

![picker 412](shots/phone-feedback/picker-412.webp)

## 4. Splash wordmark white

`.w5-splash h1` and `.w5-intro h1` (the opening video) are now white (`#fff`).

The wordmark is a logotype, which WCAG 1.4.3 exempts from the contrast rule, so it is drawn as the Welcome wordmark is. CSS paints it from `data-wm` (`::before`), and the h1 keeps a hidden «buddy» for screen readers. Axe's contrast check therefore doesn't count it as body text, and the page still has its one h1 named «buddy».

The tagline stays ink. It reads fine under the white logo.

![splash 412](shots/phone-feedback/splash-412.webp)

---

## Checks (all on this branch)

| Check | Result |
|---|---|
| `pnpm vitest run` | 111 files, 1576 passed (4 skipped), including the new `art.test.ts` |
| `node scripts/tsc-ci.mjs` | no new type errors |
| `pnpm build` | passes |
| e2e: `welcome-v5`, `touch-scroll` (new), `app-feel`, `learn-screens`, `tower`, `a11y`, `tabbar`, `progress-screens` | **69 passed** |

New tests in `welcome-v5.spec.ts`:
- The picked tutor wiggles, then breathes, and the others don't. The figure is a render at ≥ 2.5× density.
- Reduced motion leaves the figure still.
- The splash h1 is «buddy» and white.

Next steps for the main session:
- Flip `TUTOR_RENDERS` when the renders land.
- Merge, then deploy with `scripts/release.mjs`.
- The APK rebuilds on the merge, because `mobile/**` changed. Install it to see the new status bar. The other three fixes only need the web deploy, since the app loads the live site.
