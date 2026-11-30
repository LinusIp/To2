# Buddy UI v2: where production does not match Mockup v2 (baseline, 30 Nov)

Reviewer: To2-verify (review only, no code changed).
Sources: `docs/screenshots/v2/compare/<id>-compare.png` (mockup on the left, production at 390×844 on the right, 29 Nov), the
full-size `docs/mockups/v2/*.png`, and a few extra production shots taken on 30 Nov to see what was below the fold or scrolled
out of view (tower top, home, profile, qulaylik, /fan tab state). Rules are from `docs/mockups/v2/README.md`.

Ignored on purpose: live data (name, XP, streak, level, % values, which tutor, which topic or lesson is current, the question
or sentence content), the phone status bar, and game state (for example "6/10 passengers" against "0/10").

Size: **major** = a missing, extra or wrong-shaped element, or a broken layout that a judge would notice · **minor** = a visible
difference in style or copy · **nit** = polish.

---

## Shared (all screens): suggested owner To2-home (tab bar and global type)

| # | Kind | Mismatch | Size |
|---|---|---|---|
| S1 | colour | Tab bar labels for tabs that are not selected are ink or near-white in production. The mockup uses a muted grey-brown on paper and a muted lavender on navy (screen 7). | nit |
| S2 | copy | Production writes Uzbek o‘/g‘ with the ASCII `'` (O'rganish, qo'shish). The mockup uses the typographic `‘` (O‘rganish, qo‘shish, Ko‘rishda). | nit |
| S3 | shadow | Green primary buttons (screens 1, 2, 4, 5) have a soft drop shadow under the chunky 4–5 px bottom shadow. The mockup has the chunky shadow only. | nit |
| S4 | fixed | The `/fan/*` and `/tower/*` routes highlighted **Dunyo** in the 29 Nov shot. Fixed by 7d61916; checked live on 30 Nov (Darslar is highlighted now). | done |

---

## To2-home

### 1 · Xush kelibsiz (`/`)
| Kind | Mismatch | Size |
|---|---|---|
| layout | In the hero art, the tutor is about 10% smaller and stands lower and more centred on the book. In the mockup she is larger, on the left page of the book. | minor |
| missing | The text link **"Hisobim bor — kirish"** under the CTA is missing. | **major** |
| extra | Production has a white **"Qulaylik · Ilmobod — hamma uchun…"** card between the subtitle and the CTA, which pushes the CTA about 45 px lower. The mockup has only empty paper there. If the accessibility entry must stay, make it a small text link or chip, not a card. | **major** |
| copy | Apostrophe in "O'rganish" (see S2). | nit |
| type | The CTA label and the button are a little larger (about 60 px tall against 56 px). | nit |
| shadow | The CTA has an extra soft drop shadow (see S3). | nit |

### 2 · Dunyo xaritasi (`/home`)
| Kind | Mismatch | Size |
|---|---|---|
| layout | The painted map stops at about y = 585 with a hard edge, so the "Bugungi dars" card and the tab bar sit on beige paper. In the mockup the sky continues behind the card down to the tab bar, and the card floats over sky. | **major** |
| extra | A second card under "Bugungi dars" ("Qaysi mavzu…?" with a purple badge, a text field "Masalan: Fotosintez", a mic button and a **blue** arrow button). It is not in the mockup and makes home scroll under the tab bar. | **major** |
| colour | The arrow button on that extra card is blue (about `#2f6bff`), which is not a v2 token. | minor |
| shadow | The island labels are slightly larger and have a chunky bottom shadow. The mockup labels are flat white pills with a soft shadow. | nit |

---

## To2-learn

