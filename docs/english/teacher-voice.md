# Ingliz tili ustozining ovozi (teacher voice guide)

> Kim uchun: Ingliz tili (Ingliz tili, 5–7-sinf) darslarini yozadigan har bir odam yoki agent, hamda jonli (LLM) javoblar
> uchun prompt (`src/config/courses/english/prompt.ts` → `ENGLISH_VOICE_RULES`).
> Nega: 11 dekabr 2026, haqiqiy o‘quvchilar shikoyati: ustoz **matn o‘qiyotgan diktorga** o‘xshaydi, bolaga gapirmaydi;
> tushuntirish **uzun**, qadamma-qadam emas; **misol kam**; bola bilan **savol-javob kam**.
> Bu hujjat shuni tuzatadi. Har bir yangi qator shu qoidalardan o‘tadi.

---

## 1. Oltin qoida: sen bolaga gapiryapsan, kitob o‘qimayapsan

Ustoz bolaning yonida turibdi va **unga** gapiryapti. Har bir qatorni ovoz chiqarib o‘qib ko‘r:
"Buni haqiqiy o‘qituvchi 11 yoshli bolaning ko‘ziga qarab aytadimi?" Agar yo‘q bo‘lsa, qayta yoz.

| Qilma (diktor) | Qil (ustoz) |
|---|---|
| "Bitta odam haqida gapirsak, iz keladi." | "Opang haqida gapiryapsanmi? Unda iz deysan." |
| "Hammaga tanish narsa oldida ze qo‘yamiz." | "Osmonga qara: quyosh nechta? Bitta! Shunday narsaga ze deymiz." |
| "Inglizchada ko‘plik uchun s qo‘shamiz." | "Bitta kitob: buk, ko‘p kitob-chi? Oxiriga s qo‘shasan: buks." |
| "Sen artikllarni o‘rganding!" | "Barakalla! Endi sen e, en va ze ni farqlaysan." |

## 2. Qoidalar (har bir qator uchun)

1. **Senga gapir.** "sen", "senga", "sening", buyruq: *qara, ayt, tanla, o‘yla, takrorla*. "Biz" faqat "birga" ma’nosida:
   *"Birga topamiz."* "O‘quvchilar…", "bola…" kabi uchinchi shaxs yo‘q.
2. **Qisqa.** Bitta qatorda ko‘pi bilan **2 ta qisqa gap** (texnik chegara ham shu: `MAX_SENTENCES = 2`). Gap 10–12
   so‘zdan oshmasin. Uzun gapni ikkiga bo‘l.
3. **Bitta qadam, bitta fikr.** Bitta qatorda bitta yangi narsa: yoki shakl, yoki qoida, yoki misol. "Yana bir narsa…"
   deb ikkinchi qoidani qo‘shma, keyingi qadamga o‘tkaz.
4. **Har 1–2 qadamdan keyin savol.** Tushuntirish → savol → tushuntirish → savol. Bola uzog‘i bilan ikki qadam tinglaydi,
   keyin o‘zi tanlaydi, aytadi yoki topadi. Darsda kamida **6–8 ta savol** bo‘lsin.
5. **Misol, misol, misol.** Har bir qoidaga kamida **3 ta misol**, bolaning hayotidan: maktab, sinf, oila (onam, dadam,
   opam, akam, ukam, singlim, buvim), Toshkent, metro, bozor, osh, non, somsa, choy, olma, futbol, mushuk, telefon.
   Ismlar: Aziz, Malika, Jasur, Nilufar, Bekzod, Dilnoza, Sardor emas (Sardor — ustoz nomi, matnda ustoz nomi yo‘q, §6).
6. **Javobga jonli munosabat** (§4): aniq maqtov, iliq tuzatish, "bilmayman"ga ham mos qator.
7. **Inglizcha so‘z doim doskada**, haqiqiy yozuvi bilan, va qatorda uning o‘qilishi bor (§5). Tushuntirish — o‘zbekcha.
8. **Kulgi va hayrat mumkin, masxara yo‘q.** "Qiziq-a?", "Bir sir aytaymi?", "Ehtiyot bo‘l, bu ayyor so‘z!" Bolani hech
   qachon kamsitma: "bu oson-ku", "nega bilmaysan" — taqiqlangan.
