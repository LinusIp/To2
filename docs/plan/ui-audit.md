# Gate 2 · Agent B — UI layout audit (chore/focus-core-tutor @ 1e7e99d)

**Summary (10 lines)**
1. I checked 18 screens × 4 viewports (360×800, 393×852, 412×915, 820×1180) as a guest (Aziz, grade 6, Blokbek), plus a first-visit pass (no user) for `/`, `/onboarding` and `/diagnostic`: 84 page loads, all HTTP 200 and all rendered. The lesson reached `data-ready=1` at every size.
2. No voice calls: `MOCK_AI=1` (`/api/health` → `mock:true`), and `/api/tts` + `/api/stt` were stubbed (204). The lesson made 4 stubbed TTS requests per load and nothing reached VoiceLab.
3. **1 × P0:** on the tablet (820), `/tower/kasrlar` is broken. The path is ~340 px taller than its box, so the sky ends in a white void halfway down and the sidebar (logo + nav) scrolls off-screen.
4. **Known bug confirmed (P1):** on `/fan/matematika` the tutor art covers the unit title card. At 360–412 the title reads "Bo'linish va EK…". It is a pre-rendered PNG (`tutorArt(…,"cheer_half")`), not the 3D canvas.
5. Other P1s: Ustoz and Profil tabs use the **same icon**, UI text is selectable app-wide, `/review` empty state is a dead end, the `/qulaylik` CTA sits below the fold on phones, the `/tower` current-lesson label truncates and the tutor covers lesson 2, and one roadmap colour fails contrast.
6. App feel is mostly right already: no pull-to-refresh or bounce (`overscroll-behavior:none`), no tap flash, hidden scrollbars, `:hover` gated by `(hover:hover)`, focus rings only on `:focus-visible`, no stray link underlines, safe-area insets on every bar.
7. No horizontal overflow at rest. The only measured overflow is 1 px during the page-in slide (`translateX(16px)`) right after `/` redirects to `/home`. No broken images and no JS errors (just an expected 401 on `/api/user` before onboarding).
8. Tap targets under 44 px are few: roadmap island nodes (40×40), roadmap filter chips and view toggle (40 px tall), and the tablet sidebar logo (200×35).
9. axe: **0 critical, 2 serious** (both on `/roadmap`: a `color-contrast` fail at 2.83:1 and an `aria-label` on a role-less span). Moderate: missing `<h1>` on 4 screens, and a nested/duplicate `<main>` on 3.
10. Games: `/games`, `/games/*` → `/home` ✔, and no links or icons point to games. **3 leftover strings** still say "o'yin" (landing tagline, Blokbek's onboarding line, the motor-access preset "vaqtsiz o'yinlar"), plus one dead string.

Screenshots: `docs/plan/ui-audit/<screen>-<w>x<h>.png` (the viewport on load, DPR 1, palette-compressed PNG). Screens that scroll also have `<screen>-<w>x<h>-bottom.png` (scrolled to the end). The first-visit pass is `landing-new`, `onboarding-new` and `diagnostic-new` (with no user, `/diagnostic` redirects to `/onboarding`). The runner is `docs/plan/ui-audit/audit.mjs`, which can be re-run after fixes. With a user, `/` redirects to `/home`, so the `landing-*` files show `/home`.

---

## Ranked issues

### P0 — broken / blocking

| # | Screen | Viewport | Screenshot | Likely file | Problem → fix idea |
|---|---|---|---|---|---|
| P0-1 | `/tower/kasrlar` | 820×1180 (tablet) | `tower-kasrlar-820x1180.png`, `-bottom.png` | `src/components/tower/PathScreen.tsx` (outer `div[data-testid=unit-path]` `minHeight: height`, inner `height`, meadow isles) | The meadow isles spill past the declared `height`: the document is 1598 px but the wrapper/`main` is 1258. So **(a)** the `bg-sky` ends at y≈840 and a white void shows below, and **(b)** the sticky sidebar's containing block ends early: on load (auto-scrolled to the current stop) the logo + Dunyo/Darslar/Ustoz/Profil are off-screen, so there is **no navigation**. → Make `height` include the last isle's bottom (`max(isles)+ISLE_H`) or clip with `overflow-y:clip`. Check `/tower/*` on tablet again afterwards. Phones are hit too (the same overflow sits under the fixed tab bar) but you can't see it there. |

### P1 — clearly wrong or ugly

| # | Screen | Viewport | Screenshot | Likely file | Problem → fix idea |
|---|---|---|---|---|---|
| P1-1 | `/fan/matematika` | all 4 (worst at 360–412) | `fan-matematika-360x800.png`, `-393x852`, `-412x915` | `src/app/fan/[subjectId]/SubjectTopics.tsx:126-136` (`unit-hero` Link + `<img … absolute right-0 bottom-0 h-[150px]>`) | **Known bug confirmed.** The tutor PNG sits on top of the title "Bo'linish va EKUK/EKUB", which shows as "Bo'linish va EK…". → Reserve space for it: add `pr-[120px]` (or `max-w-[calc(100%-120px)]`) on the title block, or shrink the art to ~110 px and let the title wrap to 2 lines. |
| P1-2 | Tab bar + tablet sidebar | all | `home-360x800.png`, `home-820x1180.png` | `src/components/ui/TabShell.tsx:38-39`, `src/components/ui/icons.tsx:76` (`hero`) vs `:123` (`user`) | **Ustoz** and **Profil** draw the identical person glyph, so the two tabs look the same. → Give Ustoz its own glyph (chat bubble / the existing `TutorIcon` / a tutor face). Keep Profil as the person. |
| P1-3 | Every screen | all | — | `src/app/globals.css` `@layer base html, body` (~l.326) | UI text is **selectable** (`user-select:auto` on body; only `.btn` and the tab bar opt out). A long-press on a card, title or tutor line selects text and pops the Android callout, which is the clearest "it's a web page" tell in Capacitor. → `body{user-select:none;-webkit-touch-callout:none}` + `input,textarea,[contenteditable],.selectable{user-select:text}`; `img{-webkit-user-drag:none}`. |
| P1-4 | `/review` (empty state) | all | `review-360x800.png` | `src/app/review/page.tsx` (+ `sx` `empty` string in `src/i18n/uz-screens.ts:146`) | The screen is a single bubble ("Hozircha takrorlaydigan xato yo'q…") over a blank page with **no primary action** (dead end, only ←). → Add a main button "Darslarga o'tish" (→ `/fan/<subject>`) and maybe "Yangi mashq". Rule §10: one primary action per screen. |
| P1-5 | `/qulaylik` | 360×800, 393×852 | `qulaylik-360x800.png`, `qulaylik-360x800-bottom.png` | `src/app/qulaylik/page.tsx` | The primary CTA "HAMMASI QULAY, DAVOM ETISH" sits in the page flow and is **cut off at the bottom edge on 360** (needs a scroll). This is the accessibility screen, so it matters most here. → Put it in the shared sticky footer (`.v4s-foot`, like onboarding and practice). |
| P1-6 | `/tower/kasrlar` | phones | `tower-kasrlar-360x800.png` | `src/components/tower/PathScreen.tsx:246-248` (tutor `<img h-[135px]>` at `x-150`, label `max-w-[118px] truncate`) | The current-stop label is truncated to "Oddiy kasr: su…" and the tutor art + label cover the **locked lesson 2** block (axe-level hit test: stop-2 covered by the tutor img). Below the current stop ~40% of the screen is empty grass. → Let the label wrap to 2 lines (`max-w-[160px] line-clamp-2`), place the tutor on the side away from the next stop, and scroll so the current stop sits at ~65% of the viewport height. |
| P1-7 | `/roadmap` | all | `roadmap-360x800.png` | `src/components/roadmap/RoadmapList.tsx:56` (`text-gold-dark` "Keyingi") | axe **serious** `color-contrast`: #c98f00 on white = 2.83:1 at 12 px. → Use a darker gold token (≥ #8a6200 for 4.5:1), or ink text on a gold chip. |
| P1-8 | `/roadmap` | all | `roadmap-360x800-bottom.png` | `src/app/roadmap/page.tsx` | A 4.6–5.3k px page: the "Yo'l xaritam" header scrolls away and there is no sticky primary action. The only "continue" card is at the very top. The page is lit as **Darslar** but titled "Yo'l xaritam", so it is unclear where you are. → Make the header sticky (`v4-header sticky`) and add a sticky "Davom etish" footer, or cap the list and link "Hammasi". |
| P1-9 | `/` (first visit), `/onboarding`, `/qulaylik` | all | `landing-new-360x800.png`, `onboarding-new-360x800.png`, `qulaylik-360x800.png` | `src/i18n/uz-screens.ts:7` ("— o'yin kabi"), `:20` (blokbek.how "Har bir misolni o'yinga aylantiradi"), `src/i18n/uz-ui.ts:78` (motor preset "vaqtsiz o'yinlar") | Leftover **games** wording after the games were removed. The `/qulaylik` one promises a feature (timer-free games) that no longer exists. → Reword: "o'yindek qiziqarli" is fine for the tagline if kept on purpose. Blokbek: "Har bir misolni qadam-baqadam quradi". Motor: "ovozli buyruqlar, vaqtsiz mashqlar". |

### P2 — polish

| # | Screen | Viewport | Screenshot | Likely file | Problem → fix idea |
|---|---|---|---|---|---|
| P2-1 | Any route change (seen on `/` → `/home`) | phones | `landing-360x800.png` | `src/app/globals.css:713-747` (`@keyframes page-in` translateX(16px)) + `TabShell.tsx` `<main>` | 1 px **horizontal overflow** while a page slides in (scrollWidth 361 > 360), so a quick sideways swipe can wiggle the page. → `overflow-x:clip` on `main` (or the `.page-in` wrapper). |
| P2-2 | `/fan/matematika` | phones | `fan-matematika-360x800-bottom.png` | `SubjectTopics.tsx:154,168` (`line-clamp-2 [overflow-wrap:anywhere]`) | "Koordinatalar va grafiklar" breaks **mid-word** ("Koordinatal / ar va…"). → Drop `overflow-wrap:anywhere`, use `hyphens:auto` + `lang="uz"`, or `text-[13px]` for long names. |
| P2-3 | `/fan/matematika` | all | `fan-matematika-*.png` | `SubjectTopics.tsx` (`TopicGlyph` via `unitKind`) | 5 of 9 unit tiles share the same pie icon (Natural sonlar, Kasrlar, O'nli kasrlar, Manfiy sonlar, Koordinatalar). The header is `absolute` (scrolls away) and has a ← back on a tab root. → One glyph per unit kind, and a sticky header with no back button on the tab root. |
| P2-4 | `/home` | 360–412 | `home-360x800.png` | `src/app/home/page.tsx` (`h2.m-0.truncate`) | The next-lesson title truncates ("EKUB — eng katta u…"). The same happens on `/roadmap` (`RoadmapList`). → `line-clamp-2` instead of `truncate`. |
| P2-5 | `/tutors` | 360×800 | `tutors-360x800.png` | `src/app/tutors/page.tsx` (sticky CTA `-mx-5 mt-4`) | The sticky "BLOKBEKDAN SO'RASH" covers the lower half of the tutor cards (taglines cut) until you scroll. On the tablet the sticky band is white over the grey ground. → Shrink the stage on short phones (`max-h-[38dvh]`), or give the footer the ground colour with a top fade. |
| P2-6 | `/settings` | phones | `settings-360x800-bottom.png` | `src/app/settings/page.tsx` | "Ustozni almashtirish", "Qayta tekshiruv", "Maxfiylik" and the destructive **"Boshidan boshlash"** all sit under the **SINF** header. The reset row looks like any other row. → Split into "Hisob" / "Ma'lumot" groups and style the reset row in danger colour (and check that it asks for confirmation). |
| P2-7 | `/practice/*`, `/lesson/*` | 820 tablet | `practice-820x1180.png`, `lesson-820x1180.png` | `src/app/practice/[skillId]/page.tsx`, `src/components/lesson/stage/lesson.css` | Large empty areas on the tablet (practice: 640 px of white under 4 choices; lesson: ~250 px gap between caption and mic). Practice also has no "1/N" counter, unlike the diagnostic. → Centre the practice card vertically on `md:` and add the counter. Let the lesson caption sheet grow or the stage take that space. |
| P2-8 | `/tutors/ask` | all | `tutors-ask-360x800.png` | `src/app/tutors/ask/page.tsx` | Mostly empty chat on open: no suggested questions. → 2–3 suggestion chips ("Kasrlarni qanday qo'shaman?"). |
| P2-9 | `src/i18n/uz-ui.ts:82` | — | — | `worldsLabel: "Mening dunyolarim: o'yinlar"` | Dead string mentioning games (no usages). → Delete. The `BlocksIcon` comment "(was the O'yinlar tab icon)" is fine (it is used on the roadmap). |
| P2-10 | `/towns`, `/map` | — | — | `src/app/towns/page.tsx`, `src/app/map/page.tsx` | Old routes still render (200) and are matched to the Darslar tab. They are not games, but they are reachable only by URL. → Decide: redirect `/towns` → `/fan/matematika`. `/map` is linked from the roadmap ("AQL XARITASI"), so keep it. |
| P2-11 | `/onboarding`, `/practice`, `/diagnostic` | 820 tablet | `onboarding-new-820x1180.png` | `src/components/screens/Onboarding.tsx` | Phone layout stretched to 600 px with ~550 px of blank space above the footer CTA. → `md:justify-center` the card list, or a 2-column tutor grid. |

---

## "Webpage, not app" checklist (measured on every screen × viewport)

| Signal | Result | Where |
|---|---|---|
| Text selection on UI | **✗ selectable** (`body user-select:auto`) | P1-3 |
| Link underlines | ✔ none, except the deliberate "Maxfiylik siyosati" text link on the first-visit landing | — |
| Hover-only affordances | ✔ `:hover` lives inside `@media (hover:hover)` (`globals.css:1070,1102`). Tailwind v4 `hover:` is hover-gated. `lesson.css:141` only re-states a colour | — |
| Scroll bounce / pull-to-refresh | ✔ `overscroll-behavior:none` on html, body and `*` | `globals.css:333-340` |
| Tap highlight | ✔ transparent | — |
| Desktop focus rings on tap | ✔ only `:focus-visible` (3 px brand). `.field:focus` / `.v4s-input:focus` drop the outline but recolour the border | — |
| Pinned header/footer | ✔ `/home`, `/tutors`, `/profile`, `/settings`, `/rewards`, `/review` (sticky header) and onboarding/diagnostic/practice/all-done (sticky footer). ✗ `/fan/*` header is `absolute`; ✗ `/roadmap` header and `/qulaylik` CTA scroll away | P1-5, P1-8, P2-3 |
| Long page without sticky primary action | ✗ `/roadmap` (≈5 k px), ✗ `/qulaylik` on 360/393 | P1-5, P1-8 |
| Content under tab bar / safe area | ✔ no readable content ends under the tab bar on any phone (`pb-tabbar` works). Only decorative meadow art passes under it on `/tower` | — |
| Horizontal overflow | ✔ at rest; ✗ 1 px during the page-in slide | P2-1 |
| Broken images | ✔ none | — |

---

## Tap targets under 44 × 44 px

The probe covered `a[href]`, `button`, inputs, `[role=button|tab|link|switch|radio|checkbox]` and focusable `[tabindex]`. Everything else met 44 px, including the tab bar, the lesson ✕/⋯/Xabar/Qayta, keypads, the PIN pad, switches and onboarding voice buttons.

| Screen | Element | Size (all viewports unless noted) | File | Fix |
|---|---|---|---|---|
| `/roadmap` | island stop links `a.island-node.open` ("2. EKUK…", "3. Bo'linish belgilari", "4. Tub va murakkab sonlar") | 40 × 40 | `src/app/globals.css:779` `.island-node`, `src/components/roadmap/IslandMap.tsx` | 44 px, or an invisible `::before` hit area of 48 px |
| `/roadmap` | subject filter chips (HAMMASI, ALGEBRA, GEOMETRIYA, FUNKSIYALAR, KASRLAR, SONLAR) | 101–145 × **40** | `src/app/roadmap/page.tsx:51,55` (`btn min-h-10`) | `min-h-tap` (44) |
| `/roadmap` | view toggle RO'YXAT / GRAFIK KO'RINISH | 158–282 × **40** | `src/app/roadmap/page.tsx:62` | `min-h-tap` |
| every tab screen | sidebar logo link "Buddy" | 200 × **35** (820 only) | `src/components/ui/TabShell.tsx:90` | `min-h-tap flex items-center` |

---

## axe-core (wcag2a/aa, wcag21a/aa, best-practice)

0 critical. Results are the same at all 4 viewports.

| Impact | Rule | Screens | Node / detail | Likely file | Fix |
|---|---|---|---|---|---|
| **serious** | `color-contrast` | `/roadmap` | `<span class="text-[12px] font-black text-gold-dark">Keyingi</span>`: #c98f00 / #fff = **2.83:1** | `src/components/roadmap/RoadmapList.tsx:54,56` | darker gold text token (≥ 4.5:1) |
| **serious** | `aria-prohibited-attr` | `/roadmap` | `<span class="island-node goal" aria-label="Bo'lim yakuni">`: aria-label on a role-less span | `src/components/roadmap/IslandMap.tsx:41` | add `role="img"` (or move the label to visually-hidden text) |
| moderate | `page-has-heading-one` | `/onboarding` (+ first visit), `/home`, `/lesson/*` | no `<h1>` | `src/components/screens/Onboarding.tsx`, `src/app/home/page.tsx`, `src/components/lesson/stage/*` | promote the screen title to `h1` (a visually-hidden one on /home and the lesson) |
| moderate | `landmark-no-duplicate-main` + `landmark-main-is-top-level` | `/review`, `/tutors/ask`, `/parent` | `<main class="v4s-screen…">` inside TabShell's `<main>` | those 3 pages + `src/components/ui/TabShell.tsx:119` | inner element → `<div>`/`<section>` |
| moderate | `landmark-unique` | `/roadmap`, `/review`, `/tutors/ask`, `/parent` | duplicate unnamed `main` / same-label sections | as above + `src/app/roadmap/page.tsx` | fixed by the item above; give the roadmap section a unique label |

---

## Leftover games

| Check | Result |
|---|---|
| `/games`, `/games/tower`, `/games/bus/play` | ✔ client-redirect to `/home` (`src/app/games/[[...rest]]/page.tsx`, briefly shows "Yuklanmoqda") |
| Links / hrefs to `/games` in any rendered screen | ✔ none (0 on all 84 loads) |
| Games icons in nav | ✔ none (4 tabs: Dunyo · Darslar · Ustoz · Profil) |
| Rendered text with "o'yin" | ✗ landing tagline "— o'yin kabi" · onboarding Blokbek "Har bir misolni o'yinga aylantiradi" · `/qulaylik` motor preset "vaqtsiz o'yinlar" (P1-9) |
| Dead code / strings | `uz-ui.ts:82 worldsLabel` (unused). Comments only in `Card.tsx`, `Hud.tsx`, `tokens.ts`, `achievements.ts`, `town.ts` (fine) |

---

## Top 5 actions

1. **Fix the `/tower` height** (P0-1, `PathScreen.tsx`): include the last isle in `height`, then re-shoot tower at 820 and 360. One change that brings back the tablet nav and removes the white void.
2. **Stop the tutor art covering titles and stops** (P1-1 `SubjectTopics.tsx` hero padding; P1-6 `PathScreen.tsx` tutor/label placement + 2-line label).
3. **App-feel CSS in one commit** (`globals.css`): `user-select:none` + `touch-callout:none` on UI with text fields opted back in (P1-3), and `overflow-x:clip` on `main` (P2-1).
4. **Navigation clarity**: a distinct Ustoz icon (P1-2), a primary action on the `/review` empty state (P1-4), a sticky CTA on `/qulaylik` (P1-5), and a sticky header + continue button on `/roadmap` (P1-8).
5. **Copy + a11y sweep**: remove the 3 "o'yin" strings and the dead `worldsLabel` (P1-9, P2-9), fix roadmap contrast + `role="img"` (P1-7, axe serious), and the 44 px roadmap chips/nodes, `<h1>`s and nested `<main>`s.

---

### How this was run
- Branch `docs/plan-ui-audit` from `origin/chore/focus-core-tutor` (1e7e99d). `pnpm install --frozen-lockfile` → `pnpm cf-typegen` → `.dev.vars` = `MOCK_AI=1` (git-ignored) → `pnpm dev --port 5173`.
- Playwright 1.56.1 from the repo, driving `/opt/pw-browsers/chromium` (headless, swiftshader WebGL), one worker, `deviceScaleFactor:1`. Phones ran as `isMobile`+`hasTouch` with a Pixel UA. Each screen got a fresh context: guest via `POST /api/user {Aziz,6,blokbek}`, and `localStorage['to2-a11y']={"asked":true,"presets":[]}`. The lesson clicked `[data-testid=start]` and waited for `[data-testid=stage-lesson][data-ready=1]`.
- Probes: `scrollWidth>clientWidth`, elements past the right edge, clipped/ellipsised text, `elementFromPoint` occlusion (with pointer-events forced on, so decorative art counts), last content vs tab bar after scrolling to the end, `img.naturalWidth===0`, interactive rects < 44, computed `user-select`/`overscroll`/`text-decoration`/`position`, rendered text and hrefs for games, and axe-core 4.11.
- Limits: there was no real device, so this says nothing about the notch, the Android back button, keyboard overlap, or Capacitor-specific `user-select`. Screens were captured on load only (the lesson in its intro step; diagnostic and practice before answering), so in-flow states (feedback sheets, wrong-answer hints, the lesson board mid-write) were not audited.
