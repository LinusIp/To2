# Pronunciation first: how the check works today and the proposal

Owner's request, 11 Dec 2026: the English course starts with pronunciation, letter by letter. After each "now you say it" the tutor checks the child's speech and gives feedback the way Duolingo does.

**Wired (phase 2, 11 Dec 2026):** the six units are lessons (`/lesson/en-say-letters-1` …, JSON built from `src/data/lessons/en-src`). They are listed first on the English "Asoslar" topic page as "Talaffuz".
- Ask steps carry `pronounce: <itemId>`. The runner judges the spoken answer with `checkPronunciation` + `teacherMove`: "Juda yaqin! <fix>", then after two misses "Sekin eshit: …" and it moves on (no penalty). «O‘tkazib yuborish» skips.
- The screen shows «Tinglash», which plays the item in the English voice (`/api/english/say`), and «Eshitganim:» with what was heard.
- The test set: `scripts/pron-stt-test.mjs <folder>` is a dry run by default (seconds → credits). `--run --max-credits=220` is the paid run.

Built before wiring (mock only):

| File | What it holds |
|---|---|
| `src/config/courses/english/pronunciation/items.ts` | The 26 letters, 4 hard sounds, 5 words and 4 phrases. Each item has its accepted transcripts and its typical near-misses, and each near-miss carries the one sound to fix. |
| `src/config/courses/english/pronunciation/check.ts` | `checkPronunciation` (right / close / miss / silent, plus per-word marks for phrases) and `teacherMove` (praise / retry on the exact sound / model it slowly and move on / skip). |
| `src/config/courses/english/pronunciation/lesson.ts` | Six lessons in the normal lesson format: letters A–I, J–R, S–Z, then sounds, words and phrases. |
| `pronunciation.test.ts` | 32 tests. They include a whole try run through a mocked STT. |

## 1. How it works today

| Step | Today |
|---|---|
| Recording | Push to talk (`src/lib/audio/recorder.ts`), webm/opus (mp4 on Safari), 300 ms tail, clips under 0.5 s dropped |
| Speech to text | `/api/stt` → VoiceLab STT, **language `uz`** (`VOICELAB_LANG`). English answers are transcribed as if they were Uzbek. |
| What comes back | **Text only.** No confidence, no timestamps, no per-word or per-sound score. |
| Matching | `checkAnswer` → `words()` + `containsInOrder` (`speaking/match.ts`): all words of an accepted form in order, one-letter typos allowed on words of 4+ letters |
| Feedback | `wrong` + `hints[n]`; "Ko‘rsatib ber" after 2 misses. In speaking lessons a typical mistake counts as right and is not recast. |
| Per-sound scoring | **None** |
| `EnglishSay.tsx` | A listen button (Gemini TTS via `/api/english/say`, cached in D1), not a checker |
| Mock (`MOCK_AI=1`) | The STT always returns one fixed Uzbek sentence. In mock mode a spoken English answer can never pass; only typing works. |

## 2. What speech-to-text can and cannot tell us

- **It can tell us** which words it recognised. In Uzbek mode that is useful: a child who says B the Uzbek way gets "be", and the correct English name gets "bi". The near-miss lists are built from exactly these differences:
  - Uzbek/Russian letter names: be, ka, er, iks, igrek;
  - Uzbek vowels for A, I, U;
  - s or t in place of th;
  - v in place of w.
- **It cannot** score individual sounds, stress or fluency. It can also "fix" a bad pronunciation into the right word, or turn a good one into a near-miss. For example, Uzbek-mode STT may write a correct "think" as "sink", because Uzbek has no th.
- So a text check is a **good-enough Duolingo-like signal for letters and simple words**, and a rough one for th, w and short a. We need a small measured test set before trusting it (see §5).

## 3. The check (built, mocked)

`checkPronunciation(item, transcript)` works in this order:
1. An accepted form said exactly → **right**. "be… bi" counts: the child fixed it.
2. A known near-miss said exactly → **close**, with the sound to fix. This step comes before the fuzzy rule, so "tink" never passes as "think".
3. An accepted form with one speech-to-text typo → **right**.
4. Phrases score every word as heard, near or missing, so the UI can colour the words the way Duolingo does:
   - all of an accepted form → right;
   - ≥ 60 % of the words → close ("faqat *is* so‘zini aniqroq ayt");
   - anything less → miss.
5. Letters keep every token. "er" (R said the Russian way) and "eh" are letter names here, not fillers. Cyrillic transcripts are mapped to Latin.
6. Thresholds: right = 1, close = 0.5, miss = 0. Phrases use the share of words heard.

`teacherMove(item, attempts)` is what a human teacher would do next:

