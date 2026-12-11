# Using the Speaking tutor's 3D model in every English lesson (proposal)

The owner's request (11 Dec 2026): the Speaking tutor "has good joints and animations". Use that 3D rig in all English lessons. Voice and teaching style are not part of this change. Proposal only; nothing is implemented.

## Today

| | Speaking section (`/speaking/[unitId]`) | English and maths lessons (`/lesson/[skillId]`) |
|---|---|---|
| Model | `public/models/speaking-buddy.glb`, **97 KB**, about 4,500 triangles, one 23 KB texture | the learner's tutor: `tripo/ziyo.glb` 310 KB, `lola.glb` 355 KB, `blokbek.glb` 725 KB (up to 17,700 triangles) |
| Rig | skinned, **52 bones** including 3 joints per finger, face nodes (mouth 0–3, lids), chalk + chalk tip in the right hand | about 10 hinged parts (body, head, legs, writing arm, pointing arm), no fingers |
| Motion | `src/lib/speaking/` (BoardFlow walk/turn/step aside, SpeakingAnimator, BoneDriver arm IK + hand aim) | `src/lib/tutor/controller.ts` (two-bone IK on the writing arm, walk.ts, write band) |
| Gestures | 18 clips: wave, nod, head_shake, shrug, thumbs_up, laugh, think, point_to_you, celebrate, oops, clap, cup_ear, hand_on_heart, present_board, point_board, ta_da… + idle/talk/listen states | 11: wave, point, thumbsUp, cheer, think, nod, shake, shrug, celebrate, encourage, ponder |
| Writes on the board | **yes**. The adapter implements the full tutor controller (walk, write, pen up, turn to board, chalk tip) on the same 1000×620 board | yes |
| How it is chosen | `cast={SPEAKING_CAST}` on `<StageLesson>` (`src/app/speaking/[unitId]/page.tsx:36`) | no `cast`: the learner's tutor (`src/app/lesson/[skillId]/page.tsx:28`) |

## The change

The seam already exists: `StageLesson` takes a `cast`, and the 3D stage accepts either a standard tutor id or a custom tutor.

1. `src/app/lesson/[skillId]/page.tsx`: pass `cast={SPEAKING_CAST}` when `subject?.id === "ingliz"`. Better: add `tutor?: "speaking-buddy"` to the subject config in `src/config/subjects.ts`, so a subject picks its rig in one place.
2. **Persona/voice fix (required).**
   - StageLesson sends `characterId = "speaking-buddy"` to `/api/tutor`, and `getCharacter` falls back to the first character for unknown ids (`src/config/characters.ts:176`). Live answers would get another tutor's persona and cache keys.
   - Fix: pass the learner's own tutor id for persona and voice, and use the speaking rig only for the look. Or register speaking-buddy as a character.
3. Cues: lesson steps already carry `cue` next to `gesture` (the schema supports both). The rewritten English lessons use `gesture`, and the speaking rig already maps every gesture to one of its clips (`gestureCue`, `src/lib/speaking/stageAdapter.ts:34`). Adding `cue` to the English steps gives the richer clips (present_board, point_board, ta_da).
4. Update the comments and tests that say on purpose that speaking-buddy is "used nowhere else":
   - `src/lib/speaking/speakingTutor.ts:9`;
   - `src/config/speaking.ts:1`;
   - `src/config/courses/english/speaking/tutor.ts:1`;
   - the island/speaking tests.

About a day of work, mostly testing.

## Risks

| Risk | Detail | Mitigation |
|---|---|---|
| **Look vs voice** | One male rig for every learner: a girl who picked Lola would see the speaking tutor with Lola's female voice. | Owner decision, below |
| Writing reach | He writes in a band of 195–640 px × scale and stands closer to the board (`STAGE_STAND_OFF` 110). The rewritten English boards use rows down to y ≈ 600 and a right column. | Run `lessonCheck` + the board-monitor shots on the 5 English lessons with the speaking cast before switching |
| Phone performance | Lighter model (97 KB vs 310–725 KB, 4.5k vs up to 17.7k triangles), but 52-bone skinning every frame plus its own GLTF/meshopt loader chunk. **No automated fps test exists.** | Measure `stats()` fps on a cheap Android (DPR ≤ 1.5) before the switch. That is a cloud/remote-device job, not the overheating laptop. |
| Learner's choice ignored | The tutor-pick screen would not apply in English. | Explain on the English island ("Ingliz tilida ustoz — …") |

## Decision for the owner

1. **One English teacher**: the speaking rig and its own name in all English lessons.
   - The voice can stay per the voice plan. The cheapest option is his one voice for all English lines: the 14,129-character re-voicing of the 5 lessons is then needed **once (≈ 21,200 credits)**, not three times (≈ 63,600).
   - Recommended for consistency.
2. **Keep the learner's tutor**, re-built on the speaking rig: the blokbek, lola and ziyo looks re-skinned onto the 52-bone skeleton. Best result, but a Blender job (cloud, not the laptop) of several days.
3. **Mixed**: the speaking rig in English, but the learner's tutor's name and voice. This is the mismatch problem above, so not recommended.

## Decision (owner, 11 Dec 2026): one English teacher — done on this branch

- `src/config/subjects.ts`: `tutor: "speaking-buddy"` on English. `src/app/lesson/[skillId]/page.tsx` passes `cast={SPEAKING_CAST}` for English skills, so every English lesson shows his 3D model, his name and his voice. Maths and the other subjects keep the learner's tutor.
- `src/config/courses/english/speaking/persona.ts`: `lessonCharacter()` gives `/api/tutor` his persona (name, style, own cache keys) and fixes the fallback to the first picker tutor. The Speaking section had the same fallback before and is fixed too.
- `VOICED_ENGLISH_LESSONS` (`speaking/voice.ts`) is empty, so English lessons play **captions-only** until his voice for them is approved and warmed. No live TTS spend after a deploy. Voicing the 5 rewritten lessons in his voice is ≈ 14,100 characters ≈ **21,200 credits** (lison-v2), once.
- Not verified on a device: writing reach on the low rows, and fps on a cheap Android. Run the board-monitor shots and a phone check (cloud, not the laptop) before release.