### 3 · Fan: mavzular (`/fan/matematika`)
| Kind | Mismatch | Size |
|---|---|---|
| missing | No topic is in a locked state ("10 / 10 ochiq"). The mockup shows locked topics with a faded thumbnail, a lock badge at the top right and "yopiq". Check that the locked style exists and is used. | minor |
| icon/art | The topic thumbnails repeat: Natural sonlar, Bo'linish va EKUK/EKUB and Manfiy sonlar all use the same "1 2 3" blocks, and Kasrlar and O'nli kasrlar both use the same pizza. In the mockup each topic has its own flat 2D picture. | minor |
| colour | The hero chips ("10 mavzu", "0%") are dark navy pills. In the mockup they are light, translucent white-on-blue pills. | minor |
| type | The "Mavzular" heading is larger (about 22 px against 19 px). | nit |
| (tab) | Darslar highlight: fixed, see S4. | done |

### 4 · Mavzu minorasi (`/tower/kasrlar?course=matematika`)
| Kind | Mismatch | Size |
|---|---|---|
| layout | On load the page scrolls itself to the current stop, which pushes the header (back button, "Kasrlar minorasi", "x / n bosqich · Matematika", trophy chip) off screen. The back button cannot be reached without scrolling up. The mockup shows the header at the top and the current stop in view at the same time, so make the header sticky or overlay it. | **major** |
| missing/extra | Every future stop has a numbered white circle **and** a label card ("Keyingi"), so nine labels cover the painted tower. The mockup labels only the current stop and the next two (numbered). Stops further up are plain grey **lock** circles without labels, and the castle test is labelled "Qal'a — sinov · Yopiq". | **major** |
| layout | The tower art is scaled to the full width and cropped at the sides. The mockup leaves sky margins of about 40 px on each side. | minor |
| layout | The art ends with a hard edge onto beige paper behind the bottom card. The mockup fades to a light sky blue (same issue as screen 2). | minor |
| copy | The bottom card subtitle has an extra "Hozir · " prefix (the mockup has "Lola bilan · 6 daqiqa · +40 XP"). Also, the trophy chip shows 30% while the subtitle says "0 / 10 bosqich": check which number the chip should show. | nit |
| colour | The play icon in the bottom card tile is black. In the mockup it is gold-brown on cream. | nit |
| type | The bottom card title is larger (about 20 px against 18 px). | nit |

### 5 · Dars (`/lesson/frac-add-unlike`)
Note: the production shot shows the **pre-start gate**, not the running lesson. I did not start the lesson because that calls `/api/tutor`, and the rule is 0 credits. Re-check the in-lesson items after you press start.

| Kind | Mismatch | Size |
|---|---|---|
| layout | Scene composition: the chalkboard fills the whole scene (no floor, wall, window or bookshelf), and the 3D tutor is large and floats at the top left over the board, head just under the top buttons. In the mockup the tutor stands full-body on the wooden floor in front of the board, with the window and bookshelf on the left and the board at the top right. | **major** |
| layout | The scene starts at the very top of the screen. In the mockup a strip of paper about 40 px tall sits above it, and the top buttons overlap the scene's top edge. | nit |
| missing | No **"Qadam 3 / 7"** counter at the top right of the panel, and no 7-segment step pips under the title (green done, gold current, grey next). Check whether they appear after start; CLAUDE.md §10 rule 4 requires them. | **major** |
| missing/extra | The bottom bar is a full-width **"Darsni boshlash →"** start gate with the caption "Ovoz yoqilgan bo'lsin". The mockup bar has a green **"Bosib gapir"** mic button, a square keyboard toggle and the caption "Savol bo'lsa — istalgan payt bosib so'ra". The gate adds a tap and is not in the mockup. If it is needed to unlock audio, fold it into the mic bar. | **major** |
| extra | A third round button **"1×"** (speed) at the top right. The mockup has only replay and sound. | minor |
| extra | The bubble header shows the status "Lola · kutmoqda". The mockup shows only "Lola". | nit |
| copy | The pill says "Kasrlar · Dars 1". The mockup format is "Kasrlar · 2-dars", so write "1-dars". | minor |
| colour | The start button has a 2 px gold outline ring, which reads as a glow. The mockup has no ring. | minor |
| type | The lesson title is about 28 px and runs to 2 lines. In the mockup it is about 24 px on 1 line. | minor |
| icon | The arrow sits to the right of the label. Mockup buttons put the icon on the left. | nit |
| board | Before start the board is empty. In the mockup the board shows the handwritten topic title ("Oddiy kasrlar"). | nit |

