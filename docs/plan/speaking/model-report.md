# speaking-buddy: model report (skinned rig)

Branch `art/speaking-buddy`. Source: `tools/blender/sources/speaking_buddy_t1.glb` (Tripo, one mesh, T-pose, 4096 atlas).
Output: **`public/models/speaking-buddy.glb`**: one skinned mesh `buddy` with 52 bones, plus the face quads and the chalk
parented to bones. Built with `python3.13 tools/blender/speaking_buddy.py [--blend]` (Blender 5.1 as a Python module,
headless). No AI upscaler, no paid service, no VoiceLab call, no deploy.

| | before (Tripo) | after |
|---|---|---|
| triangles | 22,523 | 39,426 body (joint loops, finger caps, hole caps) + ≈ 60 for the face parts and chalk |
| open edges (holes) | 603 | **0** |
| fin / non-manifold edges | 1,204 / 1,807 | **0 / 0** |
| duplicate hidden shells | 1,504 faces (both hands, temples, cap logo…) | dropped |
| floating specks | 372 faces | dropped |
| texture | 4096 JPEG, soft | **2048 JPEG q85**, own UVs (Route C), gaps filled, Pillow Lanczos + unsharp mask (face ×1.8 stronger) |
| file size | 4.24 MB | **1,011,652 B** (limit 1,300,000), Draco-compressed |
| rig | none | 52 bones, ≤ 4 influences (in practice ≤ 2), weights normalised |

