---
version: "2.0"
name: Buddy — Playful Bento
description: Buddy's design language. Warm paper screens, pastel bento cards in four brand colours, black pill and circle actions, and a floating dark tab bar. The 3D voxel tutors and islands are the illustrations. No dark blue anywhere in the interface.
references: "Style from the four reference shots the team chose (pastel bento learning apps). Structure modelled with the awesome-design-md library: Loom (one action style, used everywhere), Clay (3D characters as the main visual, colour cards never repeated side by side), Mintlify (sky and cloud atmosphere for the world)."

colors:
  cyan: "#4DD0E1"
  teal: "#00B3B8"            # active tab, progress, highlights (dark text on it, never white)
  mint: "#7ED6B7"
  sand: "#E8D5B7"
  cyan-soft: "#DDF5F8"
  teal-soft: "#D4F1F1"
  mint-soft: "#E1F5EC"
  sand-soft: "#F5EDDF"
  teal-ink: "#00777B"        # teal for text links on white (4.6:1)
  ink: "#161A19"             # text, black pills, circle arrows, tab bar (no blue in it)
  ink-2: "#4F5B58"           # secondary text on paper and white
  paper: "#FBF8F2"           # screen background
  card: "#FFFFFF"
  line: "#ECE5D8"            # hairlines and white-pill borders
  flame: "#FF7A1A"           # streak icon only
  gold: "#F5B301"            # XP icon only

typography:
  display: "Outfit (variable 100–900): headings, big numbers, buttons, tabs"
  text: "Nunito (variable 200–1000): body, meta, chips"
  screen-title: { font: Outfit, size: 32px, weight: 700, letterSpacing: -0.02em }
  hero:         { font: Outfit, size: 29–36px, weight: 700, lineHeight: 1.02–1.08, letterSpacing: -0.025em }
  big-number:   { font: Outfit, size: 30–46px, weight: 700, letterSpacing: -0.03em, lineHeight: 1 }
  section:      { font: Outfit, size: 21px, weight: 600 }
  card-title:   { font: Outfit, size: 16–17px, weight: 600 }
  button:       { font: Outfit, size: 15–17px, weight: 600 }
  body:         { font: Nunito, size: 14.5–15px, weight: 700–800 }
  meta:         { font: Nunito, size: 12.5–13px, weight: 800–900 }

rounded:
  card: 28px        # every bento card and hero
  pill: 9999px      # buttons, chips, filters, tab bar, avatars, arrow circles
spacing: [4, 8, 10, 12, 14, 16, 20, 24]   # side margin 16, grid gap 12 (tiles 10)

elevation:
  dock: "0 14px 30px rgba(22,26,25,.28)"         # floating tab bar only
  phone-shot: "0 34px 70px -24px rgba(0,77,80,.34)"   # presentation only
  cards: "none — colour carries depth; white cards get a 1px line"

components:
  btn-primary:  { bg: ink, text: "#fff", height: 56px, radius: pill, trailing: "42px teal circle with an arrow or play icon" }
  btn-small:    { bg: ink, text: "#fff", height: 44px, radius: pill }
  arrow-circle: { size: 38px, bg: ink, icon: "arrow-up-right, white" }   # top-right of tappable cards
  icon-chip:    { size: 38px, bg: "rgba(255,255,255,.78)", content: "glyph or icon, ink" }
  pill:         { height: 40px, bg: "#fff", border: "1px line", active: "ink bg, white text" }
  dock:         { height: 66px, inset: "16px sides, 24px bottom", bg: ink, item: "48px circles, paper 62%", active: "teal pill with icon and label" }
---

## Overview

Buddy should feel like a bright, friendly game you can learn from. Screens are warm paper. Content sits in rounded **bento cards** filled with the four brand colours: cyan, teal, mint and sand. Every action is **black**: pill buttons, arrow circles and the floating tab bar. Colour is the background, and black is what you press.

The illustrations are Buddy's own 3D voxel art. Blokbek, Lola and Ziyo appear as hero characters and avatars, and the subject islands appear inside the subject cards. Nothing is drawn flat when a 3D render exists.

**Key characteristics**
- Four-colour bento: cards cycle cyan → mint → sand → teal-soft. Two neighbouring cards are never the same colour.
- Black for action: one black pill per view for the main action, plus black ↗ circles on cards you can open.
- A floating dark tab bar with icon circles. The active tab grows into a teal pill with its label.
- Big numbers do the talking: streak, XP, level and progress are set large in Outfit.
- Text on colour is always ink (`#161A19`). White text appears only on black.
- No dark blue: the interface has no navy and no blue buttons.

