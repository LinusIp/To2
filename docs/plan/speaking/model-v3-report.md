# Buddy v3: more joints and softer bends (speaking-buddy)

Branch `art/speaking-buddy-v3` (from `feat/ui-v5`). Owner's ask: "current one is good but needs more joints for
smoother animations". He keeps his look; this is a better rig plus moves that match `sample.mp4`.

**Switch back to v2 in one line:** in `src/config/speaking.ts` set `SPEAKING_CHARACTER.model` to
`"speaking-buddy-v2"` (the v2 GLB is kept at `public/models/speaking-buddy-v2.glb`; the code runs both).

## 1. Why he looked hinged (what I found)

Both causes were real; the rig was the bigger one.

| Where | What was wrong | Evidence |
|---|---|---|
| **Skinning / rig** | v2 is 100 % rigid: every one of its 9,696 vertices has exactly 1 bone. There were no twist or helper bones. So every bend was two rigid boxes turning about a corner: a gap opens on the outside of the elbow / knee and the boxes cut into each other on the inside. | Parsed the v2 GLB: 52 joints, 1 influence per vertex. Pose sheet below (elbow 90°/130°, knee 70°). |
| **Animation code** | The palm roll happened only at the wrist (the sleeve never turned). Every key eased to a full stop. Chest, neck and head moved in sync (no overlap), the shoulder never lifted when the arm went up, and nothing trailed behind (no follow-through). | `bones.ts` / `animator.ts` (v2 code). |

The animation timing itself was not the main problem: the same clips on v3 already look smooth.

## 2. What changed

### Model (`tools/blender/speaking_buddy_v3.py`, built headless with Blender as a Python module)

* **16 new helper bones** (additions only; all 52 old bones, `mouth_rest`, `mouth_0..3`, `lid_L`, `lid_R`, `chalk`,
  `chalkTip`, units, rest pose and facing are unchanged, so `bindSpeakSkeleton()` keeps working):

  | Bone (per side) | Parent | Moves | Driven by |
  |---|---|---|---|
  | `<S>Deltoid` | Shoulder | outer shoulder pad | 35 % of the upper arm's swing |
  | `<S>ArmTwist` | Arm | upper sleeve near the shoulder | −60 % of the upper arm's twist (so the shoulder doesn't corkscrew) |
  | `<S>Elbow` | Arm | elbow cap | half the forearm's bend |
  | `<S>ForeArmTwist` | ForeArm | middle of the forearm | 50 % of the hand's roll |
  | `<S>Wrist` | ForeArm | cuff end of the sleeve | 85 % of the roll + 30 % of the wrist bend |
  | `<S>Knee` | UpLeg | knee block | half the knee's bend |
  | `<S>Drawstring` | Spine2 | hood string + aglet | hangs by gravity, swings (under-damped spring), never into the chest |
  | `JacketHem` (centre) | Hips | lower jacket band, pocket flaps, hem tabs | trails the hips' turns, lifts with a raised thigh |
  | `Hood` (centre) | Spine2 | hood | trails the chest's turns (max ≈ 8°) |

* **More segments, blended seams.** Sleeves are 3 pieces + an elbow cap + 3 forearm pieces + cuff; trousers have a
  knee block; the jacket is 4 bands (hem band on `JacketHem`); the shirt is 3 pieces. Where two segments on different
  bones meet, the seam ring is skinned 50/50 to both bones, and those edges get no chamfer, so a bend is one
  continuous stepped surface instead of two boxes with a gap. Max **2 influences** per vertex (limit was 4).
* **Look, compared with the T-pose pictures.** v2's jacket was a quilted puffer; the refs show a plain boxy navy
  jacket with a coarse pixel pattern, white-tipped drawstrings, cord tabs at the hem, and rolled trouser hems. v3 has
  the flat jacket with a hashed 9 mm pixel pattern, drawstrings with white aglets, hem tabs and turn-ups. Face, cap,
  hands, shoes and colours are unchanged.

  ![reference, v2, v3](img/look-ref-v2-v3.jpg)

