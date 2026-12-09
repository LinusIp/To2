# Voice asking in lessons: fix report (`fix/voice-ask`, from `main` 10a1a73)

The owner reported that voice asking in lessons was "half broken": wrong words were heard, the tutor got stuck on
"thinking", and the mic would not start or stop properly. VoiceLab STT itself was already shown to be fine, so all the
faults were in the client flow. Each cause from the code map was checked against `main` before it was fixed.

**Where the flow lives now:** the push-to-talk logic moved out of `StageLesson.tsx` into
`src/components/lesson/stage/voiceAsk.ts`, a small module with no React (unit-tested with the real runner).
`StageLesson.tsx` only shows what it reports: the listening card, plus the runner's `state().error` as the one error
screen.

No deploy, no secrets, no production `/api/tutor` or TTS calls. There are no D1/KV writes in this change.

## Causes: confirmed? fix

### A. Stuck on "thinking" / lesson freeze

| # | Cause | Confirmed | Fix |
|---|---|---|---|
| A1 | An interrupt error leaves the runner in "listening" with `s.error` set. `StageLesson` never read `st.error`. `bargeIn()` is false in "listening", so the mic and the keyboard did nothing, and `run.answer` dropped input. | **Yes.** `StageLesson` had its own `aiError` state, used only for empty STT. | `st.error` drives **one error screen** for STT and LLM failures (`AIErrorScreen` gained a `back` action and per-reason copy, `voiceError.ts`): **«Qayta so‘rash»** (same question again, or the mic again), **«Yozib so‘rash»** / «Yozib javob berish» (new runner option `dismissError({ resume:false })` keeps the lesson frozen for the typed question), and **«Darsga qaytish»** (`dismissError()`, the lesson resumes where it paused). The local `aiError` is gone. |
| A2 | The `/api/stt` fetch has no timeout. The server could take about 40 s (20 s submit + 20 s poll). | **Yes** | New `src/lib/audio/transcribe.ts`: an AbortController with a **15 s** client limit; then the error screen ("stt-timeout"). On the server, `voicelab/stt.ts` now has **one 12 s budget** (8 s submit + polling up to the deadline), so the server answers 502 before the client gives up. |

### B. Mic won't start or stop

| # | Cause | Confirmed | Fix |
|---|---|---|---|
| B3 | Double stop. `listenRef` only updated on the next render; a second `mic.stop()` in "stopping" returned `null`, which showed the error screen while the first stop was still sending. | **Yes** | Two layers: `voiceAsk` uses a synchronous `finishing` flag, and `recorder.stop()` returns **the same promise** to a second caller (one `MediaRecorder.stop()`). |
| B4 | Presses during "thinking" or with a sheet open did nothing, silently. | **Yes** | While the tutor is thinking (`status === "thinking"`) or answering (`depth > 0`), the talk button is **disabled** and the tip line says why («Ustoz javob tayyorlayapti — biroz kut» / «Ustoz javob beryapti — tugashini kut»). A press that still can't start (`press()` → "busy") shows a short note. The keyboard button does the same. |
| B5 | A blocked mic looped: "Qayta gapirish" led straight back to `micBlocked`. | **Yes** | A blocked mic (or one that never starts) opens **typing at once** (the question field, or the keypad for an answer), with one line: «Mikrofonga ruxsat yo‘q. Yozib yubor yoki telefon sozlamalarida ilovaga mikrofon ruxsatini ber.» This also covers Android WebView set to "don't ask again", where the request is denied instantly. |
| B6 | After a permission prompt, the bar silently switched from hold-to-talk to tap mode. | **Yes** | The switch itself stays: the finger was lifted to answer the prompt, so this recording has to be tap-to-stop. It is now **said on the card**: «Mikrofon yoqildi. Gapir, so‘ng tugmani bos». The bottom label already said «Tugatish uchun bos». The rule is the same everywhere: hold (> 450 ms) and release sends; a tap is stopped with the stop button; the keyboard (Enter/Space) always uses tap mode. |
| B7 | The mic stayed open when the app was hidden mid-recording. A `release()` during "opening" let the stream land afterwards (and with `keepOpen` it was kept as "ready"). | **Yes, both** | When the app is hidden, `voiceAsk.abort()` drops a recording that is opening or running (nothing half-said is sent), releases the mic, and the lesson goes on where it froze once the app is back. A question already at `/api/stt` carries on. In `recorder.ts`, an `epoch` bumped by `release()` makes a late `getUserMedia` stop its tracks at once. |

### C. Wrong words

