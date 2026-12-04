# Wave 1 · W4 — account screens (`fix/account-screens`)

Base: `origin/chore/focus-core-tutor` @ `1e7e99d`. Fixes from agent C's mockup diff (#7, #9, #10, #12, #13, #14 Offline only)
and agent B's UI audit (P1-5, P2-6, P2-11). Mock AI only, no voice calls (`/api/tts` + `/api/stt` stubbed to 204 in every run).

## What changed

| # | Screen | Change | File |
|---|---|---|---|
| 1 | Onboarding (tutor, grade, placement, goal, profile) | The body starts 8 px lower (bubble at y 84, as in the mockup). The option lists start 40 px under the bubble (y 196). The rows are 10 px apart, and the goal rows are 60 px tall. Every row now sits within 1–2 px of the mockup. The tutor cards are 101 px vs 100 px in the mockup (they were 109). | `Frame.tsx` (`StepFrame` body `pt-7!`), `Onboarding.tsx` |
| 1 | Onboarding, tablet (B P2-11) | On `md:` the step content is centred between the progress bar and the footer, so the ~550 px blank gap above the CTA is gone. | `Frame.tsx` |
| 1 | `OptionRow` | A new optional `className` prop. Nothing else about the API changed, and it defaults to `""`, so the ReportSheet tiles get the same classes as before. | `ui/v4/Bits.tsx` |
| 2 | Parent PIN | The keypad is `max-w-[340px]` with full-width keys (100 × 68 px, 26 px digits). It sits 60 px off the bottom, so it is 68 px higher, and the title is at y 184. Both match the mockup. | `app/parent/page.tsx` |
| 3 | Profile | The avatar keeps the colour picked in onboarding and is now 78 px. The header is tighter: "Statistika" moved from y 210 to 181 (−29 px; the mockup has it at 176) and the stat grid from y 250 to 217 (mockup 208). The tutor link keeps its 44 px tap target. | `app/profile/page.tsx` |
| 4 | Settings (B P2-6) | Rows are 76 px, the height the mockup actually renders (see the note below). The old SINF group is split into **Hisob** (grade, change tutor, re-check) and **Ma'lumot** (privacy). "Boshidan boshlash" sits alone at the end in the danger tone (`wrong-ink` amber; the design rule is "never red"). The **confirm sheet was already there** (Bekor qilish / Boshidan boshlash). Its destructive button was red (`subj-english-ink`) and is now amber too. New i18n keys: `sx.settings.account`, `sx.settings.info` (added only). | `app/settings/page.tsx`, `i18n/uz-screens.ts` |
| 5 | Qulaylik (B P1-5) | The CTA is in the shared sticky `.v4s-foot`, so it is on screen at 360×800 without scrolling. From Sozlamalar there is still no CTA (the back button is enough). | `app/qulaylik/page.tsx` |
| 6 | Splash · Welcome · Update | Full-body `public/characters/<id>_wave_full.webp` at the mockup size: Splash is Ziyo, 190 px wide. Welcome is Lola, 132 px tall, standing on the map at the mockup's spot (relative to the map). Update shows the learner's tutor, 200 px tall. The helper is `waveFull()` in `Frame.tsx`. | `Start.tsx`, `System.tsx`, `Frame.tsx` |
| 7 | Offline | The globe disc is 150 px (was 124) and the icon 72 px. | `System.tsx` |

No change to `globals.css`, `ReportSheet.tsx`, `Voxel.tsx`, `icons.tsx` or `TabShell.tsx`. `.v4s-body`, `.v4-option` and `.v4-row` are unlayered, so the per-screen overrides use Tailwind's `!` instead of editing those rules.

**Note on "rows ≈ 54 px" (settings).** The mockup's settings rows are `min-height:60px; padding:8px 14px` with no `box-sizing`, so they render **76–78 px** tall. The app's rows were 60 px (border-box). C's diff says the app rows were shorter than the mockup's, so I matched the rendered mockup (76 px). If 54 px was really meant, change one class: `[&_.v4-row]:min-h-[76px]!` in `app/settings/page.tsx`. The onboarding option rows in the mockup are 56 px (grade) and 60 px (goal), and the app now matches both.

## Checks