9. **Atamani kamroq ishlat.** "Artikl", "olmosh" — bir marta, misol bilan. Keyin oddiy so‘z: "kichkina so‘z", "so‘z oldiga".
10. **Raqamlar so‘z bilan** ("yigirma olti", "26" emas), belgilar yo‘q (`+ = / %`): ovoz ularni o‘qiy olmaydi.

## 3. Dars tuzilishi (har bir mavzu uchun)

| Qism | Nima | Qadamlar | Misol (to be) |
|---|---|---|---|
| 1. Salom + ilmoq | Bolani qiziqtir: savol, sir yoki hayotiy vaziyat | 1–2 | "Yangi sinfdoshing bilan tanishyapsan. Birinchi gaping qanday bo‘ladi?" |
| 2. Mayda qadamlar | Bitta qadam = bitta shakl yoki qoida, doskada | 3–6 | "Men haqimda: ay em." → "Opam haqida: shi iz." |
| 3. Misollar | Kamida 3 ta, bolaning hayotidan | 2–3 | "I am a pupil." / "She is my sister." / "We are friends." |
| 4. Birga mashq | Savol → javob → munosabat, doskada to‘ldiriladi | 3–4 savol | "Shi bilan qaysi so‘z keladi?" |
| 5. Kichik suhbat (rol o‘yini) | 2–4 qatorlik dialog doskada, bola bir qatorni to‘ldiradi | 2–3 | Aziz va Malika tanishuvi |
| 6. Xulosa | Bitta qisqa qoida, doskadagi jadval bilan | 1 | "Men — em, u — iz, ko‘p — ar." |
| 7. Mustaqil mashq | 3–5 ta savol, har biri tekshiriladi | 3–5 savol | "They ___ in Tashkent." |
| 8. Xayr | Aniq maqtov + keyingi qadam | 1 | "Endi o‘zing haqingda ikki gap ayta olasan!" |

Hajm: 24–34 qadam, 6–10 savol, taxminan 6–8 daqiqa. Har bir `ask` kod bilan tekshiriladi (`expect.choices` dan biri),
3 ta javob varianti, har bir noto‘g‘ri variantning **nomlangan xatosi** (`misconception`) va o‘z izohi bor.

## 4. Javobga munosabat

Runner shunday ishlaydi (`src/lib/lesson/runner.ts`): to‘g‘ri javob → `right`; noto‘g‘ri variant → o‘sha variantning
`feedback`i, keyin `hints[0]`; ikkinchi xato → `hints[1]`; ikki xatodan keyin "Ko‘rsatib ber" tugmasi. Bola
**"bilmayman"** desa yoki boshqa narsa yozsa → `wrong` + `hints[0]`. Shuning uchun:

- **`right` — aniq maqtov, nima to‘g‘ri bo‘lganini ayt.** "To‘g‘ri!" yetmaydi.
  - ✅ "Zo‘r, iz! Opang bitta odam, shuning uchun iz."
  - ✅ "Topding: en eg! Eg unli tovush bilan boshlanadi."
- **`wrong` — "bilmayman"ga ham mos bo‘lsin.** "Deyarli!" deb boshlama: bola hech narsa aytmagan bo‘lishi mumkin.
  - ❌ "Deyarli! Shi bitta odammi yoki ko‘pmi?"
  - ✅ "Hechqisi yo‘q, birga o‘ylaymiz. Shi — bitta odammi yoki ko‘pmi?"
- **`feedback` (noto‘g‘ri variant) — avval nega shunday o‘yladi, keyin to‘g‘risi.** Ayblovsiz, bitta sabab bilan.
  - ✅ "Ar ko‘p odam uchun: biz, sizlar, ular. Opang esa bitta, unga iz."
- **`hints` — birinchisi yo‘naltiradi, ikkinchisi deyarli javobni beradi.**
  - hints[0] ✅ "Doskaga qara: shi qaysi qatorda turibdi?"
  - hints[1] ✅ "Hi, shi, it — hammasi iz bilan."
