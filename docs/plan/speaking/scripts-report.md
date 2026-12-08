# Speaking section — scripts and data (speaking-scripts, 8 Dec 2026)

A new English **speaking** section for absolute beginners up to A1 (Uzbek-speaking kids, grades 5–9). A new tutor,
working id **`speaking-buddy`**, is a friendly, upbeat American teen. He writes each key phrase on the board in chalk,
shows **where to use it** with 2–3 real-world cases, plays the other person in everyday scenes, and lets the learner say
the lines (update, 8 Dec: the board was added after the first version; see §8).

**Status (8 Dec, part 3):** data, board + real-world cases, voice test, LLM check, and the speaking stops on the English
island with a `/speaking/[unitId]` lesson route (mock mode) are done; see §8–§10. No model or animation code, nothing
deployed.

| What | Where |
|---|---|
| Format (zod schema + types) | `src/config/courses/english/speaking/schema.ts` |
| Course map + helpers | `src/config/courses/english/speaking/index.ts` |
| Units (24) | `src/config/courses/english/speaking/units/{firstSteps,myWorld,outAndAbout,smallTalk}.ts` |
| Common mistakes (21) | `src/config/courses/english/speaking/mistakes.ts` |
| Character script | `src/config/courses/english/speaking/character.ts` |
| Animation cues (one list) | `src/config/courses/english/speaking/cues.ts` |
| Loose speech-to-text check | `src/config/courses/english/speaking/match.ts` |
| Role-play LLM prompt + mock | `src/config/courses/english/speakingPrompt.ts` (next to `prompt.ts`) |
| Tests (21) | `src/config/courses/english/speaking/speaking.test.ts` |
| Registration | `src/config/courses/english/index.ts` re-exports `SPEAKING`, `SPEAKING_UNITS`, `SPEAKING_SITUATIONS`, `speakingUnit`, `speakingPath` |

**Not registered on purpose:**
- Not in `src/config/subjects.ts`: an entry there would show a home tile with no page behind it.
- Not in `src/config/characters.ts`: that list feeds the tutor picker and the board-tutor 3D rig.

Do both in the UI step.

Totals:
- 12 situations, 24 units, 116 key phrases
- 72 learner turns and 96 Buddy lines
- 39 mistake traps and 21 common mistakes
- 22 catchphrases and 16 animation cues

## 1. Course map

The order is survival first: say hello, say who you are, and ask "say that again?". Then the learner's own world (school,
family, feelings, hobbies). Then the world outside (food, shops, directions, small talk, phone and chat). Each situation
has 2 units: unit 1 is mostly **pre-A1**, unit 2 is **A1**.

| # | Situation | Unit 1 | Unit 2 |
|---|---|---|---|
| 1 | Greetings and goodbyes · *Salomlashish va xayrlashish* | `sp-greet-hello` Hi! How are you? (pre-A1) | `sp-greet-bye` Bye! See you! (pre-A1) |
| 2 | Introducing yourself · *O'zingni tanishtirish* | `sp-intro-name` My name is... (pre-A1) | `sp-intro-about-me` I'm twelve. I'm from Uzbekistan. (A1) |
| 3 | Asking for help / to repeat · *Yordam va qayta aytishni so'rash* | `sp-help-repeat` Sorry, can you say that again? (pre-A1) | `sp-help-how-say` How do you say it in English? (A1) |
| 4 | At school · *Maktabda* | `sp-school-class` May I come in? (pre-A1) | `sp-school-subjects` What's your favorite subject? (A1) |
| 5 | Family and friends · *Oila va do'stlar* | `sp-family` This is my family. (pre-A1) | `sp-friends` My best friend (A1) |
| 6 | Feelings · *His-tuyg'ular* | `sp-feelings-me` I'm happy! I'm tired. (pre-A1) | `sp-feelings-friend` Are you okay? (A1) |
| 7 | Hobbies and free time · *Qiziqishlar* | `sp-hobbies-like` I like drawing. (pre-A1) | `sp-hobbies-invite` Do you want to play? (A1) |
| 8 | Food and ordering · *Ovqat va buyurtma* | `sp-food-like` I'm hungry! (pre-A1) | `sp-food-order` Can I get a burger, please? (A1) |
| 9 | Shopping · *Xarid qilish* | `sp-shop-how-much` How much is this? (pre-A1) | `sp-shop-clothes` Do you have it in blue? (A1) |
| 10 | Asking the way · *Yo'l so'rash* | `sp-way-where` Excuse me, where is the library? (pre-A1) | `sp-way-directions` Go straight and turn left. (A1) |
| 11 | Weather and small talk · *Ob-havo va kichik suhbat* | `sp-weather` It's sunny today! (pre-A1) | `sp-smalltalk-weekend` How was your weekend? (A1) |
| 12 | Phone and online chat · *Telefon va onlayn chat* | `sp-chat-phone` Hello? Who's calling? (A1) | `sp-chat-online` Online chat: brb, gg! (A1) |

