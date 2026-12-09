# Buddy v5 — "Playful Bento" (owner, 9 Dec 2026)

The new app UI. **Source of truth:** `Buddy-DESIGN.md` (tokens, components, do's and don'ts) and the six phone mockups
here (390 × 844, open them in a browser; fonts and images are embedded). This replaces the v4 look for the app shell and
these six screens. The lesson stage (classroom, board, 3D tutor) keeps its scene; only its HUD / panels take the v5
tokens.

| Mockup | Screen | Route / code today |
|---|---|---|
| `Buddy-01-Welcome.html` | Welcome, "Boshlash" | `/` → `src/components/screens/Start.tsx` |
| `Buddy-02-Ustoz-tanlash.html` | Choose your tutor (Lola, Blokbek, Ziyo) | `/onboarding` |
| `Buddy-03-Dunyo.html` | Dunyo (home): greeting, streak, XP, today's lesson hero, subject bento | `/home` |
| `Buddy-04-Darslar.html` | Darslar: progress card, filter pills, 2-column topic grid | `/fan/<subject>` (today the island path) |
| `Buddy-05-Ustoz.html` | Ustoz: tutor stage + bubble, question chips, tutor cards, ask bar | `/tutors` |
| `Buddy-06-Profil.html` | Profil: avatar, guest sign-in card, stat bento, weekly XP bars | `/profile` |

The floating dark tab bar (Dunyo · Darslar · Ustoz · Profil) is `src/components/ui/TabShell.tsx` (same 4 tabs as today).

## ★ The UI must match the mockups exactly (owner, 9 Dec)

"Inspired by" is not enough. At 390 × 844 each built screen must look the same as its mockup:
- **Values come from the mockup's own CSS**, not from guesses: open the HTML, read its `<style>` and inline styles, and
  copy sizes, paddings, gaps, radii, colours, font sizes, weights, letter-spacing and line heights 1:1 into the tokens /
  components. Where `Buddy-DESIGN.md` and a mockup disagree, the mockup wins.
- **Same content and order:** every element in the mockup is there, in the same place, with the same Uzbek copy
  (into `src/i18n/*`), the same icons and the same layout. Nothing added, nothing dropped. Live data (names, numbers,
  progress) replaces the sample values but keeps the same format.
- **Same art:** the mockups embed WebP renders (tutors, islands). Extract them (`data:image/webp;base64,…`) into
  `public/` and use them as they are; don't redraw or substitute.
- **Proof:** for every screen, a side-by-side PNG (mockup | app) at 390 × 844, plus a pixel diff (e.g. pixelmatch) on the
  static parts. Any visible difference is a bug unless it is listed with a reason. Tablet / desktop follow the same
  components (no separate mockups exist).

## ★ New subject islands (owner, 9 Dec) — replace the voxel / cubic islands

`public/v5/islands/{matematika,ingliz-tili,fizika,kimyo}.webp`: transparent cut-outs, ≤ 640 px, made from the
owner's four renders (soft clay style: maths = domed hall + calculator + book + set square; English = flag + books +
speech bubble; physics = atom + telescope + magnet; chemistry = lab house + flask + test tubes).

Use them **everywhere a subject island appears**, in place of the islands embedded in the mockups and of the old voxel
islands: the Welcome subject islands, the Dunyo subject bento, the Darslar progress card and any topic or lesson
screen that shows a subject island. Same position and size as the mockup's island; locked subjects (Kimyo "Tez
orada") use the same file at 55 % opacity, desaturated.

## Owner decisions (9 Dec)

- **Darslar = the topic grid, as designed.** The island path (4 Dec decisions) is replaced by the sand progress card +
  filter pills + 2-column topic cards. Tapping a topic opens its lessons. Island art stays as illustration on the cards.
- **Registration is merged** into this branch (`claude/registration-13f111`), so Profil's "Natijalaringni saqla · Kirish"
  card is real. Accounts stay hidden in production while no email provider is set (`/api/auth/config` email "off"):
  the card must then not show.
- Built in cloud sessions (the owner's laptop hard-powers-off under browser/3D load): first the shared look, then the
  screens in parallel.

## Rules that still hold (CLAUDE.md, docs/AGENTS.md)

- Uzbek copy in `src/i18n/*` (never in components); "sen", sentence case, o‘ / g‘ with U+2018.
- One primary action per screen (v5: the one black pill). Tap targets ≥ 44 px, contrast ≥ 4.5:1 (ink on colour,
  white only on black), `prefers-reduced-motion`.
- 3 taps from opening the app to talking with the tutor. Guest-first: no sign-up wall.
- Tablet / desktop: the same components in a centred phone-width column or a 2-column layout; the lesson goes full width.
- MOCK_AI=1 for all work: no VoiceLab calls, no deploys (the main session releases via `scripts/release.mjs`).