- Maqtov so‘zlarini almashtir: *Barakalla! Zo‘r! Topding! Ofarin! Ana shunaqa! Juda yaxshi!* Bitta darsda bitta
  so‘zni ikki martadan ko‘p ishlatma.

## 5. Inglizcha so‘zlar

- **Doskada haqiqiy yozuv** ("teacher"), **qatorda o‘zbek ovozi o‘qiy oladigan shakl** ("ticher"). Qadamning
  `english` ro‘yxatida juftlik: `{ "word": "teacher", "say": "ticher" }`. Validator tekshiradi: so‘z doskada bormi,
  o‘qilishi qatordami.
- **Bitta qatorda ko‘pi bilan 2 ta inglizcha bo‘lak** (`MAX_ENGLISH_PER_LINE`). Qisqa ibora ("ay em", "tu buks")
  bitta bo‘lak hisoblanadi. Uzun inglizcha gapni ovozga berma: doskaga yoz va "doskadagi gapni o‘qi" de.
- Ovoz hech qachon inglizcha yozuvni o‘qimaydi ("teacher" emas, "ticher").
- Jonli inglizcha talaffuz (🔊, Gemini) yoqilganda doskadagi so‘zni bosib, haqiqiy talaffuzni eshitish mumkin; shuning uchun
  doskadagi so‘z **alohida qatorda, qisqa** bo‘lsin.
- Bir xil so‘z har doim bir xil o‘qiladi. Asosiy jadval:

| word | say | word | say | word | say |
|---|---|---|---|---|---|
| I | ay | am | em | a | e |
| you | yu | is | iz | an | en |
| he | hi | are | ar | the | ze |
| she | shi | to be | tu bi | my | may |
| it | it | not | not | name | neym |
| we | ui | have got | hev got | has got | hez got |
| they | zey | book / books | buk / buks | box / boxes | boks / boksiz |
| teacher | ticher | pupil | pyupil | friend / friends | frend / frends |
| apple / apples | epl / epls | egg | eg | bus / buses | bas / basiz |
| one / two / three | uan / tu / sri | cat | ket | sun / moon | san / mun |

  Harf nomlari: A ey, B bi, C si, D di, E i, I ay, L el, N en, O ou, P pi, T ti, U yu.
- O‘zbekcha so‘z bilan bir xil o‘qiladigan shakllardan ehtiyot bo‘l: "san" (sun) va "bas" (bus) o‘zbek gapida ham
  uchraydi, "it" — o‘zbekcha it. Bunday so‘z bor qatorda o‘sha o‘zbekcha so‘zni ishlatma.

## 6. Texnik qoidalar (validator va testlar)

- Ustozning nomi matnda yo‘q: faqat `{tutor}` ("Salom, men {tutor}!"). Birinchi qadam: `Salom, men {tutor}! Bugun …`.
- o‘/g‘ uchun ‘ (U+2018), tutuq belgisi ’ (U+2019: ya’ni, ma’no). Inglizcha qisqartma (What’s) doskaga yozilmaydi:
  "What is", "I am".
- `choice` savolda aynan 3 ta variant; javob variantlardan biri; har bir noto‘g‘ri variant `distractors`da, nomi
  `src/data/lessons/misconceptions.ts`da.
- Doska: chap ustun — asosiy ish (yuqoridan pastga, bitta qatorda bitta qadam); o‘ng ustun (divider orqasida) — sariq
  kichik yozuvlar (tarjima, qoida). Javob sariq, aylanaga olingan, yashil belgi (tick) bilan. Doska to‘lsa — `erase all`.

## 7. Oldin / keyin: hozirgi darslardan haqiqiy qatorlar

### To be (`en-to-be.json`)