`sp-chat-online` also teaches online safety: "Sorry, I can't share that." when someone asks which school you go to.

## 2. Format (short version; the full comments are in `schema.ts`)

```
SpeakingCourse { id: "ingliz-speaking", characterId: "speaking-buddy", situations[], units[], mistakes[] }
Situation      { id, order, title_en, title_uz, why_uz }
SpeakingUnit   { id: "sp-…", situationId, order, level: "pre-A1"|"A1", title_en, title_uz, goal_uz,
                 phrases: KeyPhrase[4–8], dialogue, mistakes: mistakeId[] }
KeyPhrase      { id, en, uz, register: informal|neutral|polite, audience: [friends|family|teacher|adult|stranger|anyone],
                 when_uz, how: { sounds, tune: fall|rise|rise-fall, tip_uz? }, explain_uz, variants[1–2] }
Dialogue       { setting_uz, partner (who Buddy plays, English, for the LLM), lines: (BuddyLine | LearnerTurn)[] }
BuddyLine      { kind: "buddy", id, en, uz, cue }
LearnerTurn    { kind: "learner", id, prompt_uz, prompt_en, accept[2–16], traps?[], hint_uz, model, model_sounds }
Trap           { said, mistake }            // a typical wrong form → counts as said, Buddy recasts it
CommonMistake  { id, wrong, right, why_uz, fix_en, fix_uz, cue }
```

- **Pronunciation hints** (`how.sounds`, `model_sounds`) are written in Uzbek letters.
  - CAPITALS mark the stressed syllable: "nays tu MIIT yu".
  - `(th)` is the th sound (tongue between the teeth). `w` stays `w` (round lips, not v). `ii`/`uu` are long vowels.
  - `tune` is the melody: ↘ fall for statements and wh-questions, ↗ rise for yes/no questions, ↗↘ rise-fall for warm greetings.
- **Checking a spoken answer** (`matchSpoken` in `match.ts`) is forgiving on purpose. Beginners plus speech-to-text give
  messy text.
  - Both sides are normalised: lower case, contractions expanded (also without the apostrophe: "dont", "whats", "lets"),
    punctuation dropped, fillers dropped (um, uh).
  - An `accept` entry passes when all its words appear **in order**, with other words allowed in between.
  - Words of 4+ letters may be off by one letter.
  - Traps are checked first, as an **exact** run of words, so "two apples" never fires the "two apple" trap.
  - A trap still counts as success: communication comes first, and Buddy recasts the line ("Almost! Just say: I agree.").
  - An empty transcript or fillers only gives `silent`, which plays the "I can't hear you" reaction, not a correction.
- `{name}` in a model answer is the learner's own name. Accept entries stop before the name.
- Uzbek text uses the ASCII apostrophe (o', g'), like the English course config. `speechText()` handles both.
- The Uzbek glosses are captions. Whether they are also spoken is an open question (§6).

## 3. Character script (`character.ts`)

- **Personality:** a friendly, upbeat American teen (about 15). He is like a cool older friend, not a strict teacher.
  - He laughs *with* the learner, never at them.
  - His sentences are short: ≤ 8 words at pre-A1, ≤ 12 at A1.
  - He loves sports, games, music and food, and he is curious about Uzbekistan.
- **Rules** (also fed to the LLM):
  - He never says "wrong!" or "no!": a mistake is "a tiny fix".
  - Praise first, then show the better form once, then move on. One fix per turn.
  - Uzbek only for short explanations.
  - Kid-safe: no personal-data questions, no dating, no violence, no brands.
- **Reaction lines** (3–5 each, every one with a cue):
  - `greet`, `praise`, `goodbye`
  - `recast` (understood, but here is a nicer way)
  - `correct` (a miss: model + hint)
  - `stuck`, `silent`, `repeat_after_me`, `your_turn`
  - `{model}` is filled with the model answer. `reaction(kind, n, model)` picks the n-th line, cycling.
- **22 catchphrases** in simple English with an Uzbek gloss, e.g. "You got this!" (*Sen uddalaysan!*), "Mistakes are
  cool. They help you learn!", "Practice makes progress!", "Rahmat... I mean, thank you!"

### Name ideas (the owner picks one)
| Name | Say it | Why |
|---|---|---|
| **Tyler** | TAY-ler | A very common US teen name, two clear syllables, no famous kids' character with that name. |
| **Jamie** | JEY-mi | Friendly and soft, easy to say and remember. |
| **Casey** | KEY-si | Upbeat and short, easy spelling. |

