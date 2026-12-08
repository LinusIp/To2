# speaking-buddy v2: clean block rebuild

Branch `art/speaking-buddy`. The owner rejected v1 (`model-report.md`): a seam down the face, a speckled texture,
fingers cut from one Tripo slab (jagged in fist / point / thumbs-up), and a jacket made of overlapping shards. The
source mesh was the problem, so v2 is a **rebuild from clean blocks**. Same character, same rig contract.

Build: `python3.13 tools/blender/speaking_buddy_v2.py [--blend]` (Blender 5.1 as a Python module, headless, < 2 s).
The Tripo source and the v1 GLB were used only to **measure proportions and pick colours** (flat renders, slices). No
source mesh or texture is used. No AI service, no VoiceLab call, no deploy.

| | v1 (rejected) | **v2** |
|---|---|---|
| geometry | Tripo mesh, repaired (39,426 tris) | **97 clean blocks, 4,460 tris** (+ 54 for the face parts and chalk) |
| blocks | one fused mesh, shards | every block a closed manifold box / U-profile with one chamfer per edge; checked: 0 non-manifold, 0 slivers, **0 coplanar overlaps** (no z-fighting) |
| texture | 2048 JPEG from the Tripo atlas, sharpened | **2048 painted atlas, 256-colour PNG (23 KB)**, NEAREST magnification (crisp pixel art), mipmapped minification |
| face | painted on the Tripo atlas, seam down the middle | drawn pixel art on one tile of the head's front face (0.45 mm/texel): **no seam, no noise** |
| hands | one slab cut into 4 fingers | palm block + **4 fingers × 3 blocks + thumb × 3 blocks**, tapered, overlapping at every joint |
| jacket | many tiny overlapping shards | **4 quilted bands** (open U-front over the shirt), chamfer grooves + stitch lines, collar, hood, pocket flaps |
| skinning | blended weights, ≤ 2 influences | **rigid: every block 100 % to one bone** |
| file | 1,011,652 B (Draco + JPEG) | **97,328 B** (Draco + PNG) |

Full build numbers: `public/models/raw/speaking-buddy_build.json` (git-ignored, written by every build).

## Side by side (same poses, cameras and lights as the v1 report)

Full body, T-pose:

![body](img/v2_body.jpg)

Face:

![face](img/v2_face.jpg)

Hands (right hand, two angles): arms_down, open_hand, fist, point, thumbs_up, write:

![hands](img/v2_hands.jpg)

![hands, second angle](img/v2_hands2.jpg)

Wave (left hand) and clap:

![wave clap](img/v2_wave_clap.jpg)

Body poses (arms_down, point, write, a deep spine bend: the quilted bands stay closed, no holes):

![poses](img/v2_poses.jpg)

In the real app (`/dev/speaking` of `claude/speaking-anim-b35ddb`, three.js, the animation code unchanged): idle, the
`wave`, `thumbs_up` and `clap` cues:

![app](img/v2_app.jpg)

## How it is built

- **Blocks** (`build_blocks()`): torso = four jacket bands (Hips / Spine / Spine1 / Spine2), each an extruded U profile
  with the open front over the shirt; a dark core block per spine bone (so a bend never shows through to the inside), the
  shirt (on Spine1), the waist with the belt, pocket flaps, collar, hood. Head = head block (face), ears, hair (back,
  sides, sideburns, fringe + chunks, tips), cap crown, band, brim and a raised logo. Arms = shoulder pad, two puffy
  bands per segment, an elbow cube, a ribbed cuff. Legs = thigh + cargo pocket, shin, sneaker (collar, upper, toe,
  heel sole, toe sole). All sizes in metres in the script (measured on the source, see the comments).
- **Joints**: every child block starts inside its parent with a slightly smaller cross-section (fingers taper 0.5 mm a
  side per phalanx), so a bend shows a closed voxel corner. The elbow has an extra cube; the wrist sits inside the cuff;
  the hip and shoulder tops sit inside the jacket / shoulder pad.
- **Atlas** (`build_atlas()`, `paint()`): every block face gets its own tile, painted in *world* coordinates (so bands,
  stitches, pockets and laces line up across blocks). Chamfers project onto the outer texels of their face's tile, so
  bevels never pick up a neighbour's colour. Shading is flat colour per face with quantised puff / AO steps; tiles have
  3 texels of edge padding (no mip bleeding). The face tile is 0.45 mm/texel, the rest 1.18 mm/texel.