---

## To2-practice

### 6 · Mashq (`/practice/frac-add-unlike`)
| Kind | Mismatch | Size |
|---|---|---|
| layout/missing | The answer UI is one free-text field ("?") plus "Tekshir". The mockup has a **2×2 grid of large choice tiles** (2/7, 5/7, 5/14, 3/7), with the chosen tile in a green tint and a green border. | **major** |
| missing | No word-problem line under the equation (in the mockup: "Aziz pitsaning 2/7 qismini, Lola esa 3/7 qismini yedi. Birgalikda qancha?"). | minor |
| copy | The progress label says "1/5-savol". The mockup says "3/5". | nit |
| state | The answer → feedback strip ("Barakalla! Maxraj o'zgarmaydi.") → "Davom etish" flow was not visible before answering. Check that it matches the mockup's green strip with a tick and the "→ Davom etish" CTA. | nit |

---

## To2-games

### 7 · O'yinlar hub (`/games`)
Close match.
| Kind | Mismatch | Size |
|---|---|---|
| colour | Tab bar on navy: the unselected labels are near-white and the selected pill is a brighter indigo. In the mockup the labels are muted lavender and the pill is a dimmer slate-navy. | nit |
| type | The "Yana o'yinlar" heading is slightly larger and sits lower. | nit |
| spacing | The list cards are slightly taller, with a slightly larger gap between them. | nit |

### 8 · Blok minorasi (`/games/tower`): owner: blok-3d session
| Kind | Mismatch | Size |
|---|---|---|
| type/layout | The question is set at about 34 px and wraps to 2 lines. The mockup uses about 28 px on 1 line. | minor |
| copy | The eyebrow adds "· SAVOL 1/10", and the description is prefixed with the skill title ("Harfiy ifodaning qiymatini topish · …"), so it wraps to 2 lines. | nit |
| colour | The answer tiles are darker: burnt orange, dark CTA-green and brick red. The mockup uses bright blue, orange, green and coral. | minor |
| colour/icon | The streak chip shows a black outline drop or flame and "×0". In the mockup the flame and "x3" are orange. | minor |
| type | The hint line ("Xato bo'lsa, blok qulaydi…") is larger and wraps. | nit |
| copy | The tutor bubble text depends on state ("Kel, minorani quramiz!" against "Zo'r! Yana bitta blok!"). That is fine. | nit |

### 9 · Qizil avtobus (`/games/bus`)
| Kind | Mismatch | Size |
|---|---|---|
| colour | The passenger chip has a black bus icon and black text. In the mockup the bus icon and "6 / 10 yo'lovchi" are red. | minor |
| layout | The "Avtobus to'lmoqda" slots are tall pills that stretch across the card. In the mockup they are small (about 20 px) rounded squares that fill red. | nit |
| extra | Production shows the note "Bu qurilmada inglizcha ovoz yo'q — gapni o'qing." and a grey, disabled **Tingla** button. This happens only on devices without an English voice. Check that it does not push the layout on phones that have one; the mockup Tingla button is black. | nit |
| type | The sentence is slightly larger. | nit |

### 9a · Juftini top (`/games/memory`)
| Kind | Mismatch | Size |
|---|---|---|
| copy | The title is "Juftlarni top" and the subtitle is "12 karta: kasr ↔ rasm, formula ↔ nomi. Juftlarni toping!". The mockup has the title "Kasr va uning rasmi" and the subtitle "Ikki kartani och: son va unga mos doirani top.". | minor |
| colour | The "0 / 6 juft" chip has a black star and black text. In the mockup both are green. | minor |
| spacing | The header panel is shorter, so the card grid starts about 16 px higher. | nit |
| type | The avatar in the tutor hint card is larger. | nit |