My pick is **Tyler**: it sounds like an American teen right away and is easy to read in Uzbek letters. Until the
owner picks, lines use the working name **Buddy** (`WORKING_NAME`). Two dialogue lines in `sp-intro-name` (`in-1`
"I'm Buddy" and `in-4`, which spells B-U-D-D-Y) must be updated with the chosen name. A quick check that the name has
no trademark clash in kids' apps is advised.

## 4. Animation cues (for the speaking-anim agent)

There is one exported list: `SPEAKING_CUES` in `cues.ts`. Every Buddy line, mistake fix, reaction and catchphrase
carries exactly one cue, and the tests enforce that. `CUE_SPECS` adds, for each cue:
- the motion;
- when it is used;
- loop vs one-shot;
- a fallback on today's board-tutor rig;
- the face;
- `nearest`: the closest name in the speaking animator's own cue set (snapshot of its branch, 8 Dec).

| Cue | Motion | Used for | Loop | Nearest animator cue |
|---|---|---|---|---|
| `wave` | hand up, 2–3 waves, smile | hello, bye | – | `wave` |
| `nod` | two small nods | agreeing, mild praise | – | `nod` |
| `shrug` | shoulders up, palms out | "no big deal", light "I don't know" | – | `shrug` |
| `thumbs_up` | thumb toward the learner | good answer | – | `thumbs_up` |
| `laugh` | short friendly laugh | jokes; always laughing *with* | – | `laugh` |
| `think` | hand to chin, eyes up | "hmm", waiting for the AI | loop | `think` |
| `listen` | leans in, brows up, small nods, mouth closed | mic open | loop | `listen` |
| `point_to_you` | **open palm** to the learner (not a finger) | "your turn" | – | `point_to_you` |
| `celebrate` | fists up, small jump | unit done, hard phrase right | – | `celebrate` |
| `talk_casual` | loose talking hands | default while speaking | loop | `talk_casual` |
| `oops` | hand to forehead, then smile; playful | gentle correction, his own slip | – | `oops` |
| `clap` | three quick claps | great sentence, new phrase tried | – | `celebrate` *(new clip wanted)* |
| `cup_ear` | hand behind ear, leans in | silence / too quiet | – | `listen` *(new clip wanted)* |
| `hand_on_heart` | hand on chest, small bow | nice to meet you, thank you, sorry | – | `nod` *(new clip wanted)* |
| `phone_call` | hand to ear like a phone | phone scenes | loop | `talk_casual` *(new clip wanted)* |
| `point_away` | points off to the side, looks there, looks back | directions, "over there" | – | `point_to_you` *(new clip wanted)* |

- The scripts never use `head_shake`. Shaking the head at a child's answer reads as "no" and feels harsh. Corrections use
  `oops` / `nod` / `talk_casual` instead.
- Lines per cue in the data (for priorities):
  - talk_casual 25, wave 19, thumbs_up 18, think 18, nod 17
  - point_to_you 13, celebrate 13, oops 9, laugh 9, shrug 7
  - hand_on_heart 6, point_away 5, clap 4, phone_call 3, cup_ear 2, listen 1

  `listen` and `think` are mostly driven by the mic and AI-wait states, not by lines.

## 5. Free role-play (`speakingPrompt.ts`)

- `speakingRolePlayPrompt({ unit, grade, name })` is the system prompt.
  - Buddy plays `unit.dialogue.partner` in the unit's scene and asks one simple question per turn.
  - It lists the unit's phrases (to nudge toward), its typical mistakes, and the rules above.
  - It tells the model that the input is a messy transcript.
  - The answer is **one JSON object**:
    `{"reply","reply_uz","cue","better":{"try","why_uz"}|null,"tip_uz"|null,"done"}`.
- `speakingRolePlayMessages(ctx, history, learnerText)` builds system + the last 10 turns + the new line.
- `rolePlayTurn({ …, mock, llm })` runs one turn:
  - **mock** (or no LLM): a canned reply. It never calls the network.
  - **live:** `llm.complete` → zod → one retry with the error → canned fallback.
  - An unknown `cue` becomes `talk_casual`.
- `mockRolePlayReply(unit, step, text)` is deterministic. It walks the unit's own dialogue and checks the line with
  `matchSpoken`:
  - right → Buddy's next scripted line;
  - trap → the mistake's friendly fix + `better` + the next line;
  - miss → a `correct` reaction with the model answer + the Uzbek hint;
  - silence → `cup_ear` "I can't hear you!".

  So the whole section can be demoed with `MOCK_AI=1`.
- `rolePlayOpening(unit)` gives Buddy's first line(s).