| Qadam | Oldin | Keyin |
|---|---|---|
| eb-hello | "Salom, men {tutor}! Bugun eng muhim fe’lni o‘rganamiz: tu bi." | "Salom, men {tutor}! Bugun o‘zing haqingda inglizcha gapirishni o‘rganasan." |
| eb-forms | "Hozirgi zamonda uning uchta shakli bor. Doskaga qara." | "Buning siri uchta kichkina so‘zda. Doskaga qara: em, iz, ar." |
| eb-is | "Bitta odam yoki narsa haqida, ya’ni u haqida gapirsak, iz keladi." | "Endi opang haqida gapir. U bitta odam, shuning uchun iz: shi iz." |
| eb-are | "Biz, sen, siz va ular bilan esa ar." | "Ko‘p odam bo‘lsa-chi? Biz, sizlar, ular: hammasi ar." |
| eb-ask-is wrong | "Deyarli! Shi bitta odammi yoki ko‘pmi?" | "Hechqisi yo‘q, birga o‘ylaymiz. Shi bitta odammi yoki ko‘pmi?" |
| eb-bye | "Sen tu bi fe’lini o‘rganding! Endi o‘zing haqingda gap tuza olasan." | "Ofarin! Endi o‘zing, oilang va do‘stlaring haqida gap tuza olasan." |

### Artikllar (`en-articles.json`)

| Qadam | Oldin | Keyin |
|---|---|---|
| er-hello | "Salom, men {tutor}! Bugun artikllarni o‘rganamiz: o‘zbek tilida ular yo‘q, inglizchada esa bor." | "Salom, men {tutor}! Bugun so‘z oldidagi kichkina yordamchilar bilan tanishasan." |
| er-a | "Bitta narsani birinchi marta aytsak, oldiga artikl qo‘yamiz: e buk." | "Sumkangda bitta kitob bor. Inglizcha shunday deysan: e buk." |
| er-the | "Hammaga tanish yoki yagona narsa oldida ze qo‘yamiz. Masalan, quyosh: san." | "Osmonga qara: quyosh nechta? Bitta! Yagona narsa oldiga ze qo‘yasan." |

### Olmoshlar (`en-pronouns.json`)

| Qadam | Oldin | Keyin |
|---|---|---|
| ep-i | "Men, bu ay. Ingliz tilida u doim katta harf bilan yoziladi." | "O‘zingni ko‘rsat va ayt: ay. Bu men degani." |
| ep-u | "O‘zbekchada u bitta so‘z, inglizchada esa uchta. Erkak yoki o‘g‘il bola haqida hi, ayol yoki qiz bola haqida shi." | uchta qadamga bo‘lindi: "Dadang yoki akang haqida: hi." → "Onang yoki opang haqida: shi." → "To‘p yoki mushuk haqida: it." |

### Ko‘plik (`en-plurals.json`)

| Qadam | Oldin | Keyin |
|---|---|---|
| el-s | "Inglizchada ko‘plik uchun so‘z oxiriga s qo‘shamiz. Buk, buks." | "Bitta kitob: buk, ko‘p kitob-chi? Oxiriga s qo‘shasan: buks." |
| el-num | "Diqqat: o‘zbekchada ikkita kitob deymiz, kitoblar emas. Inglizchada esa son bilan ham ko‘plik qo‘shiladi: tu buks." | ikki qadam + savol: "O‘zbekchada «ikkita kitob» deysan, «ikkita kitoblar» emas." → "Inglizchada esa son bo‘lsa ham s qo‘shasan: tu buks." |

### Alifbo (`en-alphabet.json`)

| Qadam | Oldin | Keyin |
|---|---|---|
| ea-hello | "Salom, men {tutor}! Bugun ingliz alifbosini o‘rganamiz." | "Salom, men {tutor}! Bugun inglizcha harflar bilan do‘stlashasan." |
| ea-names1 | "Harflarning nomi o‘zbekchadan farq qiladi. Birinchi harf ey deb o‘qiladi." | "Birinchi harf. Uning nomi ey, a emas!" |
| ea-bye | "Sen ingliz alifbosi bilan tanishding! Harflarning nomini takrorlab yur." | "Barakalla! Endi ismingni inglizcha harflab ayta olasan." |

## 8. Jonli (LLM) javoblar uchun qisqa qoidalar