| Attempt result | The tutor says | Mastery |
|---|---|---|
| right, first try | specific praise ("Zo‘r, xuddi inglizlardek!") | 1 |
| close | "Juda yaqin!" + the exact sound ("Oxiri e emas, i: bi."), then retry | – |
| miss | "Qani, birga aytamiz: bi. Endi sen ayt!", then retry | – |
| silent | "Eshitmadim. Tugmani bosib, balandroq ayt." | – |
| 2 misses | "Sekin eshit: bi." → "Yaxshi urinding! Keyinroq yana aytamiz" → **move on, no penalty**, item goes on the practise-later list | 0.3 |
| right after a retry | praise | 0.7 |
| «O‘tkazib yuborish» (no mic, shy, noisy room) | "Mayli, buni keyinroq birga aytamiz." | 0, practise later |

## 4. The pronunciation unit

The order is letters → sounds → words → phrases. Each lesson starts with "Salom, men {tutor}!".

| Unit | Items | Steps | Spoken asks | Uzbek characters to voice once |
|---|---|---|---|---|
| en-say-letters-1 | A–I | 21 | 9 | 1,969 |
| en-say-letters-2 | J–R | 21 | 9 | 1,873 |
| en-say-letters-3 | S–Z | 19 | 8 | 1,785 |
| en-say-sounds | th, w, short a, h | 11 | 4 | 1,215 |
| en-say-words | apple, water, three, teacher, school | 13 | 5 | 1,059 |
| en-say-phrases | Hello! / Thank you! / My name is… / How are you? | 11 | 4 | 992 |
| **Total** | | | | **8,893** |

For each letter the tutor:
1. writes it big on the board, with an example word and its meaning ("B b · ball — to‘p");
2. says it: "Bu harfning nomi bi. Masalan, bol, ya’ni to‘p.";
3. asks the child to say it: "Endi sen ayt: bi!" (`answerMode: "voice"`). In the same lesson format each near-miss is a distractor with its "fix this sound" line, so today's runner already plays the right fix when the transcript is exactly a near-miss.

The letter answers are written "A (ey)", "I (ay)", so a bare Uzbek "a" never passes as the letter's name.

Voicing cost, once, at lison-v2 1.5 credits per character: 8,893 × 1.5 ≈ **13,300 credits per voice**. Nothing has been voiced.

**The Uzbek voice cannot model th.** "think" read by an Uzbek voice is not the English sound. Items that need an English voice are marked `native: true`; today that is only `sound-th`. The English model sound should come from an English voice. `/api/english/say` (Gemini TTS, cached in D1) already does that for board words; or choose a VoiceLab English voice (Eric, Theo and Michael are the candidates in `speaking/voice.ts`).

## 5. Proposal: to make the check really good

1. **Wire the check (small, no new provider).**
   - Add `pronounce?: itemId` to the ask step. The runner then calls `checkPronunciation` and `teacherMove` in place of `checkAnswer` for that step.
   - Add a «O‘tkazib yuborish» button.
   - Colour the words in the answer bubble: heard = green, near = orange, missing = grey.
   - Give mock STT a queue of transcripts (`mockHearing`), so the whole flow can be tested in `MOCK_AI=1`.
2. **Measure before trusting.**
   - Record a small test set: 3–4 children (or the team), each letter said right and said the Uzbek way, about 60 clips of ~2 s.
   - Run it through STT in `uz` mode, and in `en` mode if VoiceLab supports English. That support is **unverified**: check the docs.
   - Cost about 60 × 2 s × 1.65 = **~200 credits**. It needs the owner's OK.
   - Then tune the accept/near-miss lists from real transcripts.
3. **If English mode exists**, transcribe English answers in English: `language: "en"` for `en-*` skills only. Same price, much better for words and phrases. Keep the Uzbek mode for letter names, where the Uzbek reading is the signal.
4. **True per-sound scoring (later, needs an owner decision).**
   - Only a pronunciation-assessment API gives per-phoneme accuracy, fluency and completeness. Azure Speech Pronunciation Assessment is the best known.
   - Its price is billed per audio hour. My rough estimate is single-digit credits per 2 s clip, but **the price is unverified**.
   - It is a new provider, and children's voices would leave Uzbekistan, a problem under the personal-data law (CLAUDE.md §14 S4).
   - Only worth it if the measured text check in step 2 is not good enough.

## 6. Cost per attempt

| Part | Today's rate | Per 2-second try |
|---|---|---|
| Speech to text (VoiceLab) | ≈ 1.65 credits per second (docs/plan/NOTE-business-and-accounts.md) | **≈ 3–4 credits** |
| Tutor's feedback lines | all fixed lines, voiced once and cached | 0 |
| LLM | not used for pronunciation | 0 |

A letter lesson with 9 items and about 1.5 tries per item costs ≈ 45 credits of speech to text, about 0.4 US cents at 12,500 credits per USD.