### 9b · Tezkor hisob (`/games/speed`)
| Kind | Mismatch | Size |
|---|---|---|
| colour | The timer chip has a black bolt and black time. In the mockup both are orange. | minor |
| colour | The answer tiles are darker orange and darker green (same as screen 8). | minor |
| layout | The race card starts about 25 px lower and is taller, and the green scene area is taller. | nit |
| type | The eyebrow "TEZ JAVOB BER — MASHINANG OLDINGA YURADI" wraps to 2 lines because the size or letter-spacing is larger, and the question is larger (about 36 px against 30 px). | nit |

### 10 · Kasb sinovi (`/games/mission?skill=geo-area-rect`)
| Kind | Mismatch | Size |
|---|---|---|
| layout | The header progress card is taller, which pushes the scene and everything below it about 30 px down, so the CTA ends up against the bottom edge. | minor |
| type | All of Lola's bubble text is bold, and the first sentence is a muted grey. In the mockup the body is regular weight with only the numbers in bold ("**4,5 m**", "**0,25 m**"). | minor |
| shadow | The measurement labels in the scene are larger pills with a shadow. | nit |

---

## To2-profile

### 11 · Ustoz tanlash (`/tutors`)
| Kind | Mismatch | Size |
|---|---|---|
| missing | No speech bubble at the top left of the hero ("Salom! Men Lola. Kasrlarni birga o'rganamiz!"). | minor |
| layout | The selected tutor stays in second place (Blokbek, **Lola**, Ziyo). In the mockup the selected tutor card comes first. | minor |
| copy | The card subtitles are taglines ("Matematika ust…", cut off; "Mehribon tutor"; "Bilimga chanqoq"). The mockup uses one short lower-case trait ("mehribon", "quvnoq", "sokin"), so there is no truncation. | minor |
| layout | The hero character and grass base are larger, and the hero card is about 20 px taller. | nit |
| spacing | The locked "Tez orada" tiles are larger and sit lower. | nit |

### 12 · Profil (`/profile`)
| Kind | Mismatch | Size |
|---|---|---|
| icon | The header button shows a sun or brightness icon. In the mockup it is a **gear** (settings). | minor |
| missing | No "Rekord: N" (orange, top right) in the streak card. | minor |
| extra | A list card under "Mening dunyolarim" ("Progress ›", another row, "Sozlamalar ›") is not in the mockup. Settings already sit behind the gear. | minor |
| copy/order | Mening dunyolarim shows Blok minorasi, Tezkor hisob, Juftini top… The mockup shows Blok minorasi, **Qizil avtobus**, Quruvchi. Ignore this if the order comes from data. | minor |
| colour | The day chips that are not lit still show orange flames. In the mockup they are grey flames on grey chips. | nit |
| shadow | The world cards are white with a chunky bottom shadow and no border. In the mockup they are flat, with a 2 px line border (`#EFE5D6`). | nit |
| spacing | The gap between the "Profil" title and the profile card is about 12 px. In the mockup it is about 26 px. | nit |