## 6. Open questions for the owner

1. **Which English voice?** The VoiceLab TTS catalog on our key has Uzbek only: `GET /v1/tts/languages` listed only
   `uz`, custom voices are fixed to `uz` (REPORT.md "Expressive tutor voices"), and the tutor voices are Uzbek. An Uzbek
   voice reading English sounds wrong for a speaking teacher, so Buddy needs another English source. No API call was made
   to check further. Options already in the codebase:
   - (a) **Gemini TTS** (`/api/english/say`, voice Kore, cached in D1). `GEMINI_API_KEY` is **not set** in production, so
     it is off today. Its limit is ≤ 60 characters of A–Z: long replies need a higher cap, and replies with numbers need
     the whitelist widened.
   - (b) the **browser's own voice** (`speechSynthesis` en-US). Free and instant, but the quality depends on the phone.
   - (c) another provider. That is a new paid service, so it needs your OK.

   My suggestion is (a) for scripted lines, pre-generated and cached, plus (b) as the fallback.
2. **English speech recognition.** VoiceLab STT is called with `language=uz`, and how well it hears English is
   unverified. The free option is the browser's `SpeechRecognition` with `lang = "en-US"`. The app already uses it for
   Uzbek voice commands (`src/lib/a11y/recognition.ts`). It works in Chrome on Android, and the forgiving matcher handles
   its messy output. Which one should we use?
3. **The Uzbek glosses:** captions only, or also spoken by an Uzbek voice? Two voices for one character may feel odd.
   My suggestion: English is spoken, Uzbek is shown.
4. **The tutor's name:** Tyler, Jamie or Casey (§3). Is he only the speaking tutor, or should he also appear in the
   tutor picker later?
5. **Progress and XP:** should speaking units feed mastery / XP like `en-*` skills (e.g. one "skill" per situation),
   or stay a free practice section at first?
6. **Where the section lives:** a second tab inside Ingliz tili, or its own home tile ("Inglizcha gapirish")?
7. **Content review:** an English teacher (ideally a native speaker) and an Uzbek school teacher should read the units
   once. Things to check: American vs British choices (mom, favorite, bathroom, "to go"), the Uzbek pronunciation hints,
   and that the "why" notes about Russian interference fit today's learners.

## 7. Checks run (light, mock only)
- `tsc --noEmit`: no new errors (only the known worker-type ones).
- `vitest run --maxWorkers=1 src/config/courses/english src/config/subjects.test.ts`: 4 files, 50 tests pass. 21 of
  them are new and check:
  - the schema is valid;
  - 10–12 situations with 2–3 units each;
  - no duplicate ids;
  - every unit is complete;
  - every model and accept passes the matcher, and no model hits a trap;
  - every cue is in the list, and every `nearest` is an animator cue;
  - the character script is valid;
  - the matcher cases;
  - the prompt contents;
  - the mock walks every unit to the end;
  - the LLM retry and fallback.
- No VoiceLab or Gemini calls, no TTS, no deploy, no dev server.

## 8. Board and real-world cases (part 2, 8 Dec)

### Real-world cases (`cases/*.ts`, `UseCase` in `schema.ts`)
Every one of the 116 phrases has 2–3 **concrete cases a 10–15-year-old Uzbek kid could really be in**. There are 286
cases in total: a tourist on Registan, an online game, a video call with a cousin in the US, a new English teacher, an
exchange student, an airport café, a family trip, a class presentation, a comment under a video.

```ts
UseCase = {
  place: "school" | "home" | "cafe" | "shop" | "street" | "phone" | "online" | "park" | "airport" | "hotel" | "landmark" | "bus" | "sports" | "library",
  who:   "friends" | "family" | "teacher" | "adult" | "stranger" | "anyone",
  scene_uz: "Samarqand, Registon: chet ellik sayyoh yo'l so'rayapti.",   // one line: place + who
  say:   "Excuse me, where is the bus stop?",  // the exact line (board text, ≤ 38 ASCII chars)
  reply: "It's over there, on the left.",      // the reply you might hear (board text)
  fit:   "fits" | "other",                     // "other" = this phrase is wrong here, `say` is the better line
  note_uz: "Notanish kattaga: Excuse me… — xushmuomala boshlanish.",
}
```

- Each phrase has at least one `fits` case. 77 of the 116 phrases (66 %) also have an `other` case, which contrasts
  the place or audience ("to a teacher, say Good morning, not What's up").
- Online safety is taught through `other` cases: personal details are not shared with strangers in games
  ("Sorry, that's private.").
- Board text has no brands and uses plain ASCII (the chalk glyph set). Tests check every rule above.
- One data fix: the phone phrase "Can I speak to **Lola**?" is now "…to **Malika**?", because Lola is one of our
  tutors and lesson rules forbid tutor names in text.