The full build log (every step's counts, bone table) is in [`build-log.json`](build-log.json).

## Before / after

Full body (EEVEE, AgX MHC, same lights as the portraits):

![body](img/before_after_body.jpg)

Face close-ups:

![face](img/before_after_face.jpg)

Back details (jacket hem/vent, back of the legs, shoes):

![details](img/before_after_details.jpg)

Holes in the source (red = open edges, cyan = fins); none are left in the export:

![holes](img/source_holes.jpg)

Texture crops (top: source 4096, bottom: exported 2048 after the fix). The painted smile is removed from the
texture: the mouth is drawn by the `mouth_*` frames, so it can talk.

![texture](img/texture_crops.jpg)

## What was fixed, and how

1. **Holes / mesh errors.** Weld at 0.1 mm → drop the duplicate shells (an island inside another island's box that
   matches it to 80 %) → split solids that touch on fin edges → re-close every loop (local caps) → drop specks < 4 mm →
   orient every face to the side the source shows (a plain recalc broke the face).
2. **One-sided sheets restored.** The manifold repair deletes sheets that hang off the body on fin edges, most of all
   the **back vent flap** of the jacket (142 cm²). It used to show the light lining behind it as a grey panel. The
   source faces that are now > 2 mm from the cleaned surface and still visible from outside go back as 1 mm-thick
   closed sheets with their own UVs (12 pieces, 211 cm², none skipped).
3. **Cap colours.** Every added face takes the texture of the nearest source point; a cap whose corners land in
   different atlas pieces gets one colour, from the centre of a nearby source triangle that is ≥ 2.5 texels wide in UV
   (a zero-area UV would be painted over by the gap fill). That texel and a 4-texel disk around it are kept. A cap whose
   colour matches none of the source faces around it takes their median colour (86 faces). This removed the grey
   triangles on the back of both thighs and the light line on the cap.
4. **Blurry texture.** Route C (as blokbek-v2/t4): keep the Tripo UVs, fill the UV gaps (no bleeding at
   the down-sample), unsharp mask r 2 / 50 % on the whole atlas and r 1.5 / 90 % on the face texels, Lanczos to 2048,
   mild unsharp r 1 / 50 % after it. Eyes, brows and the cap logo read at phone size (see the portraits).
5. **Fingers.** The source hand is one slab. Each hand is cut into 4 separate closed fingers (copy → bisect → cap)
   with joint loops at the knuckles, so every finger bends on its own without tearing.
6. **Joint loops** at shoulders, elbows, wrists, knuckles, thumb, hips, knees, the spine levels and the neck (the
   boxes had no vertices where they bend).
7. **Weights** per region (leg / arm / head / torso) with a smoothstep blend along each limb. The wrist cuff
   (sleeve colour) is fully ForeArm and the hand skin fully Hand, so a hand roll never twists a flap out of the cuff;
   shoes go whole to Foot/ToeBase; the navy collar stays on Spine2.

## Skeleton

Names exactly as asked: `Hips, Spine, Spine1, Spine2, Neck, Head`, `Left/Right Shoulder, Arm, ForeArm, Hand`,
`Left/Right HandThumb1..3, HandIndex1..3, HandMiddle1..3, HandRing1..3, HandPinky1..3`,
`Left/Right UpLeg, Leg, Foot, ToeBase`. Armature root node: `speaking-buddy`.

**Units: stage px** (1 m of the Tripo model = 770 px, like the other tutors). glTF is **y-up and he faces +Z**.
His right side is −X. The table is in Blender axes (z-up, he faces −Y) as the build log prints it; in glTF,
(x, y, z) → (x, z, −y).

| bone | head (Blender px) | length px | parent |
|---|---|---|---|
| Hips | (0, 15.4, 277.2) | 46.2 | — |
| Spine / Spine1 / Spine2 | z 323.4 / 385.0 / 446.6 | 61.6 / 61.6 / 77.0 | chain |
| Neck | (0, 15.4, 523.6) | 19.2 | Spine2 |
| **Head (pivot)** | **(0, 15.4, 542.9)** → glTF (0, 542.9, −15.4) | 207.1 (top of the cap) | Neck |
| RightShoulder | (−27.0, 19.2, 504.4) | 98.7 | Spine2 |
| **RightArm (shoulder joint)** | (−123.2, 21.6, 482.8) | **86.2** | RightShoulder |
| **RightForeArm (elbow)** | (−209.4, 21.6, 482.8) | **87.8** | RightArm |
| RightHand (wrist) | (−297.2, 21.6, 482.8) | 28.9 (to the knuckles) | RightForeArm |
| RightHandIndex1/2/3 | from (−323.4, −7.1, 502.0) | 17.1 / 13.1 / 10.6 | chain |
| RightHandMiddle1 | (−323.4, 12.5, 502.0) | 24.9 (+ 2, 3) | RightHand |
| RightHandThumb1/2/3 | from (−311.9, −9.2, 461.2) | 19.3 / 5.4 / 4.6 | chain |
| RightUpLeg / Leg / Foot / ToeBase | (−57.8, 15.4, 257.9) … | 104.0 / 88.6 / 71.6 / 50.0 | chain |

Left side = mirror (x → −x). Bone rolls: local Z points to his front (−Y) on the arms, legs and spine, up on the toes.
The rest pose is the T-pose bind (`export_rest_position_armature`).

**Writing chain:** `RightArm → RightForeArm → RightHand → chalk → chalkTip`. `chalk` (8-sided stick, 36 px long, 12 px thick) is
pinched between the right thumb and index; `chalkTip` (empty) sits at its writing end, rest position
Blender (−363.4, −7.7, 480.9) px. Two-bone IK: upper arm 86.2 px, forearm 87.8 px, wrist → chalk tip ≈ 72 px.

**Face nodes** (children of `Head`): `mouth_rest`, `mouth_0..3` (cut-out pixel-art frames, PNG with alpha,
alphaMode MASK 0.5, NEAREST filter), `lid_L`, `lid_R` (skin boxes with a dark lash line, NEAREST). All are exported
**visible**: the code shows one mouth frame at a time and the lids only while blinking (same as the other tutors).

## Test poses

Rotations about world axes in the rest frame, in degrees per bone (`tools/blender/speaking_buddy_poses.py`, `POSES`).
The convention is +X = his left, −Y = his front, +Z = up (Blender). On the right hand, fingers curl about −Y; on the
left hand, about +Y.

![poses](img/poses_body.jpg)

![hands](img/poses_hands.jpg)

- **arms_down:** `Arm` Y ±75°, `ForeArm` 4°, `Hand` 6°, fingers relaxed 8/10/8.
- **open_hand:** right forearm raised (Arm Y −30, ForeArm Y 110, Hand X −90), fingers spread 9°, thumb out −30°.
- **fist:** curl 85/95/75 + thumb folded 25/45/35.
- **point:** Arm Z 80 (forward), index straight, the other three curled.
- **thumbs_up:** elbow 90° forward, curl 85/95/75, Thumb1 Z −75 (radial) → the thumb tip points 0.97 up.
- **write:** the chalk hand up and forward for the board (he faces the board, +Y in Blender).

Shoulders and elbows stay clean (no collapse, no candy-wrapper), and no finger tears at a knuckle.

## Portraits

`public/characters/speaking-buddy_<pose>_<frame>.png` (+ WebP twins from `scripts/characters-manifest.mjs`), the same
names, sizes, camera (ortho, −18° turn), lights and AgX look as the other tutors (`tripo_portraits.py`): idle, wave,
thumbs, cheer and point in full 600×800 / half 600×600 / face 240×240; board_full; think1_half and think2_half
(18 files). The figure box matches Blokbek's and Lola's (top ≈ 146–150 px, feet at 776 px in the full frame).
`sig` (old voxel art) is not made. Script: `tools/blender/speaking_buddy_portraits.py`.

![portraits](img/portraits.jpg)

`src/config/characterRenders.json` gets the 18 names (the manifest script lists every file). That list is only a
lookup by id, so **he is not added to the tutor picker** (`characters.ts` is unchanged). There is **no characterModels.json entry**: the
manifest only lists `public/models/tripo/*.glb`, and `glbTutor.ts` loads hinged models only (see below).

## Notes for the animation agent

- **Loading:** a plain `GLTFLoader` with `DRACOLoader` (`/draco/`). Checked in three r180: one `SkinnedMesh` `buddy`
  (52 joints), all `mouth_*` / `lid_*` under `Head`, `chalk` under `RightHand`. **`glbTutor.ts` cannot load it**: it
  expects the hinged node set (`/models/tripo/<id>.glb`, `shW`, `elW`, …). A skinned path is needed: drive the bones
  directly, keep the face swaps.
- **The rest pose is a T-pose.** For idle, bring the arms down (`Arm` ≈ 75–78° about the body's front axis, mirrored per
  side) every frame, or bake an idle clip.
- **Head pivot** = `Head` bone head, at the neck top (542.9 px up, 15.4 px behind the centre line). Tested yaw ±16°, nod and tilt ±7°.
  Keep yaw within ±25°: past that, the big head box starts to cut into the hood/collar (rigid boxes).
- **Shoulders:** arm raise tested to 50–60° above horizontal (cheer, wave). Higher, the puffer-jacket boxes at the
  shoulder overlap visibly: it is a voxel character, not a smooth sleeve. Forward swing 90° (point, think1) is clean.
- **Elbows:** bend up to ~130° (think1, wave) is clean; the sleeve boxes overlap a little past that.
- **Hand roll** ±90° is fine (the cuff stays on the forearm).
- **Fingers:** use the three phalanges per finger. A full curl is 85/95/75. Spread ≤ 10° (wider spreads open flat
  skin-coloured gaps between fingers, which were one slab in the source). The thumb is short (Thumb2 + 3 = 10 px):
  most of its motion is Thumb1 (Z toward the palm, Y for out/down).
- **Chalk:** always present in the GLB; hide `chalk` when he isn't writing. Use `chalkTip`'s world position as the IK
  end effector (the hand pose `write` keeps the grip).
- **Mouth / lids:** same frame names and behaviour as the other tutors (`mouth_rest` when silent, `mouth_0..3` by amplitude).

## What could not be fixed (or only partly)

- **Hairlines:** a thin face centre seam (also in the source, now about as visible), thin light slits between the
  trouser blocks (UV-edge bleed at the down-sample) and a faint line on the cap side. Not visible at phone size.
- **Cap logo:** the sharpening leaves a slight halo around the white logo in close-ups.
- **Finger insides:** flat skin colour (there was no texture between the fingers in the source).
- **Triangle count** rose from 22.5k to 39.4k: joint loops and caps. Still well within budget for one character.
- **Non-determinism:** a few Tripo-repair steps iterate over sets, so face counts vary by a few between runs (e.g. caps
  1,329–1,381). The result looks the same; the committed GLB matches `build-log.json`.

## Files

- `public/models/speaking-buddy.glb`: the model.
- `public/characters/speaking-buddy_*.{png,webp}`: portraits; `src/config/characterRenders.json` updated by the manifest.
- `tools/blender/speaking_buddy.py`: build (clean, fix, texture, face parts, rig, weights, export).
- `tools/blender/speaking_buddy_poses.py`: test poses / pose reference.
- `tools/blender/speaking_buddy_portraits.py`: UI portraits.
- `docs/plan/speaking/img/`: sheets in this report; `build-log.json`: build numbers.
- Not committed (git-ignored `public/models/raw/`): `speaking-buddy_rig.blend` (needed by the pose and portrait scripts;
  rebuild with `--blend`), `speaking-buddy_tex.jpg`, `speaking-buddy_build.json`.

Checks: `node scripts/tsc-ci.mjs`: no new type errors. `vitest run`: 94 files / 1,314 tests pass (MOCK_AI=1).
