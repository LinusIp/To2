# Buddy v5: Ustoz + Profil (phase 2 report)

Branch `feat/ui-v5-tutor`, started from `feat/ui-v5` at `e0b7c4e`. Screens:

- **Ustoz** `/tutors`, from `docs/design/buddy-v5/Buddy-05-Ustoz.html`.
- **Profil** `/profile`, from `Buddy-06-Profil.html`.

Mock mode throughout: no VoiceLab, no TTS, no deploy, no keys. Images are in `shots/tutor-profile/`.

## Result

At 390 × 844 (2×), pixelmatch (threshold 0.1, anti-aliasing ignored) against the mockup:

| Screen | Compared | Different pixels |
|---|---|---|
| Ustoz | whole screen | **0** |
| Profil | whole screen except the 23 px strip under the dock (y 821–844) | **0** |

Without that mask Profil shows 1 169 px (0.09 %). The strip is where the achievements section starts. It is below the
mockup's content and scrolls up into view (see "Differences" below).

How the proof was taken:
- **Sample values.** For the side-by-side, the app ran with the mockup's sample values, stubbed in the browser so the
  numbers are the same: Mehmon, 9-sinf, Blokbek, 12-day streak, 1 031 XP, level 3, 3/7 worlds, Friday = today with 24 XP.
  `live-390.png` shows the same screens with the real data of a new guest.
- **Status bar.** The mockups draw a 47 px status bar (`--safe-top`, "app: env(safe-area-inset-top)"). The app uses the
  real safe-area inset, which is 0 in a desktop browser. For the proof, `--v5t-safe: 47px` stands in for an iPhone
  status bar.
- **Equaliser.** The "Gapiryapti" bars are paused for the proof; in the app they move while the tutor talks.

![Ustoz](shots/tutor-profile/ustoz-390-side-by-side.png)
![Profil](shots/tutor-profile/profil-390-side-by-side.png)
![Live data, accounts on and off](shots/tutor-profile/live-390.png)

Tablet (768 × 1024) and desktop (1440 × 900): `tutors-tablet.png`, `profile-tablet.png`, `tutors-desktop.png`,
`profile-desktop.png`. There they use the same components in a centred 560 px column next to the side rail. The whole
Profil page, achievements included, is in `profile-390-full-page.png`. In that full-page capture the fixed dock is drawn
in the middle of the page.

## What was built

All values are copied from the mockups' CSS (`src/components/v5-tutor/v5-tutor.css`). Each rule notes the mockup
position it reproduces. The layout flows instead of using absolute positions, so it still scrolls and grows with text
size.

### Ustoz (`src/app/tutors/page.tsx`)

- **Title row.** "Ustoz" with the "Suhbatlar tarixi" circle.
- **Mint stage.** The chosen tutor's render, a speech bubble with their greeting and, while they talk, "Gapiryapti" with
  a moving equaliser.
  - The speaker circle stops the voice while the tutor talks ("Ovozni o‘chirish"). Otherwise it replays the greeting
    ("<Tutor>ning ovozini eshit"): the voice preview stays.
- **"Istalgan savolni ber".** Four chips in the mockup's order and colours, in two rows.
  - "Uy vazifamni tekshir" leads with the camera icon.
  - Each chip opens `/tutors/ask?q=…`, and the chat asks the question at once, as before.
- **"Ustozing".** Ziyo (mint), Lola (sand) and Blokbek (cyan) cards; the chosen card has a 3 px ink ring and a black
  tick.
  - Choosing a tutor saves at once (`PATCH /api/user`), shows a toast, and the tutor hops and says hello.
- **Black ask bar "<Tutor>dan so‘rash".** The mic in a teal circle opens the chat. The keyboard circle opens it with the
  text field focused (`/tutors/ask?kb=1`, a small addition to the chat page).
  - The ask bar is the screen's one black pill. On phones it sits 12 px above the dock, as in the mockup.
  - On short phones it stays visible over the cards while you scroll, and at the end of the page it settles 6 px below
    them.
- **First visit.** The tutor still introduces themself on the first visit of a session. The voice follows the old rules:
  the static greeting file or the production cache, otherwise captions only.

### Profil (`src/app/profile/page.tsx`)

- **Header.** Title "Profil" with the "Sozlamalar" circle (→ `/settings`).
- **The learner.** Avatar letter, name, "9-sinf · 2026-yil dekabridan beri" (the month in the -idan form), and the
  "Ustozing: <Tutor>" chip, which links to `/tutors`.