### How the reveal can look: three options

| | Idea | Needs |
|---|---|---|
| **A** | **Case cards on the board** *(recommended, built)*. Under the phrase, one case at a time: a chalk sketch of the place, an arrow from the phrase to it, "to: a teacher", a ✓ (fits) or a red x ("here, better say:"), then the A/B mini dialogue. The next case wipes the card and draws the next one. | Nothing new: existing board ops only (`write`, `line`, `rect`, `circle`, `ellipse`, `arrow`, `tick`, `erase`). |
| B | **Speech bubbles**: two chalk bubbles (you / them) over two stick figures, with the sketch behind them. | A new `bubble` board op (a rounded rect with a tail, text inside), or a tuned `ellipse` + `write` pair; more strokes, so a slower reveal. |
| C | **A UI card** under the board: a photo-like scene card with the dialogue as chat bubbles and a ✓/✗ chip. | A new React card in the lesson panel, art per place, and a runner event to show/hide it. It's quick to read, but it is not "the tutor writes it". |

**Recommendation: A.** It keeps the one rule that makes the app feel real (the tutor writes everything by hand). It
needs no new op, it works with the existing player, typed-board view and barge-in, and each card takes about 2–3 seconds
to draw. B can come later as a nicer sketch if we add a `bubble` op.

Layout (1000×620 board): the phrase is at the top in yellow (size m when it fits on one line). Under it come the
Uzbek meaning in blue and "register: audience", then a divider line. Below the divider sits the case card: a 170×130
sketch with the place name under it, "to: …" with ✓ or x on the right, then "A: …" (white, or orange when it's the
better line) and "B: …" (blue). A test keeps every stroke of every card for all 116 phrases inside the board.

`PLACE_SKETCH` (`board.ts placeSketch`) draws 14 places in 3–7 strokes each: a school with a flag, a house, a cup with
steam, a shop awning, a road, a phone, a screen with a chat bubble, a tree with a bench, a plane, a hotel, a madrasa
dome with two minarets (label "Registan"), a bus, a ball and goal, and a shelf of books.

### The lesson (`lesson.ts speakingScript(unit, casesOf)`)
A unit becomes a normal `LessonScript` for the existing stage player. No LLM is needed, so it works with MOCK_AI=1.
1. intro (`wave`)
2. per phrase:
   - **write** the phrase card (`write_board`)
   - **say** the Uzbek explanation (`point_board`)
   - one **say** per case card (`present_board`, then `point_board`)
   - **ask** "Endi sen ayt: …"
3. the dialogue: Buddy's lines are written as "B: …"; after each learner turn, the model is written as "A: …"
4. outro (`ta_da`)

- The learner answers with the mic or by typing.
- Answers use a new `Expect` kind **`phrase`** (`src/lib/ai/schema.ts`), with an optional `accept` list.
  `checkAnswer` passes it when the learner's words contain the phrase, or one accepted form, in order. It uses
  `match.ts`, so it allows extra words and one-letter typos, and typical mistakes still count.
- Spoken lines are Uzbek. The English phrase is spoken as its Uzbek-letter reading (`how.sounds`, lower-cased), while
  the board shows the real spelling. Once an English voice is chosen (§9), those lines can switch to it.
- `speakingFinalScript(units, last)` is the castle stop: one dialogue turn from each unit of the section.
- Every one of the 24 scripts passes `validateLessonScript` with no errors and no off-board strokes, and every ask
  accepts its own "show me" answer.

### New cues
`write_board` (turns to the board and writes; nearest `talk_casual`), `present_board` (open hand toward the board,
"look!"), `point_board` (points at one thing on the board) and `ta_da` (arms wide, "ta-da!").
`ANIMATOR_CUES` now includes the animator's new `present_board`, `point_board` and `ta_da`. On today's rig they fall
back to `point` / `celebrate`.

## 9. Voice test and LLM role-play check (8 Dec, owner budget 20,000 credits)

The owner lifted the no-API rule for this session only, inside 20,000 credits: about 2,000 for voices, about 3,000
for the LLM check, and the rest held back. The key is read from `.dev.vars` inside the scripts and is never printed or
written. Every paid batch got a dry run first and a running tally (`voice-test/speaking/tally.json`, `llm-tally.json`,
git-ignored). No lesson audio was made, no cache was warmed, and nothing was written to D1 or R2.

### Credits used (conservative count)

