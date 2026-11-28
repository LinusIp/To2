# Buddy — app mockup v2 (source of truth for the new UI, 28 Nov)

The 15 PNGs here are rendered 1:1 from the user's `Buddy — app mockup v2.html` (390 × 874 phone frames, 2× pixels) with
`node scripts/mockup-shots.mjs "<mockup.html>" docs/mockups/v2`. Match them. Where a PNG and this README disagree, the PNG wins.

| PNG | Screen | Owner (docs/AGENTS.md) |
|---|---|---|
| `1-xush-kelibsiz.png` | Welcome | #5 To2-UI · design system & brand |
| `2-dunyo-xaritasi.png` | Home: world map + island labels + "Bugungi dars" card | #5 |
| `3-fan-mavzular.png` | Matematika topics page | #5 |
| `4-mavzu-minorasi.png` | Topic tower (lesson path) | #7 To2-Roadmap · towns & mind map |
| `5-dars.png` | Lesson (keep the classroom + 3D tutor; restyle the bottom panel) | #4 To2-Tutor · animation |
| `6-mashq.png` | Practice | #4 |
| `7-o-yinlar.png` | Games hub (navy) | #10 To2-Games · arena & careers |
| `8-blok-minorasi.png` | Blok minorasi | #10 |
| `9-qizil-avtobus-ingliz-tili.png` | **NEW** Qizil avtobus (English: am / is / are, passengers board the bus) | #10 |
| `10-kasb-sinovi.png` | Kasb sinovi | #10 |
| `9a-juftini-top-karta-o-yini.png` | Juftini top (fraction ↔ circle memory cards) | #10 |
| `9b-tezkor-hisob-poyga.png` | Tezkor hisob (race) | #10 |
| `11-ustoz-tanlash.png` | Tutor picker | #5 (keeps #4's `TutorHero`) |
| `12-profil.png` | Profile (badges + "Mening dunyolarim") | #5 |
| `13-qulaylik.png` | Qulaylik | #5 |
| all of the above | contrast, big text, voice-first, reduced motion | #11 To2-Access · inclusive mode (review pass) |

## Painted art — `public/art/*.webp` (transparent dioramas, opaque maps)
Converted from the user's ChatGPT originals (28 Nov). Maps: 1024 × 1536 originals, kept at their full 1024 px width (no
1170 px versions exist; upscaling would only blur them). Dioramas and tutor base: 1254 × 1254 originals → 600 × 600 WebP, alpha kept.
WebP quality 82 (alpha 90). Originals aren't in the repo.

| File | Used on |
|---|---|
| `world-map.webp` | Home world map (islands: Matematika, Fizika, Ingliz tili, Kimyo — locked) |
| `tower-kasrlar.webp` | Topic tower (lesson stops are placed on its road) |
| `game-blok-minorasi.webp` · `game-qizil-avtobus.webp` · `game-tezkor-hisob.webp` · `game-juftini-top.webp` · `game-kasb-sinovi.webp` · `game-vulqon-sirri.webp` (locked) | Games hub cards + each game's scene |
| `tutor-base.webp` | the grass block the tutor stands on (picker, welcome-style hero) |

Painted art ONLY on those four places. Everything else is flat UI with simple 2D SVG illustrations, as in the mockup
(topic cards, the practice picture, badges, welcome).

## Tokens
paper `#FBF5EC` · ink `#1C1A17` · card `#FFFFFF` · line `#EFE5D6` · green CTA `#2C6B35` (pressed `#1D4D25`) · gold `#FFC42E` ·
tan `#E7B472` · games navy `#101548`. Fonts: **Outfit** (headings) + **Nunito** (body), self-hosted in `public/fonts/`
(variable woff2, OFL in `public/fonts/OFL-nunito-outfit.txt`). Radius 20–30. Buttons: chunky 4–5 px bottom shadow, press in.
Tab bar (mockup): **Dunyo · Darslar · O'yinlar · Ustoz · Profil**.

## UX rules
- One green main button per screen.
- Games hide the tab bar and show a ✕ exit.
- Wrong answers get a friendly hint, never red errors.
- Island labels and lesson stops are real buttons (≥ 44 px).
- Motion: images float gently, the current stop pulses, buttons press in. All of it is off with `prefers-reduced-motion` and calm mode.
- Keep all logic and APIs. Games use simple 2D motion (no 3D physics yet). 0 VoiceLab credits.