## Colour use

| Surface | Colour | Text |
|---|---|---|
| Screen | paper `#FBF8F2` | ink, ink-2 |
| Hero / current item | teal `#00B3B8` or cyan `#4DD0E1` | ink |
| Bento cards | cyan, mint, sand and their soft tints | ink, 72% ink for meta |
| Locked / empty | white + 1px line, art desaturated | ink-2 |
| Actions | ink `#161A19` | white |
| Active tab, progress, charts | teal | ink |

Streak (flame) and XP (gold) appear only as small icons beside numbers, never as fills.

## Layout

**Update, 15 Dec 2026 (owner) — this overrides the gaps and widths below:**
- **One grid, shared borders.** Items of the same grid or list (subjects, topics, lessons, stats, tutors, badges) form one rounded panel (`.v5-join`): square cells with a single 1 px line between neighbours, no gaps. The last cell fills its row.
- **Different things stay apart.** The hero, progress card, headings, filter pills, question chips and charts are separate cards with the normal gap. Never join them into a grid.
- **Use the whole screen.** Content spans the area next to the side rail (max 1360). From 1024 px: two panes as tall as the window. On phones Dunyo and Ustoz fill down to the dock.
- **Chat (`/tutors/ask`)** follows ChatGPT: one 720 px column, the question in a soft bubble, the answer as plain text, one rounded composer, a centred greeting with suggestions when empty.
- **Motion (GSAP, `useBoardMotion`)**: nothing floats in on a page change; progress tracks and bars fill; islands lift on hover and give on press. Transforms only, no opacity. Off in calm mode and under reduced motion.

- 390 × 844 reference with 16 pt side margins. Screen titles sit at the top left (Outfit 32/700) with one 44 pt circle action on the right.
- **Home** has a greeting row (avatar, "Salom, Mehmon!", streak line, XP pill). Below it are a teal hero card for today's lesson and a 2 × 2 subject bento with island art.
- **Lessons** has a sand progress card (big %, gradient track with a knob, island), filter pills, then a 2-column topic bento.
- **Tutor** has a mint stage with a speech bubble and Blokbek. Below it are two rows of question chips, the three tutor cards and a black ask bar (mic in a teal circle, keyboard on the right).
- **Profile** shows the avatar and name, a sand sign-in card for guests, a 2 × 2 stat bento and the weekly XP bars (hatched for past days, solid teal for today with a black tooltip, outlined for future days).
- The tab bar floats 24 pt above the bottom edge. Content keeps 20 pt clear of it.

## Components

- **Bento card**: 28 radius, 14 padding. A top row with an icon chip on the left and a ↗ circle on the right. Title (Outfit 16–17/600), meta (13/800 at 72% ink), optional big number.
- **Subject card**: bento card with the island cut-out sitting on the bottom edge. Locked subjects are white cards with a lock circle and the art at 55% opacity.
- **Hero card**: teal, a "Bugungi dars · 6 daqiqa" label pill, a two-line headline and a black pill with a teal play circle. A tutor render breaks out on the right.
- **Progress track**: 12 pt track at 60% white with a mint → teal fill and a white knob ringed in teal. The count ("3/12 dars") sits above its end.
- **Tutor card**: avatar in a white ring, name in Outfit, trait line. The selected card gets a 3 pt ink ring and a black check.
- **Chips**: 40 pt pills in soft colours. "Uy vazifamni tekshir" leads with a camera icon.
- **Swipe start** (welcome): 64 pt black bar with a teal knob, centred label and fading chevrons.

## Copy

- Informal register ("sen") everywhere, in sentence case. No all-caps labels.
- Write o‘ and g‘ with U+2018 (‘). Both fonts render it tight.
- Numbers use `Intl.NumberFormat("uz-UZ")` and stay together with their unit (6&nbsp;daqiqa, 20&nbsp;XP).

## Do's and Don'ts

**Do**
- Keep one black pill per view for the main action.
- Rotate the four colours so neighbours differ.
- Use the 3D tutors and islands as the illustrations.
- Keep every tap target at least 44 pt, with a press that scales to 0.97.

**Don't**
- Don't use navy or blue, gradients beyond the progress track, or glows.
- Don't put white text on cyan, teal, mint or sand. It fails contrast, so use ink.
- Don't add a fifth card colour or repeat a colour side by side.
- Don't let content run under the floating tab bar.