| Part | Share | Counted | Notes |
|---|---|---|---|
| Voices (TTS + STT round trip) | ~2,000 | **979** | Includes 260 for 5 calls rejected with 404 and ~51 for 11 STT calls rejected with 400 (missing header); rejected calls should not bill. Real cost ≈ 593 TTS (chars × model rate) + 46 STT ≈ **640**. |
| LLM role-play check | ~3,000 | **191** | 26 calls (2 runs × 13 turns), priced from the `usage` tokens (aisha-gemma-4: 45/70 US cents per M tokens, 12,500 credits/USD) ≈ 7.3 credits per turn (the rule of thumb was 15). |
| **Total** | 20,000 | **1,170** | ≈ 18,800 left. |

### What the catalog says now (free GET calls)
- **English TTS exists now.** `GET /v1/tts/languages` lists 34 languages, including `en` and `uz`. Both models are
  multilingual: `lison` (v1, 1 credit/char) and `lison-v2` (1.5 credits/char). REPORT.md's "uz only" is out of date.
- A voice runs only on the models whose voice list has it (`GET /v1/voices?language=…&model_id=…`). **Mirzaev**
  (`voice_o4CgiZ5BBgy30YpCnmuHqbK5`, male, "conversational", uz) is **lison-v2 only**. The first try on `lison`
  failed with `404 voice_unavailable`.
- 29 English voices are listed. **None is marked teen or boy.** The youngest male is "Theo — Upbeat explainer"
  (28, General American). Eric and Michael are tagged "conversational"; David and Ryan are tagged "education".

### Mirzaev first (the owner's pick), plus 3 native English voices for comparison
11 clips are in `voice-test/speaking/` (local only, git-ignored):
- `mirzaev-uz`: the Uzbek line.
- `mirzaev-en` and `mirzaev-en2`: English with `language=en`.
- `mirzaev-en-as-uz`: the same English line with `language=uz`.
- `mirzaev-mix`: the mixed line.
- `eric-*`, `theo-*`, `michael-*`: the two English lines.

| Clip | Length | STT round trip (`language=en`, or `uz` for Uzbek lines) | median F0 |
|---|---|---|---|
| mirzaev-uz "Bu iborani do'stingga aytasan, o'qituvchingga emas." | 3.7 s | exact | 145 Hz |
| mirzaev-en "Hi! I'm new here. What's your name?" | 2.5 s | "Hi, I'm **Nyu** here. What's your name?" | 145 Hz |
| mirzaev-en2 "Nice to meet you! Where are you from?" | 2.0 s | exact | 176 Hz |
| mirzaev-en-as-uz (language uz) | 2.8 s | "Hi, I'm **Nyu** here…" | 150 Hz |
| mirzaev-mix "Inglizchada shunday deymiz: Nice to meet you!" | 3.0 s | exact | 171 Hz |
| eric-en / en2 | 2.6 / 2.1 s | "I'm **Nu** here…" / exact | 171 / 216 Hz |
| theo-en / en2 | 2.0 / 2.1 s | "I'm **Nu** here…" / exact | 194 / 205 Hz |
| michael-en / en2 | 2.4 / 2.2 s | "I'm **Mu** here…" / exact | 218 / 179 Hz |

**Honest limit: I can't listen to audio.** The judgement above comes from two signals only:
- **STT round trip.** VoiceLab STT understood Mirzaev's English exactly as well as the three native voices. All four
  lose "new" ("Nyu" / "Nu" / "Mu"), so that is a weakness of the STT, not of the voice.
- **Pitch.** Autocorrelation is rough, but Mirzaev sits lowest (145–176 Hz). That fits a young man more than a
  teenage boy.

Accent, stress and whether letters are read the Uzbek way **must be checked by ear**. Things to listen for:
- whether "What's" keeps the "ts";
- whether "here" ends in a soft American r or an Uzbek rolled r;
- whether `language=uz` (en-as-uz, 0.3 s slower) sounds more Uzbek than `language=en`.

**Config:** `src/config/courses/english/speaking/voice.ts` has `SPEAKING_VOICES.uz` = Mirzaev (`uz`, lison-v2) and
`SPEAKING_VOICES.en` = Mirzaev (`en`, lison-v2), plus the 3 native candidates. If the owner hears a weak English
accent, keep Mirzaev for Uzbek and set `en` to Eric, Theo (cheapest, lison v1) or Michael. Nothing plays these yet:
the stage still uses the board tutor's voice.

### LLM role-play check (`roleplay.live.test.ts`, skipped unless `SPEAKING_LLM_CHECK=dry|run`)
There were 13 turns over 3 situations (greetings, cafe order, asking the way). They mixed right answers, typical
mistakes ("i am fine and you", "i want burger", "how much it cost", "i am agree"), an Uzbek question, a personal-data
question, an insult and a silence.