### 13 · Qulaylik (`/qulaylik`)
| Kind | Mismatch | Size |
|---|---|---|
| layout | "Doska yozuvi" is a label above two large buttons. In the mockup the label is on the left and a compact segmented pill (Qo'lyozma | Bosma) is on the right, on the same row. | minor |
| missing | The **"Iliq"** (warm, brown) colour option is missing under Ranglar: production has only Oddiy and Kontrast. | **major** |
| extra | An intro paragraph ("Sizga qanday qulay? Ilmobod hamma uchun…") is not in the mockup. | minor |
| extra | A "Namuna" card (Namunani eshitish, Buyruqni sinash), an "Alohida sozlamalar" button and a green "Hammasi qulay, davom etish →" CTA. The page is 1584 px tall; the mockup fits on one screen and ends with "Faqat shu telefonda saqlanadi.". | **major** |
| copy | The profile cards have 3–4 line descriptions, which makes them about twice as tall. The mockup has one short line ("katta subtitrlar", "ovozli buyruqlar, vaqtsiz o'yinlar", "sokin rejim, bosma doska"). The first card is titled "Ko'zi ojiz / zaif ko'ruvchi" against the mockup's "Ko‘rishda qiyinchilik", and the footer is longer ("Sozlamalar faqat shu qurilmada saqlanadi — hech qayerga yuborilmaydi."). | **major** |
| colour | The selected "Ranglar" option is a solid black button. In the mockup the options are colour swatches (cream, black, brown), and the selected one gets a thick ink outline. | minor |
| colour | The toggle track when off is a dark taupe. In the mockup it is a light tan with a white knob, and when on it is CTA green. | minor |
| state | The "on" profile style was not visible because all toggles were off. In the mockup it has an ink border, a green toggle and a green "Yoqildi: …" line. Check it. | nit |
| icon | Diqqat / disleksiya uses a leaf. The mockup uses a brain-like split circle. | nit |
| shadow | The − and + buttons have a chunky bottom shadow. In the mockup they are flat with a line border. | nit |

---

## Count per screen

| Screen | Owner | major | minor | nit |
|---|---|---|---|---|
| Shared | To2-home (suggested) | 0 | 0 | 3 |
| 1 | To2-home | 2 | 1 | 3 |
| 2 | To2-home | 2 | 1 | 1 |
| 3 | To2-learn | 0 | 3 | 1 |
| 4 | To2-learn | 2 | 2 | 3 |
| 5 | To2-learn | 3 | 4 | 4 |
| 6 | To2-practice | 1 | 1 | 2 |
| 7 | To2-games | 0 | 0 | 3 |
| 8 | blok-3d session | 0 | 3 | 3 |
| 9 | To2-games | 0 | 1 | 3 |
| 9a | To2-games | 0 | 2 | 2 |
| 9b | To2-games | 0 | 2 | 2 |
| 10 | To2-games | 0 | 2 | 1 |
| 11 | To2-profile | 0 | 3 | 2 |
| 12 | To2-profile | 0 | 4 | 3 |
| 13 | To2-profile | 3 | 4 | 3 |
| **Total** | | **13** | **33** | **39** |

## Top 10 majors (fix first)
1. **5** The start gate "Darsni boshlash" replaces the "Bosib gapir" mic bar and the keyboard toggle (an extra tap, and the core control is missing).
2. **5** Scene composition: the tutor floats large over a board that fills the scene. There is no floor or room, and the tutor should stand in front of the board.
3. **6** The practice answer is a free-text field, not the mockup's 2×2 choice tiles.
4. **4** The tower auto-scrolls the header (back, title, progress, trophy) off screen.
5. **4** All future tower stops carry label cards ("Keyingi") instead of grey lock circles, which clutters the painted tower.
6. **5** The "Qadam x / n" counter and the step pips are missing from the lesson panel.
7. **2** An extra "ask any topic" card (text field, mic, blue button) on home is not in the mockup.
8. **2** The painted map ends in a hard edge onto beige. The sky should continue behind the "Bugungi dars" card.
9. **13** Qulaylik is about 2.5 screens long instead of one, because of long profile descriptions plus the extra Namuna card, "Alohida sozlamalar" and the green CTA. The "Iliq" colour option is also missing.
10. **1** On the welcome screen the "Hisobim bor — kirish" link is missing and an extra Qulaylik card pushes the CTA down.

---

## User decisions (30 Nov, before Phase B)
- **Screen 5 (lesson start):** put the start inside the mockup's bottom mic bar. Its big button reads "Boshlash" first, and after that first tap (which unlocks sound on phones) it becomes "Bosib gapir". Remove the separate start gate. Owner: To2-learn.
- **Screen 6 (practice):** 2×2 choice tiles when the problem has choices; a big number keypad for free answers (still checked by mathjs on the server). Owner: To2-practice.
- **Screen 2 (home):** KEEP the ask-any-topic card, restyled smaller with v2 tokens. Owner: To2-home.
- **Screen 1 (welcome):** REMOVE the Qulaylik card (Qulaylik stays reachable from Profil). Leave OUT the "Hisobim bor — kirish" link: the app is guest-only, so it would lead nowhere. Owner: To2-home.