- **Sand "Natijalaringni saqla · Kirish" card.** It shows only when `/api/auth/config` email ≠ "off" **and** the learner
  is a guest (`useMe().account` is null). "Kirish" opens `/profil-yarat?next=/profile`, the registration flow, which links
  on to `/kirish`.
- **2 × 2 stat bento.**
  - Streak, from the progress server, with `/api/user` as the offline fallback; opens `/progress`.
  - Total XP; opens `/progress`.
  - Level; opens `/rewards`.
  - Worlds, counted as before; opens `/home`.
  - The mockup draws a light ↗ on each card, so each card is a link.
- **"Bu hafta".** Real XP per day this week (Mon–Sun) with the learner's daily goal ("Maqsad: 20 XP / kun").
  - Past days are hatched; today is solid teal with a black "N XP" tooltip; days ahead are outlined.
  - Heights use the mockup's scale, 4 px per XP (its 24 XP today = 96 px). A big day scales the week down so the tallest
    bar is at most 112 px. A day with no XP shows a 12 px stub.
  - Logic: `src/components/v5-tutor/week.ts`, tested in `week.test.ts`. Each bar has a spoken label ("Juma, bugun:
    24 XP").
- **Numbers.** Formatted with `Intl.NumberFormat("uz-UZ")` and grouped with the mockup's narrow no-break space ("1 031").
  Desktop Chromium has no Uzbek ICU data and prints "1,031", so the group separator is normalised.

### Kept, but not in the mockup

| What | Where it is now |
|---|---|
| Achievements (first 3 + "Hammasi" → `/rewards`) | A "Yutuqlar" section below the "Bu hafta" card on Profil. The level card also opens `/rewards`. |
| Account page `/hisob` | Profil → Sozlamalar → "Hisob" row, unchanged. The mockup has no account entry on Profil. |
| Settings | The gear circle on Profil, as in the mockup. |
| The live 3D tutor on Ustoz (three.js `TutorHero`) | Replaced by the mockup's render ("same art"). The hop on choosing replaces the 3D wave. The lesson keeps the 3D tutor. This page no longer loads three.js. |

### Art (`public/v5/tutor/`)

- **Extracted from the mockups unchanged.** `blokbek-stand.webp` (339 × 572) and the three 212 px faces
  (`blokbek-face.webp`, `lola-face.webp`, `ziyo-face.webp`).
- **Cut for this branch.** The mockups have no stand render for Lola or Ziyo, so `lola-stand.webp` and `ziyo-stand.webp`
  are cut from `public/characters/<id>_idle_full.webp`.
  - They use the same crop and scale as Blokbek's render, which matches `blokbek_idle_full` exactly: bbox scaled to 568
    px tall on a 572 px canvas.
  - So all three tutors stand the same size on the stage.

## Shared files touched

| File | Change | Why |
|---|---|---|
| `src/components/ui/TabShell.tsx`, `src/components/ui/icons5.tsx` | The dock now shows the **bold** glyph for inactive tabs and the **filled** glyph for the active pill. This adds four glyphs: `islandBold`, `bookFill`, `boardFill`, `userCircleFill`. | All four mockups do this. Before, Dunyo was always filled and every active tab was bold, so the dock differed from mockups 03–06. |
| `src/config/tokens.ts`, `src/app/globals.css` | The spacing token `tabbar` (66 px) is renamed `dock-h`. | Tailwind generated a `pb-tabbar` utility (66 px) from that token. It shadowed the shared `@utility pb-tabbar` (dock footprint + 20 px clear). So on **every tabbed page** the last 24 px of content sat under the dock with no clearance. Now pages keep 110 px (90 dock + 20 clear), as the phase-1 report intended. |
| `src/lib/progress/types.ts`, `src/lib/progress/server.ts` (+ test) | The `/api/progress` snapshot gains `streak.weekXp`, the XP per day Mon..Sun from `daily_activity`. | The weekly bars need real data. The change only adds a field. |
| `src/app/tutors/ask/page.tsx` | `?kb=1` focuses the text field. | The ask bar's keyboard circle. |
| `e2e/learn-screens.spec.ts` | The Ustoz chip check measures the 44 px hit area: a 40 px pill plus its `::before`. | The mockup's chips are 40 px tall, like the shared `FilterPill`. |
| `e2e/a11y.spec.ts` | Adds `tutors` and `profile` to the axe screens, with inclusive mode off and on. | Coverage for these screens. |

`.v5-btn` and the other shared component rules are untouched. Screen CSS lives in `src/components/v5-tutor/v5-tutor.css`
(imported by both pages). Strings are in `src/i18n/uz-v5-tutor.ts`.

Three small scoped overrides inside `.v5t` match the mockups:
- 1 px lines drawn outside the box (`0 0 0 1px`), as in the mockups, where the shared `.v2-exit.line` and white bento
  draw them inside. Suggested for the shared layer.
- The mockup's own cascade, copied as rendered. Its `.save span` and `.stat .num span` rules also hit the wrapping spans,
  so the save-card title is 72 % ink and the big stat numbers are 70 % ink at weight 900.

## Differences (none in the 390 × 844 static parts)

1. **Below the mockup's content (Profil).** The "Yutuqlar" section starts 24 px under the week card. At 844 px its top
   peeks out in the 23 px under the dock; the masked strip is this.
2. **Live data.** Live data replaces the sample values in the same format:
   - a new guest shows `0 kunlik seriya`, `0 jami XP`, `1 daraja`, `1/7 dunyolar`;
   - in the week bars, days with no XP are 12 px stubs.
3. **Avatar colour.** The onboarding avatar colour maps to a v5 pastel with an ink letter. The default `brand` is cyan,
   as in the mockup; `success` → mint, `teal` → teal, `orange` → sand, `purple` → teal-soft. The v4 colours carried white
   text and are not in the v5 palette.
4. **The "Gapiryapti" line shows only while the tutor talks.** The mockup is drawn in that state. When the greeting has
   ended, the bubble shows only the line.
5. **Phones narrower than 390 px** use slightly tighter chips (14 px text, 13 px padding; gap 6 px below 375 px). That
   keeps the mockup's two rows: at 14.5 px the second row needs 344.7 px, and a 375 px phone has 343.
6. **"Suhbatlar tarixi".** The chat keeps no saved history yet, so the circle opens the chat.
7. **Bigger text** (`html[data-text]`). The fixed mockup heights become minimums and the stage's bubble flows, so
   nothing is clipped at 125 % and 150 %.

## Accessibility

- **Contrast** (WCAG, computed):
  - 70 % ink on the card colours: cyan 4.78, mint 4.97, sand 5.45, teal-soft 5.93.
  - 72 % ink on sand: 5.79.
  - teal-ink "Gapiryapti" on white: 5.35.
  - white on ink: 17.6.
  - ink on teal: 6.81.
- **Tap targets.**
  - The circles, chips (40 px + hit area), tutor cards, stat cards, "Kirish" and the ask bar's two links are all at least
    44 px.
  - The tutor chip on Profil is 28 px tall with a 44 px hit area.
- **Motion.** The equaliser and the hop stop under `prefers-reduced-motion` and calm mode. Press = scale 0.97.
- **Screen readers.**
  - The tutor cards are a radiogroup with `aria-checked`.
  - The speech bubble is `aria-live="polite"`.
  - The week is a list with one labelled item per day.
  - The stat cards say "12 kunlik seriya. Ochish".
- **axe** (`e2e/a11y.spec.ts`): 0 serious or critical issues on `tutors` and `profile`, with inclusive mode off and on.

## Checks

| Check | Result |
|---|---|
| `pnpm vitest run` | 108 files / 1 549 tests passed (+ `week.test.ts`, + `weekXp` in `server.test.ts`) |
| `node scripts/tsc-ci.mjs` | no new type errors |
| `pnpm build` | green |
| e2e `a11y.spec.ts` (with `tutors` + `profile`) | all passed (see below) |
| e2e `tabbar.spec.ts` + `app-feel.spec.ts` | 12 / 12 passed |
| e2e `learn-screens.spec.ts` (Ustoz) + `progress-screens.spec.ts` (Profil achievements) | 10 / 11. The failure is "Subject: blue hero": it expects `rgb(37, 99, 235)` on `/fan/matematika`, but `bg-brand` is ink since the phase-1 tokens. It belongs to the Darslar rebuild and is not caused by this branch. |
| auth e2e | there is no auth spec. The card's on / off logic was checked by screenshot with `/api/auth/config` stubbed (`live-390.png`). |

The project pins `@playwright/test` 1.56.1. In the cloud container the e2e specs ran through an uncommitted local config
that sets `launchOptions.executablePath` to the pre-installed Chromium (as in phase 1).
