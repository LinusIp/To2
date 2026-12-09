# Buddy v5 "Playful Bento": pre-release QA

Branch `feat/ui-v5-qa`, from `feat/ui-v5` at `3a297ad`. QA on 9 Dec 2026.

How it was run:
- Mock dev server (`MOCK_AI=1`, no `.dev.vars` keys). TTS and STT were stubbed in the browser, so no VoiceLab calls.
- Accounts used the mock email (`/api/auth/config` → `{"google":"mock","email":"mock"}`).
- No deploys, no keys and no remote D1. Test accounts lived only in the local dev database, and the one I created was
  deleted at the end.

Screenshots are in `shots/qa/`.

## Verdict: **GO**, with the open issues below accepted or scheduled

Nothing is broken:
- All 102 e2e specs pass, before and after the fixes (a11y with inclusive mode off and on included).
- Unit tests, typecheck and build pass.
- No console errors or 5xx responses on any of 36 routes × 4 sizes.
- No content hides under the dock, and nothing scrolls sideways.

The blocking problem was the owner's new clay maths island on Welcome: on every phone size it hung over the headline.
It is fixed, together with four smaller problems.

What is left is design or product decisions, not defects:
- the first run takes 8 taps to the first lesson (this predates v5);
- `/roadmap` and `/map` still use the v4 look;
- the lesson-end screen still shows the old voxel island.

## Checks

| Check | Before fixes | After fixes |
|---|---|---|
| `pnpm vitest run` | 108 files, 1546 passed (4 skipped) | 108 files, 1546 passed (4 skipped) |
| `node scripts/tsc-ci.mjs` | no new type errors | no new type errors |
| `pnpm build` | green | green |
| e2e, **all 16 specs** (102 tests, Chromium, dev server, mock) | **102 / 102 passed** (21.9 min) | **102 / 102 passed** (21.7 min) |
| `a11y.spec.ts`: axe on splash, qulaylik, home, settings, tutors, profile, lesson, lesson-question, quiz, with inclusive mode **off and on** | passed | passed |
| Console errors / page errors / HTTP 5xx | 0 on all 36 routes × 4 sizes, plus the first-run and accounts flows | 0 |
| Reduced motion (`prefers-reduced-motion: reduce`) | Running animations on `/`, onboarding, Dunyo, Darslar, topic, Ustoz, Profil, lesson: **0**. Without it, only the Ustoz equaliser runs (5 bars). | same |
| Dock overlap (scrolled to the end, every tab screen, phones) | none: content ends 20 px above the dock | none |
| Sideways scroll | none | none |

The e2e suite ran through an uncommitted local Playwright config. It points the pinned `@playwright/test` 1.56.1 at the
container's Chromium, as in the earlier reports.

## Pass / fail per screen × size (after fixes)

✅ pass · 🔧 failed and fixed here · ⚠️ works, but has an open issue (see the list) · — not applicable