| # | Cause | Confirmed | Fix |
|---|---|---|---|
| C8 | `START_TIMEOUT_MS = 1500` treated a recorder that never fired `start` as started, so «Gapiring» could show before any audio was captured. | **Yes** | `start()` resolves on the `start` event **or the first audio chunk** (old WebViews that skip `start` still work). With neither after 3 s it throws `MicStartError`, and the screen offers typing («Mikrofon ishga tushmadi…»). The card says «Gapiring» only in phase "recording". |
| C9 | The tutor's own voice was recorded. | **Yes, two paths.** (1) The runner marks the question as asked before it finishes saying it (`status` "awaiting" while the question line plays), so an answer recorded over the question's TTS. (2) While an interruption answer plays, `st.ask` is kept at depth 0, so `answeringNow` was true: the mic recorded over the answer's TTS, and `run.answer` dropped the result (not `inMain`). | New runner `listenAnswer()` / `endListen()`: voice and chalk **freeze before `mic.start()`** for answers, just as `bargeIn()` does for questions. `answer()` then stops that line, and `endListen()` resumes it mid-line. `resume()` never thaws while the answer mic is open. `answeringNow` now also requires the main lesson (`status` awaiting/speaking, not held). During an interruption answer the mic is a nested question, and the choice tiles are disabled. The invariant is tested for every path (below). |
| C10 | The last word was cut on release. | **Yes** | `recorder.stop()` keeps recording **`TAIL_MS` = 300 ms** before `MediaRecorder.stop()`. A `release()` during the tail drops the recording. |
| C11 | Mime fallback: with an empty `r.mimeType`, mp4 audio was labelled `audio/webm`, and filenames were hard-coded `.webm`. | **Yes** | New `src/lib/audio/mime.ts` reads the container from the first bytes (EBML→webm, OggS→ogg, ftyp→mp4, RIFF/WAVE→wav). `Recording` now carries `mime` and `ext`, and uploads are named `talk.<ext>` (lesson, Ustoz, TopicAsk, the v1 engine). `/api/stt` also sniffs the bytes, so an **old client** sending mp4 as `talk.webm` reaches VoiceLab with its real type. |

### D. Ustoz tab (`src/app/tutors/ask/page.tsx`)

| Cause | Confirmed | Fix |
|---|---|---|
| Every voice failure fell back to idle silently. | **Yes** | One Uzbek line above the field for each case: mic blocked, mic broken, too short, nothing heard, timeout, 429, offline, STT error. The field stays for typing. |
| Leaving mid-recording kept the mic on. | **Yes** | An unmount cleanup releases the mic; a late result from an old recording is ignored (generation counter). |
| The button looked idle during the permission prompt. | **Yes** | A "starting" state: «Mikrofon yoqilmoqda…», `aria-busy`, dimmed. A second tap cancels. |
| Voice replies on Ustoz | — | **Out of scope** (listed only): answers on Ustoz are still text-only. |

### iOS Safari: earpiece routing

A live `getUserMedia` stream while TTS plays can switch the iOS audio session to play-and-record, so the tutor
sounds quiet or comes out of the earpiece. **Fixed in a safe way:** on iPhone and iPad (including iPadOS, which
reports itself as a Mac with touch), the lesson no longer keeps the mic stream open between recordings
(`keepOpen(false)`, no `warm()`). The stream is released after every question, so it is never live while the tutor
talks. The cost is that the first press on iOS waits for `getUserMedia` (usually fast on iOS). «Gapiring» still shows
only once audio is really captured, so no words are lost. **Not verified on a real iPhone**; please check on a device.

## Tests

**Unit (vitest)**

`pnpm vitest run`: **1476 passed, 4 skipped** (104 files). New and changed tests:

- `src/components/lesson/stage/voiceAsk.test.ts` (14 tests, real runner + fake mic + fake `/api/stt`):
  - **runner error → screen:** STT timeout / failed / busy / empty → runner error with the right reason → `errorView` gives «Qayta so‘rash» / «Yozib so‘rash» / «Darsga qaytish» → dismiss resumes **mid-line** (not restarted) and the lesson finishes. The talk button can't start a second recording under the error screen.
  - **LLM failure** after a heard question: error screen, retry sends the question again.
  - **Answer-context STT failure:** «Yozib javob berish»; dismiss lets the tutor finish the question.
  - **Double stop:** hold-release plus two stop taps → one `mic.stop`, one `/api/stt`, one question.
  - **«Gapiring» only after start:** the phase stays "starting" until `mic.start` resolves. A mic that is blocked or never starts → typing.
  - **TTS stopped before record:** the line is `paused` at the moment `mic.start` is called, for a question mid-line, for an answer while the question is still being said, and for the nested question during an interruption answer.
  - App hidden mid-recording: the mic is released, nothing is sent, the lesson goes on. A press while the tutor thinks → "busy".