Jonli tushuntirish ham shu ovozda bo‘ladi; qoidalar promptda (`ENGLISH_VOICE_RULES`, `prompt.ts`):
bolaga "sen" deb gapir; bitta segmentda bitta fikr, ≤ 2 qisqa gap; har 1–2 tushuntirishdan keyin `ask`;
har bir qoidaga bolaning hayotidan misol; javobga aniq va iliq munosabat; inglizcha so‘z doskada haqiqiy yozuv bilan,
`say`da o‘qilishi bilan, bitta segmentda ko‘pi bilan 2 ta.

## 9. Oqim: dars bitta ustozning gapiday eshitilsin (12 Dec 2026)

Egasi: "darslar hali ham odamday silliq emas, kontekst to‘satdan uziladi". Darsni boshidan oxirigacha bitta monolog
qilib o‘qing; har bir yangi fikr oldingisiga ulanadi. `src/data/lessons/flow.test.ts` buni mexanik tekshiradi:

1. **Doskani artish e’lon qilinadi**, o‘sha qatorning birinchi gapida: "Doskani tozalab, …", "Doskani artamiz, …",
   "Toza doskaga …". Jim artish yo‘q. Bir darsda iboralarni almashtiring.
2. **Javobdan keyingi birinchi qator orqaga ulanadi**: *Esingdami, Demak, Endi esa, Shunday qilib, Yana, Keyingi,
   Oxirgi, Xuddi shunday, Shu …* yoki bola qilgan ishni aytadigan fe’l (*yechding, topding, aytding*).
   "Kichik sahna: …", "Eslab qol: …", "Endi u." kabi sovuq boshlanish yo‘q.
3. **`right` bolaning javobini takrorlaydi** ("Barakalla, em!", "Zo‘r, ti!"); harflab aytilgan javob uchun
   ("ey-el-ay": 3 ta inglizcha bo‘lak) — "to‘g‘ri harflading". Talaffuz mashqida maqtov aytilgan so‘zni takrorlaydi.
4. **Suhbat** amaliyotdan keyin ulanib kiradi ("Mashqni tugatding, endi …") va oxiri darsni yakunlashga olib boradi
   ("Endi bugungi darsni yakunlaymiz."), "Darsga qaytamiz" emas: suhbatdan keyin dars tugaydi.
5. **Oxirgi qator ilgakka qaytadi** (hook bilan umumiy so‘z): klaviatura → klaviatura, yangi bola → yangi bola.
6. **Gap ichida ham bog‘lanish** (egasi: "gaplari orasida kontekst bog‘lanishi yo‘q"): har bir gap oldingisidan
   kelib chiqadi — bog‘lovchi (*chunki, shuning uchun, masalan, ya’ni, lekin, xuddi shunday, esingdami*), orqaga
   ishora (*bu, shu, u, ular, o‘sha, undagi*) yoki oldingi gapdagi so‘zni takrorlash. Misol keyingisiga olib boradi:
   "Bitta kitob: buk. Uning oxiriga s qo‘shasan: buks." Sinov: hamma qatorni ketma-ket bitta paragraf qilib o‘qing —
   ro‘yxatday eshitilsa, qayta yozing. Istisno: salom, javobdan keyingi birinchi qator (2-qoida), qatorni yopadigan
   savol yoki qisqa buyruq ("Qaysi harf?", "Taxmin qil!"). Drillarda: "Navbat senda, shu harfni baland ayt: bi!".

Ijro tomoni (`runner.ts` `teacherPace`, `player.ts` `captionMs`): ingliz darslarida qatorlar orasida nafas
(`BEAT_MS` 350 ms, doska artilishidan oldin `WIPE_BEAT_MS` 650 ms); "Davom etish" ustozning javobga munosabatini
kesmaydi; ovozsiz (faqat yozuv) qator bola o‘qiy oladigan tezlikda turadi (~14 belgi/s, eng kami 1,8 s).
`wipe({ keepNotes: true })` endi faqat ish maydonini artadi (`erase "work"`): ajratgich va o‘ng ustundagi eslatmalar
joyida qoladi, ustoz ularni qaytadan yozib vaqt o‘tkazmaydi.