- `pnpm typecheck`: clean. `pnpm vitest run`: 79 files, 1058 passed (1 skipped). `pnpm build`: green.
- e2e, one worker, mock AI, TTS stubbed (`a11y`, `inclusive2`, `progress-screens`, `tabbar`): **36 / 36 passed**. They cover axe on splash/qulaylik/settings, the 360/375 text-scale overflow checks, OnbGoal/OnbReminder saving, ParentPin set/lock/wrong-PIN, Profile badges, and the routes without a tab bar. The repo's pinned Playwright has no bundled browser here, so the suite ran through a scratch config that only sets `launchOptions.executablePath` to the preinstalled Chromium. No repo file was changed for this.

### C's runner (390×844, DPR 1) — % pixels / % 13 px blocks that differ from the mockup

| Screen | before px / blk | after px / blk |
|---|---|---|
| Splash | 13.7 / 17.9 | **1.0 / 0.7** |
| Welcome | 39.8 / 51.9 | 37.8 / 49.8 |
| OnbTutor | 11.6 / 10.9 | **5.7 / 3.9** |
| OnbGrade | 11.3 / 10.5 | **2.0 / 2.8** |
| OnbPlacement | 4.2 / 8.1 | 2.4 / 3.9 |
| OnbGoal | 9.9 / 14.9 | **2.0 / 0.4** |
| OnbProfile | 8.8 / 16.9 | 6.1 / 6.9 |
| Profile | 12.6 / 22.6 | 11.4 / 18.5 |
| Settings | 8.1 / 15.0 | 4.8 / 5.8 |
| ParentPin | 6.6 / 7.4 | **1.5 / 1.2** |
| Update | 11.3 / 15.0 | 6.7 / 10.3 |
| Offline | 3.2 / 5.9 | 3.6 / 8.4 |

- **Welcome** stays high because the hero differs from the mockup: the mockup's hero is 500 px tall with the map shifted 40 px up, while the app's is `56dvh` with the map at the top, and the app has no "Menda hisob bor" button. The pose and size now match.
- **Offline** rose slightly. The disc is now the mockup's size, but `StateScreen` centres its content vertically, while the mockup pins it at y 150, so the bigger disc pushes the text a little further from the mockup (h1 at y 361 vs 324).
- **Profile** keeps the filled avatar on purpose. Its remaining diff is data (0 streak/XP) and the 26 px name vs 22 px.

### B's runner (360, 393, 412, 820; onboarding also as a first visit)

- There are no new overflow, truncation, broken-image, small-tap or axe findings on onboarding, profile, settings, qulaylik or parent.
- Qulaylik at 360: the CTA is in view on load (sticky footer). Before, it sat at the end of the page. The runner's 2 new "occluded" items are the page content scrolling under that sticky footer, as on onboarding.
- Onboarding at 820: the content block is centred (see `onboarding-new-820x1180-{before,after}.png`).
- Settings is longer (1094 → 1394 px) because of the taller rows and the extra groups. The header is sticky.

## Images (`docs/plan/wave1/w4-account/`, DPR 1, 8-bit palette)

`<Screen>-mock.png`, `<Screen>-before.png` and `<Screen>-after.png` for the 12 screens above. From B's runner: `onboarding-new-820x1180-*`, `qulaylik-360x800-*`, `settings-360x800-bottom-*`, `parent-360x800-*` and `profile-360x800-*` (before/after). `settings-restart-confirm-after.png` shows the confirm sheet.

## Open issues

- `/qulaylik` at 360 opens already scrolled a little: the top card is cut under the header. This happens before and after the change, probably from the initial focus on "Oddiy". It is not fixed here because it belongs to the a11y panel, which this session does not own.
- On Welcome, the hero height and map offset vs the mockup (500 px hero, map −40 px) and the missing "Menda hisob bor" (guest-only, on purpose) were left as they are.
- On Offline and Update, `StateScreen` centres its content vertically, while the mockups pin it at the top (y ≈ 150). That is a shared `StateScreen` layout decision.
- The ReportSheet tiles were checked in code only: `OptionRow`'s new `className` prop defaults to `""`, so the tiles get the same classes. I could not render the sheet headlessly in this run.
- C's limits apply here too: art mapping for the mockup blobs, a fresh guest's data, and no real device.
