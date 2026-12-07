# Play Store listing — drafts (uz-Latn default, ru, en)

Draft by the play-store-prep session, 2026-12-07. The owner pastes these into **Play Console → Grow users → Store presence →
Main store listing** (default language **Uzbek – uz**), then adds Russian and English as translations.
Limits: title ≤ 30, short description ≤ 80, full description ≤ 4000 characters. `node docs/play-store/check-lengths.mjs`
counts them.

Rules these drafts follow (Play metadata policy + Families):
- No "#1", "best", "free" in the title, no emoji, no prices, no ranking or download claims, no testimonials.
- No "youthful" marketing that pretends a 13+ audience (Families policy): the audience is honestly grades 5–9.
- Only features that are live on production today. Nothing about Pro, payments or prizes (business-model phase 1+ is not built).
- "SI" = sun'iy intellekt (AI). The tutor's answers are AI-generated: the description says so and names the report button
  (Play's AI-generated content policy).

---

## Uzbek (uz-Latn) — default

**Title (≤30)**
```
Buddy: o'zbekcha SI ustoz
```

**Short description (≤80)**
```
Ustoz o'zbek tilida gapiradi, doskaga yozadi va bo'shliqlaringni topib beradi.
```

**Full description**
```
Buddy — 5–9-sinf o'quvchilari uchun o'zbek tilida ishlaydigan sun'iy intellekt (SI) ustoz.

Ustoz sen bilan gaplashadi va xuddi sinfdagidek doskaga qadamma-qadam yozib tushuntiradi. Tushunmagan joyingda "Savol berish" tugmasini bos va ovoz bilan yoki yozib so'ra — ustoz to'xtaydi, javob beradi va darsni to'xtagan joyidan davom ettiradi.

NIMA QILADI
• Bilimdagi bo'shliqlarni topadi: qisqa o'yin-sinov qaysi mavzular mustahkam, qaysilari zaif ekanini aniqlaydi.
• Shaxsiy o'quv yo'lini tuzadi: avval zaif mavzular va ularga kerak bo'lgan oldingi mavzular, to'g'ri tartibda.
• Ovoz bilan tushuntiradi: o'zbek tilidagi tabiiy ovoz, har bir gap ekranda yozuv bilan ham chiqadi.
• Doskada yozadi: kasrlar, tenglamalar, sonlar o'qi, grafiklar va shakllar — qo'l bilan yozilgandek.
• Mashq qildiradi: javoblar avtomatik tekshiriladi, xato bo'lsa ustoz yordamchi savol beradi.

FANLAR
• Matematika (5–9-sinf: kasrlar, o'nli kasrlar, foizlar, tenglamalar, geometriya va boshqalar)
• Fizika
• Ingliz tili
• Istalgan mavzu bo'yicha savol

USTOZLAR
Blokbek, Lola, Ziyo va boshqa 3D ustozlardan birini tanla. Har birining o'z ovozi va o'z tushuntirish uslubi bor. Darslarni tugatib XP yig', kunlik seriyani davom ettir va yangi ustozlarni och.

OTA-ONALAR UCHUN
• Reklama yo'q, bolalarni kuzatuvchi vositalar yo'q.
• Ism, telefon raqami yoki surat so'ralmaydi — faqat taxallus va sinf.
• Ovoz faqat tugma bosilganda yoziladi, matnga aylantiriladi va saqlanmaydi.
• Ota-ona sahifasi (PIN bilan): farzandingiz haftada nimalarni o'rgangani.
• Profil sahifasidagi "Hisobni yangidan boshlash" barcha ma'lumotlarni o'chiradi.

SI HAQIDA
Ustozning javoblari sun'iy intellekt yordamida tuziladi va ba'zan xato bo'lishi mumkin. Xato yoki noto'g'ri javobni ko'rsangiz, javob yonidagi "Xabar berish" tugmasi orqali bizga yuboring — jamoa har birini o'qiydi.

Ilova ishlashi uchun internet kerak.
Maxfiylik siyosati: https://to2.locallabs-io.workers.dev/maxfiylik
```

---

## Russian (ru-RU)

**Title (≤30)**
```
Buddy: ИИ-репетитор для школы
```

**Short description (≤80)**
```
Репетитор говорит по-узбекски, пишет на доске и находит пробелы в знаниях.
```

**Full description**
```
Buddy — репетитор с искусственным интеллектом для учеников 5–9 классов, который объясняет на узбекском языке.

Репетитор разговаривает с учеником и шаг за шагом пишет решение на доске, как учитель в классе. Если что-то непонятно, нажмите «Savol berish» (задать вопрос) и спросите голосом или текстом — репетитор остановится, ответит и продолжит урок с того же места.

ЧТО УМЕЕТ
• Находит пробелы в знаниях: короткая игра-проверка показывает, какие темы усвоены, а какие нет.
• Строит личный план обучения: сначала слабые темы и всё, что нужно знать до них, в правильном порядке.
• Объясняет голосом: естественный узбекский голос, каждая фраза дублируется субтитрами.
• Пишет на доске: дроби, уравнения, числовая прямая, графики и фигуры — как от руки.
• Даёт практику: ответы проверяются автоматически, при ошибке репетитор задаёт наводящий вопрос.

ПРЕДМЕТЫ
• Математика (5–9 классы: дроби, десятичные дроби, проценты, уравнения, геометрия и другое)
• Физика
• Английский язык
• Вопрос на любую тему

РЕПЕТИТОРЫ
Выберите одного из 3D-репетиторов — Блокбек, Лола, Зиё и другие. У каждого свой голос и свой стиль объяснения. Проходите уроки, собирайте XP, поддерживайте ежедневную серию и открывайте новых репетиторов.

ДЛЯ РОДИТЕЛЕЙ
• Без рекламы и без трекеров.
• Не нужны имя, телефон или фото — только псевдоним и класс.
• Голос записывается только при нажатой кнопке, превращается в текст и не сохраняется.
• Страница для родителей (с PIN-кодом): что ребёнок изучил за неделю.
• Кнопка «Hisobni yangidan boshlash» в профиле удаляет все данные.

ОБ ИИ
Ответы репетитора создаются искусственным интеллектом и иногда могут быть ошибочными. Если вы заметили ошибку, отправьте её кнопкой «Xabar berish» рядом с ответом — команда читает каждое сообщение.

Интерфейс и уроки — на узбекском языке (латиница). Для работы нужен интернет.
Политика конфиденциальности: https://to2.locallabs-io.workers.dev/maxfiylik
```

---

## English (en-US)

**Title (≤30)**
```
Buddy: AI tutor in Uzbek
```

**Short description (≤80)**
```
A tutor that speaks Uzbek, writes on the board and finds your learning gaps.
```

**Full description**
```
Buddy is an AI tutor for students in grades 5–9 that teaches in the Uzbek language.

The tutor talks to the student and writes the solution on a chalkboard step by step, like a teacher in class. Stuck? Tap "Savol berish" (ask a question) and ask by voice or by typing — the tutor stops, answers, and continues the lesson from the same point.

WHAT IT DOES
• Finds learning gaps: a short game-style check shows which topics are solid and which are weak.
• Builds a personal learning path: weak topics first, together with everything they depend on, in the right order.
• Explains out loud: a natural Uzbek voice, with every sentence also shown as captions.
• Writes on the board: fractions, equations, number lines, graphs and shapes — as if by hand.
• Practice: answers are checked automatically; after a mistake the tutor asks a helpful hint question.

SUBJECTS
• Mathematics (grades 5–9: fractions, decimals, percentages, equations, geometry and more)
• Physics
• English
• Questions on any topic

TUTORS
Pick one of the 3D tutors — Blokbek, Lola, Ziyo and others. Each has its own voice and teaching style. Finish lessons to earn XP, keep a daily streak and unlock new tutors.

FOR PARENTS
• No ads and no trackers.
• No real name, phone number or photo needed — only a nickname and a grade.
• The microphone records only while the button is pressed; speech is turned into text and the audio is not stored.
• Parent page (PIN-protected): what your child learned this week.
• "Hisobni yangidan boshlash" on the profile page deletes all data.

ABOUT THE AI
The tutor's answers are generated by AI and can sometimes be wrong. If you see a mistake, send it with the "Xabar berish" (report) button next to the answer — the team reads every report.

The app and its lessons are in Uzbek (Latin script). An internet connection is required.
Privacy policy: https://to2.locallabs-io.workers.dev/maxfiylik
```

---

## Other listing fields

| Field | Value |
|---|---|
| App name in the app (launcher) | `Buddy` (`mobile/capacitor.config.ts` appName, `res/values/strings.xml`) |
| Package name | `uz.to2.app` — **final after the first upload**, Play never allows a change (HANDOFF P5). The owner confirms it in checklist step 0. |
| App or game | App |
| Category | **Education** |
| Tags (pick up to 5 in Console) | Education, Math, Tutoring, Language learning (if offered), Homework help (if offered) |
| Contact email | `TODO(owner)`: a support address the team reads (required, shown publicly) |
| Website | `https://to2.locallabs-io.workers.dev` (or the final domain) |
| Phone | optional, leave empty |
| Privacy policy URL | `https://to2.locallabs-io.workers.dev/maxfiylik` (gaps: `privacy-policy.md`) |
| Graphics | `graphics.md` |
