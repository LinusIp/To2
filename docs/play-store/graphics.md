# Store graphics — what exists and what to make

| Asset | Play spec | File | Status |
|---|---|---|---|
| App icon | 512×512, 32-bit PNG, ≤ 1 MB, full square (Play applies the mask) | `graphics/icon-512.png` | ✅ draft: Blokbek's new look on blue |
| Feature graphic | 1024×500, JPEG or 24-bit PNG (no alpha) | `graphics/feature-graphic.png` | ✅ draft: "Buddy" + "Matematika — o'zbek tilida, ovoz va doska bilan" + Blokbek |
| Phone screenshots | 2–8, PNG/JPEG, each side 320–3840 px, **long side ≤ 2× short side** | — | ⏳ plan below |
| 7" / 10" tablet screenshots | optional; needed to be featured on tablets | — | later |
| Promo video | optional YouTube link | — | later |

The icon, launcher icons and splash are all made by `node mobile/scripts/make-assets.mjs` from one render,
`public/characters/blokbek_idle_half.png` (600×600). `TODO(team)`: a 1024+ px Blender render of the same pose would make the
512 icon and the largest splash buckets sharper; drop it in, change `SRC` in the script, run it again. The feature graphic
text uses a system font (Segoe UI / Arial Black). If the designer wants the brand fonts (Outfit/Nunito), redo it in a design
tool at 1024×500 with the same layout.

## Phone screenshot plan (4–6 shots, 1080×1920, 9:16)

The existing 390×844 shots (`docs/plan/**`, `docs/screenshots/**`) are **2.16:1, which Play rejects** (max 2:1). Re-capture
at a 9:16 viewport (e.g. 360×640 CSS px at DPR 3 = 1080×1920) with the guest + stubbed-TTS flow of `scripts/v2-compare.mjs`
(0 VoiceLab credits), or crop the existing ones to 390×780.

| # | Screen | Caption (uz, ≤ 40 chars on the image) | Existing reference to copy |
|---|---|---|---|
| 1 | Lesson: tutor at the board writing a fraction step | "Ustoz gapiradi va doskaga yozadi" | `docs/plan/lesson-fullscreen/after/390x844-normal-writing.jpg` |
| 2 | Lesson: "Savol berish" answer in orange on the board | "Tushunmasang — to'xtatib so'ra" | `docs/plan/wave2/lesson-ask-390-after.png` |
| 3 | Learning path / island with the current stop | "Shaxsiy o'quv yo'ling" | `docs/plan/wave1/w2-island/after-kasrlar-390.png` |
| 4 | Diagnostic / first check as a game | "Bo'shliqlarni o'yin orqali topamiz" | `docs/screenshots/v2/compare/` (diagnostic shot) |
| 5 | Tutor picker (Blokbek, Lola, Ziyo …) | "O'z ustozingni tanla" | `docs/screenshots/v2/compare/` (tutors shot) |
| 6 | Practice with a correct answer + XP | "Mashq qil, XP yig'" | `docs/screenshots/v2/compare/` (practice shot) |

Rules: real app screens only (no fake UI), no device frames needed, no prices, no "No. 1" claims, captions in Uzbek on the
default listing (Russian/English listings may reuse the Uzbek screenshots or get translated captions later).