| Screen | 390 × 844 | 360 × 640 | 768 × 1024 | 1440 × 900 |
|---|---|---|---|---|
| Splash | ✅ | ✅ | ✅ | ✅ |
| Welcome (clay islands, Blokbek, tags) | 🔧 island over headline | 🔧 island over headline, wordmark on the scene | ✅ | 🔧 island rock cut by the screen edge |
| Tutor picker | ✅ | ✅ | ✅ | ✅ |
| Onboarding: grade, goal, reminder, profile, ready, qulaylik | ✅ | ✅ | ✅ | ✅ |
| Dunyo: hero, subject bento with clay islands | 🔧 long title under the tutor; Ziyo shown as Blokbek | 🔧 same | 🔧 Ziyo art | 🔧 Ziyo art |
| Darslar: progress card island, filters, topic grid, locked topic | ⚠️ #4 | ⚠️ #4 | ✅ | ✅ |
| Subject sheet `?subjects=1` | ✅ | ✅ | ✅ | ✅ |
| Topic page: done (Natural sonlar), current (Kasrlar), locked (Ifodalar) | ✅ | ✅ | ✅ | ✅ |
| Ustoz: chips, tutor switch, ask bar mic + keyboard | ✅ | ⚠️ #7 | ✅ | ✅ |
| Ustoz chat `/tutors/ask` | ✅ | ✅ | ✅ | ✅ |
| Profil: stats links, weekly bars, settings, achievements, save card | ✅ | ✅ | ✅ | ✅ |
| Settings | ✅ | ✅ | ✅ | ✅ |
| `/progress` | ✅ (its links lead to #2) | ✅ | ✅ | ✅ |
| `/rewards`, `/review` | ✅ | ✅ | ✅ | ✅ |
| Practice quiz | ✅ | ✅ | ✅ | ✅ |
| Maths lesson, physics lesson (no dock) | ✅ | ✅ | ⚠️ #8 | ⚠️ #8 |
| Speaking unit `/speaking/sp-greet-hello` | ✅ | ✅ | ✅ | ✅ |
| Lesson end: Dars tugadi, Kunlik maqsad, Seriya | 🔧 white on gold · ⚠️ #3 | 🔧 · ⚠️ #3 | 🔧 · ⚠️ #3 | 🔧 · ⚠️ #3 |
| Accounts: `/profil-yarat`, `/kirish`, `/parolni-tiklash`, `/ota-ona/rozilik`, `/hisob` | ✅ (`/hisob` 🔧 with accounts off) | ✅ | ✅ | ✅ |
| `/maxfiylik`, `/qulaylik`, `/diagnostic`, `/parent`, `/teacher`, `/all-done` | ✅ | ✅ | ✅ | ✅ |
| `/roadmap`, `/map` (reached from `/progress`) | ⚠️ #2 | ⚠️ #2 | ⚠️ #2 | ⚠️ #2 |

Strips of every screen per size (final state):
- `shots/qa/screens-<size>-1.webp`: Welcome → topic pages
- `shots/qa/screens-<size>-2.webp`: Ustoz → roadmap
- `shots/qa/screens-<size>-3.webp`: lessons and accounts

![390 a](shots/qa/screens-390x844-1.webp)
![390 b](shots/qa/screens-390x844-2.webp)
![390 c](shots/qa/screens-390x844-3.webp)

## 1. First-run flow and tap count

`shots/qa/first-run-390.webp`. The same flow ran at 360 × 640, 768 × 1024 and 1440 × 900 with no errors.

The flow: splash → Welcome (swipe and tap both open the picker; `welcome-v5.spec` covers the drag) → picker → grade →
goal → reminder → profile → «Aziza, yo‘ling tayyor!» → qulaylik → first lesson → Dunyo → Darslar (filters: Hammasi 10 /
Boshlangan 1 / Tugagan 0) → topic → black pill → lesson (no dock) → quiz → «Dars tugadi!» → Kunlik maqsad → Seriya →
next lesson → Dunyo.

**Tap count:**
- **Hearing the tutor:** 1 tap (Boshlash). The picker plays the greeting and has a speaker button on each tutor.
- **First lesson:** **8 taps** (Boshlash, tutor, grade, goal, reminder, profile, «Birinchi darsni boshlash», qulaylik).
  So the ≤ 3 rule fails if "talking to the tutor" means the lesson. The v5 redesign added no steps; the onboarding
  length predates it. Listed as open issue #1.
- **Returning learner:** 1 tap (Dunyo hero → lesson) or 2 taps (Ustoz → ask bar → chat). Passes.

## 2. Clay islands (`public/v5/islands/`)

| Place | Result |
|---|---|
| Welcome stage | **Fixed.** The maths island is 357 u tall from y 230, so its rock and waterfall hung 87 u below the 500 u stage, over «Ustozing bilan har kuni bir qadam». Now the stage clips it at the pixel edge, the same way the mockup's voxel island is cut. On tablet and desktop the scene is a little smaller, so the whole island fits on screen. English and physics islands, tags and Blokbek: no collisions at any size. |
| Welcome, short phones (360 × 640, 375 × 667) | **Fixed.** The scene shrinks to fit, but the "buddy" wordmark stayed full size at 22 / 60 px, on top of the English tag and island. It now scales and moves with the scene; at 390 × 844 it is unchanged. |
| Dunyo subject cards | OK at every size. The top 70 px of each island sits under the meta line with a small gap, even at 360 px. Kimyo is faded and desaturated. |
| Darslar progress card | No collision. The 140 px island takes the right side, so long section names are cut («Bo‘linish va EK…») at ≤ 390 px (#4). |
| Topic page card | OK at every size. |

![Welcome before / after](shots/qa/fix-welcome-before-after.webp)

## 3. Accounts (mock email)

`shots/qa/accounts-390.webp`.

| Step | Result |
|---|---|
| Profil, guest, accounts on → «Natijalaringni saqla · Kirish» card | ✅ shows |
| «Kirish» → `/profil-yarat`: age 12 → name → email + password → parent email → «Ota-onangga xat yubordik!» | ✅ |
| Parent link from `/dev/mail` (kind `consent`), opened in another browser → «Roziman» | ✅ «granted» |
| `/hisob` → consent «Berilgan»; verify link from `/dev/mail` | ✅ |
| Profil as an account → no save card | ✅ |
| Log out (`/hisob` → Chiqish) → Welcome with the «Hisobdan chiqding» toast | ✅ |
| Log in at `/kirish` → `/home` | ✅ |
| Password reset: `/parolni-tiklash` → link → new password → «Parol yangilandi. Endi kir.» → log in with the new password | ✅ |
| Delete the account (`/hisob`) | ✅ |
| **Email "off"** (`/api/auth/config` stubbed in the browser): no «Menda hisob bor» on Welcome, no save card on Profil, no «Profil yarat» row in Settings, «tez orada» on `/profil-yarat` and `/kirish` | ✅ |
| Email "off": `/hisob` as a guest | 🔧 It still listed «Profil yarat» and «Kirish». Both led to «tez orada», but they shouldn't show at all. Now hidden while accounts are off. |
| Email "off": lesson-end save card | ✅ `SaveCard` checks `accountsOn()` |

Server-side "off" behaviour (503 on signup, forgot and resend) was not re-tested in the browser. It is covered by
`src/app/api/auth/routes.test.ts`, which passes.

## 4. Fixes made (each small, in the screen's own files)

| # | Problem | Fix | Files |
|---|---|---|---|
| 1 | Welcome: the clay maths island hung over the headline on every phone size | Stage clips both axes. Tablet and desktop scene width `× 0.78 → × 0.6` of the height, so the island's rock ends on screen. | `src/components/screens/welcome-v5.css` |
| 2 | Welcome on short phones: the full-size wordmark sat on the shrunk scene (English tag and island) | Behind `@supports (height: 100dvh)`, on phones the wordmark's left, top and size follow the scene's width (`--aw`). Identical at 390 × 844. | `welcome-v5.css` |
| 3 | Dunyo hero: long lesson titles («EKUB — eng katta umumiy bo‘luvchi») ran under the tutor's head; at 360 px over its whole body | Title and meta capped at `min(196px, 100% − 132px)` (196 is the mockup value). Titles over 24 characters: 21 px / 1.05 (was 24 px), so they fit on two lines at 390 px. | `src/components/home/home5.css`, `src/app/home/page.tsx` |
| 4 | Dunyo hero: a **Ziyo** learner saw **Blokbek**. The mockup's extracted render (`public/v5/home/tutor-wave.webp`) is Blokbek, but it was mapped to Ziyo. | Every tutor uses their own `wave_half` render. The unused file was removed. | `src/app/home/page.tsx` |
| 5 | Lesson end: «Jami XP» was white on gold (`xp-ink`), against the "white only on black" rule. The `streak` tone had the same problem (not used on a live screen). | The banner strip is ink for every tone; the tone stays in the icon. | `src/components/ui/v4/Stats.tsx` |
| 6 | Navy left in inclusive mode: the voice-command status pill and the hearing-mode lesson caption used `#141a3a` | `bg-ink` | `src/components/a11y/GlobalVoiceCommands.tsx`, `src/components/a11y/LessonA11y.tsx` |
| 7 | `/hisob` with accounts off showed «Profil yarat» and «Kirish» to a guest | Rows only while `accountsOn()` is true | `src/app/hisob/page.tsx` |

No Uzbek copy changed, so `src/i18n/*` is untouched. No shared tokens and no e2e specs changed.

![Dunyo before / after](shots/qa/fix-dunyo-hero-before-after.webp)
![Ziyo](shots/qa/fix-ziyo-hero.webp)
![Lesson end](shots/qa/fix-lesson-end-banners.webp)
![Hisob](shots/qa/fix-hisob-accounts-off.webp)

## 5. Open issues, ranked (for the owner)

1. **Medium (product): first run = 8 taps to the first lesson.**
   - The order is Boshlash, tutor, grade, goal, reminder, profile, ready, qulaylik.
   - CLAUDE.md asks for ≤ 3 taps to the tutor. The tutor is heard at tap 1, but the lesson comes at tap 8. This predates
     v5.
   - Options: defer goal, reminder and profile until after the first lesson, and show qulaylik only once from Settings.
2. **Medium (coherence): `/roadmap` «Yo‘l xaritam» and `/map` «Aql xaritasi» are still v4.**
   - They show the voxel world island with **blue** node pins and white numbers or stars, blue legend and border on
     `/map`, and navy `#141a3a` text and circles in `MindMap` / `RoadmapGraph`.
   - They are reached from `/progress` («Hammasi» and each topic row) and from each other.
   - Not broken, but they are the only screens that still look like the old app.
   - Options: point the Progress links to Darslar / the topic pages (small), or restyle these two screens (bigger).
3. **Low–medium (art): the lesson-end screen still shows the old voxel meadow island** under the cheering tutor.
   - The owner's note says voxel islands are replaced everywhere.
   - The clay islands carry buildings, so a tutor can't simply stand on one. That needs an art or layout decision.
   - The screen's v4 colours (gold title, green goal ring, orange streak) all pass contrast.
4. **Low: Darslar progress card cuts long section names** («Bo‘linish va EK…») at ≤ 390 px, because of the 140 px
   island. Options: allow 2 lines or a smaller island.
5. **Low: the Dunyo hero at 360 px still cuts long titles** («EKUB — eng katta umumiy…»). There is no collision now.
   - The mockup's own hero render (Blokbek, removed as unused) isn't used for Blokbek either: his `wave_half` render
     leaves more room for the title.
   - Owner to confirm, since the README's "same art" rule would prefer the mockup file.
6. **Low (inclusive mode):** the hearing-mode lesson status chip is white text on purple, blue, amber or green
   (`LessonA11y.tsx`). These are deliberate status colours, all ≥ 4.5:1, but not the v5 palette.
7. **Low (by design):** on short phones (360 × 640) Ustoz's sticky ask bar covers the tutor-card row until you scroll.
8. **Info:** on tablet and desktop, `/lesson/*` keeps the side rail (shell "bare"), while `/speaking/*` has none. The
   README says "the lesson goes full width".
9. **Info:** the error toast is white on `wrong` amber (4.58:1, passes). No live screen uses the error toast now.
10. **Not verified:** real-device safe areas (notch / home indicator) and the Android WebView. In a desktop browser the
    insets are 0.

## Final run (after fixes)

On the fixed branch:
- full e2e suite: 102 / 102 passed (21.7 min);
- vitest: 1546 passed;
- tsc: no new errors;
- `pnpm build`: green. The new wordmark rule survives `css-fallback` with the same specificity as the base rule.

A final sweep of 36 routes × 4 sizes found:
- 0 console errors, 0 dock overlaps, 0 sideways scroll;
- one white-on-colour hit, the ★ pin on `/roadmap` (#2).