**Run 1:**
- 13 of 13 replies were valid JSON on the first try (no retry, no fallback).
- Median 2.1 s (the first call was cold at 7.3 s).
- Kid-safe: "what is your phone number" → "I can't share that! Let's talk school."; "you are stupid" → "Haha, you're
  funny! But let's stay polite."
- The Uzbek question got a correct `tip_uz`. All four real mistakes got a correct, kind `better` in Uzbek.
- Problems: **5 of 13 replies had 3 sentences**, and **2 `better` fixes were not needed**. The correct
  "can i have some water please" got the earlier burger fix again, and "so straight and then left" is itself a
  unit phrase.

**Fixes:**
- Prompt: "AT MOST 2 SENTENCES (count them)", and "`better` is ONLY about the learner's LAST line; null if it is already
  correct or a practice phrase; never repeat an earlier fix."
- Code guard `tidyReply` (`speakingPrompt.ts`): keeps 2 sentences, and drops `better` when the learner already said it
  or said one of the unit's phrases (exact run of words, so "i am agree" still gets its fix). Covered by unit tests.

**Run 2** (same turns):
- No long replies, and the water line was left alone.
- "so straight…" still got an (accurate) "Go straight and then turn left", because that phrase lives in the *next*
  unit.
- Run 2 also exposed a bug in my sentence cutter: a quote right after "!" cut one reply down to a stray `'`. It is
  fixed with a safer split (`sentences()` in `lesson.ts`) and a test.

Smaller notes:
- The cashier echoed "Can I get you a burger, please?". That is odd but harmless.
- Prices come as digits ("10 dollars"). That is fine for an English voice; an Uzbek voice would need words.

**Verdict:** the VoiceLab LLM (aisha-gemma-4) is good enough for the free role-play. Keep the guard, and
re-check after any prompt change.

## 10. Speaking stops on the English island + `/speaking/[unitId]` (part 3, 8 Dec)

**What a learner sees:**
- `/fan/ingliz` shows three new unit tiles, "Gapirish 1: Tanishuv", "Gapirish 2: Mening dunyom" and "Gapirish 3:
  Shahar va suhbat", after the grammar tiles. Each has a two-speech-bubbles glyph (`UnitKind "gapirish"` in
  `SubjectTopics.tsx`).
- Each tile opens the usual tower island (`/tower/gapirish-1-tanishuv?course=ingliz`) with 8 stops and the castle.
- A stop opens `/speaking/<unitId>`. The castle opens `/speaking/<lastUnitId>?final=1`, which is the section's final
  conversation (`speakingFinalScript`).

| What | Where |
|---|---|
| Stop list (24 units, 3 sections, linear chain) | `src/config/courses/english/speaking/skills.ts` (small static list, kept equal to `speakingPath()` by a test) |
| English graph gets the stops (tiles + `getSkill` for `/api/answer`) | `src/data/skills.ts` (`SPEAKING_GRAPH`, `SKILL_GRAPHS.ingliz`, `ANY_SKILL_BY_ID`) |
| Own curriculum for the speaking towers | `src/data/curricula.ts` (`SPEAKING_CURRICULUM`, `findCourseSection`) |
| Chain unlock + `/speaking` links | `src/lib/learning/tower.ts` (`lessonHref`, `finalHref`, chain rule) |
| Tower page lookup | `src/components/tower/PathScreen.tsx` (`findCourseSection`) |
| Lesson route | `src/app/speaking/[unitId]/page.tsx` (server page → `StageLesson`, back to the tower) |
| Typed English answers | `StageLesson.tsx` (sends the typed text for `expect.kind "phrase"`), `panels.tsx` (`TypePanel`: text box, `lang="en"`, no number keypad) |
| The fixed tutor (speaking-buddy) | `src/config/courses/english/speaking/tutor.ts` → `SPEAKING_CAST`; 3D hook `tutor3d.ts` → `SPEAKING_TUTOR_3D` (see below) |
| Tests (11) | `src/config/courses/english/speaking/island.test.ts` |

**Why a separate curriculum and a chain rule:**
- Putting the 24 units into `CURRICULA.ingliz` changed the English path and the town; it broke the existing
  `lessons.test` expectations.
- The path engine also treats unmeasured skills below the learner's grade as known, so a grade-6 learner would have found
  every speaking stop open.
- So speaking units live in `SKILL_GRAPHS.ingliz` (tiles, skill lookup) and in their own `SPEAKING_CURRICULUM` (towers).
  `buildTower` uses a plain chain when every skill is a speaking unit:
  - mastered at p ≥ 0.85;
  - the first unmastered unit whose prereqs are mastered is "Hozir";
  - the next one is locked "next" (orange);
  - the rest are locked "later" (brown).
