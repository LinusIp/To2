# Speaking tutor: animation set (`speaking-buddy`)

Branch `claude/speaking-anim-b35ddb`. Status: built, unit-tested and checked in the browser on `blokbek` (the boy's
model isn't ready yet). MOCK only: no VoiceLab calls, no TTS, no deploy.

## What it is

A friendly teen who talks, listens and reacts. He has no board, chalk or writing. The speaking mode is a **separate module** that drives the
same hinged GLB nodes as the board tutors (`tutor, body, head, legL, legR, shW, elW, shP, elP, mouth_rest, mouth_0..3,
lid_L, lid_R`; `chalkW` is optional). It does **not** change any shared rig code (`glbTutor.ts`, `tutor3d.ts`,
`anim/*`, `src/lib/tutor/*` are untouched). It only *imports* the board tutor's clip format, channels, springs,
lip-sync and blink helpers. So the lesson tutors look and move exactly as before, and no arm IK or chalk code ever runs here.

| File | What |
|---|---|
| `src/lib/speaking/cues.ts` | cue names, the alias table (other spellings, then our names), the holdable cues |
| `src/lib/speaking/clips.ts` | the one-shot clips (keyframes, 2 variants per cue, mouth + eyelid tracks) |
| `src/lib/speaking/animator.ts` | `SpeakingAnimator`: pure TS (no three.js), seeded, allocation-free per frame |
| `src/lib/speaking/rig.ts` | three.js: load the GLB, apply the pose and face, `createSpeakingTutor()` |
| `src/config/speaking.ts` | which model to show (one-line switch) and per-model pose scales |
| `src/app/dev/speaking/` | `/dev/speaking` test bench (dev only, 404 in production) |
| `src/lib/speaking/speaking.test.ts` | 24 vitest tests |

## Cues

The base states are what he does between gestures. They follow the per-frame input:
`thinking > listening > speaking > idle`. Speaking stays on for 450 ms after the voice stops, so pauses between phrases don't drop him to idle.

| Cue | Kind | What he does | Variants |
|---|---|---|---|
| `idle_chill` | state `idle` | weight shift + sway (never frozen), looks around every 2.5–5 s, changes his hands every 6–11 s (relaxed / hands together / one hand on the hip / behind the back) | random |
| `talk_casual` | state `speaking` | picks a new gesture pose every 1.2–2.8 s (one hand explaining, both hands palms up, open "like, you know", calm low, hand on hip + explaining…). Hand down-strokes and head bobs land on **stressed syllables** (from the lip-sync envelope), and his hands lift a little when the voice is louder | 6 poses × mirror × ±15 % jitter |
| `listen` | state `listening` | leans in, head tilt (switches side now and then), small nods every 1.6–3.2 s (0.9–1.8 s while the learner's mic level is up), sometimes a double nod | random |
| `think` | one-shot, **holdable** | `think.chin` hand to the chin, head and eyes up, slow sway; `think.scratch` scratches the back of his head | 2 |
| `wave` | one-shot | `wave.big` overhead / `wave.casual` a hand raised at shoulder height | 2 |
| `nod` | one-shot | double nod / one deep nod | 2 |
| `head_shake` | one-shot | firm / gentle with a tilt | 2 |
| `shrug` | one-shot | both arms / one palm up + "eh" mouth | 2 |
| `thumbs_up` | one-shot | thumb up / encouraging pump | 2 |
| `laugh` | one-shot | `laugh.big`: head back, hand on the belly, "ha-ha-ha" mouth, eyes squeezed / `laugh.giggle`: hand over the mouth | 2 |
| `point_to_you` | one-shot | **open palm** toward the learner / both palms ("your turn"). There is no finger point, because the scripts ask for an open palm | 2 |
| `celebrate` | one-shot | two jumps with arms up + "yeah!" mouth / fist pump with no jump | 2 |
| `oops` | one-shot | `oops.facepalm` light: hand to the cheek, head drops, eyes shut / `oops.wince`: hands up, head pulls back | 2 |
| `clap` | one-shot | three claps at chest height / a little higher | 2 |
| `cup_ear` | one-shot | hand beside the ear, leans in, ear turned to the learner | 2 |
| `hand_on_heart` | one-shot | **right** hand flat on the chest + small bow (the Uzbek greeting gesture) / + two nods | 2 |
| `phone_call` | one-shot, **holdable** | pretend phone at the ear | 2 |
| `point_away` | one-shot | arm out to the side and looks there, then back / "go straight" forward | 2 |

**Names match the speaking-scripts list.** The `speaking-scripts` session's `src/config/courses/english/speaking/cues.ts`
(uncommitted in its worktree, read on 8 Dec) has 16 cues, and all 16 resolve 1:1. A test pins that list. The extra
`head_shake` and `idle_chill` are ours. Other spellings are mapped in `CUE_ALIASES` (`thumbsUp`, `shake`, `cheer`, `facepalm`,
`your_turn`, `thanks`, `over_there`, …; case, `-`, spaces and camelCase are normalised). An unknown name is ignored
(`playCue` returns `false`).

**Variety:** each play picks a variant (the same one twice in a row only 25 % of the time). It is randomly mirrored to the other
arm (except nod / clap / hand_on_heart), sized ×0.88–1.12 and timed ×0.95–1.15. The talk poses are re-rolled and jittered for every
sentence. Idle/talk/listen motion comes from seeded smooth noise, so it never loops. Tests check that two waves and
two identical sentences produce different motion.

**Smoothness:** state changes crossfade over 200 ms. Cues fade in over 180 ms and out over 220 ms, and a new cue crossfades the old one out over 200 ms.
Every channel is on a critically damped spring, plus a final stiff output spring (k 28, ~70 ms), so even a clip's fast first key
starts with continuous velocity. On arm channels a cue *replaces* the base pose (no stacked angles); on head and body channels it
adds. Tests: for every cue, variant and seed, the frame-to-frame change in velocity stays < 0.12 rad.

**Reduced motion** (`prefers-reduced-motion` by default, or `anim.reducedMotion`): no jumps, squash or bob; slow sway and glances at 35 %;
gestures at 60 %; lip-sync and blinks are unchanged.

**Face:** lip-sync reuses `src/lib/tutor/lipsync.ts` (attack/release envelope, hysteresis, 60 ms hold, rest face after 120 ms).
A clip's `mouth` track drives the same mouth when he isn't talking (laugh, "yeah!", "eh"). Blinks come every 2.5–5 s (slow ones while
thinking) plus a blink on 40 % of cue starts, and a clip's `lids` track closes the eyes (laugh squint, facepalm, wince).

## API

```ts
import { createSpeakingTutor } from "@/lib/speaking/rig";

const tutor = await createSpeakingTutor(scene, { height: 1.6 }); // world units, feet at y = 0, faces +Z; no lights added
tutor.root.position.set(x, 0, z);

// every frame
tutor.update(dt, {
  talking,          // his own line is playing
  amp,              // 0..1 voice level of that line (mouth + speech beats)
  listening,        // mic open
  thinking,         // waiting for the AI
  micLevel,         // 0..1 learner's voice (more nods while they talk)
});

// per scripted line: one cue
tutor.playCue(line.cue, { hold: CUE_SPECS[line.cue].loop }); // hold works for think / phone_call
// … when the line (or the wait) ends:
tutor.releaseCue();   // a held cue plays out; a base cue (talk_casual / listen / idle_chill) releases its state

tutor.setState("listening" | "thinking" | "speaking" | "idle" | null); // manual override; null = follow the input
tutor.anim.reducedMotion = true;   // any time
tutor.dispose();
```

Without three.js (tests, another renderer): `new SpeakingAnimator({ seed, reducedMotion })`. Then call `.update(dt, input)` every frame,
and read `.pose` (channels `C` from `src/lib/tutor/gestures.ts`), `.mouth` (−1 rest, 0..3) and `.lids`. The dev-page fields are
`.state`, `.cue` and `.cueVariant`.

## Switching to the boy

`src/config/speaking.ts`:

```ts
model: "speaking-buddy",   // tried first: /models/speaking-buddy.glb
fallback: "blokbek",       // shown while it 404s or misses nodes
```

When the fixed model lands at `public/models/speaking-buddy.glb` with the same node names, `/dev/speaking` loads it with no
code change. Today it falls back to blokbek, and the HUD says so. To force one model, change `model`. Leaving `fallback: null` makes a missing model
throw. Note: the board tutors live in `public/models/tripo/`, and the brief asked for `public/models/speaking-buddy.glb`, so the
config uses that path. Change `url` in `SPEAKING_MODELS` if the 3D agent puts it in `tripo/`.

**Hinge angles for the boy.** All poses are semantic (forward / out / elbow), and the arm side is read from `shP.x`. A
model with the same conventions works as-is. What may need tuning:
- Hand-to-face poses (think.chin, giggle, facepalm, phone, cup_ear) and hand-to-chest poses (clap, hand_on_heart) were tuned by **measuring
  the hand tip on blokbek**. Blokbek has a short upper arm (shoulder → elbow 70 px), a ~128 px forearm, a 300 px wide head with headphones, and shoulders at
  ±168 px, y 462. If the boy has longer upper arms or a smaller head, these hands will miss: first try `armScale` / `headScale` in
  `SPEAKING_MODELS["speaking-buddy"]`; if that isn't enough, retune those clips' `pFwd/pOut/pElb/pElbIn` keys. How I measured: in `/dev/speaking`, play the
  cue, `__speak.step(ms)` to its peak, then take the `elP` subtree vertex farthest from the elbow and convert it into the `tutor`
  node's space. That is the hand tip, to compare with the head's bounding box.
- `hipH` (the lean pivot) is read from `legL.y`. The lean amounts (≤ 0.08 rad) are small enough for any proportions.

## Dev page `/dev/speaking`

A button for every cue, a hold toggle + release, the states, a **demo loop** (a fake English conversation with cues, a
listening turn and a thinking pause; the voice level comes from the caption text, so there is no audio), "say a line", a model switch,
reduced motion and speed. `?bare=1` shows the stage only. `window.__speak` has `cue(name, hold)`, `release()`, `step(ms)` (pause the
loop and advance by hand at 60 fps, for screenshots), `resume()`, `playDemo()`, `sayLine()`, `stop()`, `setMode()`, `setCalm()`,
`setModelId()` and `tutor()`.

## Screenshots (blokbek standing in for the boy)

| | | |
|---|---|---|
| ![idle](shots/01-idle_chill.png) idle_chill | ![talk](shots/02-talk_casual.png) talk_casual (mouth open) | ![listen](shots/03-listen.png) listen (lean, tilt, hands together) |
| ![thinking](shots/04-thinking.png) thinking (hand at chin) | ![wave](shots/05-wave.png) wave | ![scratch](shots/06-think-scratch.png) think.scratch |
| ![oops](shots/07-oops-facepalm.png) oops.facepalm | ![giggle](shots/08-laugh-giggle.png) laugh.giggle | ![celebrate](shots/09-celebrate.png) celebrate |
| ![clap](shots/10-clap.jpg) clap | ![phone](shots/11-phone_call-held.jpg) phone_call (held) | ![heart](shots/12-hand_on_heart.jpg) hand_on_heart |

## What the part rig cannot do

The model is rigid blocks on 8 hinges (body, head, 2 legs, 2 shoulders, 2 elbows) plus mouth/lid swap meshes. So:
- **No hands:** no fingers and no wrists. Thumbs up, the open palm, the cupped ear, the clap, the phone hand and the "fist" pump are all *the
  forearm block in the right place*. The hand shape never changes, and a palm can't turn up or face the learner.
- **No forearm twist** (pronation) and **no shoulder shrug:** "shoulders up" is faked with a small body lift/squash.
- **No spine:** lean, twist and side-tilt are one rigid torso, with no chest/hip separation, no breathing in the chest only,
  and no laugh shake in the belly.
- **No eye direction and no eyebrows:** "eyes up" in think is the head tilting up. Brows can't rise in listen.
  Expressions are limited to the 5 mouth frames + closed lids; there is no smile vs. neutral mouth while silent, and no "o" mouth.
- **No knees or feet:** the weight shift is a body roll with the legs counter-rotated, there is no knee bend, and the jumps land stiff-legged.
- **Hands near the face can clip** into the head block, because the head is very wide (headphones). The poses were placed
  beside the face to keep that small.
- One hinge per joint with Euler angles means some reaches need odd combinations (the chin needs the forearm turned *in*).

## What a skinned rig would add

A standard humanoid skeleton (spine ×2–3, neck, shoulders/clavicles, upper arm, forearm with twist, wrist, finger chains,
hips, knees, ankles) with skin weights, plus face blendshapes, would add:
- real hand shapes (thumb up, open palm, pointing, cupped ear, clap contact) and wrists that turn the palm up for "your turn";
- shoulder shrugs, chest breathing, a belly laugh, and a spine curve for leaning in instead of a tilted plank;
- soft knees and ankles: weight on one hip, a knee pop, landing a jump;
- eyes that look around and at the learner, brows, a smile while silent, and visemes for real lip shapes (AA/O/EE/FV/MBP) instead of 4
  amplitude frames;
- the option to use **retargeted mocap / Mixamo-style clips** (idle, talk, wave, laugh) through `THREE.AnimationMixer` blending, instead
  of hand-keyed angles. The cue API above would stay the same: `playCue` would crossfade mixer actions instead of keyframe tracks.

Cost: a Tripo mesh would need auto-rigging (e.g. Mixamo / AccuRIG) plus weight cleanup, and skinned meshes cost more on cheap
Androids than ~10 rigid parts. Holes and texture seams in the source model show up more when skin stretches.

## Checks

- `pnpm vitest run --maxWorkers=1 src/lib/speaking src/lib/tutor/tutor.test.ts`: 63 passed (24 new).
- `node scripts/tsc-ci.mjs`: no new type errors.
- Browser: `/dev/speaking` on a short mock dev server (port 5233, stopped). The model falls back to blokbek and every cue plays;
  the screenshots above come from it. Hand positions were measured in the page for clap, phone, cup_ear and hand_on_heart.
- Not run: `pnpm build` and e2e (laptop heat rule), and the real boy model (not ready).
- `.claude/launch.json`: added `speaking-anim-mock` (port 5233).
