# Speaking tutor: animation set (`speaking-buddy`)

Branch `claude/speaking-anim-b35ddb`. Status: built, unit-tested and checked in the browser on **the real boy**
(`public/models/speaking-buddy.glb`, merged from `origin/art/speaking-buddy` e50f22a). MOCK only: no VoiceLab calls, no TTS,
no deploy, no Blender.

## What it is

A friendly American teen who teaches English speaking. Like the board tutors he **writes on the chalkboard**: he walks to the
board, turns his back, writes the phrase stroke by stroke with the chalk in his right hand (arm IK follows the chalk tip),
steps aside, turns to the learner and shows where to use it. The teen gestures (wave, laugh, shrug…) play **only while he
faces the learner**, between writing. A gesture cued while he writes waits and plays when he turns around.

He is a **skinned model with 52 bones and finger chains**, so he has his own bone driver. The board tutors (hinged parts,
`glbTutor.ts`, `tutor3d.ts`, `anim/*`, `src/lib/tutor/*`) are **unchanged**. The speaking code only imports their clip format,
channel list `C`, springs, walk helpers, lip-sync and blink helpers.

| File | What |
|---|---|
| `src/lib/speaking/skeleton.ts` | bone / face / chalk names, `bindSpeakSkeleton()` (throws one clear message listing every missing node), rest frames |
| `src/lib/speaking/bones.ts` | `BoneDriver`: pose channels + hand poses → bone rotations. Arm FK, two-bone IK + wrist aim for writing, arm aim (present / point), spine twist, head look-at, palm roll, legs, face |
| `src/lib/speaking/hands.ts` | the finger poses and palm goals (below) |
| `src/lib/speaking/boardFlow.ts` | pure step queue for the board work: walk, turn, stroke, wait, step aside; drives root x/z/yaw, write weight, chalk target, legs |
| `src/lib/speaking/animator.ts` | `SpeakingAnimator`: states + cues → pose channels, hand poses, palm goals, aim/look/turn weights (pure TS, seeded) |
| `src/lib/speaking/clips.ts` | the one-shot clips (2+ variants per cue, mouth + eyelid tracks, finger poses, palm goals, aim) |
| `src/lib/speaking/cues.ts` | cue names, aliases, holdable cues, board cues |
| `src/lib/speaking/speakingTutor.ts` | three.js: load + validate the GLB, compose everything, `createSpeakingTutor()` |
| `src/config/speaking.ts` | the model switch (one line) |
| `src/app/dev/speaking/` | `/dev/speaking` test bench (dev only, 404 in production) |
| `src/lib/speaking/speaking.test.ts`, `skinned.test.ts` | 24 + 12 vitest tests |

The old hinged speaking rig (`src/lib/speaking/rig.ts`, blokbek fallback) is deleted: the boy is the only model.

## The model, as the code reads it

From `public/models/speaking-buddy.glb` (see `model-report.md`): skinned mesh `buddy`, armature root `speaking-buddy`, units
= stage px (≈ 750 tall), y up, faces +Z, his right is −X, rest pose = T-pose. Upper arm 86 px, forearm 88 px, wrist → chalk tip
≈ 72 px. Face nodes `mouth_rest`, `mouth_0..3`, `lid_L`, `lid_R` under `Head`; `chalk` → `chalkTip` under `RightHand`.

