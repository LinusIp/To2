# To2-qa: lesson quality review — 19 lessons on `integration/v4` @ `a206057`

Text and data only: no dev server, browser, e2e or build. Every lesson was dumped with `docs/qa/lessons/scripts/dump-lesson.mjs` to
`docs/qa/lessons/dump/<id>.txt`, which separates **SAY** (spoken: text, hints, right, wrong, distractor feedback) from **BOARD** (chalk). It flags spoken digits/symbols, more than 2
sentences, tutor names, `{tutor}` and ASCII `'`. I read every line and recomputed every answer and distractor by hand.

**Automated flags:** 0 spoken digits or symbols, 0 lines over 2 sentences, 0 tutor names. Every greeting uses `{tutor}`. ASCII `'` appears only in tutuq words
(ya'ni, fe'l, noma'lum, ba'zan). `/api/tts` already maps ‘ ’ ʻ ʼ → `'` before synthesis and the cache key (`src/lib/ai/ttsText.ts`), so this
affects **captions only and does not block voicing**. Captions should use the tutuq sign ’ (ya’ni), not ‘.

**Rule for verdicts:** FIX means the *spoken* text should change before voicing; board-only or caption-only notes don't block voicing.

## Verdicts
| Lesson | Steps | Verdict | Top issues |
|---|---|---|---|
| nat-place-value | 13 | **PASS** | — |
| nat-add-sub | 12 | **FIX** | "Masala:" for a bare sum; the second borrow (tens from hundreds) is written silently and never explained |
| nat-mul | 14 | **PASS** | — |
| nat-div | 13 | **PASS** | ("Masala" is right here: it's a word problem) |
| nat-order-ops | 14 | **FIX** | "Masala:" for an expression; the last ask ("Oxirgi misol doskada") never says the expression aloud |
| frac-add-unlike | 14 | **FIX** (1 word) | "Masala:" for a bare sum |
| eq-two-step | 12 | **PASS** | caption: noma’lum |
| geo-area-rect | 12 | **PASS** | caption: ya’ni ×2 |
| pct-of-number | 14 | **PASS** | optional: "kilo" → "kilogramm" |
| fiz-masofa-vaqt | 14 | **FIX** (1 line) | mv-rule phrasing is unnatural |
| fiz-tezlik | 14 | **PASS** | — |
| fiz-ortacha-tezlik | 13 | **PASS** | — (good trap: average of speeds 45 vs 150 : 3 = 50) |
| fiz-massa | 12 | **PASS** | — |
| fiz-kuch | 12 | **PASS** | board-only: write `g ≈ 10 N/kg` to match the spoken "taxminan" |
| en-alphabet | 11 | **PASS** | caption: ya’ni |
| en-pronouns | 13 | **FIX** | he/she taught as "o‘g‘il bola / qiz bola" (an adult sister/teacher is "qiz bola"); Uzbek **it = dog**: "Mushuk haqida odatda it deymiz" reads "about a cat we say dog" with no warning; one feedback switches person |
| en-to-be | 14 | **FIX** | a distractor talks about "Opa", who isn't in this lesson; "bitta qiz bola" for a teacher; "sen" is missing from the "are" rule |
| en-articles | 14 | **PASS** | — |
| en-plurals | 14 | **FIX** | the distractor **"penes" is a real English word (anatomical)** — not for a kids' app; a lone "x" letter read by an Uzbek voice |

**Totals: 11 PASS · 8 FIX · 0 FAIL.** Every answer and distractor is correct in all 19 lessons. The FIX edits are small (1–6 lines each), and none needs a lesson rewrite.

## Exact edits (FIX lessons)

### nat-add-sub
- `as-task` text: "Masala: uch yuz qirq yetti…" → **"Misol: uch yuz qirq yetti qo‘shuv ikki yuz sakson besh."** In Uzbek school maths, *misol* is a computation and *masala* is a word problem.
- `as-check-done` (now silent; the board writes `12 − 8 = 4`, `5 − 2 = 3`): add text **"O‘nlarda ham ikkidan sakkizni ayirib bo‘lmaydi, yuzlardan bitta yuzlik olamiz. O‘n ikki ayiruv sakkiz, to‘rt, besh ayiruv ikki, uch."** The ask before it expects the child to do this second borrow, but only the first one was ever explained.

### nat-order-ops
- `o-task` text: "Masala: …" → **"Misol: ikki qo‘shuv uch karra to‘rt."**
- `o-ask-div` text: "Oxirgi misol doskada. Uning javobi nechchi?" → **"Oxirgi misol: o‘n sakkiz ayiruv olti bo‘lingan ikki. Javobi nechchi?"** (The expression `18 − 6 : 2` is otherwise never spoken; voice-first and low-vision learners can't answer.)

### frac-add-unlike
- `f-task` text: "Masala: ikkidan bir qo‘shuv uchdan bir." → **"Misol: ikkidan bir qo‘shuv uchdan bir."** (If the team prefers to keep "Masala" everywhere, this lesson is a PASS.)

### fiz-masofa-vaqt
- `mv-rule` text: "Demak, masofa teng: har soatdagi yo‘l karra vaqt." → **"Demak, masofani topish uchun har soatdagi yo‘lni vaqtga ko‘paytiramiz."**
- Optional: the app UI says *daqiqa*, while this lesson says *minut* (mv-time, mv-ask-min). Both are acceptable in Uzbek physics; pick one.

### en-pronouns
- `ep-u` text → **"O‘zbekchada u bitta so‘z, inglizchada esa uchta. Erkak yoki o‘g‘il bola haqida hi, ayol yoki qiz bola haqida shi."**; board labels `he: erkak, o‘g‘il bola` · `she: ayol, qiz bola`.
- `ep-it` text → **"Narsa yoki hayvon haqida esa it deymiz, masalan, kitob yoki mushuk. Diqqat: inglizcha it, bu o‘zbekcha it emas, bu olmosh!"** This turns the Uzbek it = dog clash into a memorable joke instead of a confusion. Without it, `ep-ask-it` RIGHT "To‘g‘ri, it!" and the "she" distractor "Mushuk haqida odatda it deymiz" sound like "dog".
- `ep-ask-she`:
  - hint1 → **"Opa, bu ayol kishi."**
  - hint2 → **"Ayol yoki qiz bola uchun shi deymiz."**
  - right → **"To‘g‘ri, shi! Opa ayol kishi."**
  - wrong → **"Deyarli! Opa erkakmi yoki ayolmi?"**
  - distractor `he` → **"Hi faqat erkak va o‘g‘il bolalar uchun. Ayol haqida shi deymiz."**
- `ep-ask-we` distractor `they` → **"Zey, bu ular, ya’ni boshqalar. Gapirayotgan odamning o‘zi ham guruhda bo‘lsa, ui deymiz."** (It said "Sen ham guruhda bo‘lsang", while hint2 says "Men ham bor bo‘lsam".)

### en-to-be
- `eb-are` text → **"Biz, sen, siz va ular bilan esa ar."** The pronouns lesson taught "sen, siz — you", and singular you also takes *are*.
- `eb-ask-is`:
  - hint1 → **"Shi, bu u: bitta ayol."**
  - distractor `are` → **"Ar biz, siz va ular bilan keladi. Shi esa bitta odam, u bilan iz."** (It said "Opa haqida esa…", copied from en-pronouns; there is no opa here.)
- English density (the author's question): nearly every line carries an English word, but each is short and framed in Uzbek ("Shi bilan qaysi so‘z keladi?"), and the board shows the spelling. This is understandable for grades 5–9 and **acceptable**. The transliterations are good: ticher, pyupil, frends, zey, tu bi.

### en-plurals
- **Replace the distractor "penes"** (a real English word, plural of an anatomical term). Recommended: swap the noun for *map*.
  - `el-q1` text → **"Endi sen: uchta xarita."**; board `three ___ (map)`
  - `el-ask-pens` text → **"Uchta xarita inglizchada qanday bo‘ladi?"**; choices `["map","maps","mapes"]`, answer `maps`
  - hint1 → **"Tu buks kabi: son bilan ham ko‘plik qo‘shiladi."** (unchanged)
  - hint2 → **"Mep s, sh, ch yoki eks bilan tugamaydi, shuning uchun faqat s qo‘shamiz."**
  - right → **"To‘g‘ri, sri meps! Uchta xarita."**
  - distractor `map` → **"O‘zbekchada uchta xarita deymiz, lekin inglizchada son bilan ham s qo‘shamiz."**
  - distractor `mapes` → **"Mep so‘zi s, sh, ch yoki eks bilan tugamaydi. Shuning uchun faqat s qo‘shamiz."**
  - board `el-q1-done` → `three maps`
  - Update `english.test.ts` if it pins the pen item.
- The letter **x** spoken alone ("s, sh, ch yoki x bilan tugasa") will likely be read as the Uzbek letter x (/χ/), not English /eks/. Say **"eks"** in `el-es`, the hint2/distractor lines of the -s and apple asks, and wherever "yoki x" appears. Verify with one `check=1` dry run (0 credits) before voicing.
- "applees" (the author's question): it is exactly the *es-for-every-word* mistake applied to "apple", and it is labelled wrong with a clear reason. **Keep it.** It is the kind of form children really write ("boxes" → "applees").

## Notes that don't block voicing
- **eq-two-step** `e-scale`: "Ikkala pallaga bir xil ish qilsak" → "bir xil amal bajarsak" reads more naturally (optional).
- **nat-place-value / nat-div / nat-order-ops:** "nechchi" is colloquial but natural for kids; fine.
- **fiz-kuch:** "taxminan o‘n nyuton" (author's question) is **correct and good**: g ≈ 9,8 N/kg, and schools round to 10. Make the board match: `g ≈ 10 N/kg`. The goodbye line "massani o‘nga ko‘paytiramiz" could also say "taxminan" (optional).
- **fiz-massa** `ms-inert`: "harder to move" mixes inertia with friction, but it's acceptable at grade 6–7.
- **fiz-masofa-vaqt** board `s = 12 km · 3 = 36 km` drops the hour unit, because speed isn't introduced yet; acceptable.
- **en-alphabet:** only A, E and I names are taught (plus C, T in "cat"). That's thin for an "alphabet" lesson, but fine as an intro. "kat" is a made-up spelling distractor, labelled wrong; fine.
- **en-articles:** the board rule "a e i o u: an" is by letter while the speech says *tovush* (sound). Fine at this level (an hour / a university not covered).
- **Captions:** use ’ for the tutuq sign (ya’ni, fe’l, noma’lum, ba’zan, ma’lum).

## Pedagogy summary
All 19 follow the same good arc: goal → one small step per line → a real misconception as a struck self-correction (maths/physics) → 2–3 asks (choice → typed) → the answer ringed and ticked → recap. Hints go from the misconception to the concrete step, and every distractor is a named, realistic mistake. Lengths are 11–14 steps, about right for a 3–5 minute lesson.