* Not added: an extra spine bone (4 jacket bands with blended seams were enough) and separate eye / eyebrow parts
  (the face texture swap still works and the eyes read fine).

### Size

| | v2 | v3 | limit |
|---|---|---|---|
| GLB (Draco) | 97,328 B | **118,080 B** | ≈ 200 KB |
| Triangles | 4,460 | **4,954** (4,900 body + 54 face/chalk) | ≈ 9,000 |
| Bones | 52 | **68** | — |
| Influences / vertex | 1 | **≤ 2** (320 blended vertices) | 4 |
| Atlas | — | 2048², 33.5 KB PNG | — |

The script rebuilds the committed GLB byte for byte (checked). It needs **bpy 5.1.2** (`pip install bpy==5.1.2`,
Python 3.13): bpy 5.3.1 has no Draco library and exports an uncompressed ~580 KB file.

### Code (`src/lib/speaking/`)

* `skeleton.ts`: `SPEAK_HELPER_BONES` and `SpeakSkeleton.helpers`. A helper binds only if it is in the model, so v2
  still binds (52 bones, no helpers) and the driver simply skips them.
* `bones.ts`:
  * helper drive (swing / twist split, half-bends, strings, hood, hem) after the main FK; twist angles are kept
    continuous past ±π;
  * **shoulder lift**: the clavicle rises (up to 15°) and comes forward when the arm goes above ≈ 80°; the arm's own
    direction is kept exact;
  * **overlap**: the spine bends bottom-up (chest and upper chest follow the waist on springs), and the head follows the
    neck on a slightly bouncy spring;
  * **wrist drag**: the hand lags a little behind fast forearm swings (not on the chalk hand while writing or pointing);
  * wrist bend input `wristL` / `wristR`, and a speed limit on the palm roll (≈ 8 rad/s; it used to flip in one frame
    when an arm dropped from overhead).
* `speakingTutor.ts`: passes `dt` and the root's acceleration (strings and hem swing when he walks or stops) and the
  clips' wrist bend (faded out while he faces the board, never on the chalk hand while it writes).
* `animator.ts` / `clips.ts`: clips can carry `wrist` tracks.

### Moves from the sample (first variant of each cue; the older variants stay as alternatives)

Sample order: folded arms → wave → point at you → hand to ear, leaning in → laugh → thumbs up.

| Cue | New variant | What it does |
|---|---|---|
| `fold_arms` (**new cue**, holdable; aliases `arms_crossed`, `cross_arms`, `fold`…) | `fold_arms.cool`, `fold_arms.relaxed` | hands come up in front, forearms cross high on the chest (left under, right on top), chin up, slight head tilt, weight shift, a slow blink |
| `wave` | `wave.hello` | arm out ≈ 75°, three wags from the elbow with the wrist flapping behind, head tilts to the hand, then drops to an open palm offered at hip height |
| `point_to_you` | `point_to_you.index` | index finger at the learner, a small push on "you", lean in, turn toward the arm |
| `cup_ear` (now holdable) | `cup_ear.lean_in` | hand cupped behind the ear, then (after the hand) a real lean in, head turned and tilted, knees dip |
| `laugh` | `laugh.hearty` | head back and to the side, eyes shut, shoulders bounce ×7, an open hand comes forward |
| `thumbs_up` | `thumbs_up.push` | thumb up in front of the chest, pushed toward the learner with a wrist snap, lean in |

Also: `celebrate.pump`'s fist passed the head on the way down once the shoulder could lift; its keys were adjusted.

Note on `point_to_you`: the old comment said the scripts want "an open palm, never a finger". The owner's sample
points with the index finger, so the finger is now the first variant; both palm variants stay. If the finger point
is unwanted, remove `POINT_YOU_INDEX` from `RAW_CLIPS` in `clips.ts`. Variants are still picked at random, so the
sample's version plays about half the time (a third for `laugh`, `point_to_you` and `cup_ear`).