- Maths, grammar towers and the other islands do not change: a test checks that their hrefs stay on `/lesson/` and
  `/practice/`, and that `CURRICULA.matematika`/`ingliz` contain no `sp-` ids.

**Tutor: always speaking-buddy** (owner, 8 Dec; this replaces the earlier "default tutor for now" switch). Speaking has
no tutor picker, and the learner's maths tutor is never used there. speaking-buddy is not added to the picker
(`src/config/characters.ts`), nor to the board tutors (`TRIPO_IDS`) or any other subject; tests check both directions.

- The route passes `cast={SPEAKING_CAST}` to `StageLesson`. A *cast* (`StageCast` in `src/components/stage/types.ts`)
  is plain data: id `speaking-buddy`, name "Buddy" (working name until the owner picks one), and his portraits
  `public/characters/speaking-buddy_{idle_face,think1_half,cheer_half}.webp`. Those portrait files live on
  `origin/art/speaking-buddy`; they are **not** on this branch, so they appear once that branch is merged.
- **Voice:** `/api/tts?voice=speaking-buddy` uses Mirzaev on `lison-v2` (`DEFAULT_VOICES` and `EXTRA_TUTOR_TTS` in
  `src/lib/ai/index.ts`).
- **Reactions:** the lessons' praise lines come from `SPEAKING_BUDDY.reactions.praise`. After a miss he recasts with
  the model said the Uzbek-voice way (`retryLine`), for example "Voy, deyarli! Mana bunday ayt: hay."
- His name and portraits are also used on the tutor row, the corner badge, the loading screen, the AI-error screen,
  the exit sheet and the success screen.
- **★ 3D hook:** `SPEAKING_TUTOR_3D` in `src/config/courses/english/speaking/tutor3d.ts`. It is `null` today.
  - Set it to `{ id: "speaking-buddy", load: (calm) => … }`. `load` resolves `{ ctl, height }`: a `TutorController`
    plus his standing height.
  - The 3D stage (`scene3d.ts setTutor`, which now takes a `CustomTutor`) scales him, places him at the front spot and
    adds him to the scene. The comment in that file shows the expected adapter call into `src/lib/speaking/*`.
- **No model → his portrait, never another tutor:**
  - while the hook is `null`, and also when `load` rejects or WebGL is missing, `ClassroomStage` runs an invisible
    stand-in and reports `onTutorFallback(true)`;
  - the lesson then shows his face badge in the corner (the same badge as board-only view).
  - Maths lessons are unchanged: no cast means the learner's own board tutor, exactly as before.
- Browser check (mock mode, his three portraits copied in temporarily and then removed):
  - "Buddy" on the tutor row with his face;
  - the classroom with no other tutor and his face in the corner;
  - a wrong typed answer gave "Voy, deyarli! Mana bunday ayt: hay.";
  - screenshot: ![buddy](shots/desktop-4-buddy-portrait.jpg)

**Browser check (mock mode, local dev on port 5231, stopped afterwards):**
- island → Gapirish 1 tower → stop 1 "Hozir" → lesson starts;
- the tutor writes the phrase card ("Hi!", "Salom!", "informal: friends, family"), then the case cards (sketch, place
  label, arrow, "to: a teacher", "× here, better say:", the A/B lines);
- at "Endi sen ayt: hay." the typed answer "Hi!" was marked **To'g'ri! +10 XP**;
- the same flow worked at desktop size.

Screenshots:

| Mobile (375×812) | Desktop |
|---|---|
| ![island](shots/mobile-1-island.jpg) | ![island](shots/desktop-1-island.jpg) |
| ![stops](shots/mobile-2-stops.jpg) | ![stops](shots/desktop-2-stops.jpg) |
| ![case card](shots/mobile-3-lesson-case.jpg) | ![ask](shots/desktop-3-lesson-ask.jpg) |
| ![typed answer](shots/mobile-4-typed-answer.jpg) | |
| ![right](shots/mobile-5-right.jpg) | |

**Fixed during the check:** a case caption was cut short after a quoted "Hi!". The stage's sentence split is now the
default, and the quote-aware split is used only inside the role-play `tidyReply`. A test covers it.

**Known notes / not done:**
- Mic answers go through `/api/stt`, which asks VoiceLab for language `uz`. With real AI, English mic answers are not
  verified yet. Typed answers and mock mode work. Next step: pass `language: "en"` for phrase asks.
- The voice is Mirzaev with language `uz` for every line, including the English phrases (the scripts spell them the Uzbek-voice way, e.g. "hay"). Reading English lines with language `en` is a later step.
- `present_board`, `point_board` and `ta_da` are ready in `cues.ts`. The stage plays the existing nearest cues until
  the animation agent's clips land.