Pose convention (same as the model's pose script): every bone gets a rotation W about the model axes in the rest frame,
D(bone) = D(parent)·W, and the three.js local is L = R(parent)⁻¹·W·R(parent)·restLocal. Arms down = Rz(∓76°). This keeps the
driver independent of the bones' own local axes, and a test checks that the driver's own FK matches three.js to 0.01 px.

## Board work

```
write(points, ms)   walk to writeX(tip) → turn to the board (yaw π) → IK fades in (320 ms) → stroke → …
finishPhrase(box)   pen up → IK fades out (220 ms) → step aside 280 px beside the phrase → turn → ta_da
presentBoard()      half turn (≤ 0.75 rad) toward the phrase, open hand reaches toward it, palm up/forward, he looks at it
pointBoard({hold})  index point at a word (aim IK), looks at it; held until releaseCue()
```

- **Chalk on the hand** (owner pick): the right hand keeps the chalk pinch at all times (thumb + index curl ≥ 85 % of the
  chalk pose), so one-hand gestures play on the **left hand**. Two-hand gestures still use the right arm, with the pinch kept.
- **Writing IK:** two-bone IK on RightArm/RightForeArm with an elbow pole down-back-out, then a wrist aim so the chalk points into
  the board (tilt depends on the row height). The root walks with a critically damped spring so the tip stays at ≈ 150 px
  to his right; the chalk tilt follows the row height. Error at the tip in the browser: ≈ 0 px.
- **No snaps:** walking releases the chalk; turning to the learner waits until the write weight < 0.1; the IK only fades in
  after the turn settles; pen travel between strokes is ≥ 160 ms. The loop test checks every bone's per-frame step < 0.2 rad.
- **Gestures vs. board:** gesture weight follows how much he faces the learner (spring, k 7). Non-board cues played while he
  faces the board are queued (the latest one wins) and play once he turns around.
- Board cues mirror to the right arm only when the phrase is on his right side.

## Cues

Base states (`thinking > listening > speaking > idle`, from the per-frame input): `idle_chill`, `talk_casual` (gesture poses on
stressed syllables, the active hand open "present" ×0.8, palm "offer"), `listen` (lean, tilt, nods).

| Cue | What he does | Variants |
|---|---|---|
| `present_board` | **new.** half turn to the phrase, open hand toward it (palm up/forward), looks at it, back to the learner | `present_board.open`, `.both` |
| `point_board` | **new**, holdable. index finger points at the word (aim IK), looks at it | `.tap`, `.hold` |
| `ta_da` | **new.** proud / cool pose after a phrase | `ta_da.open` (both hands open to the learner), `ta_da.dust` (brushes the chalk dust off his hands, satisfied nod) |
| `think` | holdable. cupped hand at the chin / scratches the head | 2 |
| `wave` | wave hand, spread fingers, palm to the learner | 2 |
| `nod`, `head_shake` | | 2 each |
| `shrug` | open hands, palms up | 2 |
| `thumbs_up` | real thumb up, fist closed | 2 |
| `laugh` | hand on the belly / hand in front of the mouth, "ha-ha" mouth, squint | 2 |
| `point_to_you` | open palm(s) offered to the learner | 2 |
| `celebrate` | jumps with fists up / fist pump | 2 |
| `oops` | facepalm / wince | 2 |
| `clap`, `cup_ear`, `hand_on_heart`, `phone_call` (holdable), `point_away` | the speaking-scripts cues; phone = thumb + pinky out | 2 each |

Aliases: `present`, `check_this_out`, `show_board`, `look_at_board`, `look_here` → `present_board`; `point_at_board`,
`point_word`, `point_at_word`, `this_word` → `point_board`; `tada`, `proud`, `done`, `voila`, `dust_hands` → `ta_da`. The older
aliases (`thumbsUp`, `facepalm`, `your_turn`, …) are unchanged. All 16 speaking-scripts cue names still resolve (test).

Variety, smoothness, reduced motion and the face are as before: variant pick (repeat 25 %), random mirroring, ×0.88–1.12 size,
×0.95–1.15 timing; state crossfade 200 ms, cue fade in 180 / out 220 ms, springs on every channel; reduced motion = no jumps,
calmer sway, gestures at 60 %, lip-sync and blinks unchanged. Finger poses and palm goals blend on their own springs (k 14 / 10).

## Finger poses

`src/lib/speaking/hands.ts`. A hand pose is 17 angles: index/middle/ring/pinky × 3 joints (curl toward the palm), thumb × 3,
`spread` (fans the fingers, ≤ 10° or gaps show) and `thumbOut`. Degrees in the table; curl values come from the model's pose table,
so they are clean on the real mesh.

| Pose | Fingers (i / m / r / p, joint 1·2·3) | Thumb | Used by |
|---|---|---|---|
| `relaxed` | soft curl 6–15°, more toward the pinky | 6·6·4 | idle, the free hand while talking |
| `open` | flat, 0–4° | out −30 | shrug, ta_da, clap, facepalm, hand on heart |
| `present` | slightly soft, 3–12° | −25 | present_board, point_to_you, the talking hand (×0.8) |
| `wave` | flat, spread 10° | −28 | wave |
| `chalk` | index 20·25·10, others 55·65·45 | 10·10·5 | the right hand, always (pinch kept ≥ 85 %) |
| `point` | index straight, others full curl 85·95·75 | folded, out 20 | point_board, point_away |
| `thumbs_up` | full curl | −75 (up) | thumbs_up |
| `fist` | full curl | folded, out 20 | celebrate |
| `cupped` | 22–32° | −10·8·4 | think, cup_ear, giggle, wince |
| `phone` | i/m/r full curl, pinky straight | −60, spread 10 | phone_call |

**Palm goals** turn the forearm/wrist so the palm faces a direction (in the arm's own side terms, mirrored per side): `forward`
(to the learner), `up`, `offer` (up + forward), `in` (to his midline), `down`, `self` (toward his chest). The roll is unwrapped
against the last frame and clamped to ±95° so it never flips; with weight 0 it decays back to the natural hang.

## Poses tuned on the boy's own proportions

Only the boy is the speaking tutor, so every pose is tuned on **his** skeleton (upper arm 86, forearm 88, shoulders ±123), not
on Blokbek. The clips that bring a hand to a body part were grid-searched against targets on his skeleton (Middle1 knuckle,
model frame), then applied:

| Clip | Target | Result |
|---|---|---|
| `ta_da.dust` | palms together in front of the belly | hands 29 px apart (they touch) |
| `think.chin` | under the chin | ≈ 1 px |
| `laugh.giggle` | in front of the mouth | ≈ 4 px |
| `phone_call.ear` | at the ear | ≈ 2 px |
| `cup_ear` | just behind the ear | ≈ 1 px |
| `oops.facepalm` | over the eyes / cheek (the head drops into it) | ≈ 1 px |
| `hand_on_heart` | right hand flat on the chest, heart side of the centre | ≈ 1 px |
| `clap` | "in" knuckles ≈ 25 px apart (palms touch), "out" ≈ 140 px | ≈ 8 / 1 px |

The chin, giggle, facepalm and heart clips bring the arm **forward first, then in**, so the hand doesn't pass through his belly on
the way up. A test plays every cue variant (both phrase sides) and fails if a hand enters his chest or head.

## API

```ts
import { createSpeakingTutor } from "@/lib/speaking/speakingTutor";

const tutor = await createSpeakingTutor(scene, { height, boardZ, x }); // board plane faces +Z at z = boardZ; no lights added

tutor.update(dt, { talking, amp, listening, thinking, micLevel }); // every frame

await tutor.write(strokePoints, ms);      // per stroke; walks + turns to the board first if needed
await tutor.finishPhrase(phraseBox);      // step aside, turn to the learner, ta_da (pass null for no cue)
tutor.presentBoard();                     // "check this out" toward the phrase
tutor.pointBoard(wordCentre, { hold: true }); … tutor.releaseCue();
tutor.playCue(line.cue, { hold });        // any cue / alias; gestures wait while he faces the board
tutor.chalkTip(v); tutor.penDown;         // draw the ink yourself (the dev page uses a CanvasTexture)
tutor.dispose();
```

`tutor.debug` gives mode (front / board / turning), frontness, write weight, pen, walking, IK error, cue, variant, queued cue,
state and mouth.

Missing bones: `createSpeakingTutor` throws, for example
`speaking-buddy is missing 3 bone(s)/node(s): LeftHandPinky3, RightForeArm, chalkTip`.

**Only the boy.** `createSpeakingTutor` is the one entry point for the speaking lesson route. It loads only
`/models/speaking-buddy.glb`; there is no fallback to another tutor. If it fails, show his portrait
(`SPEAKING_MODELS["speaking-buddy"].portrait` = `/characters/speaking-buddy_idle_half.webp`) and the error, as `/dev/speaking`
does. He is not in the normal tutor picker (`src/config/characters.ts` is unchanged).

## Dev page `/dev/speaking`

Rig-px scene with a chalkboard, the real boy and chalk ink on a canvas texture. If the GLB fails it shows his portrait and the error (never another tutor). The **board loop**: intro → walks to the board →
writes "Nice to meet you!" / "How's it going?" / "See you later!" by hand (hand speed 0.45 px/ms) → `finishPhrase` (step aside,
ta_da) → `present_board` + a line → `talk_casual` → `point_board` (held on a word) → `point_to_you` → `listen` → `thumbs_up` →
wipe, next phrase. Cue buttons, states, reduced motion and speed are still there. `?bare=1` shows only the stage.
`window.__speak`: `cue`, `release`, `step(ms)`, `resume`, `playBoardLoop`, `stopLoop`, `setMode`, `setCalm`, `tutor()`.

## Screenshots (the real boy)

| | |
|---|---|
| ![idle](shots/skinned/01-idle.jpg) idle, arms down | ![writing](shots/skinned/02-writing.jpg) writing, back to the learner, chalk on the tip |
| ![present](shots/skinned/04-present_board.jpg) present_board | ![point](shots/skinned/05-point_board.jpg) point_board (hold) |
| ![dust](shots/skinned/06-ta_da-dust.jpg) ta_da.dust (hands meet) | |


## Known limits

- The board plane must face +Z in the tutor's parent space (the dev page and the lesson stage both do).
- The chest/head collision test uses rough boxes, not the mesh. The fist in `celebrate.pump` passes within a few px of the side of his head.
- The chalk stays visible on his hand all the time (owner pick). The model report suggests hiding it for some gestures; not done.
- Expressions are still the 5 mouth frames + lids from the model; no brows, eye direction or visemes (the model has none).
- Finger collisions are not checked: a fast clap can make fingers overlap for a frame.

## Checks

- `pnpm vitest run --maxWorkers=1 src/lib/speaking src/lib/tutor/tutor.test.ts`: 77 passed (24 speaking + 14 skinned, incl. the hand-through-body sweep, + the tutor tests).
- `node scripts/tsc-ci.mjs`: no new type errors.
- Browser: `/dev/speaking` on a short mock dev server (port 5233, stopped). The boy loads (52 bones), writes with the tip on target,
  steps aside, ta_da, present_board, point_board; hand positions measured in the page for dust, chin, giggle and phone; hand_on_heart checked on screen.
- Not run: `pnpm build`, e2e (laptop heat rule), Blender (none needed).