- **Face parts**: `mouth_rest` (the grin) and `mouth_0..3` are 64 × 32 px pixel-art frames (1 mm/px, alpha MASK,
  NEAREST) on quads 1.0–1.8 mm in front of the face; `lid_L` / `lid_R` are skin boxes over the eyes with a lash line.
  Same names and behaviour as v1 / the other tutors.

## Skeleton (unchanged contract)

Same 52 bone names, same parents, **same joint positions as v1** (stage px, glTF y-up, he faces +Z, his right = −X),
same root node `speaking-buddy`, same T-pose rest (`export_rest_position_armature`), same bone rolls. Face nodes under
`Head`, `chalk` (+ `chalkTip`) under `RightHand` at exactly the v1 positions.

| bone / length (px) | v1 | v2 |
|---|---|---|
| Head pivot (Blender px) | (0, 15.4, 542.9) | same |
| RightArm (upper arm) | 86.2 | **86.2** |
| RightForeArm | 87.8 | **87.8** |
| RightHand (wrist → knuckles) | 28.9 | 28.9 |
| wrist → chalkTip | ≈ 72 | ≈ 72 (chalkTip rest Blender (−363.4, −7.7, 480.9) px, unchanged) |
| Index / Middle phalanges | 17.1 / 13.1 / 10.6 · 24.9 / 19.0 / 15.4 | same |
| **Thumb1 / Thumb2 / Thumb3** | 19.3 / 5.4 / 4.6 | **14.6 / 12.3 / 12.3** |
| UpLeg / Leg / Foot / ToeBase | 104.0 / 88.6 / 71.6 / 50.0 | same |

The only change: v1's thumb had a 7 mm and a 6 mm segment (Thumb2/3 heads at 0.430 / 0.437 m), too short to be blocks.
v2 keeps Thumb1's head and moves the Thumb2 / Thumb3 heads and the tip to 0.424 / 0.440 / 0.456 m (v1's tip was 0.443),
so the thumb is three real segments. The thumb poses are angles, so they still read the same (see thumbs_up).

**Animation code: no change needed.** `src/lib/speaking/*` on `claude/speaking-anim-b35ddb` binds the v2 GLB as it is:
`vitest run src/lib/speaking` → 2 files, **38 / 38 tests pass** (skeleton binding, FK = three.js, arms down, wave palm,
finger curls, writing IK band, every cue with no hand inside the chest or head). The `/dev/speaking` page loads it
(52 bones, no console errors) and plays the cues.

Notes for the animation agent (same limits as v1, mostly looser):
- Rigid blocks: big shoulder raises (> 60°) make the upper sleeve slide into the shoulder pad, which is the voxel look.
  Elbows are clean to ~130°, fingers to a full 85 / 95 / 75 curl, spine leans of 20°+ stay closed.
- The palm is a little thicker than v1's slab (38 mm vs 32 mm): in `clap` the fingertips of both hands overlap a few px.
  Optional: open the clap 3–4 px wider.

## Portraits

`public/characters/speaking-buddy_<pose>_<frame>.png` (+ WebP twins from `node scripts/characters-manifest.mjs`):
the same 18 names, sizes, camera, lights and look as v1 (`tools/blender/speaking_buddy_portraits.py`, which opens the
v2 `speaking-buddy_rig.blend`).

![portraits](img/v2_portraits.jpg)

## Files

- `tools/blender/speaking_buddy_v2.py`: the build (blocks, checks, atlas, face parts, rig, export). Re-run it to rebuild.
- `public/models/speaking-buddy.glb`: the model (97 KB).
- `public/characters/speaking-buddy_*.{png,webp}`: the portraits.
- `docs/plan/speaking/img/v2_*.jpg`: the sheets above.
- Not committed (git-ignored `public/models/raw/`): `speaking-buddy_rig.blend` (written by `--blend`; the pose and
  portrait scripts need it), `speaking-buddy_v2_atlas.png` (full-colour atlas), `speaking-buddy_build.json`.
- `tools/blender/speaking_buddy.py` (v1) stays for reference; `speaking_buddy_poses.py` and
  `speaking_buddy_portraits.py` work on either build's `.blend` (git-ignored `public/models/raw/speaking-buddy_rig.blend`).

Checks: `node scripts/tsc-ci.mjs`: no new type errors.