- `src/lib/audio/recorder.test.ts` (18): real start (first chunk counts, nothing at all → `MicStartError`, stream not kept), 300 ms tail, one stop for two callers, `release()` during opening (the late stream is stopped), release during the tail, mime sniffing (empty `mimeType` + mp4 bytes → `audio/mp4` / `m4a`).
- `src/lib/audio/transcribe.test.ts` (3): text + filename by container, reasons (empty / 502 / 429 / bad JSON / offline), **15 s abort → timeout**.
- `src/lib/lesson/runner.test.ts` (+4): `listenAnswer` freezes before recording and `resume()` doesn't thaw it; `endListen` resumes mid-line; an STT error on an answer mic stays frozen until dismissed; no answer mic during an interruption answer; LLM error + «type instead» stays frozen and a typed question then gets its answer.

**Types and build**

- `node scripts/tsc-ci.mjs`: no new type errors.
- `pnpm build`: passes.

**E2E (Playwright + Chromium with a fake microphone)**

- Flags: `--use-fake-ui-for-media-stream --use-fake-device-for-media-stream --use-file-for-fake-audio-capture=e2e/fixtures/ask-uz.wav`.
- The clip: 3.2 s of Uzbek speech cut from `public/audio/greetings/ziyo.wav`, 16 kHz mono, 100 KB.
- Mock mode (no key); TTS and STT stubbed with `page.route`.
- **`e2e/voice-ask.spec.ts`: 8 / 8 passed** (6.3 min):
  1. mic → `/api/stt` (the real fake-mic upload: a real container, > 8 KB, `talk.webm`) → `/api/tutor` interrupt with the heard question → spoken + note-layer answer → «Davom et» resumes at the paused step.
  2. STT 502 → error screen → «Darsga qaytish» resumes.
  3. STT 502 → «Qayta so‘rash» reopens the mic (phase recording).
  4. STT that never answers → error screen within the 15 s limit (measured < 20 s from the stop tap) → «Darsga qaytish» resumes.
  5. LLM 500 on the interrupt → error screen (not a frozen "listening" lesson) → «Darsga qaytish» resumes.
  6. LLM 500 → «Yozib so‘rash» → typed question → answered.
  7. Blocked mic (`NotAllowedError`) → hint + question field at once, no listening card.
  8. Tutor thinking → talk button disabled, tip says why → the answer arrives.
- **The lesson specs `stage-lesson`, `app-feel`, `learn-screens` and `a11y`: 37 / 37 passed** (11.6 min), including
  both typed barge-in specs and the axe checks of the lesson and lesson-question screens.

**Browser binary:** the repo pins a different `@playwright/test` than this container's Chromium build. To run the specs
here, `playwright.config.ts` now takes an optional `PW_CHROMIUM` executable path (the same override
`scripts/lesson-view-shots.mjs` already had). Without it, nothing changes.

**Real STT (optional): not run.** This cloud session's network policy blocks `to2.locallabs-io.workers.dev` (the
proxy answered 403 on CONNECT), so the webm vs mp4 comparison and the latency check against production were not done.
No credits were spent. The test clips are ready to re-run from a machine that can reach the site:

```bash
ffmpeg -i public/audio/greetings/ziyo.wav -t 3.5 -c:a libopus -b:a 32k q.webm
```

```bash
ffmpeg -i public/audio/greetings/ziyo.wav -t 3.5 -c:a aac -b:a 48k q.m4a
```

```bash
curl -s -w ' %{http_code} %{time_total}s\n' -F "audio=@q.m4a;filename=talk.webm;type=audio/webm" https://to2.locallabs-io.workers.dev/api/stt
```

(The last one is the old Safari mislabel. After this branch is released, the server sniffs the bytes and sends it as
mp4.)

## Left / follow-ups

- **iOS:** check the earpiece fix and the first-press delay on a real iPhone (iOS Safari and the Capacitor WebView).
- **Android WebView "don't ask again":** covered by the instant-deny path (typing at once). The hint tells the
  learner to allow the mic in the phone settings; a direct link to the app's settings page (Capacitor) would be nicer.
- **Hold vs tap after the first permission prompt:** still tap mode for that one recording (now said on the card).
  If the owner prefers "the first press only asks for permission, then hold again", that is a small change in
  `voiceAsk.press()`.
- **Ustoz voice replies:** out of scope (text answers only).
- The v1 lesson engine (`src/lib/lesson/engine.ts`, the old player) only got the filename fix. Its STT failure
  handling was not reworked, since it is not the live lesson.
- Merge into `feat/ui-v5`: the voice code is the same there. `StageLesson.tsx` will conflict in the voice section;
  take this branch's version of that section (`voiceAsk.ts` owns the flow).