## 3. Pictures

Same driver poses on both models (left v2, right v3): elbow 45° / 90° / 130°, forearm twist (palm up), wrist 60° +
roll, arm high (shoulder lift), deep lean, knee 70°.

![poses v2 vs v3](img/poses-v2-v3.jpg)

The six sample moves on v3 (every 9th frame at 24 fps):

![v3 moves 1](img/v3-moves-a.jpg)
![v3 moves 2](img/v3-moves-b.jpg)

v2, same cues (old code, old variants; v2 had no folded arms): ![v2 moves](img/v2-moves.jpg)

## 4. Clips (`clips/`, 11 files, 416 KB total)

`v3-<move>.mp4` = new code + v3 model, the sample variant. `v2-<move>.mp4` = old code + v2 model (recorded before any
change). 360×480, 24 fps, 3 s (v2: 2.6 s). Moves: `fold_arms` (v3 only), `wave`, `point_to_you`, `cup_ear`, `laugh`,
`thumbs_up`.

Re-record: `CHROMIUM_PATH=/opt/pw-browsers/chromium node scripts/speaking-clips.mjs http://localhost:5291 docs/plan/speaking/clips v3 "" wave=wave.hello …`
(a dev server in mock mode is needed). Pose sheet: `scripts/speaking-poses.mjs`; frame cost: `scripts/speaking-perf.mjs`.

## 5. Frame cost

`/dev/speaking`, 2,160 frames of cues and talking, swiftshader in a container (CPU only, so only the relative
numbers mean anything):

| | `tutor.update()` | render submit |
|---|---|---|
| old code + v2 (before) | 0.049–0.069 ms | 0.18–0.32 ms |
| new code + v2 | 0.082 ms | 0.32 ms |
| new code + v3 | 0.071–0.082 ms | 0.20–0.26 ms |

About +0.02 ms per frame for the extra driver work; 68 instead of 52 bone matrices. Negligible next to a 16 ms frame.

## 6. Checks

* `pnpm typecheck`, `pnpm test` (1,894 passed), `pnpm build`: pass.
* New tests (`skinned.test.ts`, "v3 helper joints"): v3 has all 16 helpers and v2 still binds without them; helper
  FK matches three.js; the twist split (50 % mid-forearm, 85 % at the cuff) and the half-bend elbow; strings never go
  into the chest, hood and hem stay small; no helper moves more than 0.2 rad per frame through a busy run.
  Existing tests now also cover `fold_arms` (hand-through-body sweep, front-spot envelope, hold/release).
* Browser, `MOCK_AI=1` (no `.dev.vars`, no voice requests): `/dev/speaking` (board loop), `/speaking/sp-family`
  (pressed "Darsni boshlash": he walks, turns, writes "This is my mom", the chalk stays in his hand) and
  `/lesson/en-alphabet` (started, talked, asked a question). All load the v3 GLB; **no console errors**.

## 7. Not verified / still weak

* **Real phones**: not tested on a device; frame cost is from a CPU-only renderer.
* **Hand-tuned for one camera**: the moves were checked from the front camera of the clips and the stage; extreme
  side views may show small overlaps in the cross-armed pose.
* **Stepped bends**: an elbow over ≈ 120° still shows a small step on the inside of the sleeve (by design: blocky,
  but no gap).
* **Variant choice is random**: see the `point_to_you` note above.
* The before clips were recorded with the old code; v3 clips use the sample variants, so a few "before" clips show a
  different move variant (labelled in the corner of each clip).
* The `celebrate`, `clap`, `facepalm`, `hand_on_heart`, `phone_call` contact clips pass the hand-through-body and
  clap-contact tests on v3, but I did not re-time them by eye.
